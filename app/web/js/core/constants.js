/**
 * Starting sizes and values: measurements, limits and collision filters.
 */

// Width of one screen, in pixels.
export const SCREEN_W = innerWidth;

// Height of the screen, in pixels.
export const SCREEN_H = innerHeight;

// Height at which the floor is.
export const FLOOR_Y = SCREEN_H;

// Normal size of an icon.
export const ICON_SIZE = SCREEN_W < 800 ? 54 : 62;

// Top speed: any faster and things could go through a wall between two steps.
export const MAX_SPEED = 42;

// Depth goes from 1 (the back) to 10 (the closest). Things only collide at the same depth.
export const MAX_DEPTH = 10;

export const MID_DEPTH = 5;

// Physics moves forward in fixed steps of 1/120 of a second.
export const STEP_MS = 1000 / 120;

// Collision category of fixed things: shelves, outlines and supports.
export const SOLID_BIT = 1 << 25;

// Collision category of the walls, the ceiling and the floors.
export const WALL_BIT = 1 << 26;

/** Each depth (1 to 10) uses its own bit to know what it collides with. */
export function depthBit(depth) {
  return 1 << (depth - 1);
}

// Collision mask of a depth: the same bit as its category.
export const layerMask = depthBit;

/** Collision filter for loose things at a given depth. */
export function looseFilter(depth) {
  return {
    category: depthBit(depth),
    mask: SOLID_BIT | WALL_BIT | layerMask(depth),
    row: undefined
  };
}

/** Collision filter for fixed things, such as shelves, at a given depth. */
export function solidFilter(depth) {
  return { category: SOLID_BIT, mask: layerMask(depth) };
}

/** Floor height for each depth: things further back stand a little higher. */
export function floorY(depth) {
  return FLOOR_Y - [0, 14, 28, 36, 42][Math.max(0, MID_DEPTH - depth)];
}

export const DEFAULT_PANEL = { color: '#17414f', op: 88, dim: 25, blur: 0 };
