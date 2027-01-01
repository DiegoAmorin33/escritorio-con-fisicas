/**
 * Water: waves, floating and merging of pools.
 */
import { showToast } from '../core/toast.js';
import { shadeColor } from '../core/colors.js';
import { state } from '../core/state.js';
import { ICON_SIZE, MID_DEPTH } from '../core/constants.js';
import { ctx } from '../core/page.js';
import { T } from '../core/i18n.js';
import { verticalGradient } from '../drawing/details.js';
import { wakeAll } from '../physics/loop.js';
import { releaseItem } from '../physics/power.js';
import { Body, Bounds, Sleeping, engine } from '../physics/engine.js';
import { isForm, isInsidePolygons, point, polygonBounds, polygonOperation } from './geometry.js';
import { pickFields } from '../saving/save.js';
import { isInHand } from '../tierlist/board.js';

const COLUMN_W = 4;

const WATER_FIELDS = ['id', 'name', 'polys', 'tint', 'op', 'z', 'move'];

export const DENSITY_NAMES = [
  '',
  T('Flota, como un salvavidas'),
  T('Bajo la superficie'),
  T('Bucea donde lo dejes'),
  T('Cerca del fondo'),
  T('Se hunde')
];

/** Density of an item, which decides whether it floats or sinks. */
export function densityOf(item) {
  return item.dens || 1;
}

/** Adds water with the given shape. */
export function addWater(polys, more = {}) {
  polys = polygonOperation('union', polys);
  if (!polys?.length) {
    return null;
  }
  let number = 1;
  while (state.waters.some(water => water.name === T('Agua ') + number)) {
    number++;
  }
  const water = buildWaterColumns({
    id: state.nextId++,
    name: T('Agua ') + number,
    polys,
    tint: '#2f9fe0',
    op: 60,
    z: MID_DEPTH,
    move: 0,
    ...more
  });
  state.waters.push(water);
  return mergeTouchingWater(water);
}

/** Splits the water into columns 4 pixels wide and works out where it starts and ends in each. */
export function buildWaterColumns(water) {
  const bounds = (water.box = polygonBounds(water.polys));
  const count = Math.max(2, Math.ceil(bounds.w / COLUMN_W) + 1);
  water.cols = [];
  water.h = new Float32Array(count);
  water.v = new Float32Array(count);
  water.live = 0;
  water.stir = 0;
  for (let index = 0; index < count; index++) {
    const x = Math.min(bounds.x + bounds.w - 0.02, bounds.x + 0.02 + index * COLUMN_W);
    const crossings = [];
    for (const rings of water.polys) {
      for (const ring of rings) {
        ring.forEach((from, order) => {
          const to = ring[(order + 1) % ring.length];
          if (from[0] > x !== to[0] > x) {
            crossings.push(from[1] + ((x - from[0]) * (to[1] - from[1])) / (to[0] - from[0]));
          }
        });
      }
    }
    crossings.sort((from, to) => from - to);
    const column = [];
    for (let order = 0; order + 1 < crossings.length; order += 2) {
      column.push([crossings[order], crossings[order + 1]]);
    }
    water.cols.push(column);
  }
  return water;
}

/** Height of the wave at a point and a moment: the sum of two waves. */
export function waveHeight(water, x, time) {
  return water.move
    ? (Math.sin(x * 0.021 + time * 1.7) + Math.sin(x * 0.034 - time * 1.1) * 0.6) *
        (water.move > 1 ? 5 : 1.3)
    : 0;
}

/** Surface and bottom of the water at that point, or null. */
function waterLevelAt(water, x, y, time = 0) {
  if (x < water.box.x || x > water.box.x + water.box.w) {
    return null;
  }
  const index = Math.round((x - water.box.x) / COLUMN_W);
  const column = water.cols[Math.min(index, water.cols.length - 1)];
  if (!column) {
    return null;
  }
  const segment = column.findIndex(range => y > range[0] - 2 && y < range[1] + 2);
  if (segment < 0) {
    return null;
  }
  return {
    top: column[segment][0] + (segment ? 0 : water.h[index] + waveHeight(water, x, time)),
    bot: column[segment][1],
    i: index
  };
}

