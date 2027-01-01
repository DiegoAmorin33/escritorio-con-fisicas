/**
 * Draw: chooses a prize according to the chance of each tier.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { T } from '../core/i18n.js';
import { requestPaint } from '../physics/loop.js';
import { capsuleModel, globeModel } from './capsule-machine.js';
import { loadPrizeFont } from './fonts.js';
import { startPrizeShow } from './prize-show.js';
import { isSlotMachine } from './slot-machine.js';
import { tiersOf } from '../tierlist/tiers.js';

/** Everything that can come out of a gacha. */
export function gachaPool(box) {
  const lastTier = tiersOf(box).length - 1;
  return [
    ...(box.inside || []).map(entry => ({
      name: entry.name,
      rar: Math.min(lastTier, entry.rar || 0),
      ref: entry
    })),
    ...(box.papers || [])
  ];
}

/**
 * Draw: first the tier, according to its chance, and then any item of that tier. Empty tiers do not
 * count.
 */
export function drawPrize(box) {
  const groups = tiersOf(box).map((_, tier) => gachaPool(box).filter(entry => entry.rar === tier));
  const odds = groups.map((list, tier) => (list.length ? Math.max(0, box.odds[tier]) : 0));
  let ticket = Math.random() * odds.reduce((sum, value) => sum + value, 0);
  let tier = odds.findIndex(chance => (ticket -= chance) < 0);
  return tier < 0 ? null : groups[tier][Math.floor(Math.random() * groups[tier].length)];
}

/** Plays the machine once. */
export function rollGacha(box) {
  const winner = drawPrize(box);
  if (!winner) {
    showToast(T('La máquina está vacía: añade cosas con clic derecho'));
    return;
  }
  if (box.spin || state.prizeShow) {
    return;
  }
  const tiers = tiersOf(box);
  const isBest = winner.rar === tiers.length - 1;
  const prize = {
    name: winner.name,
    tier: tiers[winner.rar][0],
    color: tiers[winner.rar][1],
    best: isBest,
    sign: isBest ? 4 : winner.rar % 4,
    icon: winner.ref,
    font: box.font
  };
  loadPrizeFont(box.font);
  box.pop = 1;
  if (isSlotMachine(box)) {
    const start = performance.now();
    box.pop = 0;
    const pool = gachaPool(box);
    const randomEntry = () => pool[Math.floor(Math.random() * pool.length)];
    // Each reel goes through random items, and all three stop on the winner
    box.reel = [0, 1, 2].map(() => {
      const strip = Array.from({ length: 32 }, randomEntry);
      strip[1] = winner;
      if (pool.length > 1) {
        for (const position of [0, 2]) {
          while (strip[position] === winner) {
            strip[position] = randomEntry();
          }
        }
      }
      return strip;
    });
    box.spin = { t0: start, end: start + 2150, prize };
    requestPaint();
    return;
  }
  const center = box.body.position;
  const size = box.size;
  const [mouthX, mouthY] = globeModel(box).mouth;
  startPrizeShow({
    prize,
    cap: capsuleModel(box),
    tone: box.dyes?.caps,
    x: center.x + (size * mouthX) / 100,
    y: center.y + (size * mouthY) / 100 - size * 0.08,
    r: size * 0.11
  });
}
