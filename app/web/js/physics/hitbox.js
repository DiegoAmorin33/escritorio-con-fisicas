/**
 * Hitbox: works out the real outline of an icon from its transparent pixels.
 */
import { T } from '../core/i18n.js';
import { drawIcon } from '../drawing/icons.js';
import { Vertices } from './engine.js';

// The shape is only the hitbox: the drawing of the icon is never cropped or changed.

/** Regular polygon with the given number of sides. */
function regularPolygon(sides) {
  return Array.from({ length: sides }, (_, i) => {
    const angle = Math.PI / 2 + Math.PI / sides + (i * 2 * Math.PI) / sides;
    return { x: Math.cos(angle) * 0.54, y: Math.sin(angle) * 0.54 };
  });
}

// Hitboxes an icon can have: [name, sides, points].
export const SHAPES = {
  square: [T('Cuadrado'), 4],
  round: [T('Círculo'), 0],
  triangle: [
    T('Triángulo'),
    3,
    [
      { x: 0, y: -0.55 },
      { x: 0.58, y: 0.5 },
      { x: -0.58, y: 0.5 }
    ]
  ],
  pentagon: [T('Pentágono'), 5, regularPolygon(5)],
  hexagon: [T('Hexágono'), 6, regularPolygon(6)],
  octagon: [T('Octágono'), 8, regularPolygon(8)],
  image: [T('Según la imagen'), 1]
};

/**
 * Works out the outline of an image: finds the edges of each row of pixels and joins them with
 * their convex hull (Andrew's monotone chain algorithm).
 */
export function traceOutline(item) {
  const size = 96;
  const buffer = document.createElement('canvas');
  const pen = buffer.getContext('2d', { willReadFrequently: true });
  const points = [];
  buffer.width = buffer.height = size;
  pen.translate(size / 2, size / 2);
  drawIcon(pen, item, size - 4);
  const pixels = pen.getImageData(0, 0, size, size).data;
  const isSolid = (col, row) => pixels[(row * size + col) * 4 + 3] > 90;
  for (let row = 0; row < size; row++) {
    let left = 0;
    let right = size - 1;
    while (left < size && !isSolid(left, row)) {
      left++;
    }
    if (left === size) {
      continue;
    }
    while (!isSolid(right, row)) {
      right--;
    }
    for (const col of [left, right + 1]) {
      for (const edgeY of [row, row + 1]) {
        points.push({ x: (col - size / 2) / (size - 4), y: (edgeY - size / 2) / (size - 4) });
      }
    }
  }
  points.sort((left, right) => left.x - right.x || left.y - right.y);
  const turn = (origin, from, to) =>
    (from.x - origin.x) * (to.y - origin.y) - (from.y - origin.y) * (to.x - origin.x);
  const half = list => {
    const chain = [];
    for (const point of list) {
      while (
        chain.length > 1 &&
        turn(chain[chain.length - 2], chain[chain.length - 1], point) <= 0.0012
      ) {
        chain.pop();
      }
      chain.push(point);
    }
    chain.pop();
    return chain;
  };
  const hull = [...half(points), ...half(points.reverse())];
  return hull.length > 2 && Math.abs(Vertices.area(hull, true)) > 0.02 ? hull : null;
}
