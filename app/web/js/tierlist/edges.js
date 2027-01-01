/**
 * Edges of the tier list: docking to the sides of the screen, resizing and grips.
 */
import { state } from '../core/state.js';
import {
  FLOOR_Y,
  ICON_SIZE,
  MAX_DEPTH,
  SCREEN_W,
  SOLID_BIT,
  layerMask
} from '../core/constants.js';
import { removeSupport } from '../physics/supports.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { bin, buildBin } from '../physics/bin.js';
import { makeBody } from '../physics/bodies.js';
import { buildShelf } from '../physics/shelves.js';
import { Body, Composite, world } from '../physics/engine.js';
import { BOARD_FOOT, TAG_W, TILE_GAP, setTagWidth, tagWidth } from './names.js';
import {
  collidesAtDepth,
  isFolded,
  placeBoardBody,
  targetOpenness,
  visibleRect
} from './folding.js';
import { isInHand, layoutBoard } from './board.js';

/** Which side wall the tier list acts as: 'left', 'right' or null. */
export function dockedSide(item) {
  const rect = item.rect;
  return !item.board || rect.h < FLOOR_Y - 2 || rect.w > SCREEN_W * 0.35
    ? null
    : rect.x <= 1
      ? 'left'
      : rect.x + rect.w >= SCREEN_W * state.screenCount - 1
        ? 'right'
        : null;
}

/** Left and right limits of the space left free by the tier lists docked to a side. */
export function freeEdges(depth) {
  let left = 0;
  let right = SCREEN_W * state.screenCount;
  for (const board of state.items) {
    const side = dockedSide(board);
    if (!side || (depth && !collidesAtDepth(board, depth))) {
      continue;
    }
    const visible = visibleRect(board, board.over ? 0 : undefined);
    if (side === 'left') {
      left = Math.max(left, visible.x + visible.w);
    } else {
      right = Math.min(right, visible.x);
    }
  }
  return [left, right];
}

/** Changes the size or position of a tier list without leaving the screen. */
export function setBoardRect(item, rect) {
  const width = Math.min(rect.w, SCREEN_W * state.screenCount);
  const height = Math.min(rect.h, FLOOR_Y);
  item.rect = {
    w: width,
    h: height,
    x: Math.max(0, Math.min(SCREEN_W * state.screenCount - width, rect.x)),
    y: Math.max(0, Math.min(FLOOR_Y - height, rect.y))
  };
  if (!item.body) {
    return;
  }
  Composite.remove(world, item.body);
  item.body = makeBody(item, item.rect.x + width / 2, item.rect.y + height / 2);
  Body.setStatic(item.body, true);
  Object.assign(item.body.collisionFilter, { group: 0, category: SOLID_BIT, mask: 0 });
  Composite.add(world, item.body);
  item.out ??= targetOpenness(item);
  if (isFolded(item)) {
    placeBoardBody(item);
  }
  requestPaint();
}

/** Grows the tier list just enough to fit what it has. */
export function growToFit(item) {
  for (let i = 0; i < 60 && !layoutBoard(item).fits; i++) {
    const rect = item.rect;
    setBoardRect(
      item,
      rect.h < FLOOR_Y
        ? { ...rect, h: rect.h + ICON_SIZE / 2 }
        : {
            ...rect,
            w: rect.w + ICON_SIZE / 2,
            x: rect.x > SCREEN_W / 2 ? rect.x - ICON_SIZE / 2 : rect.x
          }
    );
  }
}

/** Updates which tier lists act as walls and moves back whatever ended up outside. */
export function updateDocks() {
  let all = 0;
  for (let depth = 1; depth <= MAX_DEPTH; depth++) {
    all |= layerMask(depth);
  }
  let bars = 0;
  for (const board of state.items) {
    if (board.board) {
      const side = dockedSide(board);
      if (side) {
        bars++;
      }
      Object.assign(board.body.collisionFilter, {
        group: 0,
        category: SOLID_BIT,
        mask: !state.physicsOn || !side ? 0 : board.deep ? layerMask(board.deep) : all
      });
    }
  }
  wakeAll();
  if (!bars || !state.physicsOn) {
    return;
  }
  for (const shelf of state.shelves) {
    // Moves the shelf along with whatever is on it
    const [left, right] = freeEdges(shelf.z);
    const newX = Math.max(left + 8, Math.min(right - shelf.w - 8, shelf.x));
    const shift = newX - shelf.x;
    if (!shift) {
      continue;
    }
    state.items.forEach(entry => {
      if (
        !entry.kind &&
        !entry.hang &&
        shelf.x - 4 < entry.body.position.x &&
        entry.body.position.x < shelf.x + shelf.w + 4 &&
        entry.body.bounds.max.y > shelf.y - 6 &&
        entry.body.bounds.min.y < shelf.y + shelf.h &&
        entry.z === shelf.z
      ) {
        Body.translate(entry.body, { x: shift, y: 0 });
      }
    });
    shelf.x = newX;
    buildShelf(shelf);
  }
  for (const item of state.items) {
    if (!item.board && !item.hang && !isInHand(item)) {
      const [left, right] = freeEdges(item.z);
      const margin = item.size / 2 + 1;
      const x = Math.max(left + margin, Math.min(right - margin, item.body.position.x));
      if (x !== item.body.position.x) {
        removeSupport(item);
        Body.setPosition(item.body, { x, y: item.body.position.y });
      }
    }
  }
  const [left, right] = freeEdges(bin.z);
  const x = Math.max(left + 4, Math.min(right - bin.w - 4, bin.x));
  if (x !== bin.x) {
    bin.x = x;
    buildBin();
  }
}

