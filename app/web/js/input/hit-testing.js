/**
 * Mouse position: where it is and which object is under it.
 */
import { state } from '../core/state.js';
import { ICON_SIZE } from '../core/constants.js';
import { canvas } from '../core/page.js';
import { Vertices } from '../physics/engine.js';
import { creating } from '../shapes/editor.js';
import { isForm, isOverForm } from '../shapes/geometry.js';
import { visibleRect } from '../tierlist/folding.js';

/** The nail under a point. */
export function nailAt(point) {
  return [...state.nails]
    .reverse()
    .find(nail => Math.hypot(point.x - nail.x, point.y - nail.y) < 14);
}

/** Turns the mouse position into desktop coordinates. */
export function pointerPosition(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) / state.viewScale,
    y: (event.clientY - bounds.top) / state.viewScale
  };
}

/** Is the point inside the rectangle? */
export function isInsideRect(rect, point) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.w &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.h
  );
}

/** Order to know what is closest when clicking. */
function frontOrder(item) {
  return item.over ? 99 : item.z;
}

/** Shapes are background: everything else is picked first. Pinned ones come last. */
function backgroundOrder(item) {
  return isForm(item) ? (item.pin && !creating ? 2 : 1) : 0;
}

/** Which item is at that point. If there are several, the closest one. */
export function itemAt(point) {
  return [...state.items]
    .reverse()
    .sort(
      (first, second) =>
        (backgroundOrder(first) > 1) - (backgroundOrder(second) > 1) ||
        frontOrder(second) - frontOrder(first) ||
        backgroundOrder(first) - backgroundOrder(second) ||
        !!first.board - !!second.board ||
        (second.plateY || 0) - (first.plateY || 0)
    )
    .find(item =>
      item.board
        ? isInsideRect(visibleRect(item), point)
        : isForm(item)
          ? isOverForm(item, point)
          : Vertices.contains(item.body.vertices, point) ||
            Math.hypot(point.x - item.body.position.x, point.y - item.body.position.y) <
              item.size * 0.5
    );
}

/** The shelf under a point. */
export function shelfAt(point) {
  return state.shelves.find(
    shelf =>
      shelf.bodies.some(body => Vertices.contains(body.vertices, point)) ||
      (shelf.h > ICON_SIZE * 1.9 &&
        isInsideRect(shelf, point) &&
        (point.x < shelf.x + 14 || point.x > shelf.x + shelf.w - 14))
  );
}
