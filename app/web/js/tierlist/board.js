/**
 * Board: position and size of each tier row and of the icons in it.
 */
import { state } from '../core/state.js';
import { ICON_SIZE } from '../core/constants.js';
import { bin } from '../physics/bin.js';
import { isInsideRect } from '../input/hit-testing.js';
import { tiersOf } from './tiers.js';
import { BOARD_FOOT, TILE_GAP, tagWidth } from './names.js';
import { isFolded } from './folding.js';

/** Icons of a box that are in the given tier. */
function itemsInTier(item, tier) {
  return item.inside.filter(entry => entry.rar === tier);
}

/** Works out where each icon of the tier list goes and whether everything fits. */
export function layoutBoard(item, width = item.rect.w, height = item.rect.h, extra) {
  const tiers = tiersOf(item);
  const rows = [];
  const tagW = tagWidth(item);
  let needed = BOARD_FOOT;
  let fitsWidth = true;
  for (let tier = tiers.length - 1; tier >= 0; tier--) {
    const list = itemsInTier(item, tier);
    if (extra?.t === tier) {
      const index = extra.before ? list.indexOf(extra.before) : -1;
      list.splice(index < 0 ? list.length : index, 0, extra.it);
    }
    let x = tagW + TILE_GAP;
    let y = TILE_GAP;
    let lineHeight = 0;
    const tiles = [];
    for (const entry of list) {
      if (x + entry.size > width - TILE_GAP + 1 && x > tagW + TILE_GAP) {
        x = tagW + TILE_GAP;
        y += lineHeight + TILE_GAP;
        lineHeight = 0;
      }
      if (x + entry.size > width - TILE_GAP + 1) {
        fitsWidth = false;
      }
      tiles.push({ it: entry, x, y, s: entry.size });
      x += entry.size + TILE_GAP;
      lineHeight = Math.max(lineHeight, entry.size);
    }
    const minHeight = list.length ? y + lineHeight + TILE_GAP + 3 : 30;
    rows.push({ t: tier, min: minHeight, tiles });
    needed += minHeight;
  }
  const spare = Math.max(0, height - needed) / rows.length;
  let y = 0;
  for (const row of rows) {
    row.y = y;
    row.h = row.min + spare;
    for (const tile of row.tiles) {
      tile.x += tile.s / 2;
      tile.y += y + spare / 2 + tile.s / 2;
    }
    y += row.h;
  }
  return {
    rows,
    need: needed,
    fits: fitsWidth && needed <= height + 0.5 && width >= tagW + ICON_SIZE * 0.6
  };
}

/** Is the bin over the tier list at that point? It is, unless the list is closer. */
export function isBinOver(item, point) {
  return isInsideRect(bin, point) && !(item.deep > bin.z) && !item.over;
}

/** What is at that point of the tier list: tier, icon, name column or footer. */
export function boardHitTest(item, point) {
  if (isFolded(item)) {
    return null;
  }
  const x = point.x - item.rect.x;
  const y = point.y - item.rect.y;
  if (x < 0 || x > item.rect.w || y < 0 || y > item.rect.h) {
    return null;
  }
  const row = layoutBoard(item).rows.find(entry => y >= entry.y && y < entry.y + entry.h);
  if (!row) {
    return { t: undefined, foot: true };
  }
  const tile = row.tiles.find(
    entry => Math.abs(x - entry.x) < entry.s / 2 && Math.abs(y - entry.y) < entry.s / 2
  );
  // The icon that would come right after that point
  const next = row.tiles.find(
    entry =>
      y < entry.y - entry.s / 2 - TILE_GAP ||
      (y < entry.y + entry.s / 2 + TILE_GAP / 2 && x < entry.x)
  );
  return {
    t: row.t,
    tag: x < tagWidth(item),
    row,
    it: tile?.it,
    x: tile && item.rect.x + tile.x,
    y: tile && item.rect.y + tile.y,
    before: next?.it
  };
}

/** The tier list under a point. */
export function boardUnderPoint(point) {
  return [...state.items].reverse().find(item => item.board && boardHitTest(item, point));
}

/** Is the item being dragged? */
export function isInHand(item) {
  return (
    !!state.drag &&
    (item === state.drag.item ||
      item === state.drag.plain ||
      !!state.drag.more?.some(companion => companion.it === item))
  );
}

/** The icon being dragged, with its position. */
export function heldItem() {
  const item = state.drag?.item || state.drag?.plain;
  return item && !item.kind && !item.hang && state.press?.moved
    ? { it: item, p: state.drag.item ? state.drag : item.body.position }
    : null;
}

/** For an icon held over the tier list: where it would go and whether it fits. */
export function dropPreview(item) {
  const held = heldItem();
  if (!held || boardUnderPoint(held.p) !== item) {
    return null;
  }
  const spot = boardHitTest(item, held.p);
  const extra = { it: held.it, t: spot.t, before: spot.before };
  return {
    ...extra,
    plan: spot.t === undefined ? null : layoutBoard(item, undefined, undefined, extra)
  };
}