/** If it touches other water, both become one. Also releases the held items it covers. */
export function mergeTouchingWater(water) {
  for (let again = true; again;) {
    again = false;
    for (const other of state.waters) {
      if (
        other !== water &&
        !(
          other.box.x > water.box.x + water.box.w + 1 ||
          water.box.x > other.box.x + other.box.w + 1 ||
          other.box.y > water.box.y + water.box.h + 1 ||
          water.box.y > other.box.y + other.box.h + 1
        )
      ) {
        const merged = polygonOperation('union', other.polys, water.polys);
        if (!merged || merged.length >= other.polys.length + water.polys.length) {
          continue;
        }
        showToast(T('{0} y {1} ahora son una sola', other.name, water.name));
        other.polys = merged;
        state.waters = state.waters.filter(entry => entry !== water);
        water = buildWaterColumns(other);
        again = true;
        break;
      }
    }
  }
  for (const item of state.items) {
    if (
      !item.board &&
      water.box &&
      Bounds.overlaps(item.body.bounds, {
        min: point(water.box.x, water.box.y),
        max: point(water.box.x + water.box.w, water.box.y + water.box.h)
      })
    ) {
      releaseItem(item);
    }
  }
  wakeAll();
  return water;
}

/** Is the item inside a loose shape that floats like a boat? */
function isInsideBoat(item, water) {
  return state.items.some(
    form =>
      isForm(form) &&
      !form.pin &&
      form !== item &&
      item.body.position.x > form.body.bounds.min.x &&
      item.body.position.x < form.body.bounds.max.x &&
      item.body.position.y > form.body.bounds.min.y &&
      item.body.position.y < form.body.bounds.max.y &&
      form.body.bounds.min.y < water.box.y
  );
}

/** One water step: pushes what floats and moves the waves. */
function updateWater() {
  const time = performance.now() / 1000;
  for (const water of state.waters) {
    for (const item of state.items) {
      if (isAffectedByWater(item, water)) {
        floatItem(item, water, time);
      }
    }
    if (water.live) {
      spreadRipples(water);
    }
    water.stir = water.stir > 0.02 ? water.stir * 0.994 : 0;
  }
}

/** Does the water affect this item? Wakes sleeping items if the water is rough. */
function isAffectedByWater(item, water) {
  const body = item.body;
  const { x, y, w, h } = water.box;
  const area = { min: point(x, y - 8), max: point(x + w, y + h) };
  if (item.board || item.hang || !Bounds.overlaps(body.bounds, area)) {
    return false;
  }
  if (water.move && item.held) {
    releaseItem(item);
  }
  if (body.isStatic) {
    return false;
  }
  if (body.isSleeping) {
    const isRough = water.live > 0.5 || water.stir > 0.15;
    if (!isRough && !water.move) {
      return false;
    }
    Sleeping.set(body, false);
  }
  return true;
}

/**
 * Makes an item float: pushes it up according to its density, carries it with the current and slows
 * it down.
 */
function floatItem(item, water, time) {
  const body = item.body;
  const density = densityOf(item);
  const held = isInHand(item);
  if (!held && isInsideBoat(item, water)) {
    return;
  }
  const { wetness, deep } = pushUp(item, water, time);
  if (!wetness) {
    return;
  }
  const velocity = body.velocity;
  if (body.speed > 1.2) {
    water.stir = Math.min(1, water.stir + body.speed * 0.0005);
  }
  if (held) {
    return;
  }
  const weight = body.mass * engine.gravity.y * engine.gravity.scale * wetness;
  if (density === 2 || density === 4) {
    // These densities look for a height: near the surface or near the bottom
    const targetDepth = density === 2 ? 0.24 : 0.78;
    const correction = Math.max(-0.3, Math.min(0.3, (targetDepth - deep) * 1.4));
    Body.applyForce(body, body.position, point(0, weight * correction));
  }
  const flow = water.move ? (water.move > 1 ? 0.07 : 0.028) : 0;
  const current = weight * flow + weight * water.stir * 0.1;
  if (current && density < 5) {
    const waveX = body.position.x * 0.006;
    const waveY = body.position.y * 0.009;
    const sideways = Math.sin(waveY * 2.1 + time * 0.8 + item.id);
    const upwards = density === 1 ? 0 : Math.sin(waveX * 1.7 - time * 0.9 + item.id * 1.3);
    Body.applyForce(body, body.position, point(current * sideways, current * 0.7 * upwards));
  }
  const isFloating = density === 1 && wetness < 0.98;
  const dragX = 0.035 * wetness;
  const dragY = isFloating ? 0.11 * Math.min(1, wetness * 2) : 0.05 * wetness;
  Body.setVelocity(body, point(velocity.x * (1 - dragX), velocity.y * (1 - dragY)));
  Body.setAngularVelocity(body, body.angularVelocity * (1 - 0.06 * wetness));
  if (!isForm(item) && density > 1) {
    const tiltBack = Math.atan2(Math.sin(-body.angle), Math.cos(-body.angle));
    Body.setAngularVelocity(body, body.angularVelocity + tiltBack * 0.0006 * wetness);
  }
}

