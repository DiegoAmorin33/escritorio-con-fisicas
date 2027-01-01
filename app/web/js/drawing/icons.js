/**
 * Draws an icon: its image, or a colored tile with a glyph.
 */
import { fillDot, tracePath } from './strokes.js';

// Glyphs of the sample icons, drawn in a box from -50 to 50.
export const GLYPHS = {
  note(pen) {
    fillDot(pen, -14, 20, 11);
    fillDot(pen, 18, 13, 11);
    pen.fillRect(-9, -26, 6, 46);
    pen.fillRect(23, -33, 6, 46);
    tracePath(pen, [
      [-9, -26],
      [29, -34],
      [29, -20],
      [-9, -12]
    ]);
    pen.fill();
  },
  photo(pen) {
    fillDot(pen, 16, -15, 8);
    tracePath(pen, [
      [-32, 26],
      [-10, -10],
      [6, 12],
      [14, 2],
      [32, 26]
    ]);
    pen.fill();
  },
  globe(pen) {
    pen.lineWidth = 5;
    for (const radius of [28, 11]) {
      pen.beginPath();
      pen.ellipse(0, 0, radius, 28, 0, 0, 7);
      pen.stroke();
    }
    pen.fillRect(-28, -2.5, 56, 5);
  },
  pad(pen) {
    pen.beginPath();
    pen.roundRect(-34, -17, 68, 36, 17);
    pen.fill();
    pen.fillStyle = '#2b2f45';
    pen.fillRect(-22, -2, 16, 5);
    pen.fillRect(-16.5, -7.5, 5, 16);
    pen.fillStyle = '#ff7a59';
    fillDot(pen, 12, 4, 4.5);
    fillDot(pen, 21, -4, 4.5);
  },
  lines(pen) {
    pen.fillStyle = '#ff7a59';
    pen.fillRect(-28, -28, 56, 9);
    pen.fillStyle = '#5b6b72';
    for (const y of [-8, 6, 20]) {
      pen.fillRect(-28, y, y === 20 ? 32 : 56, 5);
    }
  },
  chat(pen) {
    pen.beginPath();
    pen.roundRect(-30, -26, 60, 42, 12);
    pen.fill();
    tracePath(pen, [
      [-16, 12],
      [-16, 32],
      [6, 12]
    ]);
    pen.fill();
  },
  play(pen) {
    tracePath(pen, [
      [-16, -26],
      [28, 0],
      [-16, 26]
    ]);
    pen.fill();
  },
  pin(pen) {
    pen.fillStyle = '#e8442e';
    tracePath(pen, [
      [-17, 0],
      [17, 0],
      [0, 34]
    ]);
    pen.fill();
    fillDot(pen, 0, -9, 21);
    pen.fillStyle = '#fff';
    fillDot(pen, 0, -9, 8);
  },
  ball(pen) {
    pen.strokeStyle = '#5c2c0c';
    pen.lineWidth = 4;
    pen.beginPath();
    pen.moveTo(-50, 0);
    pen.lineTo(50, 0);
    pen.moveTo(0, -50);
    pen.lineTo(0, 50);
    pen.stroke();
    for (const side of [-1, 1]) {
      pen.beginPath();
      pen.arc(side * 62, 0, 44, 0, 7);
      pen.stroke();
    }
  },
  zip(pen) {
    pen.fillStyle = '#c98a1b';
    pen.fillRect(-9, -50, 18, 100);
    pen.fillStyle = '#fff';
    for (let y = -46; y < 6; y += 14) {
      pen.fillRect(-8, y, 8, 6);
      pen.fillRect(0, y + 7, 8, 6);
    }
    pen.beginPath();
    pen.roundRect(-10, 8, 20, 30, 5);
    pen.fill();
    pen.fillStyle = '#c98a1b';
    pen.fillRect(-4, 24, 8, 8);
  },
  gear(pen) {
    for (let i = 0; i < 4; i++) {
      pen.rotate(Math.PI / 4);
      pen.fillRect(-7, -32, 14, 64);
    }
    fillDot(pen, 0, 0, 23);
    pen.fillStyle = '#77868d';
    fillDot(pen, 0, 0, 10);
  }
};

/** Draws an icon centered at the origin, with sides of length `size`. */
export function drawIcon(pen, item, size) {
  if (item.img) {
    const ratio = size / Math.max(item.img.width, item.img.height);
    pen.drawImage(
      item.img,
      (-item.img.width * ratio) / 2,
      (-item.img.height * ratio) / 2,
      item.img.width * ratio,
      item.img.height * ratio
    );
    return;
  }
  const ball = item.glyph === 'ball';
  const edgePath = () => {
    pen.beginPath();
    if (ball) {
      pen.arc(0, 0, size / 2, 0, 7);
    } else {
      pen.roundRect(-size / 2, -size / 2, size, size, size * 0.2);
    }
  };
  edgePath();
  pen.fillStyle = item.tint || item.color;
  pen.fill();
  pen.save();
  pen.clip();
  pen.fillStyle = '#ffffff30';
  pen.fillRect(-size, -size, 2 * size, size);
  pen.scale((size / 100) * (ball ? 1 : 0.92), (size / 100) * (ball ? 1 : 0.92));
  pen.fillStyle = pen.strokeStyle = '#fff';
  GLYPHS[item.glyph](pen);
  pen.restore();
  edgePath();
  pen.strokeStyle = '#0003';
  pen.lineWidth = 1.5;
  pen.stroke();
}
