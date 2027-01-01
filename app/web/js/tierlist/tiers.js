/**
 * Tiers of a tier list: names, colors and odds.
 */
import { showToast } from '../core/toast.js';
import { mixColors } from '../core/colors.js';
import { T } from '../core/i18n.js';
import { layoutBoard } from './board.js';

// Palettes for tier lists, from the last tier to the first. The gacha colors are separate.
export const PALETTES = {
  Clásica: ['#bfff7f', '#ffff7f', '#ffdf7f', '#ffbf7f', '#ff7f7f'],
  Viva: ['#2f8fff', '#30c95b', '#ffd60a', '#ff9500', '#ff3b4e'],
  Pastel: ['#c6dcff', '#cdeccd', '#fff1b8', '#ffd8be', '#ffc2d1'],
  Atardecer: ['#6a4fb0', '#b6509e', '#f4687a', '#ff9f5a', '#ffd166'],
  Océano: ['#214f92', '#2a7fc4', '#46b7e0', '#8be3f0', '#d5fbff']
};

/** Tiers that a new tier list starts with. */
function defaultTiers() {
  return ['C', 'B', 'A', 'S', 'SS'].map((name, index) => [name, PALETTES.Clásica[index]]);
}

/** Tiers of a box, from the last to the first: [name, color]. Creates them if it has none. */
export function tiersOf(box) {
  return (box.tiers ||= box.gacha ? GACHA_TIERS.map(tier => [...tier]) : defaultTiers());
}

/** Spreads the colors of a palette over the existing tiers. */
export function usePalette(box, colors) {
  const tiers = tiersOf(box);
  tiers.forEach((tier, index) => {
    const position =
      tiers.length < 2 ? colors.length - 1 : (index / (tiers.length - 1)) * (colors.length - 1);
    const from = Math.min(colors.length - 2, Math.floor(position));
    tier[1] = mixColors(colors[from], colors[from + 1], position - from);
  });
}

/** Adds a tier. Returns false if there is no room for it. */
export function addTier(box, index) {
  const tiers = tiersOf(box);
  const isTop = index === tiers.length;
  const name =
    isTop && !tiers.some(other => other[0] === 'SSS')
      ? 'SSS'
      : ['D', 'E', 'F'].find(letter => index === 0 && !tiers.some(other => other[0] === letter)) ||
        T('Nuevo');
  if (tiers.length > 9) {
    showToast(T('Diez niveles es el máximo'));
    return false;
  }
  const color = isTop
    ? mixColors(tiers[index - 1][1], '#c2185b', 0.45)
    : index === 0
      ? mixColors(tiers[0][1], '#5ac8c8', 0.5)
      : mixColors(tiers[index - 1][1], tiers[index][1], 0.5);
  tiers.splice(index, 0, [name, color]);
  box.odds?.splice(index, 0, isTop ? 1 : 10);
  for (const entry of [...box.inside, ...(box.papers || [])]) {
    if (entry.rar >= index) {
      entry.rar++;
    }
  }
  if (box.board && !layoutBoard(box).fits) {
    removeTier(box, index);
    showToast(T('No cabe otro nivel: agranda primero la tier list'));
    return false;
  }
  return true;
}

/** Removes a tier. */
export function removeTier(box, index) {
  const tiers = tiersOf(box);
  if (tiers.length < 2) {
    return;
  }
  tiers.splice(index, 1);
  box.odds?.splice(index, 1);
  for (const entry of [...box.inside, ...(box.papers || [])]) {
    if (entry.rar === index) {
      entry.rar = box.gacha ? 0 : undefined;
    } else if (entry.rar > index) {
      entry.rar--;
    }
  }
}

export const GACHA_TIERS = [
  ['C', '#8ac6d9'],
  ['B', '#5b9dff'],
  ['A', '#b57bf5'],
  ['S', '#ffc145'],
  ['SS', '#ff6f82']
];

// Odds of each tier, as a percentage.
export const DEFAULT_ODDS = [50, 28, 14, 6, 2];

/** Puts something from the box in a tier, before another item if given. */
export function moveToTier(box, item, tier, before) {
  const list = box.inside.includes(item) ? box.inside : box.papers;
  list.splice(list.indexOf(item), 1);
  item.rar = tier;
  const index = before && before !== item ? list.indexOf(before) : -1;
  list.splice(index < 0 ? list.length : index, 0, item);
}