/**
 * Push of the water, spread over several points along the width of the item, so that it tilts with
 * the waves. Returns how much of it is wet (from 0 to 1) and how deep its center is.
 */
function pushUp(item, water, time) {
  const body = item.body;
  const gravity = engine.gravity.y * engine.gravity.scale;
  const density = densityOf(item);
  const lift = density === 1 ? 2.6 : density === 5 ? 0.38 : 1;
  const bounds = body.bounds;
  const width = bounds.max.x - bounds.min.x;
  const height = bounds.max.y - bounds.min.y;
  const samples = width > ICON_SIZE * 1.6 ? 7 : 3;
  let wetness = 0;
  let deep = 0;
  for (let index = 0; index < samples; index++) {
    const x = bounds.min.x + (width * (index + 0.5)) / samples;
    const bottomY = Math.max(
      water.box.y,
      Math.min(bounds.max.y - 1, water.box.y + water.box.h - 1)
    );
    const surface =
      waterLevelAt(water, x, bottomY, time) || waterLevelAt(water, x, body.position.y, time);
    if (!surface || bounds.min.y > surface.bot) {
      continue;
    }
    const submerged = Math.max(0, Math.min(1, (bounds.max.y - surface.top) / height));
    if (!submerged) {
      continue;
    }
    wetness += submerged / samples;
    deep += (body.position.y - surface.top) / Math.max(1, surface.bot - surface.top) / samples;
    if (!isInHand(item)) {
      const where = point(x, bounds.max.y - (height * submerged) / 2);
      const force = ((-body.mass * gravity * submerged) / samples) * lift;
      Body.applyForce(body, where, point(0, force));
    }
    if (submerged < 1) {
      splash(water, surface.i, body.velocity.y, samples);
    }
  }
  return { wetness, deep };
}

/** Whatever crosses the surface makes waves: the faster it goes, the bigger they are. */
function splash(water, column, fallSpeed, samples) {
  if (Math.abs(fallSpeed) <= 0.5) {
    return;
  }
  const amount = Math.max(-0.9, Math.min(0.9, fallSpeed * 0.016));
  for (let offset = -3; offset <= 3; offset++) {
    const target = column + offset;
    if (target >= 0 && target < water.v.length) {
      water.v[target] += (amount * (1 - Math.abs(offset) / 4)) / Math.max(1, samples / 3);
    }
  }
  water.live = Math.max(water.live, Math.abs(amount));
}

/**
 * Waves pass from one water column to the next, like joined springs: each column pulls towards the
 * height of its neighbours and towards the rest level.
 */
