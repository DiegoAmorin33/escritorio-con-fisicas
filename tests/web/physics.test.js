/**
 * The desktop without a screen: items that fall, depths, hitboxes, nails, water and undo.
 */
import './helpers.js';
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { state } from '../../app/web/js/core/state.js';
import { FLOOR_Y, ICON_SIZE, floorY } from '../../app/web/js/core/constants.js';
import { MATERIALS, addItem, removeFromDesktop } from '../../app/web/js/physics/bodies.js';
import { setUpDepth } from '../../app/web/js/physics/depth.js';
import { Composite, world } from '../../app/web/js/physics/engine.js';
import { SHAPES } from '../../app/web/js/physics/hitbox.js';
import { stepPhysics } from '../../app/web/js/physics/loop.js';
import { addNail, hangFromNail, setPinned } from '../../app/web/js/physics/nails.js';
import { addShelf } from '../../app/web/js/physics/shelves.js';
import { bottomOf } from '../../app/web/js/physics/supports.js';
import { buildWalls } from '../../app/web/js/physics/walls.js';
import { addWater, setUpWater } from '../../app/web/js/shapes/water.js';
import { setItemDepth } from '../../app/web/js/input/drag.js';
import { applySnapshot, snapshotKey, takeSnapshot } from '../../app/web/js/undo.js';

setUpDepth();
setUpWater();

beforeEach(() => {
  Composite.clear(world);
  Object.assign(state, { items: [], shelves: [], nails: [], waters: [] });
  buildWalls();
});

/** Lets time pass. Physics moves forward 120 steps per second. */
function runSeconds(seconds) {
  for (let step = 0; step < seconds * 120; step++) {
    stepPhysics();
  }
}

function assertClose(actual, expected, margin) {
  assert.ok(Math.abs(actual - expected) <= margin, `${actual} is not close to ${expected}`);
}

for (const shape of Object.keys(SHAPES).filter(name => name !== 'image')) {
  test(`an icon with the hitbox "${shape}" falls to the floor and sleeps`, () => {
    const icon = addItem({ name: shape, shape }, 300, 400);
    runSeconds(5);
    assertClose(bottomOf(icon), FLOOR_Y, 2);
    assert.equal(icon.body.isSleeping, true);
  });
}

test('an icon bounces more if it is made of rubber', () => {
  const heightAfterBounce = mat => {
    const icon = addItem({ name: mat, mat }, 300, 300);
    let hasLanded = false;
    let highest = FLOOR_Y;
    for (let step = 0; step < 360; step++) {
      stepPhysics();
      hasLanded ||= bottomOf(icon) > FLOOR_Y - 3;
      if (hasLanded) {
        highest = Math.min(highest, bottomOf(icon));
      }
    }
    removeFromDesktop(icon);
    return FLOOR_Y - highest;
  };
  const heights = Object.fromEntries(
    Object.keys(MATERIALS).map(mat => [mat, heightAfterBounce(mat)])
  );
  assert.ok(heights.rubber > heights.normal * 2, JSON.stringify(heights));
  assert.ok(heights.heavy < heights.normal, JSON.stringify(heights));
});

test('two icons at the same depth stack, and at different depths they do not touch', () => {
  const below = addItem({ name: 'below' }, 300, FLOOR_Y - ICON_SIZE / 2);
  const above = addItem({ name: 'above' }, 300, 500);
  const behind = addItem({ name: 'behind', z: 3 }, 300, 400);
  runSeconds(4);
  assertClose(bottomOf(above), below.body.bounds.min.y, 2);
  assertClose(bottomOf(behind), floorY(3), 2);
});

test('a shelf holds the icons at its depth and lets the others through', () => {
  const shelf = addShelf(200, 500, 200, 18, 'Metal');
  const held = addItem({ name: 'held' }, 300, 400);
  const other = addItem({ name: 'other', z: 8 }, 300, 400);
  runSeconds(4);
  assertClose(bottomOf(held), shelf.y, 2);
  assertClose(bottomOf(other), FLOOR_Y, 2);
});

test('the depth always stays between 1 and 10', () => {
  const icon = addItem({ name: 'icon' }, 300, 400);
  setItemDepth(icon, 99);
  assert.equal(icon.z, 10);
  setItemDepth(icon, -5);
  assert.equal(icon.z, 1);
});

test('a pinned icon does not fall until it is released', () => {
  const icon = addItem({ name: 'icon' }, 300, 400);
  setPinned(icon, true);
  runSeconds(1);
  assert.equal(icon.body.position.y, 400);
  setPinned(icon, false);
  runSeconds(4);
  assertClose(bottomOf(icon), FLOOR_Y, 2);
});

test('an icon hanging from a nail comes to rest under it, at the length of the rope', () => {
  const icon = addItem({ name: 'icon' }, 350, 250);
  const nail = addNail(300, 200);
  hangFromNail(icon, nail);
  runSeconds(20);
  assertClose(icon.body.position.x, nail.x, 3);
  assertClose(icon.body.bounds.min.y, nail.y + nail.len, 4);
});

test('a longer rope lowers the icon', () => {
  const icon = addItem({ name: 'icon' }, 300, 300);
  const nail = addNail(300, 200);
  hangFromNail(icon, nail);
  runSeconds(5);
  const before = icon.body.position.y;
  nail.len += 50;
  hangFromNail(icon, nail);
  runSeconds(5);
  assertClose(icon.body.position.y, before + 50, 3);
});

test('light things float and heavy ones sink', () => {
  addWater([
    [
      [
        [100, 400],
        [700, 400],
        [700, FLOOR_Y],
        [100, FLOOR_Y]
      ]
    ]
  ]);
  const floating = addItem({ name: 'floating', dens: 1 }, 250, 300);
  const sinking = addItem({ name: 'sinking', dens: 5 }, 550, 300);
  runSeconds(10);
  assertClose(floating.body.position.y, 400, ICON_SIZE);
  assertClose(bottomOf(sinking), FLOOR_Y, 3);
});

test('undo brings back what was removed, moved, pinned or taken down', () => {
  const removed = addItem({ name: 'removed' }, 100, 400);
  const pinned = addItem({ name: 'pinned' }, 300, 400);
  const hanging = addItem({ name: 'hanging' }, 500, 300);
  setPinned(pinned, true);
  hangFromNail(hanging, addNail(500, 200));
  addShelf(600, 500, 200, 18, 'Metal');
  const before = takeSnapshot();

  removeFromDesktop(removed);
  setPinned(pinned, false);
  setItemDepth(hanging, 2);
  state.nails = [];
  state.shelves = [];
  assert.notEqual(snapshotKey(takeSnapshot()), snapshotKey(before));

  applySnapshot(before);
  assert.equal(snapshotKey(takeSnapshot()), snapshotKey(before));
  assert.equal(pinned.body.isStatic, true);
  assert.equal(hanging.rope.bodyB, hanging.body);
});
