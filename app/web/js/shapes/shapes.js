/**
 * Shapes created by the user: creates them, rebuilds them and keeps other items out of them.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { MID_DEPTH, SCREEN_W, floorY } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { wakeAll } from '../physics/loop.js';
import { makeBody } from '../physics/bodies.js';
import { releaseItem } from '../physics/power.js';
import { Body, Bounds, Composite, Sleeping, world } from '../physics/engine.js';
import {
  allForms,
  bitDepth,
  bitToWorld,
  bodiesOverlap,
  formCenter,
  isForm,
  point,
  polygonBounds,
  rotatePoint,
  updateFormFilter
} from './geometry.js';
import { freeEdges } from '../tierlist/edges.js';
import { isInHand } from '../tierlist/board.js';

/** Creates a shape from polygons in pixels. Its points are stored relative to its size. */
export function createForm(bits, more = {}) {
  const bounds = polygonBounds(bits.flatMap(bit => bit.polys));
  const size = Math.max(bounds.w, bounds.h);
  const center = point(bounds.x + bounds.w / 2, bounds.y + bounds.h / 2);
  const depth = bits[0].z ?? MID_DEPTH;
  while (allForms().some(form => form.name === T('Forma {0}', state.formCount + 1))) {
    state.formCount++;
  }
  const item = {
    id: state.nextId++,
    kind: 'form',
    name: T('Forma {0}', state.formCount + 1),
    shape: 'square',
    size,
    turn: 0,
    tilt: 0,
    z: depth,
    mat: 'normal',
    dens: 1,
    pin: true,
    thrown: false,
    ...more,
    bits: bits.map(({ z: bitZ, ...bit }) => ({
      ...bit,
      dz: (bitZ ?? depth) - depth,
      polys: bit.polys.map(rings =>
        rings.map(ring =>
          ring.map(vertex => [
            Math.round(((vertex[0] - center.x) / size) * 1e5) / 1e5,
            Math.round(((vertex[1] - center.y) / size) * 1e5) / 1e5
          ])
        )
      )
    }))
  };
  item.body = makeBody(item, 0, 0);
  Body.setPosition(item.body, point(center.x + item.off.x, center.y + item.off.y));
  state.items.push(item);
  Composite.add(world, item.body);
  if (item.pin) {
    Body.setStatic(item.body, true);
  }
  updateFormFilter(item);
  return item;
}

/** Rebuilds the body of a shape without moving its center. */
export function rebuildForm(item, center, angle = item.body.angle) {
  Composite.remove(world, item.body);
  item.body = makeBody(item, 0, 0, angle);
  const offset = rotatePoint(item.off, angle);
  Body.setPosition(item.body, point(center.x + offset.x, center.y + offset.y));
  Composite.add(world, item.body);
  if (item.pin || item.held) {
    Body.setStatic(item.body, true);
  }
  updateFormFilter(item);
  wakeAll();
}

/** The pieces of a shape, in screen coordinates. */
export function worldBits(item) {
  return item.bits.map(bit => ({ ...bit, z: bitDepth(item, bit), polys: bitToWorld(item, bit) }));
}

/** Changes a shape without moving it from its place. */
export function changeForm(item, change) {
  const center = formCenter(item);
  change();
  rebuildForm(item, center);
  makeRoom([item]);
}

/** Is it stuck inside a fixed shape? */
export function isStuckInForm(item) {
  return allForms().some(
    form => form !== item && form.body.isStatic && bodiesOverlap(item.body, form.body)
  );
}

/**
 * Moves an item that ended up inside a shape to the nearest free spot, trying larger and larger
 * circles.
 */
export function moveOutOfForms(item) {
  if (
    !state.physicsOn ||
    isForm(item) ||
    item.board ||
    item.hang ||
    isInHand(item) ||
    !isStuckInForm(item)
  ) {
    return false;
  }
  const body = item.body;
  const home = { ...body.position };
  const [left, right] = freeEdges(item.z);
  const halfW = (body.bounds.max.x - body.bounds.min.x) / 2;
  const halfH = (body.bounds.max.y - body.bounds.min.y) / 2;
  const floor = floorY(item.z);
  let found = false;
  for (
    let radius = 3;
    radius < SCREEN_W * state.screenCount && !found;
    radius += radius < 60 ? 3 : 8
  ) {
    const attempts = Math.max(12, Math.min(48, Math.round(radius / 5)));
    for (let index = 0; index < attempts; index++) {
      const angle =
        -Math.PI / 2 + ((index % 2 ? 1 : -1) * Math.ceil(index / 2) * 2 * Math.PI) / attempts;
      const x = home.x + Math.cos(angle) * radius;
      const y = home.y + Math.sin(angle) * radius;
      if (x - halfW < left || x + halfW > right || y - halfH < 0 || y + halfH > floor + 0.5) {
        continue;
      }
      Body.setPosition(body, { x, y });
      if (!isStuckInForm(item)) {
        found = true;
        break;
      }
    }
  }
  if (!found) {
    Body.setPosition(body, home);
    return false;
  }
  if (!body.isStatic) {
    Body.setVelocity(body, { x: 0, y: 0 });
    Sleeping.set(body, false);
  }
  if (Math.hypot(body.position.x - home.x, body.position.y - home.y) > item.size * 0.45) {
    showToast(T('{0} no cabe ahí', item.name));
  }
  return true;
}

/** After adding or changing a shape, moves the items it covers out of the way. */
export function makeRoom(list) {
  for (const item of state.items) {
    if (!isForm(item) && list.some(form => Bounds.overlaps(form.body.bounds, item.body.bounds))) {
      releaseItem(item);
      moveOutOfForms(item);
    }
  }
  wakeAll();
}

/** The items resting on some shapes, or inside them at the same depth. */
export function itemsRestingOn(list) {
  return state.items.filter(
    item =>
      !isForm(item) &&
      !item.board &&
      !item.hang &&
      !item.pin &&
      !list.includes(item) &&
      list.some(form => {
        const bounds = item.body.bounds;
        const formBounds = form.body.bounds;
        return (
          item.body.position.x > formBounds.min.x &&
          item.body.position.x < formBounds.max.x &&
          bounds.max.y > formBounds.min.y - 5 &&
          bounds.min.y < formBounds.max.y &&
          (bounds.max.y < formBounds.min.y + 6 ||
            form.bits.some(bit => bitDepth(form, bit) === item.z))
        );
      })
  );
}
