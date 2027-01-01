/**
 * Drawings of nails and pendulums, and the marks shown in edit mode.
 */
import { state } from '../core/state.js';
import { ctx } from '../core/page.js';
import { fillDot, tracePath } from './strokes.js';
import { removeSupport } from '../physics/supports.js';
import { wakeAll } from '../physics/loop.js';
import { buildOutline } from '../physics/outlines.js';
import { bin } from '../physics/bin.js';
import { releaseItem } from '../physics/power.js';
import { Vector } from '../physics/engine.js';

/** Draws a nail with its rope, and the bar if it belongs to a pendulum. */
export function drawNail(nail) {
  if (nail.group && nail.slot === 0) {
    const last = state.nails.filter(other => other.group === nail.group).pop();
    ctx.fillStyle = '#7a4a2b';
    ctx.beginPath();
    ctx.roundRect(nail.x - 16, nail.y - 9, last.x - nail.x + 32, 13, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff33';
    ctx.fillRect(nail.x - 12, nail.y - 8, last.x - nail.x + 24, 2);
  }
  const tied = state.items.filter(item => item.hang === nail && item.rope);
  for (const item of tied) {
    const ropeEnd = Vector.add(item.body.position, item.rope.pointB);
    const slack = Math.max(0, nail.len - Math.hypot(ropeEnd.x - nail.x, ropeEnd.y - nail.y));
    for (const [width, color] of [
      [4, '#5b3d22'],
      [2, '#e2bd86']
    ]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(nail.x, nail.y);
      ctx.quadraticCurveTo(
        (nail.x + ropeEnd.x) / 2,
        (nail.y + ropeEnd.y) / 2 + slack * 0.6,
        ropeEnd.x,
        ropeEnd.y
      );
      ctx.stroke();
    }
  }
  if (!tied.length) {
    ctx.strokeStyle = '#e2bd86';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(nail.x, nail.y);
    ctx.lineTo(nail.x, nail.y + (nail.group ? nail.len : 22));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = '#4a5a62';
  fillDot(ctx, nail.x + 1, nail.y + 2, 7);
  ctx.fillStyle = '#d3dee2';
  fillDot(ctx, nail.x, nail.y, 6.5);
  ctx.fillStyle = '#fff';
  fillDot(ctx, nail.x - 2, nail.y - 2, 2);
}

// Marking and edit mode: one color per type.
const MARK_COLORS = {
  shelf: '#ff9f43',
  outline: '#ffffff',
  base: '#ff7a59',
  cover: '#5cc8ff',
  nail: '#ffd23f'
};

/** Hand-marked surfaces that can be adjusted in edit mode. */
function editableMarks() {
  return [
    ...state.bases.map(owner => ({ o: owner, pts: owner.pts })),
    ...state.outlines.map(owner => ({ o: owner, pts: owner.pts })),
    ...state.covers
      .filter(owner => owner.polys.length === 1)
      .map(owner => ({ o: owner, pts: owner.polys[0] }))
  ];
}

/** Average of a list of points. */
function centroid(points) {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length
  };
}

/** Handle under the pointer: a corner or the center of a surface. */
export function handleAt(point) {
  const isNear = corner =>
    Math.hypot(point.x - corner.x, point.y - corner.y) * state.viewScale < 12;
  for (const { o: owner, pts: points } of editableMarks()) {
    const list = [...points].filter(isNear).slice(0, 1);
    const move = list.length ? list : isNear(centroid(points)) ? points : null;
    if (move) {
      return {
        move(dx, dy) {
          for (const corner of move) {
            corner.x += dx;
            corner.y += dy;
          }
          if (owner.bodies) {
            buildOutline(owner);
          }
          state.items.forEach(
            item => item.base === owner && (removeSupport(item), releaseItem(item))
          );
          wakeAll();
        }
      };
    }
  }
}

/** Draws the marked surfaces and, in edit mode, shelves, nails and handles. */
export function drawMarks() {
  const line = (pts, color, fill, dash = []) => {
    tracePath(
      ctx,
      pts.map(point => [point.x, point.y])
    );
    if (fill) {
      ctx.fillStyle = color + '44';
      ctx.fill();
    }
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
  };
  state.covers.forEach(owner =>
    owner.polys.forEach(polygon => line(polygon, MARK_COLORS.cover, true))
  );
  state.bases.forEach(owner => line(owner.pts, MARK_COLORS.base, true));
  state.outlines.forEach(owner => line(owner.pts, MARK_COLORS.outline, false, [9, 6]));
  if (!state.editMode) {
    return;
  }
  state.shelves.forEach(owner =>
    owner.bodies.forEach(body => line(body.vertices, MARK_COLORS.shelf))
  );
  if (bin.skin !== 'plain') {
    bin.parts.forEach(body => line(body.vertices, MARK_COLORS.shelf));
  }
  state.nails.forEach(nail => {
    ctx.strokeStyle = MARK_COLORS.nail;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(nail.x, nail.y, 12, 0, 7);
    ctx.stroke();
  });
  for (const { pts } of editableMarks()) {
    ctx.strokeStyle = '#0a212b';
    ctx.lineWidth = 2;
    for (const point of pts) {
      ctx.fillStyle = '#fff';
      fillDot(ctx, point.x, point.y, 7);
      ctx.stroke();
    }
    const center = centroid(pts);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.rect(center.x - 7, center.y - 7, 14, 14);
    ctx.fill();
    ctx.stroke();
  }
}
