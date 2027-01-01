/**
 * Pins, nails, ropes and Newton's cradles: what holds an item or lets it hang.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import {
  FLOOR_Y,
  ICON_SIZE,
  MID_DEPTH,
  SCREEN_W,
  SOLID_BIT,
  looseFilter
} from '../core/constants.js';
import { T } from '../core/i18n.js';
import { removeSupport } from './supports.js';
import { wakeAll } from './loop.js';
import { rebuildBody } from './bodies.js';
import { releaseItem } from './power.js';
import { Body, Composite, Constraint, Sleeping, Vector, world } from './engine.js';
import { isForm, updateFormFilter } from '../shapes/geometry.js';
import { setItemDepth } from '../input/drag.js';

/** Pins an item where it is, or releases it. */
export function setPinned(item, pinned) {
  if (pinned && item.hang) {
    unhang(item);
  }
  releaseItem(item);
  item.held = false;
  removeSupport(item);
  item.pin = pinned;
  item.thrown = false;
  item.ghost = !pinned;
  Body.setVelocity(item.body, { x: 0, y: 0 });
  Body.setAngularVelocity(item.body, 0);
  Object.assign(item.body.collisionFilter, looseFilter(item.z));
  if (!pinned) {
    item.body.collisionFilter.mask &= ~SOLID_BIT;
  }
  if (pinned) {
    // Pinned items stay upright, unless rotated on purpose
    Body.setAngle(item.body, item.tilt || 0);
    item.turn = 0;
  } else {
    item.tilt = 0;
  }
  if (item.body.isStatic !== pinned) {
    Body.setStatic(item.body, pinned);
  }
  if (isForm(item)) {
    updateFormFilter(item);
  }
  wakeAll();
}

/** Adds a new nail at a point. */
export function addNail(x, y, props = {}) {
  const nail = { id: state.nextId++, x, y, len: ICON_SIZE * 1.6, z: MID_DEPTH, ...props };
  state.nails.push(nail);
  return nail;
}

/** Creates the rope from the nail to the top of the item. */
export function attachRope(item) {
  const nail = item.hang;
  const body = item.body;
  const top = Vector.rotate(
    { x: 0, y: -(item.kind === 'box' ? item.size * (item.fk?.[1] || 1) : item.size * 0.98) / 2 },
    body.angle
  );
  if (item.rope) {
    Composite.remove(world, item.rope);
  }
  if (nail.group) {
    Body.setInertia(body, Infinity);
    body.friction = 0;
    body.frictionAir = 0.0016;
    body.collisionFilter.group = -nail.group;
  }
  item.rope = Constraint.create({
    pointA: { x: nail.x, y: nail.y },
    bodyB: body,
    pointB: top,
    length: nail.len,
    stiffness: 0.9
  });
  Composite.add(world, item.rope);
}

/** Hangs an item from a nail. */
export function hangFromNail(item, nail) {
  releaseItem(item);
  if (item.hang) {
    unhang(item);
  }
  if (item.pin) {
    setPinned(item, false);
  }
  removeSupport(item);
  item.hang = nail;
  item.turn = 0;
  item.thrown = false;
  if (item.z !== nail.z) {
    setItemDepth(item, nail.z);
  }
  const body = item.body;
  const ropeLength = nail.len + item.size / 2;
  const dx = body.position.x - nail.x;
  const dy = body.position.y - nail.y;
  const distance = Math.hypot(dx, dy);
  Body.setAngle(body, 0);
  Body.setVelocity(body, { x: 0, y: 0 });
  Body.setAngularVelocity(body, 0);
  if (nail.group || distance < 10) {
    Body.setPosition(body, { x: nail.x, y: nail.y + ropeLength });
  } else if (distance > ropeLength) {
    Body.setPosition(body, {
      x: nail.x + (dx / distance) * ropeLength,
      y: nail.y + (dy / distance) * ropeLength
    });
  }
  attachRope(item);
  wakeAll();
}

/** Takes an item down from its nail. */
export function unhang(item) {
  if (item.rope) {
    Composite.remove(world, item.rope);
  }
  item.rope = null;
  item.hang = null;
  rebuildBody(item);
}

/** Moves a nail. If it belongs to a cradle, the whole group moves. */
export function moveNail(nail, dx, dy) {
  for (const other of state.nails) {
    if (other === nail || (nail.group && other.group === nail.group)) {
      other.x += dx;
      other.y += dy;
      for (const item of state.items) {
        if (item.hang === other) {
          item.rope.pointA = { x: other.x, y: other.y };
        }
      }
    }
  }
}

/** Removes a nail (or the whole cradle) and releases what was hanging. */
export function removeNail(nail) {
  const removed = state.nails.filter(
    other => other === nail || (nail.group && other.group === nail.group)
  );
  state.items.forEach(item => {
    if (removed.includes(item.hang)) {
      unhang(item);
    }
  });
  state.nails = state.nails.filter(other => !removed.includes(other));
}

const MAX_CRADLE = 10;

