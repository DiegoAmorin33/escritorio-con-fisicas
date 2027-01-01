/**
 * Draws the tier list.
 */
import { textColorOn } from '../core/colors.js';
import { state } from '../core/state.js';
import { ctx, reducedMotion } from '../core/page.js';
import { T } from '../core/i18n.js';
import { drawSelection, drawSelectionShine, tilePositions } from '../boxes/selection.js';
import { drawIcon } from '../drawing/icons.js';
import { tiersOf } from './tiers.js';
import { BOARD_FOOT, fitTagText, tagWidth } from './names.js';
import { dropPreview, layoutBoard } from './board.js';

/**
 * Draws a tier list: tiers, icons, the gap where the held icon would land, and handles to resize
 * it.
 */
export function drawBoard(item) {
  const { w: width, h: height } = item.rect;
  const tiers = tiersOf(item);
  const preview = dropPreview(item);
  const fits = preview?.plan?.fits;
  const { rows } = fits ? preview.plan : layoutBoard(item);
  const background = item.tint || '#1a1a1a';
  const tagW = tagWidth(item);
  ctx.translate(-width / 2, -height / 2);
  ctx.fillStyle = '#000';
  if (!(item.a < 0.99)) {
    ctx.fillRect(0, 0, width, height);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const row of rows) {
    const [name, color] = tiers[row.t];
    const here = preview && preview.t === row.t;
    ctx.fillStyle = background;
    ctx.fillRect(tagW, row.y, width - tagW, row.h - 3);
    if (here) {
      ctx.fillStyle = fits ? '#ffffff2e' : '#ff3b3b66';
      ctx.fillRect(tagW, row.y, width - tagW, row.h - 3);
    }
    ctx.fillStyle = color;
    ctx.fillRect(0, row.y, tagW, row.h - 3);
    const label = fitTagText(name, tagW - 8, row.h - 9);
    const lineHeight = label.size * 1.12;
    ctx.fillStyle = textColorOn(color);
    ctx.font = `700 ${label.size}px "Nunito Sans",sans-serif`;
    label.lines.forEach((line, i) =>
      ctx.fillText(
        line,
        tagW / 2,
        row.y + (row.h - 3) / 2 + (i - (label.lines.length - 1) / 2) * lineHeight + 1
      )
    );
    for (const tile of row.tiles) {
      // Gap where it will land
      if (fits && tile.it === preview.it) {
        ctx.strokeStyle = '#ffffffb0';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.roundRect(
          tile.x - tile.s / 2 + 2,
          tile.y - tile.s / 2 + 2,
          tile.s - 4,
          tile.s - 4,
          tile.s * 0.2
        );
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }
      const targetX = item.rect.x + tile.x;
      const targetY = item.rect.y + tile.y;
      const place = tilePositions.get(tile.it) || { x: targetX, y: targetY };
      const distance = Math.hypot(targetX - place.x, targetY - place.y);
      if (distance < 1 || reducedMotion || state.press?.board) {
        place.x = targetX;
        place.y = targetY;
      } else {
        place.x += (targetX - place.x) * 0.28;
        place.y += (targetY - place.y) * 0.28;
        state.tilesSliding = true;
      }
      tilePositions.set(tile.it, place);
      ctx.save();
      ctx.translate(place.x - item.rect.x, place.y - item.rect.y);
      drawSelection(ctx, tile.it, tile.s);
      drawIcon(ctx, tile.it, tile.s);
      drawSelectionShine(ctx, tile.it, tile.s);
      ctx.restore();
    }
  }
  // Footer: how many icons are still unplaced
  const unplaced = item.inside.filter(entry => entry.rar == null).length;
  ctx.fillStyle = preview && preview.t === undefined ? '#5b6b72' : '#2b3238';
  ctx.fillRect(0, height - BOARD_FOOT, width, BOARD_FOOT);
  ctx.fillStyle = '#fff';
  ctx.font = '700 14px "Nunito Sans",sans-serif';
  const maxWidth = width - 12;
  const widthOf = text => ctx.measureText(text).width;
  // The name is always shown; the counter, only if it fits
  const footText =
    (unplaced
      ? [T('{0} · {1} sin colocar', item.name, unplaced), `${item.name} +${unplaced}`]
      : []
    ).find(text => widthOf(text) <= maxWidth) || item.name;
  ctx.font = `700 ${Math.max(8, Math.min(14, (14 * maxWidth) / widthOf(footText)))}px "Nunito Sans",sans-serif`;
  ctx.fillText(footText, width / 2, height - BOARD_FOOT / 2 - 1, maxWidth);
  if (state.pickedBoard === item) {
    ctx.strokeStyle = '#7cc4ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, width - 3, height - 3);
    for (const [gripX, gripY] of [
      [0, 0],
      [0.5, 0],
      [1, 0],
      [0, 0.5],
      [1, 0.5],
      [0, 1],
      [0.5, 1],
      [1, 1]
    ]) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      const gripW = gripX === 0.5 ? 24 : gripY === 0.5 ? 5 : 12;
      const gripH = gripY === 0.5 ? 24 : gripX === 0.5 ? 5 : 12;
      ctx.rect(
        Math.max(0, Math.min(width - gripW, gripX * width - gripW / 2)),
        Math.max(0, Math.min(height - gripH, gripY * height - gripH / 2)),
        gripW,
        gripH
      );
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
