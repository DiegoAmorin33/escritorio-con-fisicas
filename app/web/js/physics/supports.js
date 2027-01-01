/**
 * Supports: invisible plates that hold items on surfaces marked in perspective, like a table.
 */
import { state } from '../core/state.js';
import { SOLID_BIT, looseFilter } from '../core/constants.js';
import { Composite, world } from './engine.js';
import { staticBox } from './walls.js';
import { isForm } from '../shapes/geometry.js';
import { isInHand } from '../tierlist/board.js';

/** Where a horizontal line cuts a polygon: [left, right], or null. */
function spanAtHeight(polygon, y) {
  const crossings = [];
  polygon.forEach((from, index) => {
    const to = polygon[(index + 1) % polygon.length];
    if (from.y > y !== to.y > y) {
      crossings.push(from.x + ((y - from.y) * (to.x - from.x)) / (to.y - from.y));
    }
  });
  return crossings.length < 2 ? null : [Math.min(...crossings), Math.max(...crossings)];
}

/**
 * Is the point inside the polygon? It counts how many sides a horizontal line crosses: if the
 * number is odd, the point is inside.
 */
export function pointInPolygon(polygon, x, y) {
  let isInside = false;
  polygon.forEach((from, index) => {
    const to = polygon[(index + 1) % polygon.length];
    if (
      from.y > y !== to.y > y &&
      x < from.x + ((y - from.y) * (to.x - from.x)) / (to.y - from.y)
    ) {
      isInside = !isInside;
    }
  });
  return isInside;
}

/** The lowest point of an item. */
export function bottomOf(item) {
  return item.body.bounds.max.y;
}

/** Removes the invisible support of an item. */
export function removeSupport(item) {
  if (!item.plate) {
    return;
  }
  Composite.remove(world, item.plate);
  item.plate = null;
  item.base = null;
  Object.assign(item.body.collisionFilter, looseFilter(item.z));
}

/**
 * Gives each item its own invisible support on the marked surfaces, as wide as the surface at the
 * height where the item rests.
 */
export function updateSupports() {
  for (const item of state.items) {
    if (isInHand(item) || item.body.isStatic || item.hang || isForm(item)) {
      continue;
    }
    const center = item.body.position;
    const footY = bottomOf(item);
    if (item.plate) {
      const [left, right] = item.range;
      if (
        footY > item.plateY + 14 ||
        center.x < left - item.size ||
        center.x > right + item.size ||
        footY < item.plateY - item.size * 3
      ) {
        removeSupport(item);
      }
      continue;
    }
    if (item.body.velocity.y < -0.5) {
      continue;
    }
    for (const base of state.bases) {
      const polygon = base.pts;
      if (base.z !== item.z) {
        continue;
      }
      const ys = polygon.map(point => point.y);
      const top = Math.min(...ys);
      const bottom = Math.max(...ys);
      const y = top + 2 + (bottom - top - 4) * item.depth;
      const range = spanAtHeight(polygon, y);
      if (
        !range ||
        center.x < range[0] ||
        center.x > range[1] ||
        footY > y + 5 ||
        y - footY > 110
      ) {
        continue;
      }
      item.base = base;
      item.range = range;
      item.plateY = y;
      item.plate = staticBox((range[0] + range[1]) / 2, y + 30, range[1] - range[0], 60, {
        collisionFilter: { group: item.id, category: SOLID_BIT, mask: 0 }
      });
      Composite.add(world, item.plate);
      // On the surface, only items in the same row collide
      item.body.collisionFilter.row = Math.min(3, Math.floor(item.depth * 4));
      break;
    }
  }
}
