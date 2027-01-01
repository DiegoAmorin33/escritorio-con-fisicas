/**
 * Compressed files: extracts a file and places what comes out.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { ICON_SIZE, SCREEN_W, floorY } from '../core/constants.js';
import { ctx, reducedMotion } from '../core/page.js';
import { T } from '../core/i18n.js';
import { sendToHost } from '../core/host.js';
import { bottomOf } from '../physics/supports.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { bin } from '../physics/bin.js';
import { freezeItem } from '../physics/power.js';
import { plankHeights } from '../physics/shelves.js';
import { Body } from '../physics/engine.js';
import { isForm } from '../shapes/geometry.js';
import { freeEdges } from '../tierlist/edges.js';

// Zip icon -> {t, p}: start time and progress, from 0 to 1, or -1 if not known.
export const activeUnzips = new Map();

// Sheets of paper that fly from the zip to its new box.
export let flyingFiles = [];

/** Is it a compressed file? */
export function isZip(item) {
  return !item.kind && /\.(zip|rar|7z)$/i.test(item.file || item.name);
}

/**
 * Finds a free spot beside an icon, at the same height and without touching anything. If there is
 * none, on the floor.
 */
export function freeSpotBeside(item, size = ICON_SIZE * 1.35) {
  const origin = item.body.position;
  const footY = bottomOf(item);
  const half = size / 2 + 3;
  const shelf =
    !item.hang &&
    state.shelves.find(
      other =>
        other.z === item.z &&
        !other.angle &&
        origin.x > other.x &&
        origin.x < other.x + other.w &&
        plankHeights(other).some(y => Math.abs(y - footY) < 7)
    );
  const groundY = floorY(item.z);
  const [left, right] = freeEdges(item.z);
  const isFree = (x, y) =>
    !state.items.some(
      other =>
        !other.board &&
        !isForm(other) &&
        (!state.physicsOn || other.z === item.z) &&
        other.body.bounds.min.x < x + half &&
        other.body.bounds.max.x > x - half &&
        other.body.bounds.min.y < y + half - 6 &&
        other.body.bounds.max.y > y - half
    ) &&
    !(
      bin.z === item.z &&
      bin.x < x + half &&
      bin.x + bin.w > x - half &&
      bin.y < y + half &&
      bin.y + bin.h > y - half
    ) &&
    !state.shelves.some(
      other =>
        other !== shelf &&
        other.z === item.z &&
        other.x < x + half &&
        other.x + other.w > x - half &&
        other.y < y + half - 4 &&
        other.y + other.h > y - half
    );
  const searchRow = (y, from, to) => {
    for (let distance = 0; distance < SCREEN_W * state.screenCount; distance += 6) {
      for (const side of [1, -1]) {
        const x = origin.x + side * distance;
        if (x - half >= from && x + half <= to && isFree(x, y)) {
          return { x, y, free: true };
        }
      }
    }
  };
  return (
    (shelf
      ? searchRow(footY - size / 2, shelf.x + 8, shelf.x + shelf.w - 8)
      : (!state.physicsOn || Math.abs(footY - groundY) < 8) &&
        searchRow(footY - size / 2, left, right)) ||
    searchRow(groundY - size / 2, left, right) || {
      x: Math.max(left + half, Math.min(right - half, origin.x + ICON_SIZE * 1.7)),
      y: Math.max(ICON_SIZE, origin.y - ICON_SIZE * 0.5)
    }
  );
}

/** Places an icon in the spot that was found and leaves it still. */
export function placeAtSpot(item, spot) {
  if (!spot?.free) {
    return;
  }
  Body.setPosition(item.body, { x: spot.x, y: spot.y });
  freezeItem(item);
}

/** Starts extracting: begins the animation and tells Windows. */
export function startUnzip(item) {
  if (activeUnzips.has(item)) {
    return;
  }
  activeUnzips.set(item, { t: performance.now(), p: 0 });
  runUnzip(item);
  wakeAll();
  requestPaint();
}