/** Rectangle of a tier list docked to a side of the screen. */
export function sideBarRect(side, width = TAG_W + ICON_SIZE + TILE_GAP * 3) {
  return {
    x: side === 'left' ? 0 : SCREEN_W * state.screenCount - width,
    y: 0,
    w: width,
    h: FLOOR_Y
  };
}

/**
 * Which edge is grabbed at that point: n, s, e, w, their combinations, or 'tag' for the line of the
 * name column. Empty if none.
 */
export function gripAt(item, point, touch) {
  if (isFolded(item)) {
    return '';
  }
  const rect = item.rect;
  const margin = (touch ? 20 : 9) / state.viewScale;
  const x = point.x - rect.x;
  const y = point.y - rect.y;
  if (x < 0 || y < 0 || x > rect.w || y > rect.h) {
    return '';
  }
  const isNear = (value, max) => value < Math.min(margin, max / 4);
  const left = isNear(x, rect.w);
  const right = isNear(rect.w - x, rect.w);
  const top = isNear(y, rect.h);
  const bottom = isNear(rect.h - y, rect.h);
  const side = (top ? 'n' : bottom ? 's' : '') + (left ? 'w' : right ? 'e' : '');
  const distance = x - tagWidth(item);
  return (
    side ||
    (distance > (touch ? -14 : -5) / state.viewScale && distance < 5 && y < rect.h - BOARD_FOOT
      ? 'tag'
      : '')
  );
}

/** Moves or resizes a tier list. It snaps to the edges and is never smaller than its contents. */
export function resizeBoard(action, dx, dy) {
  const start = action.start;
  const grip = action.grip;
  const totalWidth = SCREEN_W * state.screenCount;
  const snap = 12;
  if (grip === 'tag') {
    const startWidth = (action.tag0 ??= tagWidth(action.it));
    const maxTagWidth = Math.min(SCREEN_W * 0.4, totalWidth - (start.w - startWidth));
    action.it.tagSet = true;
    setTagWidth(action.it, Math.round(Math.max(34, Math.min(maxTagWidth, startWidth + dx))));
    return;
  }
  let left = start.x;
  let top = start.y;
  let right = start.x + start.w;
  let bottom = start.y + start.h;
  if (!grip) {
    left += dx;
    top += dy;
    if (Math.abs(left) < snap) {
      left = 0;
    }
    if (Math.abs(totalWidth - left - start.w) < snap) {
      left = totalWidth - start.w;
    }
    if (Math.abs(top) < snap) {
      top = 0;
    }
    if (Math.abs(FLOOR_Y - top - start.h) < snap) {
      top = FLOOR_Y - start.h;
    }
    setBoardRect(action.it, { x: left, y: top, w: start.w, h: start.h });
    return;
  }
  if (grip.includes('w')) {
    left = Math.max(0, left + dx);
  }
  if (grip.includes('e')) {
    right = Math.min(totalWidth, right + dx);
  }
  if (grip.includes('n')) {
    top = Math.max(0, top + dy);
  }
  if (grip.includes('s')) {
    bottom = Math.min(FLOOR_Y, bottom + dy);
  }
  if (left < snap) {
    left = 0;
  }
  if (top < snap) {
    top = 0;
  }
  if (totalWidth - right < snap) {
    right = totalWidth;
  }
  if (FLOOR_Y - bottom < snap) {
    bottom = FLOOR_Y;
  }
  const current = action.it.rect;
  const tryRect = (x, y, x2, y2) =>
    layoutBoard(action.it, x2 - x, y2 - y).fits &&
    (setBoardRect(action.it, { x, y, w: x2 - x, h: y2 - y }), true);
  if (
    !tryRect(left, top, right, bottom) &&
    !tryRect(left, current.y, right, current.y + current.h)
  ) {
    tryRect(current.x, top, current.x + current.w, bottom);
  }
}
