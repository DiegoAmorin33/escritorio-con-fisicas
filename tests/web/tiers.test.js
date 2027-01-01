/**
 * Tiers: adding, removing, painting and sorting them without losing the place of any icon.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers.js';

const { PALETTES, addTier, moveToTier, removeTier, tiersOf, usePalette } =
  await import('../../app/web/js/tierlist/tiers.js');

/** A tier list with one icon in each of its five tiers and another one without a tier. */
function createBox(changes = {}) {
  const inside = ['c', 'b', 'a', 's', 'ss'].map((name, rar) => ({ name, rar }));
  return { inside: [...inside, { name: 'loose' }], ...changes };
}

const namesOf = box => tiersOf(box).map(([name]) => name);
const placesOf = box => Object.fromEntries(box.inside.map(({ name, rar }) => [name, rar]));

test('a new tier list has five tiers, and each one has its own copy', () => {
  const first = createBox();
  const second = createBox();
  assert.deepEqual(namesOf(first), ['C', 'B', 'A', 'S', 'SS']);
  tiersOf(first)[0][0] = 'Changed';
  assert.equal(namesOf(second)[0], 'C');
});

test('a tier added at the top moves nobody', () => {
  const box = createBox();
  assert.equal(addTier(box, 5), true);
  assert.deepEqual(namesOf(box), ['C', 'B', 'A', 'S', 'SS', 'SSS']);
  assert.deepEqual(placesOf(box), { c: 0, b: 1, a: 2, s: 3, ss: 4, loose: undefined });
});

test('a tier added at the bottom or in the middle moves up the ones above it', () => {
  const box = createBox();
  addTier(box, 0);
  assert.deepEqual(namesOf(box), ['D', 'C', 'B', 'A', 'S', 'SS']);
  assert.deepEqual(placesOf(box), { c: 1, b: 2, a: 3, s: 4, ss: 5, loose: undefined });
  addTier(box, 3);
  assert.deepEqual(placesOf(box), { c: 1, b: 2, a: 4, s: 5, ss: 6, loose: undefined });
});

test('there are never more than ten tiers nor less than one', () => {
  const box = createBox();
  while (addTier(box, 0));
  assert.equal(tiersOf(box).length, 10);
  for (let i = 0; i < 20; i++) {
    removeTier(box, 0);
  }
  assert.deepEqual(namesOf(box), ['SS']);
});

test('what was in a removed tier is left without one', () => {
  const box = createBox();
  removeTier(box, 2);
  assert.deepEqual(namesOf(box), ['C', 'B', 'S', 'SS']);
  assert.deepEqual(placesOf(box), {
    c: 0,
    b: 1,
    a: undefined,
    s: 2,
    ss: 3,
    loose: undefined
  });
});

test('in a gacha, the odds and the typed prizes follow their tier', () => {
  const box = createBox({
    gacha: true,
    odds: [50, 28, 14, 6, 2],
    papers: [{ name: 'paper', rar: 3 }]
  });
  addTier(box, 5);
  assert.deepEqual(box.odds, [50, 28, 14, 6, 2, 1]);
  addTier(box, 0);
  assert.deepEqual(box.odds, [10, 50, 28, 14, 6, 2, 1]);
  assert.equal(box.papers[0].rar, 4);
  // In a gacha everything has a tier: it goes to the last one
  removeTier(box, 4);
  assert.deepEqual(box.odds, [10, 50, 28, 14, 2, 1]);
  assert.equal(box.papers[0].rar, 0);
});

test('a palette is spread over any number of tiers', () => {
  const box = createBox();
  usePalette(box, PALETTES.Viva);
  assert.deepEqual(
    tiersOf(box).map(([, color]) => color),
    PALETTES.Viva
  );
  removeTier(box, 1);
  removeTier(box, 1);
  usePalette(box, ['#000000', '#ffffff']);
  assert.deepEqual(
    tiersOf(box).map(([, color]) => color),
    ['#000000', '#808080', '#ffffff']
  );
  removeTier(box, 0);
  removeTier(box, 0);
  usePalette(box, PALETTES.Pastel);
  assert.equal(tiersOf(box)[0][1], PALETTES.Pastel.at(-1));
});

test('an icon goes into a tier before another one, or at the end', () => {
  const box = createBox();
  const [c, b] = box.inside;
  const loose = box.inside.at(-1);
  moveToTier(box, loose, 1, b);
  assert.deepEqual(
    box.inside.map(({ name }) => name),
    ['c', 'loose', 'b', 'a', 's', 'ss']
  );
  assert.equal(loose.rar, 1);
  moveToTier(box, c, undefined);
  assert.equal(box.inside.at(-1), c);
  assert.equal(c.rar, undefined);
});
