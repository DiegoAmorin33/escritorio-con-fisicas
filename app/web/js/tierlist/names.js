/**
 * Tier names: width of their column and size of their text.
 */
import { state } from '../core/state.js';
import { ICON_SIZE } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { requestPaint } from '../physics/loop.js';
import { growToFit, setBoardRect, updateDocks } from './edges.js';
import { tiersOf } from './tiers.js';
import { boardSide } from './folding.js';
import { layoutBoard } from './board.js';

// Minimum width of the tier name column.
export const TAG_W = ICON_SIZE * 0.62;

export const BOARD_FOOT = 26;

export const TILE_GAP = 6;

/** Width of the tier name column. */
export function tagWidth(item) {
  return item.tag || TAG_W;
}

// Pen used only to measure text.
const measurePen = document.createElement('canvas').getContext('2d');

const wrapCache = new Map();

const MIN_TAG_FONT = 13;

/** Splits a text into lines. Returns the lines and whether any word had to be broken. */
function wrapText(name, maxWidth, size) {
  const key = `${size}|${Math.round(maxWidth)}|${name}`;
  if (wrapCache.has(key)) {
    return wrapCache.get(key);
  }
  if (wrapCache.size > 600) {
    wrapCache.clear();
  }
  measurePen.font = `700 ${size}px "Nunito Sans",sans-serif`;
  const widthOf = text => measurePen.measureText(text).width;
  const lines = [];
  let line = '';
  let broken = false;
  for (let word of name.trim().split(/\s+/)) {
    if (line && widthOf(line + ' ' + word) <= maxWidth) {
      line += ' ' + word;
      continue;
    }
    if (line) {
      lines.push(line);
    }
    while (widthOf(word) > maxWidth && word.length > 1) {
      broken = true;
      let cut = word.length - 1;
      while (cut > 1 && widthOf(word.slice(0, cut) + '-') > maxWidth) {
        cut--;
      }
      lines.push(word.slice(0, cut) + (cut > 1 ? '-' : ''));
      word = word.slice(cut);
    }
    line = word;
  }
  if (line) {
    lines.push(line);
  }
  const result = { lines, broken };
  wrapCache.set(key, result);
  return result;
}

/**
 * Finds the largest font size at which the whole name fits. At the minimum size, it cuts the lines
 * that do not fit.
 */
export function fitTagText(name, maxWidth, maxHeight) {
  for (let size = Math.round(ICON_SIZE * 0.36); size >= MIN_TAG_FONT; size--) {
    const wrapped = wrapText(name, maxWidth, size);
    if (!wrapped.broken && wrapped.lines.length * size * 1.12 <= maxHeight) {
      return { ...wrapped, size, whole: true };
    }
  }
  const wrapped = wrapText(name, maxWidth, MIN_TAG_FONT);
  const maxLines = Math.max(1, Math.floor(maxHeight / (MIN_TAG_FONT * 1.12)));
  const lines = wrapped.lines.slice(0, maxLines);
  if (wrapped.lines.length > maxLines) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/.{1,2}$/, '') + '…';
  }
  return { lines, size: MIN_TAG_FONT, whole: false };
}

/** Changes the width of the name column. */
export function setTagWidth(item, width) {
  const rect = item.rect;
  const change = width - tagWidth(item);
  if (!change) {
    return;
  }
  item.tag = width;
  setBoardRect(item, {
    ...rect,
    w: rect.w + change,
    x: boardSide(item) > 0 ? rect.x - change : rect.x
  });
  growToFit(item);
  requestPaint();
}

/** Adjusts the width of the name column by itself, unless it was set by hand. */
export function autoTagWidth(item) {
  if (!item.board || !item.rect || item.tagSet) {
    return;
  }
  const current = tagWidth(item);
  const tiers = tiersOf(item);
  let best = TAG_W;
  for (let width = TAG_W; width <= ICON_SIZE * 2.7; width += 5) {
    best = item.tag = width;
    if (
      layoutBoard(item, item.rect.w + width - current, item.rect.h).rows.every(
        row => fitTagText(tiers[row.t][0], width - 8, row.h - 9).whole
      )
    ) {
      break;
    }
  }
  item.tag = current;
  if (best !== current) {
    setTagWidth(item, best);
    updateDocks();
  }
}

/** "Width of the names" submenu. */
export function tagWidthMenu(item) {
  return {
    sub: T('Ancho de los nombres'),
    icon: 'names',
    val: item.tagSet ? T('A mano') : T('Automático'),
    rows: () => [
      [
        T('Automático'),
        () => {
          item.tagSet = undefined;
          autoTagWidth(item);
        },
        !item.tagSet
      ],
      ...[
        [T('Estrecho'), TAG_W],
        [T('Mediano'), ICON_SIZE * 1.4],
        [T('Ancho'), ICON_SIZE * 2.2],
        [T('Muy ancho'), ICON_SIZE * 3.2]
      ].map(([name, width]) => [
        name,
        () => {
          item.tagSet = true;
          setTagWidth(item, Math.round(width));
          updateDocks();
        }
      ]),
      { cap: T('También puedes arrastrar la línea que separa el color de los iconos') }
    ]
  };
}

/** Measures the names again once the font has loaded. Called once, from main.js. */
export function setUpNames() {
  document.fonts
    ?.load('700 16px "Nunito Sans"')
    .catch(() => {})
    .then(() => {
      wrapCache.clear();
      for (const box of state.items) {
        if (box.board) {
          autoTagWidth(box);
        }
      }
      requestPaint();
    });
}
