/**
 * Bin: its styles, its walls and how it knows that something went in.
 */
import { state } from '../core/state.js';
import { FLOOR_Y, ICON_SIZE, MID_DEPTH, SCREEN_W, solidFilter } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { wakeAll } from './loop.js';
import { Bodies, Composite, world } from './engine.js';
import { staticBox } from './walls.js';
import { buildNet } from './net.js';
import { freeEdges } from '../tierlist/edges.js';

// Fields of the bin that are saved.
export const BIN_FIELDS = ['skin', 'x', 'y', 'w', 'h', 'z', 'c1', 'c2', 'c3', 'win'];

// Bin styles: [name, width, height], measured in icons.
export const BIN_SKINS = {
  steel: [T('Cubo'), 1.75, 1.95],
  goal: [T('Arco de fútbol'), 2.7, 2.9],
  hoop: [T('Aro de básquet'), 2.25, 2.9],
  plain: [T('La de siempre'), 1.8, 1.8]
};

// The bin: its style, depth, position, size, lid and solid parts.
export const bin = {
  skin: 'steel',
  z: MID_DEPTH,
  x: 0,
  y: 0,
  w: ICON_SIZE * 1.75,
  h: ICON_SIZE * 1.95,
  lid: 0,
  parts: []
};

/** Is the bin the metal bucket? */
export function isBucket() {
  return bin.skin === 'steel';
}

/** Side where the bin is: 1 if things are thrown to the right, -1 to the left. */
export function binSide() {
  return bin.x + bin.w / 2 > (SCREEN_W * state.screenCount) / 2 ? 1 : -1;
}

/** X position at a distance from the opening towards the back. */
export function binDepthX(distance) {
  return binSide() > 0 ? bin.x + distance : bin.x + bin.w - distance;
}

// Height of the rim inside the bin's rectangle.
export const RIM_HEIGHT = ICON_SIZE * 1.35;

/** Changes the bin style and moves it so that it fits. */
export function setBinSkin(skin) {
  bin.skin = skin;
  const x = bin.x + bin.w / 2;
  bin.w = ICON_SIZE * BIN_SKINS[skin][1];
  bin.h = ICON_SIZE * BIN_SKINS[skin][2];
  const [left, right] = freeEdges(bin.z);
  bin.x = Math.max(left + 4, Math.min(right - bin.w - 4, x - bin.w / 2));
  bin.y = skin === 'hoop' ? Math.max(30, FLOOR_Y - ICON_SIZE * 5.4) : FLOOR_Y - bin.h;
  state.items.forEach(item => {
    item.scored = 0;
  });
  buildBin();
  wakeAll();
}

/** Creates the solid parts of the bucket, the goal or the hoop. */
export function buildBin() {
  Composite.remove(world, bin.parts);
  const { x, y, w: width, h: height } = bin;
  const post = (postX, postY, radius) =>
    Bodies.circle(postX, postY, radius, { isStatic: true, friction: 0.2, restitution: 0.5 });
  bin.lidBody = null;
  if (isBucket()) {
    bin.parts = [
      staticBox(x + 4, y + height / 2, 8, height),
      staticBox(x + width - 4, y + height / 2, 8, height),
      staticBox(x + width / 2, y + height - 6, width, 12),
      staticBox(x + width / 2, y + 2, width + 6, 10)
    ];
    bin.lidBody = bin.parts[3];
  } else if (bin.skin === 'goal') {
    // Side view: the crossbar is seen end-on and the net goes down diagonally to the back
    const top = { x: binDepthX(10), y: y + 4 };
    const bottom = { x: binDepthX(width - 2), y: y + height };
    const length = Math.hypot(bottom.x - top.x, bottom.y - top.y);
    const offsetX = ((binSide() * height) / length) * 9;
    const offsetY = (-width / length) * 9;
    bin.parts = [
      post(binDepthX(6), y + 6, 7),
      staticBox((top.x + bottom.x) / 2 + offsetX, (top.y + bottom.y) / 2 + offsetY, length, 6, {
        angle: Math.atan2(bottom.y - top.y, bottom.x - top.x),
        restitution: 0.1,
        friction: 0.05
      })
    ];
  } else if (bin.skin === 'hoop') {
    bin.parts = [
      staticBox(binDepthX(width - 5), y + ICON_SIZE * 0.95, 10, ICON_SIZE * 1.9),
      post(binDepthX(5), y + RIM_HEIGHT, 5),
      staticBox(binDepthX(width - ICON_SIZE * 0.24), y + RIM_HEIGHT, ICON_SIZE * 0.32, 8)
    ];
  } else {
    bin.parts = [staticBox(x + width / 2, y + height / 2, width, height)];
  }
  bin.parts.forEach(part => Object.assign(part.collisionFilter, solidFilter(bin.z)));
  Composite.add(world, bin.parts);
  buildNet();
}

/** Is the item inside the bin? Each style checks it in its own way. */
export function isInsideBin(item) {
  const center = item.body.position;
  const reach = (center.x - binDepthX(0)) * binSide();
  // Inside the triangle of the net
  if (bin.skin === 'goal') {
    return (
      reach > item.size * 0.3 &&
      reach / bin.w < (center.y - bin.y) / bin.h &&
      center.y < bin.y + bin.h
    );
  }
  if (bin.skin === 'hoop') {
    return (
      reach > 8 &&
      reach < bin.w - ICON_SIZE * 0.35 &&
      Math.abs(center.y - bin.y - RIM_HEIGHT) < item.size * 0.35 &&
      item.body.velocity.y > 0
    );
  }
  return (
    isBucket() &&
    center.x > bin.x &&
    center.x < bin.x + bin.w &&
    center.y > bin.y - item.size * 0.3 &&
    center.y < bin.y + bin.h
  );
}
