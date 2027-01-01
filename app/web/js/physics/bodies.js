/**
 * Bodies: gives each item a physical shape based on its outline, size and weight.
 */
import { state } from '../core/state.js';
import { ICON_SIZE, MID_DEPTH, looseFilter } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { removeSupport } from './supports.js';
import { wakeAll } from './loop.js';
import { attachRope } from './nails.js';
import { releaseItem } from './power.js';
import { SHAPES, traceOutline } from './hitbox.js';
import { Bodies, Body, Composite, Vertices, world } from './engine.js';
import { isForm, makeFormBody } from '../shapes/geometry.js';

// Materials: [name, weight, bounce, air drag].
export const MATERIALS = {
  normal: [T('Normal'), 1, null, 0.005],
  rubber: [T('Goma'), 0.8, 0.86, 0.004],
  heavy: [T('Pesado'), 5, 0.04, 0.002],
  light: [T('Ligero'), 0.25, 0.15, 0.04]
};

// Height of the gacha machine relative to its width.
const GACHA_RATIO = 1.55;

/** Creates the physical body of an item from its type and hitbox. */
export function makeBody(item, x, y, angle = 0) {
  const size = item.size;
  const material = MATERIALS[item.mat] || MATERIALS.normal;
  const options = {
    restitution: material[2] ?? state.bounciness,
    friction: material[4] ?? 0.5,
    frictionStatic: 1,
    frictionAir: material[3],
    density: 0.0012 * material[1],
    sleepThreshold: 45,
    slop: 0.03
  };
  if (isForm(item)) {
    return makeFormBody(item, x, y, angle, options);
  }
  const points = item.kind
    ? null
    : item.shape === 'image'
      ? traceOutline(item)
      : SHAPES[item.shape][2];
  // From the center of the drawing to the center of mass of the hitbox
  item.off = { x: 0, y: 0 };
  let body;
  if (points) {
    const vertices = points.map(point => ({ x: point.x * size, y: point.y * size }));
    item.off = Vertices.centre(vertices);
    body = Bodies.fromVertices(x, y, [vertices], options);
  } else if (item.board) {
    body = Bodies.rectangle(x, y, item.rect.w, item.rect.h, options);
  } else if (item.gacha) {
    body = Bodies.rectangle(x, y, size, size * GACHA_RATIO, {
      ...options,
      inertia: Infinity,
      density: 0.004
    });
  } else if (item.kind === 'box' && item.fk) {
    // Folder shown as an image: only the image collides, not the space for its name
    body = Bodies.rectangle(x, y, size * item.fk[0], size * item.fk[1], options);
  } else {
    body =
      item.shape === 'round'
        ? Bodies.circle(x, y, size / 2, options)
        : Bodies.rectangle(x, y, size, size, { ...options, chamfer: { radius: size * 0.1 } });
  }
  Body.setAngle(body, angle);
  // Its own group ties it to its support plate on the marked surfaces
  body.collisionFilter = { group: item.id, ...looseFilter(item.z) };
  body.item = item;
  return body;
}

/** Creates an item on the desktop, with its physical body. */
export function addItem(props, x, y) {
  const item = {
    id: state.nextId++,
    shape: 'square',
    size: ICON_SIZE,
    turn: 0,
    z: MID_DEPTH,
    mat: 'normal',
    depth: 0.5,
    thrown: false,
    ...props
  };
  item.body = makeBody(item, x, y);
  state.items.push(item);
  Composite.add(world, item.body);
  return item;
}

/** Creates the physical body again, for example after changing the size or the hitbox. */
export function rebuildBody(item) {
  const oldBody = item.body;
  removeSupport(item);
  Composite.remove(world, oldBody);
  item.body = makeBody(
    item,
    oldBody.position.x,
    oldBody.position.y - (item.pin || item.hang || item.held ? 0 : 4),
    oldBody.angle
  );
  Composite.add(world, item.body);
  if (item.pin || item.held) {
    Body.setStatic(item.body, true);
  }
  if (item.hang) {
    attachRope(item);
  }
  wakeAll();
}

/** Removes an item from the desktop and from the physics. It does not delete any file. */
export function removeFromDesktop(item) {
  releaseItem(item);
  item.held = false;
  removeSupport(item);
  if (item.rope) {
    Composite.remove(world, item.rope);
    item.rope = null;
  }
  item.hang = null;
  item.pin = false;
  Composite.remove(world, item.body);
  state.items = state.items.filter(other => other !== item);
}

/** Puts an item back on the desktop at the given point. */
export function addBackToDesktop(item, x, y) {
  item.body = makeBody(item, x, y);
  item.turn = 0;
  item.held = false;
  state.items.push(item);
  Composite.add(world, item.body);
  wakeAll();
}
