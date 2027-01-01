/**
 * Draws the shapes and the guides of Create mode.
 */
import { shadeColor } from '../core/colors.js';
import { state } from '../core/state.js';
import { ctx } from '../core/page.js';
import { groupItems, isSelected, selectedGroup, setGroup } from '../boxes/selection.js';
import { markUndoPoint } from '../undo.js';
import { textureColors, texturePattern } from '../drawing/textures.js';
import { drawLabel, fillDot, tracePath } from '../drawing/strokes.js';
import { wakeAll } from '../physics/loop.js';
import { removeFromDesktop } from '../physics/bodies.js';
import { releaseAll } from '../physics/power.js';
import { brush, creating, editGripPoints, editedBounds, strokePoints } from './editor.js';
import {
  allForms,
  bitDepth,
  bitPolygons,
  bitToWorld,
  bodyParts,
  hollowWalls,
  isForm,
  polygonBounds,
  ringArea
} from './geometry.js';

/** Traces polygons with holes on the canvas. */
function traceRings(pen, polys) {
  pen.beginPath();
  for (const rings of polys) {
    for (const ring of rings) {
      ring.forEach((vertex, index) => pen[index ? 'lineTo' : 'moveTo'](vertex[0], vertex[1]));
      pen.closePath();
    }
  }
}

// Each piece is worked out once per size.
const bitPathCache = new WeakMap();

/** The path of a piece, cached so that it is not worked out every frame. */
function bitPath(item, bit) {
  let cached = bitPathCache.get(bit);
  if (
    cached &&
    cached.size === item.size &&
    cached.w === bit.w &&
    cached.hollow === !!bit.hollow &&
    cached.from === bit.polys
  ) {
    return cached;
  }
  const full = new Path2D();
  const polys = bitPolygons(item, bit);
  traceRings(
    {
      beginPath() {},
      moveTo: (x, y) => full.moveTo(x, y),
      lineTo: (x, y) => full.lineTo(x, y),
      closePath: () => full.closePath()
    },
    polys
  );
  let wall = null;
  if (bit.hollow) {
    wall = new Path2D();
    for (const wallPiece of polys.flatMap(rings => hollowWalls(rings, bit.w || 10))) {
      const ordered =
        ringArea(wallPiece.map(vertex => [vertex.x, vertex.y])) < 0
          ? [...wallPiece].reverse()
          : wallPiece;
      ordered.forEach((vertex, index) => wall[index ? 'lineTo' : 'moveTo'](vertex.x, vertex.y));
      wall.closePath();
    }
  }
  bitPathCache.set(
    bit,
    (cached = { size: item.size, w: bit.w, hollow: !!bit.hollow, from: bit.polys, full, wall })
  );
  return cached;
}

/** Draws a piece of a shape, with its color or its texture. */
function drawBit(pen, item, bit) {
  const path = bitPath(item, bit);
  const color = bit.tint || '#e8a24a';
  const alpha = (bit.op ?? 100) / 100;
  pen.save();
  pen.globalAlpha *= alpha;
  pen.lineJoin = 'round';
  const fill = bit.tex ? texturePattern(bit) : color;
  const dark = bit.tex ? textureColors(bit)[1] : shadeColor(color, -0.28);
  if (bit.hollow) {
    pen.save();
    pen.globalAlpha *= 0.13;
    pen.fillStyle = bit.tex ? textureColors(bit)[0] : color;
    pen.fill(path.full, 'evenodd');
    pen.restore();
    pen.fillStyle = fill;
    pen.fill(path.wall, 'nonzero');
    pen.strokeStyle = fill;
    pen.lineWidth = 0.8;
    pen.stroke(path.wall);
    pen.strokeStyle = dark;
    pen.lineWidth = 1.5;
    pen.stroke(path.full);
  } else {
    pen.fillStyle = fill;
    pen.fill(path.full, 'evenodd');
    pen.save();
    pen.clip(path.full, 'evenodd');
    pen.strokeStyle = '#ffffff40';
    pen.lineWidth = 5;
    pen.stroke(path.full);
    pen.restore();
    pen.strokeStyle = dark;
    pen.lineWidth = 1.8;
    pen.stroke(path.full);
  }
  pen.restore();
}

/** Draws using the position and rotation of a shape. */
function drawInForm(item, paintShape) {
  ctx.save();
  ctx.translate(item.body.position.x, item.body.position.y);
  ctx.rotate(item.body.angle);
  ctx.translate(-item.off.x, -item.off.y);
  paintShape();
  ctx.restore();
}

