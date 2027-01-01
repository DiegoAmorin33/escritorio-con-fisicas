/**
 * Draws the shelves.
 */
import { ctx } from '../core/page.js';
import { textureColors, texturePattern } from './textures.js';
import { tracePath } from './strokes.js';
import { PLANK_H, plankHeights } from '../physics/shelves.js';

/** Draws a shelf unit with its planks. */
export function drawShelf(shelf) {
  const colors = textureColors(shelf);
  const planks = plankHeights(shelf);
  ctx.save();
  if (shelf.angle) {
    ctx.translate(shelf.x + shelf.w / 2, planks[0] + PLANK_H / 2);
    ctx.rotate(shelf.angle);
    ctx.translate(-shelf.x - shelf.w / 2, -planks[0] - PLANK_H / 2);
  }
  if (planks.length > 1) {
    ctx.fillStyle = '#0a212b55';
    ctx.fillRect(shelf.x, shelf.y, shelf.w, shelf.h);
    ctx.fillStyle = colors[1];
    ctx.fillRect(shelf.x, shelf.y, 9, shelf.h);
    ctx.fillRect(shelf.x + shelf.w - 9, shelf.y, 9, shelf.h);
  } else if (!shelf.angle) {
    ctx.fillStyle = colors[1];
    for (const legX of [0.12, 0.88]) {
      tracePath(ctx, [
        [shelf.x + shelf.w * legX - 5, planks[0] + PLANK_H],
        [shelf.x + shelf.w * legX + 5, planks[0] + PLANK_H],
        [shelf.x + shelf.w * legX + 5, planks[0] + PLANK_H + 20],
        [shelf.x + shelf.w * legX, planks[0] + PLANK_H + 26],
        [shelf.x + shelf.w * legX - 5, planks[0] + PLANK_H + 20]
      ]);
      ctx.fill();
    }
  }
  for (const y of planks) {
    ctx.fillStyle = '#0003';
    ctx.fillRect(shelf.x + 4, y + PLANK_H, shelf.w - 4, 6);
    ctx.save();
    ctx.translate(shelf.x, y);
    ctx.fillStyle = texturePattern(shelf);
    ctx.fillRect(0, 0, shelf.w, PLANK_H);
    ctx.restore();
    ctx.fillStyle = colors[2];
    ctx.fillRect(shelf.x, y, shelf.w, 3);
    ctx.fillStyle = '#0003';
    ctx.fillRect(shelf.x, y + PLANK_H - 3, shelf.w, 3);
  }
  ctx.restore();
}
