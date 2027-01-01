/**
 * Draws folders: as a wooden box or as an image, with their name.
 */
import { iconCache } from '../files/icons.js';
import { state } from '../core/state.js';
import { pictureCache } from '../core/images.js';
import { ctx } from '../core/page.js';
import { isSelected } from '../boxes/selection.js';
import { drawIcon } from './icons.js';
import { FOLDER_MODELS, drawnFolderImage } from './folder-models.js';
import { textureColors, texturePattern } from './textures.js';
import { fillDot, fillRoundRect } from './strokes.js';
import { bottomOf } from '../physics/supports.js';
import { rebuildBody } from '../physics/bodies.js';
import { releaseItem } from '../physics/power.js';
import { Body } from '../physics/engine.js';
import { isInHand } from '../tierlist/board.js';

const tintCache = new WeakMap();

/** The same drawing in another color, keeping its lights and shadows. */
export function tintImage(img, color) {
  let versions = tintCache.get(img);
  if (!versions) {
    tintCache.set(img, (versions = new Map()));
  }
  if (versions.has(color)) {
    return versions.get(color);
  }
  if (versions.size > 24) {
    versions.clear();
  }
  const buffer = document.createElement('canvas');
  const pen = buffer.getContext('2d');
  buffer.width = img.width;
  buffer.height = img.height;
  pen.drawImage(img, 0, 0);
  pen.globalCompositeOperation = 'color';
  pen.fillStyle = color;
  pen.fillRect(0, 0, buffer.width, buffer.height);
  pen.globalCompositeOperation = 'destination-in';
  pen.drawImage(img, 0, 0);
  buffer.pic = img.pic;
  versions.set(color, buffer);
  return buffer;
}

/** Image of a folder, tinted if it has its own color. */
export function folderImage(item) {
  const image = untintedFolderImage(item);
  return image && item.dye && !FOLDER_MODELS[item.look] ? tintImage(image, item.dye) : image;
}

/**
 * Image of a folder before tinting: a drawn model, the user's picture or the Windows icon. Null
 * when it is shown as a wooden box.
 */
export function untintedFolderImage(item) {
  if (usesDrawnFolder(item)) {
    return drawnFolderImage(item);
  }
  const cached = item.dir && iconCache.get(item.file);
  return cached?.img && (item.look ? item.look === 'icon' : cached.own) ? cached.img : null;
}

/** Is it drawn with a model or picture of our own instead of the Windows icon? */
function usesDrawnFolder(item) {
  return !!FOLDER_MODELS[item.look] || item.look === 'mine';
}

/** False while the folder's image is still loading. */
function isFolderImageReady(item) {
  return usesDrawnFolder(item)
    ? item.look !== 'mine' || !!pictureCache[item.cover]
    : !item.dir || !!iconCache.get(item.file)?.img;
}

/** Share of the folder's size that its image fills. */
function folderImageScale(img) {
  return img.fold || img.pic ? 1 : 0.8;
}

const visibleAreaCache = new WeakMap();

/** Visible part of the image, without the transparent border: [x, y, width, height] from 0 to 1. */
function visibleArea(img) {
  if (visibleAreaCache.has(img)) {
    return visibleAreaCache.get(img);
  }
  const size = 128;
  const buffer = document.createElement('canvas');
  const pen = buffer.getContext('2d', { willReadFrequently: true });
  buffer.width = buffer.height = size;
  pen.drawImage(img, 0, 0, size, size);
  const pixels = pen.getImageData(0, 0, size, size).data;
  let left = size;
  let top = size;
  let right = -1;
  let bottom = -1;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (pixels[(row * size + col) * 4 + 3] > 60) {
        left = Math.min(left, col);
        right = Math.max(right, col);
        top = Math.min(top, row);
        bottom = Math.max(bottom, row);
      }
    }
  }
  const area =
    right < 0
      ? [0, 0, 1, 1]
      : [left / size, top / size, (right + 1 - left) / size, (bottom + 1 - top) / size];
  visibleAreaCache.set(img, area);
  return area;
}

/**
 * Rebuilds the body when the folder's image changes its shape, keeping its base at the same height.
 * Whatever was resting on top is released.
 */
export function updateFolderBody(item) {
  if (
    item.kind !== 'box' ||
    item.board ||
    item.gacha ||
    !isFolderImageReady(item) ||
    isInHand(item)
  ) {
    return;
  }
  const img = folderImage(item);
  const longest = img && Math.max(img.width, img.height) / folderImageScale(img);
  const area = img && visibleArea(img);
  const ratio = img ? [(area[2] * img.width) / longest, (area[3] * img.height) / longest] : null;
  if (
    ratio
      ? item.fk &&
        Math.abs(ratio[0] - item.fk[0]) < 0.004 &&
        Math.abs(ratio[1] - item.fk[1]) < 0.004
      : !item.fk
  ) {
    return;
  }
  const footY = bottomOf(item);
  const oldBounds = item.body.bounds;
  item.fk = ratio;
  rebuildBody(item);
  if (!item.hang) {
    Body.translate(item.body, { x: 0, y: footY - bottomOf(item) });
  }
  for (const other of state.items) {
    if (
      other.held &&
      Math.abs(other.body.bounds.max.y - oldBounds.min.y) < 8 &&
      other.body.bounds.min.x < oldBounds.max.x &&
      other.body.bounds.max.x > oldBounds.min.x
    ) {
      releaseItem(other);
    }
  }
}