/** Draws the pieces that are at a given depth. */
export function drawForms(depth) {
  for (const item of state.items) {
    if (isForm(item)) {
      for (const bit of item.bits) {
        if (bitDepth(item, bit) === depth) {
          drawInForm(item, () => {
            drawBit(ctx, item, bit);
            if (isSelected(item) && !creating) {
              ctx.strokeStyle = '#ffffffd9';
              ctx.lineWidth = 3;
              ctx.stroke(bitPath(item, bit).full);
            }
          });
        }
      }
    }
  }
}

/** Draws the outline that shapes collide with. */
export function drawFormHitboxes() {
  for (const item of allForms()) {
    for (const part of bodyParts(item.body)) {
      tracePath(
        ctx,
        part.vertices.map(vertex => [vertex.x, vertex.y])
      );
      ctx.strokeStyle = '#0a212b';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = '#ff9f43';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

/** Draws the guides of Create mode: selection, handles and current stroke. */
export function drawCreateMode() {
  if (!creating) {
    return;
  }
  const line = (color, lineWidth, dash = []) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth / state.viewScale;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  for (const item of [...selectedGroup].filter(isForm)) {
    for (const bit of item.bits) {
      traceRings(ctx, bitToWorld(item, bit));
      line('#fff', 3);
      line('#1f7ae0', 1.6, [6, 4]);
    }
  }
  const bounds = !state.stroke?.draw && editedBounds();
  if (
    bounds &&
    (state.editedShape.polys
      ? state.waters.includes(state.editedShape)
      : state.items.includes(state.editedShape))
  ) {
    ctx.save();
    ctx.translate(bounds.c.x, bounds.c.y);
    ctx.rotate(bounds.a);
    ctx.beginPath();
    ctx.rect(-bounds.w / 2, -bounds.h / 2, bounds.w, bounds.h);
    if (!state.editedShape.polys) {
      ctx.moveTo(0, -bounds.h / 2);
      ctx.lineTo(0, -bounds.h / 2 - 30 / state.viewScale);
    }
    line('#0a212b', 3.4);
    line('#fff', 1.6);
    ctx.restore();
    for (const grip of editGripPoints()) {
      ctx.fillStyle = '#0a212b';
      fillDot(ctx, grip.at.x, grip.at.y, 7.5 / state.viewScale);
      ctx.fillStyle = grip.turn ? '#ffc145' : '#fff';
      fillDot(ctx, grip.at.x, grip.at.y, 5.5 / state.viewScale);
    }
  }
  if (state.stroke?.draw) {
    const pts = state.stroke.draw === 'free' ? state.stroke.pts : strokePoints(state.stroke);
    const wet = state.stroke.draw === 'water';
    const isCut = !wet && brush.how === 'cut';
    if (pts.length < 2) {
      return;
    }
    traceRings(ctx, [[pts]]);
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = wet ? '#2f9fe0' : isCut ? '#ff3b4e' : brush.tint;
    if (!(brush.hollow && !wet && !isCut)) {
      ctx.fill();
    }
    ctx.restore();
    line('#0a212b', 3.4);
    line('#fff', 1.6, state.stroke.draw === 'free' ? [6, 4] : []);
    const strokeBounds = polygonBounds([[pts]]);
    drawLabel(
      `${Math.round(strokeBounds.w)} × ${Math.round(strokeBounds.h)}`,
      strokeBounds.x + strokeBounds.w / 2,
      Math.max(14, strokeBounds.y - 16)
    );
  }
}

/** Delete or Backspace removes the chosen shape or water in Create mode. */
function onDeleteKey(event) {
  if (!creating || /INPUT|TEXTAREA/.test(event.target.tagName)) {
    return;
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    const chosenForms = groupItems().filter(isForm);
    const targets = chosenForms.length
      ? chosenForms
      : isForm(state.editedShape)
        ? [state.editedShape]
        : [];
    if (!targets.length && !state.editedShape) {
      return;
    }
    event.preventDefault();
    markUndoPoint();
    releaseAll();
    if (targets.length) {
      targets.forEach(removeFromDesktop);
    } else {
      state.waters = state.waters.filter(water => water !== state.editedShape);
    }
    state.editedShape = null;
    setGroup([]);
    wakeAll();
  }
}

/** Connects the keyboard event of Create mode. Called once, from main.js. */
export function setUpShapePaint() {
  addEventListener('keydown', onDeleteKey);
}
