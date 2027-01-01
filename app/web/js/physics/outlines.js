/**
 * Outlines: solid borders that the user marks by hand on the background.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { MID_DEPTH, solidFilter } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { releaseItemsOn } from './power.js';
import { Composite, world } from './engine.js';
import { staticBox } from './walls.js';

/** Puts a thin wall on each side of the outline. */
export function buildOutline(outline) {
  if (outline.bodies) {
    releaseItemsOn(outline.bodies);
    Composite.remove(world, outline.bodies);
  }
  const thickness = 10;
  outline.bodies = outline.pts.map((from, index) => {
    const to = outline.pts[(index + 1) % outline.pts.length];
    return staticBox(
      (from.x + to.x) / 2,
      (from.y + to.y) / 2,
      Math.hypot(to.x - from.x, to.y - from.y) + thickness,
      thickness,
      { angle: Math.atan2(to.y - from.y, to.x - from.x), collisionFilter: solidFilter(outline.z) }
    );
  });
  Composite.add(world, outline.bodies);
}

/** Turns a hand-marked outline into something solid. */
export function addOutline(pts) {
  const outline = { pts, z: MID_DEPTH };
  buildOutline(outline);
  state.outlines.push(outline);
  showToast(T('Listo: los iconos se apoyan encima, dentro y chocan con los lados'));
}
