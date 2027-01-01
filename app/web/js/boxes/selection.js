/**
 * Selection of one or more icons, and its effects on the screen.
 */
import { activeUnzips, flyingFiles } from '../files/unzip.js';
import { state } from '../core/state.js';
import { ctx, reducedMotion } from '../core/page.js';
import { T } from '../core/i18n.js';
import { notifySelected } from '../core/host.js';
import { locatePing } from '../search.js';
import { drawIcon } from '../drawing/icons.js';
import { requestPaint } from '../physics/loop.js';

// Icon -> where it is drawn in a tier list while it slides to its place.
export const tilePositions = new WeakMap();

// Selection: one click highlights the icon, as in Windows. A double click opens it with a short
// burst.
export let selected = null;

let selectedAt = 0;

export let openBurst = null;

export const selectedGroup = new Set();

/** Is it selected, alone or in a group? */
export function isSelected(item) {
  return item === selected || selectedGroup.has(item);
}

/** The items of the group that are still on the desktop. */
export function groupItems() {
  return [...selectedGroup].filter(item => state.items.includes(item));
}

/** Text with the count: "1 thing", "3 things". */
export function countLabel(count) {
  return count === 1 ? T('1 cosa') : count + T(' cosas');
}

/** Changes the multiple selection. */
export function setGroup(list) {
  if (list.length === selectedGroup.size && list.every(item => selectedGroup.has(item))) {
    return;
  }
  selectedGroup.clear();
  list.forEach(item => selectedGroup.add(item));
  selectedAt = performance.now();
  requestPaint();
}

export const DOUBLE_CLICK_MS = 500;

const FADE_MS = 150;

const BURST_MS = 380;

/** Selects an icon and highlights it. */
export function selectItem(item) {
  if (selected === item) {
    return;
  }
  selected = item;
  selectedAt = performance.now();
  notifySelected(item);
  requestPaint();
}

/** Short animation when an icon opens. */
export function playOpenBurst(item, x, y) {
  selectItem(item);
  openBurst = { it: item, x, y, t: performance.now() };
  requestPaint();
}

/** Is any animation running? If not, there is no need to keep drawing. */
export function hasAnimations(now) {
  return (
    ((selected || selectedGroup.size) && now - selectedAt < FADE_MS) ||
    openBurst ||
    activeUnzips.size ||
    flyingFiles.length ||
    locatePing
  );
}

/** White frame behind the icon. */
export function drawSelection(pen, item, size) {
  if (!isSelected(item)) {
    return;
  }
  const progress = reducedMotion ? 1 : Math.min(1, (performance.now() - selectedAt) / FADE_MS);
  const eased = 1 - (1 - progress) ** 3;
  const side = size * (0.95 + 0.27 * eased);
  pen.save();
  pen.globalAlpha *= eased;
  pen.beginPath();
  pen.roundRect(-side / 2, -side / 2, side, side, size * 0.16);
  pen.fillStyle = '#ffffff73';
  pen.fill();
  pen.strokeStyle = '#ffffffe6';
  pen.lineWidth = 2;
  pen.stroke();
  pen.restore();
}

/** And a light veil on top. */
export function drawSelectionShine(pen, item, size) {
  if (!isSelected(item)) {
    return;
  }
  pen.save();
  pen.globalAlpha *= 0.22;
  pen.fillStyle = '#fff';
  pen.beginPath();
  pen.roundRect(-size / 2, -size / 2, size, size, size * 0.16);
  pen.fill();
  pen.restore();
}

/** On opening, the icon grows and fades away. */
export function drawOpenBurst(now) {
  const { it: item, x, y, t: start } = openBurst;
  const progress = (now - start) / (reducedMotion ? 1 : BURST_MS);
  if (progress >= 1) {
    openBurst = null;
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.75 * (1 - progress);
  drawIcon(ctx, item, item.size * (1 + 1.1 * (1 - (1 - progress) ** 3)));
  ctx.restore();
}