/** Draws a folder as an image. The name goes on top, without taking extra space. */
function drawFolderImage(item, img) {
  const size = item.size;
  const ratio = (size * folderImageScale(img)) / Math.max(img.width, img.height);
  const [cropX, cropY, cropW, cropH] = visibleArea(img);
  const width = img.width * cropW * ratio;
  const height = img.height * cropH * ratio;
  if (isSelected(item)) {
    const margin = size * 0.08;
    ctx.save();
    ctx.fillStyle = '#ffffff73';
    ctx.beginPath();
    ctx.roundRect(
      -width / 2 - margin,
      -height / 2 - margin,
      width + 2 * margin,
      height + 2 * margin,
      size * 0.1
    );
    ctx.fill();
    ctx.restore();
  }
  ctx.drawImage(
    img,
    img.width * cropX,
    img.height * cropY,
    img.width * cropW,
    img.height * cropH,
    -width / 2,
    -height / 2,
    width,
    height
  );
  if (img.fold) {
    // The drawing already has a spot for the name
    const [plateX, plateY, plateMaxW] = img.fold.plate;
    const scale = size / Math.max(...img.fold.size);
    const labelW = Math.min(plateMaxW, 90) * scale;
    ctx.font = `700 ${Math.round(size * 0.15)}px "Nunito Sans",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const plateW = Math.min(labelW, ctx.measureText(item.name).width + size * 0.12);
    fillRoundRect(
      ctx,
      '#fffaf0',
      plateX * scale - plateW / 2,
      plateY * scale - size * 0.1,
      plateW,
      size * 0.2,
      size * 0.05
    );
    ctx.fillStyle = '#1c2b30';
    ctx.fillText(item.name, plateX * scale, plateY * scale + size * 0.008, plateW - size * 0.08);
    return;
  }
  if (!state.showNames) {
    return;
  }
  ctx.font = `700 ${Math.round(size * 0.145)}px "Nunito Sans",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labelW = Math.min(size, ctx.measureText(item.name).width + size * 0.14);
  const y = height / 2 - size * 0.2;
  ctx.fillStyle = '#0a212bd9';
  ctx.beginPath();
  ctx.roundRect(-labelW / 2, y, labelW, size * 0.2, size * 0.1);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(item.name, 0, y + size * 0.105, size * 0.9);
}

/** Draws a folder: its image if it has one, or a wooden box with its contents peeking out. */
export function drawBox(item) {
  const size = item.size;
  const colors = textureColors(item);
  const half = size / 2;
  if (state.movesFiles && item.dir) {
    ctx.strokeStyle = '#ff7a59';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-half - 4, -half - 4, size + 8, size + 8, 8);
    ctx.stroke();
  }
  const face = folderImage(item);
  if (face && item.fk) {
    return drawFolderImage(item, face);
  }
  if (isSelected(item)) {
    ctx.fillStyle = '#ffffff8c';
    ctx.beginPath();
    ctx.roundRect(-half - 5, -half - 5, size + 10, size + 10, 9);
    ctx.fill();
  }
  ctx.fillStyle = '#2a1a0e';
  ctx.fillRect(-half, -half, size, size);
  const peeking = (item.inside.length || !item.peek ? item.inside : item.peek)
    .slice(item.dir ? 0 : -2)
    .slice(0, 2);
  peeking.forEach((entry, i) => {
    ctx.save();
    ctx.translate((i - (peeking.length - 1) / 2) * size * 0.4, -half + size * 0.12);
    ctx.rotate(i ? 0.12 : -0.1);
    drawIcon(ctx, entry, size * 0.4);
    ctx.restore();
  });
  ctx.fillStyle = texturePattern(item);
  ctx.fillRect(-half, -half + size * 0.24, size, size * 0.76);
  ctx.fillStyle = colors[1];
  ctx.fillRect(-half, -half, size * 0.07, size);
  ctx.fillRect(half - size * 0.07, -half, size * 0.07, size);
  ctx.fillRect(-half, half - size * 0.06, size, size * 0.06);
  ctx.fillStyle = '#0003';
  for (const lineY of [0.5, 0.75]) {
    ctx.fillRect(-half + size * 0.07, -half + size * lineY, size * 0.86, 1.5);
  }
  ctx.fillStyle = colors[2];
  ctx.fillRect(-half, -half + size * 0.24, size, size * 0.05);
  ctx.fillStyle = '#0005';
  for (const x of [-1, 1]) {
    for (const y of [-0.2, 0.06, 0.4]) {
      fillDot(ctx, x * size * 0.465, size * y, size * 0.014);
    }
  }
  ctx.fillStyle = '#f6f1e7';
  ctx.beginPath();
  ctx.roundRect(-size * 0.36, size * 0.02, size * 0.72, size * 0.26, 4);
  ctx.fill();
  ctx.fillStyle = '#1c2b30';
  ctx.font = `700 ${Math.round(size * 0.15)}px "Nunito Sans",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.name, 0, size * 0.155, size * 0.66);
}
