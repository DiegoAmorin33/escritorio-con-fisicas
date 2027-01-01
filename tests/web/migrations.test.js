/**
 * Desktops saved by earlier versions, or on another screen, still open well.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers.js';

const { fitToScreen, migrateSave } = await import('../../app/web/js/saving/migrations.js');
const { FLOOR_Y, SCREEN_H, SCREEN_W } = await import('../../app/web/js/core/constants.js');

/** A saved desktop with nothing on it, made on a screen as big as this one. */
function createSave(changes = {}) {
  return {
    v: 3,
    W: SCREEN_W,
    H: SCREEN_H,
    screens: 1,
    items: [],
    trash: [],
    shelves: [],
    outlines: [],
    bases: [],
    covers: [],
    nails: [],
    bin: { x: 900, y: 650, w: 100, h: 150, z: 5 },
    ...changes
  };
}

test('a desktop of the current version does not change', () => {
  const save = createSave({ items: [{ at: [100, 200], size: 62, z: 7, rar: 3 }] });
  const copy = structuredClone(save);
  migrateSave(save);
  fitToScreen(save);
  assert.deepEqual(save, copy);
});

test('the five depths of version 2 become ten', () => {
  const save = createSave({
    v: 2,
    items: [
      { at: [0, 0], z: 1, inside: [{ z: 5 }, {}] },
      { at: [0, 0], z: 1, kind: 'box', board: true, rect: {} },
      { at: [0, 0], z: 4, kind: 'box', board: true, rect: {}, deep: 4 }
    ],
    trash: [{ z: 2 }],
    shelves: [{ z: 3 }],
    nails: [{ z: 4 }],
    bin: { z: 3 }
  });
  migrateSave(save);
  const [icon, board, deepBoard] = save.items;
  assert.equal(icon.z, 3);
  assert.deepEqual(
    icon.inside.map(({ z }) => z),
    [7, 5]
  );
  assert.equal(board.z, 1, 'a tier list that collides with everything stays at the back');
  assert.deepEqual([deepBoard.z, deepBoard.deep], [6, 6]);
  assert.deepEqual([save.trash[0].z, save.shelves[0].z, save.nails[0].z, save.bin.z], [4, 5, 6, 5]);
});

test('the best of the four tiers of version 1 is still the best of the five', () => {
  const save = createSave({
    v: 1,
    items: [
      {
        at: [0, 0],
        kind: 'box',
        gacha: true,
        odds: [60, 25, 12, 3],
        papers: [{ rar: 3 }, { rar: 2 }],
        inside: [{ rar: 0 }, { rar: 3 }]
      }
    ],
    trash: [{ rar: 3 }]
  });
  migrateSave(save);
  const [gacha] = save.items;
  assert.deepEqual(gacha.odds, [60, 25, 12, 6, 3]);
  assert.deepEqual(
    [...gacha.papers, ...gacha.inside, ...save.trash].map(({ rar }) => rar),
    [4, 2, 0, 4, 4]
  );
});

test('the old side bars get a size, on their side of the screen', () => {
  const board = { kind: 'box', board: true, at: [900, 300], inside: [] };
  const save = createSave({
    items: [{ ...board }, { ...board, side: 'left' }],
    tiers: [
      ['C', '#111111'],
      ['B', '#222222']
    ]
  });
  migrateSave(save);
  const [right, left] = save.items;
  assert.equal(right.rect.x + right.rect.w, SCREEN_W);
  assert.equal(left.rect.x, 0);
  assert.equal(left.rect.h, FLOOR_Y);
  assert.deepEqual(left.tiers, save.tiers);
  assert.notEqual(left.tiers[0], right.tiers[0], 'each one has its own copy of the tiers');
});

test('on another screen everything keeps its distance to the floor', () => {
  const save = createSave({
    W: SCREEN_W * 2,
    H: SCREEN_H + 200,
    items: [
      { at: [1000, 900], size: 62 },
      { at: [1999, 100], size: 62 },
      { at: [1000, 500], kind: 'form', size: 100 }
    ],
    nails: [{ x: 600, y: 100 }],
    shelves: [{ x: 1800, y: 700, w: 400 }],
    bin: { x: 1900, y: 850, w: 100, h: 150 }
  });
  fitToScreen(save);
  const [icon, corner, form] = save.items;
  assert.deepEqual(icon.at, [500, 700]);
  assert.ok(corner.at[0] <= SCREEN_W - 31 && corner.at[1] >= 31, 'inside the screen');
  assert.deepEqual([form.at, form.size], [[500, 550], 50], 'drawings are resized as a whole');
  assert.deepEqual(save.nails[0], { x: 300, y: 10 });
  assert.deepEqual([save.shelves[0].x, save.shelves[0].y], [600, 500]);
  assert.deepEqual([save.bin.x, save.bin.y], [900, 650]);
});

test('a tier list on a side is still on that side, and a full one is still full', () => {
  const board = { at: [0, 0], size: 84 };
  const width = SCREEN_W + 600;
  const height = SCREEN_H + 100;
  const save = createSave({
    W: width,
    H: height,
    items: [
      { ...board, rect: { x: width - 200, y: 0, w: 200, h: height } },
      { ...board, rect: { x: 0, y: 0, w: width, h: height } }
    ]
  });
  fitToScreen(save);
  assert.deepEqual(save.items[0].rect, { x: SCREEN_W - 200, y: 0, w: 200, h: SCREEN_H });
  assert.deepEqual([save.items[1].rect.w, save.items[1].rect.h], [SCREEN_W, SCREEN_H]);
});
