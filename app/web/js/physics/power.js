/**
 * Turns the physics on and off, and holds or releases items.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { FLOOR_Y, SCREEN_W } from '../core/constants.js';
import { byId } from '../core/page.js';
import { T } from '../core/i18n.js';
import { wakeAll } from './loop.js';
import { setTool } from './tools.js';
import { Body, Bounds, Events, Sleeping, engine } from './engine.js';
import { isForm } from '../shapes/geometry.js';
import { closeMenu } from '../menus/menu.js';
import { endDrag } from '../input/drag.js';
import { freeEdges, updateDocks } from '../tierlist/edges.js';

export const PHYSICS_OFF_TEXT = T(
  'Física apagada. Para volver a encenderla: clic derecho > Física'
);

/**
 * Holds an item where it is until it is grabbed, hit hard or loses what was under it. This way,
 * turning the physics on or off moves nothing.
 */
export function freezeItem(item) {
  const body = item.body;
  if (!body || item.board || item.pin || item.hang) {
    return;
  }
  Body.setVelocity(body, { x: 0, y: 0 });
  Body.setAngularVelocity(body, 0);
  item.thrown = false;
  if (!body.isStatic) {
    Body.setStatic(body, true);
  }
  item.held = true;
}

/** Releases a held item and the ones on top of it. */
export function releaseItem(item) {
  if (!item.held || !state.physicsOn) {
    return;
  }
  const body = item.body;
  item.held = false;
  Body.setStatic(body, false);
  Sleeping.set(body, false);
  body.sleepCounter = 0;
  // Whatever was on top of it
  for (const other of state.items) {
    if (
      other.held &&
      other.body.position.y < body.position.y &&
      other.body.bounds.max.y > body.bounds.min.y - 8 &&
      other.body.bounds.min.x < body.bounds.max.x &&
      other.body.bounds.max.x > body.bounds.min.x
    ) {
      releaseItem(other);
    }
  }
}

/** Releases the items resting on some bodies that are about to change. */
export function releaseItemsOn(bodies) {
  for (const item of state.items) {
    if (
      item.held &&
      bodies.some(body =>
        Bounds.overlaps(item.body.bounds, {
          min: { x: body.bounds.min.x - 2, y: body.bounds.min.y - 6 },
          max: { x: body.bounds.max.x + 2, y: body.bounds.max.y + 2 }
        })
      )
    ) {
      releaseItem(item);
    }
  }
}

/** Releases every held item. */
export function releaseAll() {
  return state.items.forEach(releaseItem);
}

/** Turns the physics on or off. Nothing moves from its place. */
export function setPhysics(enabled) {
  const change = enabled !== state.physicsOn;
  closeMenu();
  setTool(null);
  byId('phys').setAttribute('aria-pressed', enabled);
  if (state.drag) {
    endDrag();
  }
  state.physicsOn = enabled;
  if (!change && !enabled) {
    for (const item of state.items) {
      if (!item.held && !item.pin && !item.hang && !item.board && !isForm(item)) {
        // It has just arrived: move it to a free spot
        const others = state.items.filter(
          other => other !== item && !other.board && !isForm(other)
        );
        const isTaken = point =>
          others.some(
            other =>
              Math.abs(other.body.position.x - point.x) < (other.size + item.size) * 0.55 &&
              Math.abs(other.body.position.y - point.y) < (other.size + item.size) * 0.55
          );
        if (isTaken(item.body.position)) {
          const cell = item.size * 1.3;
          find: for (let x = freeEdges()[0] + cell / 2; x < SCREEN_W - cell / 2; x += cell) {
            for (let y = cell / 2; y < FLOOR_Y - cell / 2; y += cell) {
              if (!isTaken({ x, y })) {
                Body.setPosition(item.body, { x, y });
                break find;
              }
            }
          }
        }
      }
    }
  }
  if (change || !enabled) {
    state.items.forEach(freezeItem);
  }
  updateDocks();
  wakeAll();
  if (change) {
    showToast(enabled ? T('Física encendida') : T('Física apagada: todo se queda donde está'));
  }
}

/** A hard hit releases a held item. */
function onCollision(event) {
  for (const pair of event.pairs) {
    for (const [moving, other] of [
      [pair.bodyA.parent, pair.bodyB.parent],
      [pair.bodyB.parent, pair.bodyA.parent]
    ]) {
      if (!moving.isStatic && moving.speed > 5) {
        const item = state.items.find(item => item.held && item.body === other);
        if (item) {
          releaseItem(item);
        }
      }
    }
  }
}

/** Listens for collisions, so that a hard hit releases a held item. Called once, from main.js. */
export function setUpPower() {
  Events.on(engine, 'collisionStart', onCollision);
}
