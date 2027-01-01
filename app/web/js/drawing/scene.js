/**
 * Draws everything on the desktop in depth order.
 */
import { applyZipShake, drawFlyingFiles, drawZipProgress, flyingFiles } from '../files/unzip.js';
import { state } from '../core/state.js';
import { FLOOR_Y, MAX_DEPTH, MID_DEPTH, SCREEN_W } from '../core/constants.js';
import { canvas, ctx } from '../core/page.js';
import { T } from '../core/i18n.js';
import { drawLocatePing, locatePing } from '../search.js';
import {
  countLabel,
  drawOpenBurst,
  drawSelection,
  drawSelectionShine,
  openBurst,
  selected
} from '../boxes/selection.js';
import { drawBox, folderImage } from './boxes.js';
import { drawBinBack, drawBinFront } from './bin.js';
import { drawShelf } from './shelves.js';
import { backgroundCanvas, isSeeThrough } from './background.js';
import { drawIcon } from './icons.js';
import { drawMarks, drawNail } from './marks.js';
import { drawLabel, fillDot, tracePath } from './strokes.js';
import { bin, isInsideBin } from '../physics/bin.js';
import { drawWater } from '../shapes/water.js';
import { drawCreateMode, drawFormHitboxes, drawForms } from '../shapes/draw.js';
import { creating } from '../shapes/editor.js';
import { isForm } from '../shapes/geometry.js';
import { drawGacha } from '../gacha/capsule-machine.js';
import { drawPrizeShow } from '../gacha/prize-show.js';
import { drawFoldingBoard } from '../tierlist/folding.js';
import { boardHitTest, isInHand } from '../tierlist/board.js';

/** Draws one item at its position and angle, plus its hitbox when shown. */
function drawItem(item) {
  const body = item.body;
  const popScale = 1 + (item.pop || 0) * (item.board ? 0 : 0.15);
  if (item.plate) {
    ctx.fillStyle = '#0003';
    ctx.beginPath();
    ctx.ellipse(body.position.x, item.plateY, item.size * 0.55, 6, 0, 0, 7);
    ctx.fill();
  }
  if (item.board) {
    drawFoldingBoard(item);
  }
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle + item.turn);
  ctx.scale(popScale, popScale);
  if (item.board);
  else if (item.gacha) {
    drawGacha(item);
  } else if (item.kind === 'box') {
    drawBox(item);
  } else {
    ctx.translate(-item.off.x, -item.off.y);
    drawSelection(ctx, item, item.size);
    applyZipShake(item);
    drawIcon(ctx, item, item.size);
    drawSelectionShine(ctx, item, item.size);
    drawZipProgress(item);
  }
  ctx.restore();
  if (state.physicsOn && (state.showHitboxes || state.editMode || item.peek > performance.now())) {
    const tone =
      state.editMode && (item.pin || item.hang)
        ? '#ffd23f'
        : state.editMode && item.kind
          ? '#d59bff'
          : '#7dffb0';
    ctx.strokeStyle = '#0a212b';
    ctx.lineWidth = 5;
    tracePath(
      ctx,
      body.vertices.map(vertex => [vertex.x, vertex.y])
    );
    ctx.stroke();
    ctx.strokeStyle = tone;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#0a212b';
    fillDot(ctx, body.position.x + item.size * 0.42, body.position.y - item.size * 0.42, 11);
    ctx.fillStyle = tone;
    ctx.font = '700 14px "Nunito Sans",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      item.z,
      body.position.x + item.size * 0.42,
      body.position.y - item.size * 0.42 + 1
    );
  }
}

/** Repeats a piece of the background over whatever is behind it. */
function drawCover(cover) {
  if (
    !state.items.some(item => item.z < cover.z && !item.board) &&
    !state.shelves.some(shelf => shelf.z < cover.z) &&
    bin.z >= cover.z
  ) {
    return;
  }
  ctx.save();
  ctx.beginPath();
  for (const pts of cover.polys) {
    pts.forEach((point, i) => ctx[i ? 'lineTo' : 'moveTo'](point.x, point.y));
    ctx.closePath();
  }
  if (isSeeThrough()) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.clip();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backgroundCanvas, 0, 0);
  ctx.restore();
}

/** Draws the scene and, on top, the animations. */
export function drawAll() {
  drawScene();
  const now = performance.now();
  if (openBurst) {
    drawOpenBurst(now);
  }
  if (flyingFiles.length) {
    drawFlyingFiles(now);
  }
  if (locatePing) {
    drawLocatePing(now);
  }
  if (state.prizeShow) {
    drawPrizeShow(now);
  }
}

