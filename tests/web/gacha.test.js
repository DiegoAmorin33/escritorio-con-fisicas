/**
 * Gacha machine: which prize comes out and how often.
 */
import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import './helpers.js';

const { drawPrize, gachaPool } = await import('../../app/web/js/gacha/draw-prize.js');

const realRandom = Math.random;
afterEach(() => {
  Math.random = realRandom;
});

/** Makes Math.random return the given numbers, one after another. */
function fixRandom(...values) {
  Math.random = () => values.shift();
}

/** Makes Math.random always give the same long sequence (a linear congruential generator). */
function seedRandom(seed) {
  let value = seed;
  Math.random = () => {
    value = (value * 1664525 + 1013904223) % 2 ** 32;
    return value / 2 ** 32;
  };
}

/** A machine with as many prizes in each tier as `counts` says, from the last tier to the best. */
function createMachine(odds, counts) {
  const inside = counts.flatMap((count, tier) =>
    Array.from({ length: count }, (_, index) => ({ name: `${tier}-${index}`, rar: tier }))
  );
  return { gacha: true, odds, inside, papers: [] };
}

/** Plays many times and returns the share of each tier. */
function measureOdds(machine, draws = 20000) {
  seedRandom(1);
  const counts = machine.odds.map(() => 0);
  for (let i = 0; i < draws; i++) {
    counts[drawPrize(machine).rar]++;
  }
  return counts.map(count => count / draws);
}

function assertClose(actual, expected) {
  actual.forEach((share, tier) => {
    assert.ok(
      Math.abs(share - expected[tier]) < 0.015,
      `tier ${tier}: ${share} instead of ${expected[tier]}`
    );
  });
}

test('the first number chooses the tier and the second the prize', () => {
  const machine = createMachine([50, 28, 14, 6, 2], [2, 2, 2, 2, 2]);
  const draw = (...numbers) => {
    fixRandom(...numbers);
    return drawPrize(machine).name;
  };
  assert.equal(draw(0, 0), '0-0');
  assert.equal(draw(0.499, 0.99), '0-1');
  assert.equal(draw(0.5, 0), '1-0');
  assert.equal(draw(0.78, 0.5), '2-1');
  assert.equal(draw(0.979, 0), '3-0');
  assert.equal(draw(0.999, 0.999), '4-1');
});

test('each tier comes out as often as its odds say', () => {
  assertClose(
    measureOdds(createMachine([50, 28, 14, 6, 2], [3, 1, 1, 1, 1])),
    [0.5, 0.28, 0.14, 0.06, 0.02]
  );
});

test('the odds of an empty tier are shared among the others', () => {
  assertClose(measureOdds(createMachine([50, 28, 14, 6, 2], [1, 0, 1, 0, 1])), [
    50 / 66,
    0,
    14 / 66,
    0,
    2 / 66
  ]);
});

test('a tier with no chance never comes out', () => {
  const shares = measureOdds(createMachine([0, 30, 0, 10, 0], [1, 1, 1, 1, 1]));
  assertClose(shares, [0, 0.75, 0, 0.25, 0]);
  assert.equal(shares[0] + shares[2] + shares[4], 0);
});

test('nothing comes out of an empty machine, or if every chance is zero', () => {
  assert.equal(drawPrize(createMachine([50, 28, 14, 6, 2], [0, 0, 0, 0, 0])), null);
  assert.equal(drawPrize(createMachine([0, 0, 0, 0, 0], [1, 1, 1, 1, 1])), null);
});

test('typed prizes also play, and what has no valid tier goes to the nearest one', () => {
  const machine = createMachine([50, 28, 14, 6, 2], [0, 0, 0, 0, 0]);
  machine.inside.push({ name: 'no tier' }, { name: 'too high', rar: 9 });
  machine.papers.push({ name: 'paper', rar: 2 });
  assert.deepEqual(
    gachaPool(machine).map(({ name, rar }) => [name, rar]),
    [
      ['no tier', 0],
      ['too high', 4],
      ['paper', 2]
    ]
  );
});
