/**
 * Basic strokes: polygons, circles, cords, rounded rectangles and labels.
 */
import { state } from '../core/state.js';
import { SCREEN_W } from '../core/constants.js';
import { ctx } from '../core/page.js';

/** Traces a closed polygon. */
export function tracePath(pen, pts) {
  pen.beginPath();
  pts.forEach((point, i) => (i ? pen.lineTo(point[0], point[1]) : pen.moveTo(point[0], point[1])));
  pen.closePath();
}

/** Draws a filled circle. */
export function fillDot(pen, x, y, radius) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, 7);
  pen.fill();
}

/** Draws a polygon filled with a flat color. */
export function poly4(pen, fill, ...pts) {
  tracePath(pen, pts);
  pen.fillStyle = fill;
  pen.fill();
}

/** Fills a rectangle with rounded corners. */
export function fillRoundRect(pen, fill, x, y, width, height, radius) {
  pen.fillStyle = fill;
  pen.beginPath();
  pen.roundRect(x, y, width, height, radius);
  pen.fill();
}

/** Draws a straight cord between two points. */
export function drawCord(from, to, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.lineTo(to[0], to[1]);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

/** Draws a name on a dark background, without leaving the screen. */
export function drawLabel(text, x, y) {
  ctx.font = '700 14px "Nunito Sans",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + 16;
  x = Math.max(width / 2 + 4, Math.min(SCREEN_W * state.screenCount - width / 2 - 4, x));
  ctx.fillStyle = '#0a212bd9';
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 11, width, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(text, x, y + 1);
}
