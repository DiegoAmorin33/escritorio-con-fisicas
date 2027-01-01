/**
 * Depth: replaces two Matter.js functions so that things only collide at the same depth and, on a
 * marked surface, only in the same row.
 */
import { MAX_DEPTH, depthBit } from '../core/constants.js';

/** Makes the engine take depth and rows into account. Called once, from main.js. */
export function setUpDepth() {
  // Each piece of a shape only collides with things at its own depth, and items on a marked surface
  // only collide with those in the same row
  const Collision = Matter.Collision;
  const originalCollides = Collision.collides;
  const Detector = Matter.Detector;
  const originalCanCollide = Detector.canCollide;
  const ALL_DEPTHS = (1 << MAX_DEPTH) - 1;
  const sameDepth = (depth, other) => {
    if (other.fz) {
      return depth === other.fz;
    }
    const filter = other.parent.collisionFilter;
    return !!((filter.category & ALL_DEPTHS ? filter.category : filter.mask) & depthBit(depth));
  };
  Collision.collides = (first, second, pairs) =>
    (first.fz && !sameDepth(first.fz, second)) || (second.fz && !sameDepth(second.fz, first))
      ? null
      : originalCollides(first, second, pairs);
  Detector.canCollide = (first, second) =>
    !(first.row !== undefined && second.row !== undefined && first.row !== second.row) &&
    originalCanCollide(first, second);
}