/** How many items fit at most in a cradle, given the width. */
function maxCradleThatFits() {
  return Math.max(
    1,
    Math.min(
      MAX_CRADLE,
      Math.floor((SCREEN_W * state.screenCount - ICON_SIZE * 2) / (ICON_SIZE + 1)) + 1
    )
  );
}

/** The nails of one cradle. */
export function cradleNails(nail) {
  return state.nails.filter(other => other.group === nail.group);
}

/**
 * Rows to choose how many items a cradle has: two rows of numbers. `now` returns the current one.
 */
export function cradleCountRows(run, now) {
  return [1, 6]
    .map(from => ({
      row: Array.from({ length: 5 }, (_, i) => from + i)
        .filter(count => count <= maxCradleThatFits())
        .map(count => [count, () => run(count), now ? now() === count : undefined])
    }))
    .filter(menuRow => menuRow.row.length);
}

/** Changes how many items a cradle has. */
export function setCradleSize(nail, count) {
  let row = cradleNails(nail);
  const { group, gap } = nail;
  const isUsed = other => state.items.some(item => item.hang === other);
  while (row.length > count) {
    const first = row[0];
    const last = row[row.length - 1];
    const removed = isUsed(last) && !isUsed(first) ? first : last;
    state.items.forEach(item => {
      if (item.hang === removed) {
        unhang(item);
      }
    });
    state.nails = state.nails.filter(other => other !== removed);
    row = cradleNails({ group });
  }
  while (row.length < count) {
    let last = row[row.length - 1];
    if (last.x + gap > SCREEN_W * state.screenCount - ICON_SIZE) {
      moveNail(last, -gap, 0);
      for (const item of state.items) {
        if (row.includes(item.hang)) {
          Body.translate(item.body, { x: -gap, y: 0 });
        }
      }
    }
    addNail(last.x + gap, last.y, { group, gap, len: last.len, z: last.z });
    row = cradleNails({ group });
  }
  row.forEach((other, index) => {
    other.slot = index;
  });
  wakeAll();
}

/** Creates a Newton's cradle. */
export function addCradle(x, y, width, height, count = 5) {
  const group = state.nextId++;
  const gap = ICON_SIZE + 1;
  const startX = Math.max(
    ICON_SIZE,
    Math.min(
      SCREEN_W * state.screenCount - ICON_SIZE - gap * (count - 1),
      x + width / 2 - (gap * (count - 1)) / 2
    )
  );
  for (let index = 0; index < count; index++) {
    addNail(startX + index * gap, Math.max(14, y), {
      group,
      slot: index,
      gap,
      len: Math.max(ICON_SIZE * 1.5, Math.min(height, FLOOR_Y - y - ICON_SIZE * 1.3))
    });
  }
  showToast(
    count === 1
      ? T('Suelta un icono debajo del clavo y luego empújalo')
      : T('Suelta un icono debajo de cada clavo; luego levanta uno de los lados')
  );
}

/** Can the rope pull? It hangs loose while the item is closer to the nail than its length. */
function isRopeTight(item) {
  const nail = item.hang;
  if (nail.group) {
    return true;
  }
  const tiePoint = Vector.add(item.body.position, item.rope.pointB);
  return Math.hypot(tiePoint.x - nail.x, tiePoint.y - nail.y) >= nail.len;
}

/** Updates the ropes. A rope pulls but does not push, so it does nothing while it is loose. */
export function updateRopes() {
  for (const item of state.items) {
    if (!item.rope) {
      continue;
    }
    const { isSleeping, constraintImpulse } = item.body;
    item.rope.stiffness = isSleeping || !isRopeTight(item) ? 0 : 0.9;
    // While it sleeps, no pull can wake it
    if (isSleeping) {
      Object.assign(constraintImpulse, { x: 0, y: 0, angle: 0 });
    }
  }
}

/** Elastic collision of Newton's cradle: with equal masses, two neighbours swap their speeds. */
export function updateCradles() {
  for (const firstNail of state.nails) {
    if (firstNail.group && firstNail.slot === 0) {
      const row = state.nails
        .filter(nail => nail.group === firstNail.group)
        .map(nail => state.items.find(item => item.hang === nail));
      for (let pass = 0; pass < row.length; pass++) {
        for (let index = 0; index + 1 < row.length; index++) {
          const left = row[index]?.body;
          const right = row[index + 1]?.body;
          if (!left || !right) {
            continue;
          }
          const gap = right.position.x - left.position.x - firstNail.gap;
          const leftVelocity = { ...left.velocity };
          const rightVelocity = { ...right.velocity };
          if (gap > 0.4 || leftVelocity.x - rightVelocity.x < 0.02) {
            continue;
          }
          const heldBody = state.drag?.item?.body;
          if (left.isSleeping) {
            Sleeping.set(left, false);
          }
          if (right.isSleeping) {
            Sleeping.set(right, false);
          }
          if (left !== heldBody) {
            Body.setVelocity(
              left,
              right === heldBody ? rightVelocity : Vector.mult(rightVelocity, 0.998)
            );
          }
          if (right !== heldBody) {
            Body.setVelocity(
              right,
              left === heldBody ? leftVelocity : Vector.mult(leftVelocity, 0.998)
            );
          }
        }
      }
    }
  }
}
