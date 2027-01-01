/**
 * Walls: the edges of the screens, so that nothing escapes.
 */
import { state } from '../core/state.js';
import {
  MAX_DEPTH,
  MID_DEPTH,
  SCREEN_H,
  SCREEN_W,
  WALL_BIT,
  floorY,
  layerMask,
  solidFilter
} from '../core/constants.js';
import { Bodies, Composite, world } from './engine.js';

/** Fixed rectangle: it does not move, but other things collide with it. */
export function staticBox(x, y, width, height, options = {}) {
  return Bodies.rectangle(x, y, width, height, {
    isStatic: true,
    friction: 0.7,
    collisionFilter: solidFilter(MID_DEPTH),
    ...options
  });
}

/** Walls, ceiling and one floor for each depth. */
export function buildWalls() {
  Composite.remove(world, state.walls);
  const totalWidth = SCREEN_W * state.screenCount;
  const filter = { collisionFilter: { category: WALL_BIT, mask: -1 } };
  state.walls = [
    staticBox(-200, 0, 400, SCREEN_H * 6, filter),
    staticBox(totalWidth + 200, 0, 400, SCREEN_H * 6, filter),
    staticBox(totalWidth / 2, -200, totalWidth + 900, 400, filter)
  ];
  for (let depth = 1; depth <= MAX_DEPTH; depth++) {
    state.walls.push(
      staticBox(totalWidth / 2, floorY(depth) + 200, totalWidth + 900, 400, {
        collisionFilter: { category: WALL_BIT, mask: layerMask(depth) }
      })
    );
  }
  Composite.add(world, state.walls);
}