function spreadRipples(water) {
  const { h: heights, v: velocity, cols } = water;
  const count = heights.length;
  // Height of the neighbouring column; if there is a step in between, the wave does not pass
  const neighbourHeight = (index, neighbour) => {
    const own = cols[index][0];
    const other = cols[neighbour]?.[0];
    return own && other && Math.abs(other[0] - own[0]) < 24 ? heights[neighbour] : heights[index];
  };
  for (let index = 0; index < count; index++) {
    const left = neighbourHeight(index, index - 1);
    const right = neighbourHeight(index, index + 1);
    const pull = (left + right - 2 * heights[index]) * 0.22 - heights[index] * 0.0035;
    velocity[index] = (velocity[index] + pull) * 0.986;
  }
  let maxMotion = 0;
  for (let index = 0; index < count; index++) {
    heights[index] = Math.max(-26, Math.min(26, heights[index] + velocity[index]));
    maxMotion = Math.max(maxMotion, Math.abs(heights[index]) * 0.5, Math.abs(velocity[index]));
  }
  water.live = maxMotion > 0.06 ? maxMotion : 0;
  if (!water.live) {
    heights.fill(0);
    velocity.fill(0);
  }
}

/** Is the water moving? If not, it does not need to be redrawn. */
export function isWaterMoving() {
  return state.physicsOn && state.waters.some(water => water.live || water.stir || water.move);
}

/** Traces the outline of the water with its waves, or only its surface. */
function traceWater(water, time, surfaceOnly) {
  ctx.beginPath();
  let run = [];
  const count = water.cols.length;
  const columnX = index => Math.min(water.box.x + water.box.w, water.box.x + index * COLUMN_W);
  const segments = Math.max(...water.cols.map(column => column.length));
  const closeRun = () => {
    if (run.length > 1) {
      run.forEach(([index, top], order) => ctx[order ? 'lineTo' : 'moveTo'](columnX(index), top));
      if (!surfaceOnly) {
        for (const [index, , bottom] of [...run].reverse()) {
          ctx.lineTo(columnX(index), bottom);
        }
        ctx.closePath();
      }
    }
    run = [];
  };
  for (let segment = 0; segment < segments; segment++) {
    for (let index = 0; index < count; index++) {
      const column = water.cols[index][segment];
      if (!column) {
        closeRun();
        continue;
      }
      const last = run[run.length - 1];
      if (
        last &&
        (column[0] > last[2] ||
          column[1] < last[3] ||
          (surfaceOnly && Math.abs(column[0] - last[3]) > 2.5))
      ) {
        closeRun();
      }
      run.push([
        index,
        segment
          ? column[0]
          : Math.min(
              column[1],
              column[0] + water.h[index] + waveHeight(water, columnX(index), time)
            ),
        column[1],
        column[0]
      ]);
    }
    closeRun();
  }
}

/** Draws the water: one layer behind the items and another in front. */
export function drawWater(water, isFront) {
  const time = performance.now() / 1000;
  const bounds = water.box;
  const opacity = water.op / 100;
  const color = water.tint;
  ctx.save();
  traceWater(water, time);
  ctx.globalAlpha = isFront ? opacity * 0.5 : opacity * 0.75;
  ctx.fillStyle = verticalGradient(
    ctx,
    bounds.y,
    bounds.y + bounds.h,
    shadeColor(color, 0.3),
    color,
    shadeColor(color, -0.45)
  );
  ctx.fill();
  if (isFront && bounds.y > 2) {
    traceWater(water, time, true);
    ctx.globalAlpha = Math.min(1, opacity + 0.25);
    ctx.strokeStyle = shadeColor(color, 0.72);
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/** The water under a point. */
export function waterAt(point) {
  return [...state.waters].reverse().find(water => isInsidePolygons(water.polys, point.x, point.y));
}

/** Shifts some polygons. */
export function shiftPolygons(polys, dx, dy) {
  return polys.map(rings =>
    rings.map(ring => ring.map(vertex => [vertex[0] + dx, vertex[1] + dy]))
  );
}

/** Prepares the water for saving. */
export function serializeWater(water) {
  return structuredClone(pickFields(water, WATER_FIELDS));
}

/** Restores saved water. */
export function deserializeWater(data) {
  return buildWaterColumns({ ...structuredClone(data) });
}

/** Moves the water in every physics step. Called once, from main.js. */
export function setUpWater() {
  // Right after deciding what sleeps, so that things floating still can fall asleep too
  const Sleeping = Matter.Sleeping;
  const originalUpdate = Sleeping.update;
  Sleeping.update = (bodies, delta) => {
    originalUpdate(bodies, delta);
    if (state.waters.length) {
      updateWater();
    }
  };
}
