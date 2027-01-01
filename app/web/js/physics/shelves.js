/**
 * Shelves: platforms where items can rest.
 */
import { state } from '../core/state.js';
import { ICON_SIZE, MID_DEPTH, solidFilter } from '../core/constants.js';
import { releaseItemsOn } from './power.js';
import { Body, Composite, world } from './engine.js';
import { staticBox } from './walls.js';

export const PLANK_H = 18;

/** Height of each plank. A tall shelf has several. */
export function plankHeights(shelf) {
  const count =
    shelf.h < ICON_SIZE * 1.9 ? 1 : 1 + Math.floor((shelf.h - PLANK_H) / (ICON_SIZE * 1.7));
  if (count === 1) {
    return [shelf.y + shelf.h - PLANK_H];
  }
  return Array.from({ length: count }, (_, i) => shelf.y + ((shelf.h - PLANK_H) * i) / (count - 1));
}

/** Creates the physical bodies of a shelf, one per plank. */
export function buildShelf(shelf) {
  if (shelf.bodies) {
    releaseItemsOn(shelf.bodies);
    Composite.remove(world, shelf.bodies);
  }
  shelf.bodies = plankHeights(shelf).map(y =>
    staticBox(shelf.x + shelf.w / 2, y + PLANK_H / 2, shelf.w, PLANK_H, {
      collisionFilter: solidFilter(shelf.z)
    })
  );
  if (shelf.angle) {
    for (const body of shelf.bodies) {
      Body.setAngle(body, shelf.angle);
    }
  }
  Composite.add(world, shelf.bodies);
}

/** Adds a new shelf. */
export function addShelf(x, y, width, height, tex) {
  const shelf = { x, y, w: width, h: height, tex, angle: 0, z: MID_DEPTH };
  state.shelves.push(shelf);
  buildShelf(shelf);
  return shelf;
}