/** Finishes extracting: the files fly from the zip to their new box. */
export function finishUnzip(item, box, count) {
  activeUnzips.delete(item);
  item.pop = 1;
  box.pop = 1;
  if (reducedMotion) {
    return requestPaint();
  }
  const now = performance.now();
  const shownCount = Math.max(4, Math.min(12, count));
  for (let i = 0; i < shownCount; i++) {
    flyingFiles.push({
      it: item,
      box,
      t: now + i * 70,
      hue: ['#fff', '#ffe2a8', '#cfe8f2', '#ffd0c4'][i % 4],
      up: ICON_SIZE * (1.3 + ((i * 37) % 10) / 9),
      spin: (i % 2 ? 1 : -1) * (2 + (i % 3))
    });
  }
  showToast(T('“{0}” descomprimido', item.name));
  requestPaint();
}

/** Draws the files that fly out of the zip to its box. */
export function drawFlyingFiles(now) {
  for (const file of flyingFiles) {
    const progress = (now - file.t) / 620;
    if (progress < 0) {
      continue;
    }
    if (progress >= 1 || !state.items.includes(file.box)) {
      file.end = true;
      file.box.pop = Math.max(file.box.pop || 0, 0.5);
      continue;
    }
    const start = file.it.body.position;
    const end = file.box.body.position;
    const size = ICON_SIZE * 0.34 * (progress < 0.2 ? progress * 5 : 1 - (progress - 0.2) * 0.3);
    ctx.save();
    ctx.translate(
      start.x + (end.x - start.x) * progress,
      start.y +
        (end.y - file.box.size * 0.35 - start.y) * progress -
        file.up * 4 * progress * (1 - progress)
    );
    ctx.rotate(file.spin * progress);
    ctx.fillStyle = '#0003';
    ctx.fillRect(-size / 2 + 2, -size * 0.62 + 3, size, size * 1.25);
    ctx.fillStyle = file.hue;
    ctx.fillRect(-size / 2, -size * 0.62, size, size * 1.25);
    ctx.fillStyle = '#5b6b72';
    for (const y of [-0.3, -0.05, 0.2]) {
      ctx.fillRect(-size * 0.3, size * y, size * 0.6, Math.max(1.5, size * 0.08));
    }
    ctx.restore();
  }
  flyingFiles = flyingFiles.filter(file => !file.end);
}

/** Shakes the zip icon while it is being extracted. */
export function applyZipShake(item) {
  const job = activeUnzips.get(item);
  if (!job || reducedMotion) {
    return;
  }
  const elapsed = performance.now() - job.t;
  const strength = Math.min(1, elapsed / 400);
  ctx.translate(Math.sin(elapsed / 31) * 1.6 * strength, 0);
  ctx.rotate(Math.sin(elapsed / 43) * 0.07 * strength);
  const stretch = 1 + Math.sin(elapsed / 110) * 0.045 * strength;
  ctx.scale(stretch, 2 - stretch);
}

/** Draws the progress bar over the lower part of the zip icon. */
export function drawZipProgress(item) {
  const job = activeUnzips.get(item);
  if (!job) {
    return;
  }
  const size = item.size;
  const y = size * 0.36;
  const width = size * 0.8;
  const done = job.p < 0 ? 0.3 : Math.max(0.04, Math.min(1, job.p));
  const x =
    job.p < 0
      ? ((Math.sin((performance.now() - job.t) / 300) + 1) / 2) * (width - width * done)
      : 0;
  ctx.fillStyle = '#0a212be0';
  ctx.beginPath();
  ctx.roundRect(-width / 2 - 2, y - 2, width + 4, 11, 5.5);
  ctx.fill();
  ctx.fillStyle = '#ffc145';
  ctx.beginPath();
  ctx.roundRect(-width / 2 + x, y, width * done, 7, 3.5);
  ctx.fill();
}

/** Asks Windows to extract the file. */
function runUnzip(item) {
  sendToHost({ t: 'descomprimir', file: item.file });
}

// New folder -> {it, n} (the zip it comes from and its number of files) or {at} (where to put it).
export const incomingFolders = new Map();

/** Arrives from Windows: the extraction finished, with or without errors. */
export function onUnzipped(message) {
  const item = state.items.find(item => item.file === message.file && activeUnzips.has(item));
  if (!item) {
    return;
  }
  if (!message.ok) {
    activeUnzips.delete(item);
    showToast(message.error);
    requestPaint();
    return;
  }
  incomingFolders.set(message.dir, { it: item, n: message.n });
  setTimeout(() => {
    if (incomingFolders.delete(message.dir)) {
      activeUnzips.delete(item);
    }
    requestPaint();
  }, 15000);
}
