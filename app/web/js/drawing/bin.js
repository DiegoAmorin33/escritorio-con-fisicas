/**
 * Draws the bin in each of its styles: steel, goal, hoop and plain.
 */
import { recolor } from '../core/colors.js';
import { state } from '../core/state.js';
import { FLOOR_Y, ICON_SIZE } from '../core/constants.js';
import { ctx } from '../core/page.js';
import { T } from '../core/i18n.js';
import { horizontalGradient } from './details.js';
import { drawCord, fillDot, fillRoundRect, poly4, tracePath } from './strokes.js';
import { RIM_HEIGHT, bin, binDepthX, binSide } from '../physics/bin.js';
import { net } from '../physics/net.js';

/** Draws the net. In the hoop, the back half is drawn separately and fainter. */
function drawNet(back) {
  const { R: rows, C: cols, nodes } = net;
  const goal = bin.skin === 'goal';
  ctx.globalAlpha = back ? 0.45 : 1;
  ctx.strokeStyle = bin[goal ? 'c2' : 'c3'] || '#fff';
  ctx.lineWidth = goal ? 1.3 : 1.8;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  const line = (from, to) => {
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
  };
  const knotAt = (row, col) => {
    const node = nodes[row * cols + col];
    const offset = (col / (cols - 1)) * 2 - 1;
    return back
      ? { x: node.x, y: node.y - 18 * Math.sqrt(1 - offset * offset) * (1 - row / (rows - 1)) }
      : node;
  };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Diamonds: every thread ends at another thread or at the rim
      if (goal) {
        if (col > row) {
          continue;
        }
        const from = nodes[row * cols + col];
        if (col < row) {
          line(from, nodes[row * cols + col + 1]);
        }
        if (row + 1 < rows) {
          line(from, nodes[(row + 1) * cols + col]);
        }
      } else if (row + 1 < rows && (row + col) % 2 === (back ? 1 : 0)) {
        for (const step of [-1, 1]) {
          if (col + step >= 0 && col + step < cols) {
            line(knotAt(row, col), knotAt(row + 1, col + step));
          }
        }
      }
    }
  }
  ctx.stroke();
  if (goal) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let row = 0; row < rows; row++) {
      const node = nodes[row * cols + row];
      ctx[row ? 'lineTo' : 'moveTo'](node.x, node.y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

export const BIN_PARTS = {
  steel: [
    ['c1', T('Color del cubo'), '#a9bec9'],
    ['c2', T('Color de la tapa'), '#7d97a5']
  ],
  goal: [
    ['c1', T('Color de los palos'), '#ffffff'],
    ['c2', T('Color de la red'), '#ffffff']
  ],
  hoop: [
    ['c1', T('Color del tablero'), '#f6f1e7'],
    ['c2', T('Color del aro'), '#ff5a3c'],
    ['c3', T('Color de la red'), '#ffffff']
  ],
  plain: [['c1', T('Color'), '#d9e6ea']]
};

/** Color of a bin part, adjusted to the one the user chose. */
function binTone(part, hex) {
  return bin[part]
    ? recolor(bin[part], BIN_PARTS[bin.skin].find(option => option[0] === part)[2], hex)
    : hex;
}

/** Back of the bin, behind whatever falls inside. */
export function drawBinBack() {
  const { x, y, w: width, h: height } = bin;
  if (bin.skin === 'steel') {
    fillRoundRect(ctx, binTone('c1', '#3d5563'), x + 5, y, width - 10, 20, 6);
    return;
  }
  if (bin.skin === 'goal') {
    poly4(
      ctx,
      '#ffffff14',
      [binDepthX(6), y + 6],
      [binDepthX(width - 4), y + height],
      [binDepthX(6), y + height]
    );
    return;
  }
  if (bin.skin === 'hoop') {
    const centerX = binDepthX((width - ICON_SIZE * 0.42) / 2 + 3);
    const radiusX = (width - ICON_SIZE * 0.42) / 2;
    const radiusY = 9;
    const boardX = binDepthX(width - 5);
    const top = y;
    fillRoundRect(
      ctx,
      '#5d7280',
      Math.min(boardX, boardX + binSide() * ICON_SIZE * 0.16),
      top + ICON_SIZE * 1.0,
      ICON_SIZE * 0.16,
      FLOOR_Y - top - ICON_SIZE * 1.0,
      0
    );
    fillRoundRect(
      ctx,
      '#44565f',
      boardX + binSide() * ICON_SIZE * 0.08 - ICON_SIZE * 0.5,
      FLOOR_Y - 10,
      ICON_SIZE,
      10,
      [5, 5, 0, 0]
    );
    // Backboard in slight perspective
    const shift = binSide() * ICON_SIZE * 0.42;
    poly4(
      ctx,
      binTone('c1', '#f6f1e7'),
      [boardX - shift * 0.55, top - 8],
      [boardX + shift * 0.45, top + 6],
      [boardX + shift * 0.45, top + ICON_SIZE * 1.9],
      [boardX - shift * 0.55, top + ICON_SIZE * 1.72]
    );
    ctx.strokeStyle = binTone('c2', '#e2483d');
    ctx.lineWidth = 4;
    tracePath(ctx, [
      [boardX - shift * 0.55, top - 8],
      [boardX + shift * 0.45, top + 6],
      [boardX + shift * 0.45, top + ICON_SIZE * 1.9],
      [boardX - shift * 0.55, top + ICON_SIZE * 1.72]
    ]);
    ctx.stroke();
    ctx.lineWidth = 3;
    tracePath(ctx, [
      [boardX - shift * 0.28, top + ICON_SIZE * 0.62],
      [boardX + shift * 0.2, top + ICON_SIZE * 0.7],
      [boardX + shift * 0.2, top + ICON_SIZE * 1.38],
      [boardX - shift * 0.28, top + ICON_SIZE * 1.28]
    ]);
    ctx.stroke();
    drawCord(
      [boardX - binSide() * 4, y + RIM_HEIGHT],
      [centerX + binSide() * radiusX, y + RIM_HEIGHT],
      7,
      binTone('c2', '#c93a26')
    );
    ctx.strokeStyle = binTone('c2', '#c93a26');
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(centerX, y + RIM_HEIGHT, radiusX, radiusY, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    drawNet(true);
  }
}

/** Front of the bin, in front of whatever falls inside, plus the item counter. */
export function drawBinFront() {
  const { x, y, w: width, h: height } = bin;
  if (bin.skin === 'plain') {
    poly4(
      ctx,
      binTone('c1', '#d9e6ea'),
      [x + width * 0.14, y + height * 0.2],
      [x + width * 0.86, y + height * 0.2],
      [x + width * 0.76, y + height],
      [x + width * 0.24, y + height]
    );
    poly4(
      ctx,
      binTone('c1', '#b6cad2'),
      [x + width * 0.62, y + height * 0.2],
      [x + width * 0.86, y + height * 0.2],
      [x + width * 0.76, y + height],
      [x + width * 0.6, y + height]
    );
    if (state.trash.length) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(x + width / 2, y + height * 0.16, width * 0.28, height * 0.12, 0, 0, 7);
      ctx.fill();
    }
    return;
  }
  if (bin.skin === 'goal') {
    // Side view: one post, the base and a triangular net
    drawNet();
    const postX = binDepthX(6);
    drawCord(
      [postX, y + height - 3],
      [binDepthX(width - 4), y + height - 3],
      5,
      binTone('c1', '#cfd9df')
    );
    ctx.fillStyle = horizontalGradient(
      ctx,
      postX - 6,
      postX + 6,
      binTone('c1', '#c3ced6'),
      binTone('c1', '#ffffff'),
      binTone('c1', '#ffffff'),
      binTone('c1', '#b4c0c9')
    );
    ctx.beginPath();
    ctx.roundRect(postX - 6, y + 4, 12, height - 4, [0, 0, 2, 2]);
    ctx.fill();
    ctx.fillStyle = binTone('c1', '#b4c0c9');
    fillDot(ctx, postX, y + 6, 8);
    ctx.fillStyle = binTone('c1', '#ffffff');
    fillDot(ctx, postX, y + 5.5, 6.8);
  } else if (bin.skin === 'hoop') {
    const centerX = binDepthX((width - ICON_SIZE * 0.42) / 2 + 3);
    const radiusX = (width - ICON_SIZE * 0.42) / 2;
    drawNet();
    ctx.strokeStyle = binTone('c2', '#ff5a3c');
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(centerX, y + RIM_HEIGHT, radiusX, 9, 0, 0, Math.PI);
    ctx.stroke();
  } else {
    const body = [
      [x + 3, y + 12],
      [x + width - 3, y + 12],
      [x + width - 11, y + height - 6],
      [x + width - 17, y + height],
      [x + 17, y + height],
      [x + 11, y + height - 6]
    ];
    poly4(ctx, binTone('c1', '#a9bec9'), ...body);
    poly4(
      ctx,
      binTone('c1', '#8ba4b1'),
      [x + width * 0.7, y + 12],
      [x + width - 3, y + 12],
      [x + width - 11, y + height - 6],
      [x + width - 17, y + height],
      [x + width * 0.68, y + height]
    );
    for (const ratio of [0.3, 0.5, 0.7]) {
      fillRoundRect(
        ctx,
        binTone('c1', '#6f8a98'),
        x + width * ratio - 3,
        y + height * 0.32,
        6,
        height * 0.46,
        3
      );
    }
    fillRoundRect(ctx, binTone('c2', '#c6d6de'), x - 2, y + 7, width + 4, 11, 5);
    ctx.save();
    ctx.translate(x + width + 2, y + 6);
    ctx.rotate(bin.lid * 1.2); // Hinged lid
    fillRoundRect(ctx, binTone('c2', '#5b7482'), -width / 2 - 15, -21, 26, 13, 6);
    fillRoundRect(ctx, binTone('c2', '#a9bec9'), -width / 2 - 10, -16, 16, 9, 3);
    fillRoundRect(ctx, binTone('c2', '#7d97a5'), -width - 6, -11, width + 8, 13, [9, 9, 4, 4]);
    fillRoundRect(ctx, binTone('c2', '#93acb9'), -width - 6, -11, width * 0.7, 13, [9, 0, 0, 4]);
    ctx.restore();
  }
  if (state.trash.length) {
    const badge =
      bin.skin === 'goal'
        ? [binDepthX(width * 0.5), y + height * 0.22]
        : bin.skin === 'hoop'
          ? [binDepthX(width - 5), y + ICON_SIZE * 0.3]
          : [x + width - 16, y + height - 20];
    ctx.fillStyle = '#ff7a59';
    fillDot(ctx, badge[0], badge[1], 13);
    ctx.fillStyle = '#2a0f07';
    ctx.font = '700 14px "Nunito Sans",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.trash.length, badge[0], badge[1] + 1);
  }
}