/** Draws the whole desktop, from depth 1 (the back) to 10 (the nearest), then labels and guides. */
function drawScene() {
  const ratio = canvas.width / (SCREEN_W * state.screenCount);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (isSeeThrough()) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.drawImage(backgroundCanvas, 0, 0);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const insideBin = state.items.filter(
    item =>
      item.z === bin.z &&
      !isInHand(item) &&
      !item.kind &&
      (item === state.pendingTrash ||
        item.scored ||
        ((bin.skin === 'goal' || item.thrown) && isInsideBin(item)))
  );
  const held = state.drag?.item;
  const others = state.items
    .filter(item => !insideBin.includes(item) && !isForm(item))
    .sort((a, b) => isInHand(a) - isInHand(b) || (a.plateY || 0) - (b.plateY || 0));
  for (const water of state.waters) {
    drawWater(water, false);
  }
  for (let depth = 1; depth <= MAX_DEPTH; depth++) {
    // From back to front
    drawForms(depth);
    state.shelves.forEach(shelf => shelf.z === depth && drawShelf(shelf));
    state.covers.forEach(cover => cover.z === depth && drawCover(cover));
    if (depth === MID_DEPTH) {
      const lists = state.items.filter(item => item.board && !item.deep && !item.over);
      lists.forEach(drawItem);
      others.forEach(
        item =>
          item.z < MID_DEPTH &&
          !item.board &&
          lists.some(board => boardHitTest(board, item.body.position)) &&
          drawItem(item)
      );
    }
    state.items.forEach(item => item.board && item.deep === depth && !item.over && drawItem(item));
    if (bin.z === depth) {
      drawBinBack();
      insideBin.forEach(drawItem);
      drawBinFront();
    }
    state.nails.forEach(nail => nail.z === depth && drawNail(nail));
    others.forEach(item => item.z === depth && !item.board && drawItem(item));
    for (const water of state.waters) {
      if (water.z === depth) {
        drawWater(water, true);
      }
    }
  }
  state.items.forEach(item => item.board && item.over && drawItem(item));
  const labelBelow = item =>
    drawLabel(
      item.name.length > 15 && state.showNames ? item.name.slice(0, 14) + '…' : item.name,
      item.body.position.x,
      Math.min(FLOOR_Y - 12, item.body.position.y + item.size * 0.72)
    );
  const labelled = state.showNames ? null : state.hover?.item || selected;
  if (state.showNames) {
    state.items.forEach(item => !item.board && item !== held && !item.kind && labelBelow(item));
  } else if (
    !state.physicsOn &&
    labelled &&
    labelled !== held &&
    !labelled.board &&
    !isForm(labelled) &&
    state.items.includes(labelled)
  ) {
    labelBelow(labelled);
  }
  if (state.physicsOn && (state.showHitboxes || state.editMode)) {
    drawFormHitboxes();
  }
  if (state.editMode || state.baseTool) {
    drawMarks();
  }
  drawCreateMode();
  if (state.baseTool === 'base') {
    if (state.draftPolygon.length) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      state.draftPolygon.forEach((corner, i) => ctx[i ? 'lineTo' : 'moveTo'](corner.x, corner.y));
      if (state.hover?.pt) {
        ctx.lineTo(state.hover.pt.x, state.hover.pt.y);
      }
      ctx.stroke();
      state.draftPolygon.forEach((corner, i) => {
        ctx.fillStyle = i ? '#fff' : '#ff7a59';
        fillDot(ctx, corner.x, corner.y, i ? 6 : 10);
      });
    }
  }
  if (state.draftRect) {
    ctx.fillStyle = '#ffffff33';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.fillRect(state.draftRect.x, state.draftRect.y, state.draftRect.w, state.draftRect.h);
    ctx.strokeRect(state.draftRect.x, state.draftRect.y, state.draftRect.w, state.draftRect.h);
  }
  if (held && state.drag.more.length) {
    return drawLabel(
      countLabel(state.drag.more.length + 1),
      held.body.position.x,
      Math.max(14, held.body.position.y - held.size * 0.85)
    );
  }
  const target = held || (isForm(state.hover?.item) || creating ? null : state.hover?.item);
  if (target?.board && !held) {
    if (state.hover.tile) {
      drawLabel(state.hover.tile.name, state.hover.pt.x, Math.max(14, state.hover.pt.y - 34));
    }
    return;
  }
  if (target?.gacha && (target.spin || state.prizeShow)) {
    return;
  }
  if (state.physicsOn && target?.gacha && !held) {
    drawLabel(T('Toca para tirar'), target.body.position.x, target.body.bounds.min.y - 16);
  } else if (
    state.physicsOn &&
    target &&
    (target.kind !== 'box' || target.z !== MID_DEPTH || (folderImage(target) && !state.showNames))
  ) {
    drawLabel(
      target.z === MID_DEPTH && !held
        ? target.name
        : T('{0} · profundidad {1}', target.name, target.z),
      target.body.position.x,
      Math.max(14, target.body.position.y - target.size * 0.85)
    );
  }
}
