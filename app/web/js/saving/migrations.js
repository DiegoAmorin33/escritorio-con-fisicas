/**
 * Compatibility: adapts the data saved by earlier versions.
 */
import { FLOOR_Y, ICON_SIZE, SCREEN_H, SCREEN_W } from '../core/constants.js';
import { freeEdges } from '../tierlist/edges.js';
import { DEFAULT_ODDS } from '../tierlist/tiers.js';
import { TAG_W, TILE_GAP } from '../tierlist/names.js';

/** Adapts what was saved by earlier versions. */
export function migrateSave(data) {
  for (const entry of data.items) {
    // Versions with a fixed-width tier list and the same colours for all of them
    if (data.tiers && entry.kind === 'box' && !entry.gacha) {
      entry.tiers ||= data.tiers.map(tier => [...tier]);
    }
    if (entry.board && !entry.rect) {
      const width = TAG_W + (entry.wide || 1) * (ICON_SIZE + TILE_GAP) + TILE_GAP * 2;
      const totalWidth = data.W * data.screens;
      entry.rect = {
        x:
          entry.side === 'left' || (!entry.side && entry.at[0] < totalWidth / 2)
            ? 0
            : totalWidth - width,
        y: 0,
        w: width,
        h: FLOOR_Y
      };
    }
  }
  if (data.v < 3) {
    // There used to be five depths. Now there are ten, and the normal one goes from 3 to 5
    const withInside = list => list.flatMap(entry => [entry, ...(entry.inside || [])]);
    for (const entry of [
      ...withInside(data.items),
      ...withInside(data.trash),
      ...data.shelves,
      ...data.outlines,
      ...data.bases,
      ...data.covers,
      ...data.nails,
      data.bin
    ]) {
      if (!entry.board) {
        entry.z = (entry.z || 3) + 2;
      }
      if (entry.deep) {
        entry.deep = entry.z = entry.deep + 2;
      }
    }
  }
  if (data.v !== 1) {
    return;
  }
  // Version 1 had four tiers. Now there are five and the best one becomes SS
  const raiseTier = entry => {
    if (entry.rar === 3) {
      entry.rar = 4;
    }
  };
  for (const entry of [...data.items, ...data.trash]) {
    raiseTier(entry);
    entry.inside?.forEach(raiseTier);
    entry.papers?.forEach(raiseTier);
    if (entry.odds?.length === 4) {
      entry.odds.splice(3, 0, DEFAULT_ODDS[3]);
    }
  }
}

/** Was it placed in the grid of an old version? */
export function wasInOldGrid(item, all) {
  const center = item.body.position;
  const cell = Math.max(
    ICON_SIZE * 1.65,
    ...all.map(entry => (entry.board ? 0 : entry.size + ICON_SIZE * 0.55))
  );
  const isMultiple = (value, step) => Math.abs(value / step - Math.round(value / step)) * step < 2;
  return (
    [ICON_SIZE * 1.65, cell].some(step => isMultiple(center.y - 50, step)) &&
    [ICON_SIZE * 1.75, Math.max(ICON_SIZE * 1.75, cell)].some(step =>
      isMultiple(center.x - 60 - freeEdges()[0], step)
    )
  );
}

/** If the screen resolution or the taskbar changed, moves what was saved relative to the floor. */
export function fitToScreen(data) {
  const ratio = SCREEN_W / data.W;
  const dy = SCREEN_H - data.H;
  if (ratio === 1 && !dy) {
    return;
  }
  const movePoint = point => ({ x: point.x * ratio, y: point.y + dy });
  const moveY = y => Math.max(0, y + dy);
  for (const entry of data.items) {
    if (entry.kind === 'form') {
      entry.at[0] *= ratio;
      entry.at[1] = SCREEN_H - (data.H - entry.at[1]) * ratio;
      entry.size *= ratio;
    } else {
      entry.at[0] = Math.max(
        ICON_SIZE / 2,
        Math.min(SCREEN_W - ICON_SIZE / 2, entry.at[0] * ratio)
      );
      entry.at[1] = Math.max(entry.size / 2 + 2, entry.at[1] + dy);
      if (entry.home) {
        entry.home = movePoint(entry.home);
      }
      if (entry.rect) {
        const full = entry.rect.h >= data.H - 2;
        entry.rect = {
          w: entry.rect.w >= data.W - 2 ? SCREEN_W : entry.rect.w,
          h: full ? SCREEN_H : entry.rect.h,
          x:
            entry.rect.x + entry.rect.w >= data.W - 1
              ? SCREEN_W - entry.rect.w
              : entry.rect.x * ratio,
          y: full ? 0 : moveY(entry.rect.y)
        };
      }
    }
  }
  // What was drawn is resized as a whole, so that the pieces still fit together
  const scaleY = y => (y <= 1 ? 0 : SCREEN_H - (data.H - y) * ratio);
  for (const water of data.waters || []) {
    water.polys = water.polys.map(rings =>
      rings.map(ring => ring.map(([x, y]) => [x * ratio, scaleY(y)]))
    );
  }
  for (const entry of data.shelves) {
    entry.x = Math.max(0, Math.min(SCREEN_W - Math.min(SCREEN_W, entry.w), entry.x * ratio));
    entry.y = moveY(entry.y);
  }
  for (const entry of [...data.outlines, ...data.bases]) {
    entry.pts = entry.pts.map(movePoint);
  }
  for (const entry of data.covers) {
    entry.polys = entry.polys.map(polygon => polygon.map(movePoint));
  }
  for (const nail of data.nails) {
    nail.x *= ratio;
    nail.y = Math.max(10, nail.y + dy);
  }
  data.bin.x = Math.max(0, Math.min(SCREEN_W - data.bin.w, data.bin.x * ratio));
  data.bin.y = moveY(data.bin.y);
  data.screens = 1;
}
