/**
 * Geometry of the drawn shapes: measuring, rotating, joining, cutting and smoothing polygons.
 */
import './helpers.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bitPieces,
  hollowWalls,
  isInsidePolygons,
  polygonBounds,
  polygonOperation,
  ringArea,
  rotatePoint,
  totalArea
} from '../../app/web/js/shapes/geometry.js';
import { strokePoints } from '../../app/web/js/shapes/editor.js';

/** Corners of a rectangle, clockwise on the screen. */
function rectangle(x, y, width, height) {
  return [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height]
  ];
}

const SQUARE = rectangle(0, 0, 100, 100);
const HOLE = rectangle(40, 40, 20, 20);
const SQUARE_WITH_HOLE = [[SQUARE, HOLE]];

/** Area of the convex pieces {x, y} that the physics engine receives. */
function areaOfPieces(pieces) {
  return pieces.reduce((sum, piece) => sum + Math.abs(ringArea(piece.map(p => [p.x, p.y]))), 0);
}

function assertClose(actual, expected, margin = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= margin, `${actual} is not close to ${expected}`);
}

test('the area of an outline changes sign with the direction it is drawn in', () => {
  assert.equal(ringArea(SQUARE), 10000);
  assert.equal(ringArea([...SQUARE].reverse()), -10000);
});

test('holes are subtracted from the area, whichever way they turn', () => {
  assert.equal(totalArea(SQUARE_WITH_HOLE), 9600);
  assert.equal(totalArea([[SQUARE, [...HOLE].reverse()]]), 9600);
});

test('a point in a hole is outside the shape', () => {
  assert.equal(isInsidePolygons(SQUARE_WITH_HOLE, 10, 10), true);
  assert.equal(isInsidePolygons(SQUARE_WITH_HOLE, 50, 50), false);
  assert.equal(isInsidePolygons(SQUARE_WITH_HOLE, 150, 50), false);
});

test('a point can be inside any of several polygons', () => {
  const two = [[SQUARE], [rectangle(200, 0, 50, 50)]];
  assert.equal(isInsidePolygons(two, 220, 20), true);
  assert.equal(isInsidePolygons(two, 150, 20), false);
});

test('a quarter turn takes the right to the bottom of the screen', () => {
  const turned = rotatePoint({ x: 10, y: 0 }, Math.PI / 2);
  assertClose(turned.x, 0);
  assertClose(turned.y, 10);
});

test('rotating there and back leaves the point where it was', () => {
  const back = rotatePoint(rotatePoint({ x: 7, y: -3 }, 1.2), -1.2);
  assertClose(back.x, 7);
  assertClose(back.y, -3);
});

test('the bounds go around every polygon', () => {
  const bounds = polygonBounds([[SQUARE], [rectangle(200, -20, 50, 50)]]);
  assert.deepEqual(bounds, { x: 0, y: -20, w: 250, h: 120 });
});

test('joining two overlapping squares gives one polygon without the repeated part', () => {
  const joined = polygonOperation('union', [[SQUARE]], [[rectangle(50, 0, 100, 100)]]);
  assert.equal(joined.length, 1);
  assert.equal(totalArea(joined), 15000);
  assert.equal(joined[0][0].length, 4, 'the points on a straight side are removed');
});

test('cutting the middle out of a square leaves a hole', () => {
  const cut = polygonOperation('minus', [[SQUARE]], [[HOLE]]);
  assert.equal(cut[0].length, 2);
  assert.equal(totalArea(cut), 9600);
});

test('leftovers too small to see are removed', () => {
  const sliver = polygonOperation('minus', [[SQUARE]], [[rectangle(0, 0, 99.8, 100)]]);
  assert.deepEqual(sliver, []);
});

test('the convex pieces of a shape cover it all, but not its hole', () => {
  const form = { size: 100 };
  const bit = { polys: SQUARE_WITH_HOLE.map(rings => rings.map(scaleDown)) };
  assertClose(areaOfPieces(bitPieces(form, bit)), 9600, 0.01);
});

/** Shapes store their points relative to their size. */
function scaleDown(ring) {
  return ring.map(([x, y]) => [x / 100, y / 100]);
}

test('the walls of a hollow shape go inwards', () => {
  const walls = hollowWalls([SQUARE], 10);
  assert.equal(walls.length, 4);
  assertClose(areaOfPieces(walls), 100 * 100 - 80 * 80);
  for (const corner of walls.flat()) {
    assert.ok(corner.x >= 0 && corner.x <= 100 && corner.y >= 0 && corner.y <= 100);
  }
});

test('smoothing a shaky line leaves almost a straight one', () => {
  const shaky = Array.from({ length: 50 }, (_, index) => [index * 4, index % 2 ? 1 : -1]);
  const smooth = strokePoints({ draw: 'free', pts: shaky });
  assert.deepEqual(smooth, [shaky[0], shaky[49]]);
});

test('smoothing keeps the shape of a circle with far fewer points', () => {
  const circle = Array.from({ length: 200 }, (_, index) => {
    const angle = (index / 200) * 2 * Math.PI;
    return [Math.cos(angle) * 100, Math.sin(angle) * 100];
  });
  const smooth = strokePoints({ draw: 'free', pts: circle });
  assert.ok(smooth.length < 40, `${smooth.length} points`);
  assertClose(Math.abs(ringArea(smooth)), Math.PI * 100 * 100, 1000);
});

test('the ends that stick out of a closed stroke are trimmed', () => {
  const loop = [...SQUARE, [0, 50], [0, 10], [0, -30]];
  const crossed = [[-30, 5], ...loop.slice(1), [10, -30]];
  const trimmed = strokePoints({ draw: 'free', pts: withPointsBetween(crossed) });
  assert.ok(polygonBounds([[trimmed]]).y > -10, 'the end above the square is gone');
});

/** Adds points along each side, as the mouse would. */
function withPointsBetween(line) {
  return line.flatMap(([x, y], index) => {
    const next = line[index + 1];
    if (!next) {
      return [[x, y]];
    }
    return Array.from({ length: 10 }, (_, step) => [
      x + ((next[0] - x) * step) / 10,
      y + ((next[1] - y) * step) / 10
    ]);
  });
}

test('with Shift, a rectangle becomes a square', () => {
  const stroke = { draw: 'rect', a: { x: 0, y: 0 }, b: { x: 100, y: 40 }, shift: true };
  assert.deepEqual(strokePoints(stroke), SQUARE);
});
