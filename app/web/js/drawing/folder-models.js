/**
 * Folder models: the drawn folders the user can choose from.
 */
import { shadeColor } from '../core/colors.js';
import { pictureCache } from '../core/images.js';
import { T } from '../core/i18n.js';
import {
  CHROME_STOPS,
  GOLD_STOPS,
  drawScrews,
  drawWood,
  gradientStops,
  horizontalGradient,
  radialGradient,
  strokeOutline,
  verticalGradient
} from './details.js';
import { GLYPHS } from './icons.js';
import { fillDot, fillRoundRect, tracePath } from './strokes.js';

// For each model: name, main color, size, name plate [center x, center y, width] and drawing.
export const FOLDER_MODELS = {
  folder: {
    name: T('Carpeta'),
    main: '#ffca4a',
    size: [100, 80],
    plate: [0, 18, 82],
    paint(pen, main) {
      fillRoundRect(pen, shadeColor(main, -0.24), -50, -40, 44, 20, [7, 7, 0, 0]);
      fillRoundRect(
        pen,
        verticalGradient(pen, -32, 40, shadeColor(main, -0.2), shadeColor(main, -0.3)),
        -50,
        -32,
        100,
        72,
        [0, 8, 7, 7]
      );
      pen.save();
      pen.rotate(-0.03);
      fillRoundRect(pen, '#ffffff', -40, -30, 78, 40, 3);
      fillRoundRect(pen, '#c9d6de', -34, -24, 50, 2.5, 1);
      pen.restore();
      fillRoundRect(
        pen,
        verticalGradient(pen, -18, 40, shadeColor(main, 0.32), main, shadeColor(main, -0.1)),
        -50,
        -18,
        100,
        58,
        7
      );
      fillRoundRect(pen, '#ffffff66', -47, -17, 94, 2, 1);
    }
  },
  chest: {
    name: T('Cofre'),
    main: '#8a4d24',
    size: [100, 84],
    plate: [0, 30, 60],
    paint(pen, main) {
      const lid = () => {
        pen.beginPath();
        pen.moveTo(-50, -4);
        pen.lineTo(-50, -20);
        pen.bezierCurveTo(-50, -46, 50, -46, 50, -20);
        pen.lineTo(50, -4);
        pen.closePath();
      };
      lid();
      pen.fillStyle = verticalGradient(
        pen,
        -40,
        -4,
        shadeColor(main, 0.28),
        main,
        shadeColor(main, -0.25)
      );
      pen.fill();
      pen.save();
      lid();
      pen.clip();
      pen.strokeStyle = shadeColor(main, -0.5);
      pen.lineWidth = 1;
      for (const y of [-30, -20, -11]) {
        pen.beginPath();
        pen.moveTo(-50, y + 5);
        pen.quadraticCurveTo(0, y - 4, 50, y + 5);
        pen.stroke();
      }
      pen.restore();
      strokeOutline(pen, horizontalGradient(pen, -50, 50, ...GOLD_STOPS), 3);
      drawWood(pen, main, -50, -4, 100, 46, [0, 0, 5, 5]);
      fillRoundRect(pen, horizontalGradient(pen, -50, 50, ...GOLD_STOPS), -50, -7, 100, 7, 1);
      for (const x of [-42, 30]) {
        fillRoundRect(
          pen,
          horizontalGradient(pen, x, x + 12, ...GOLD_STOPS),
          x,
          -36 + Math.abs(x) * 0.08,
          12,
          78,
          1
        );
      }
      fillRoundRect(pen, horizontalGradient(pen, -10, 10, ...GOLD_STOPS), -10, -13, 20, 23, 4);
      pen.fillStyle = '#3a1d08';
      fillDot(pen, 0, -3, 3.2);
      fillRoundRect(pen, '#3a1d08', -1.5, -3, 3, 8, 1);
      drawScrews(pen, [-36, 6], [36, 6], [-36, 35], [36, 35]);
    }
  },
  suitcase: {
    name: T('Maleta'),
    main: '#a8552f',
    size: [100, 84],
    plate: [0, 12, 40],
    paint(pen, main) {
      pen.beginPath();
      pen.roundRect(-17, -41, 34, 20, 7);
      strokeOutline(pen, shadeColor(main, -0.5), 6);
      fillRoundRect(
        pen,
        verticalGradient(pen, -28, 42, shadeColor(main, 0.22), main, shadeColor(main, -0.25)),
        -50,
        -28,
        100,
        70,
        11
      );
      pen.beginPath();
      pen.roundRect(-46.5, -24.5, 93, 63, 8);
      pen.setLineDash([3, 2.5]);
      strokeOutline(pen, shadeColor(main, 0.5), 0.9);
      pen.setLineDash([]);
      for (const x of [-36, 24]) {
        fillRoundRect(pen, shadeColor(main, -0.45), x, -28, 12, 70, 0);
        fillRoundRect(
          pen,
          horizontalGradient(pen, x - 1, x + 13, ...GOLD_STOPS),
          x - 1.5,
          -12,
          15,
          12,
          2
        );
        fillRoundRect(pen, shadeColor(main, -0.45), x + 2.5, -8.5, 7, 5, 1);
      }
      for (const [x, y] of [
        [-50, -28],
        [38, -28],
        [-50, 30],
        [38, 30]
      ]) {
        fillRoundRect(pen, shadeColor(main, -0.35), x, y, 12, 12, [
          x < 0 && y < 0 ? 11 : 2,
          x > 0 && y < 0 ? 11 : 2,
          x > 0 && y > 0 ? 11 : 2,
          x < 0 && y > 0 ? 11 : 2
        ]);
      }
    }
  },
  drawer: {
    name: T('Cajonera'),
    main: '#5f7f95',
    size: [92, 96],
    plate: [0, -30, 56],
    paint(pen, main) {
      fillRoundRect(
        pen,
        horizontalGradient(
          pen,
          -46,
          46,
          shadeColor(main, -0.25),
          main,
          shadeColor(main, 0.15),
          shadeColor(main, -0.3)
        ),
        -46,
        -48,
        92,
        93,
        5
      );
      for (const x of [-40, 28]) {
        fillRoundRect(pen, shadeColor(main, -0.55), x, 44, 12, 4, 1);
      }
      for (const y of [-43, -14, 15]) {
        fillRoundRect(pen, shadeColor(main, -0.5), -41, y, 82, 27, 3);
        fillRoundRect(
          pen,
          verticalGradient(pen, y, y + 26, shadeColor(main, 0.3), main),
          -41,
          y,
          82,
          25,
          3
        );
        if (y > -40) {
          fillRoundRect(pen, shadeColor(main, -0.45), -13, y + 11, 26, 6, 3);
          fillRoundRect(
            pen,
            horizontalGradient(pen, -13, 13, ...CHROME_STOPS),
            -13,
            y + 9,
            26,
            5,
            2.5
          );
        }
      }
    }
  },
  safe: {
    name: T('Caja fuerte'),
    main: '#5b6b78',
    size: [96, 96],
    plate: [0, 33, 62],
    paint(pen, main) {
      for (const x of [-40, 26]) {
        fillRoundRect(pen, '#20282e', x, 42, 14, 6, 1);
      }
      fillRoundRect(
        pen,
        horizontalGradient(
          pen,
          -48,
          48,
          shadeColor(main, -0.3),
          shadeColor(main, 0.1),
          main,
          shadeColor(main, -0.35)
        ),
        -48,
        -48,
        96,
        92,
        7
      );
      fillRoundRect(pen, shadeColor(main, -0.55), -41, -41, 82, 78, 5);
      fillRoundRect(
        pen,
        gradientStops(pen.createLinearGradient(-39, -39, 39, 35), [
          shadeColor(main, 0.35),
          main,
          shadeColor(main, -0.2)
        ]),
        -39,
        -39,
        78,
        74,
        4
      );
      for (const y of [-28, 14]) {
        fillRoundRect(pen, horizontalGradient(pen, -48, -36, ...CHROME_STOPS), -47, y, 9, 13, 2);
      }
      pen.fillStyle = '#1d262c';
      fillDot(pen, 0, -11, 21);
      pen.fillStyle = radialGradient(pen, 0, -11, 18.5, '#fff', '#c3ced6', '#6c7984');
      fillDot(pen, 0, -11, 18.5);
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        pen.beginPath();
        pen.moveTo(Math.cos(angle) * 14, -11 + Math.sin(angle) * 14);
        pen.lineTo(Math.cos(angle) * 17, -11 + Math.sin(angle) * 17);
        strokeOutline(pen, '#2b363d', 1.3);
      }
      pen.fillStyle = '#2b363d';
      fillDot(pen, 0, -11, 8.5);
      fillRoundRect(pen, '#ff5a4a', -1.2, -18, 2.4, 7, 1);
    }
  },
  cart: {
    name: T('Cartucho'),
    main: '#8f96a3',
    size: [88, 96],
    plate: [0, 1, 58],
    paint(pen, main) {
      tracePath(pen, [
        [-44, -44],
        [-40, -48],
        [40, -48],
        [44, -44],
        [44, 38],
        [34, 38],
        [34, 48],
        [-34, 48],
        [-34, 38],
        [-44, 38]
      ]);
      pen.fillStyle = horizontalGradient(
        pen,
        -44,
        44,
        shadeColor(main, -0.2),
        shadeColor(main, 0.2),
        main,
        shadeColor(main, -0.28)
      );
      pen.fill();
      pen.fillStyle = shadeColor(main, -0.3);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          pen.fillRect(side < 0 ? -44 : 37, -34 + i * 7, 7, 3);
        }
      }
      fillRoundRect(pen, '#1b2233', -33, -39, 66, 62, 4);
      fillRoundRect(
        pen,
        verticalGradient(pen, -36, 20, '#ff7a59', '#b0336b', '#33246b'),
        -30.5,
        -36.5,
        61,
        57,
        2.5
      );
      pen.save();
      pen.translate(0, -20);
      pen.scale(0.42, 0.42);
      pen.fillStyle = '#fff';
      GLYPHS.pad(pen);
      pen.restore();
      tracePath(pen, [
        [-7, 28],
        [7, 28],
        [0, 36]
      ]);
      pen.fillStyle = shadeColor(main, -0.4);
      pen.fill();
      pen.fillStyle = '#d6a52e';
      for (let i = 0; i < 8; i++) {
        pen.fillRect(-28 + i * 7.3, 42, 4.5, 6);
      }
    }
  },
  gift: {
    name: T('Regalo'),
    main: '#e8446a',
    size: [96, 96],
    plate: [0, 27, 66],
    paint(pen, main) {
      fillRoundRect(
        pen,
        horizontalGradient(pen, -43, 43, shadeColor(main, -0.12), main, shadeColor(main, -0.25)),
        -43,
        -8,
        86,
        56,
        [0, 0, 5, 5]
      );
      fillRoundRect(pen, '#ffe08a', -9, -8, 18, 56, 0);
      fillRoundRect(pen, '#0002', -43, -8, 86, 5, 0);
      fillRoundRect(
        pen,
        verticalGradient(pen, -24, -6, shadeColor(main, 0.25), main),
        -48,
        -24,
        96,
        18,
        4
      );
      fillRoundRect(pen, '#ffeaa8', -10, -24, 20, 18, 0);
      for (const side of [-1, 1]) {
        pen.beginPath();
        pen.moveTo(0, -24);
        pen.bezierCurveTo(side * 10, -52, side * 40, -52, side * 32, -33);
        pen.bezierCurveTo(side * 28, -25, side * 10, -24, 0, -24);
        pen.fillStyle = '#ffd35c';
        pen.fill();
        pen.beginPath();
        pen.moveTo(side * 5, -27);
        pen.bezierCurveTo(side * 12, -42, side * 28, -44, side * 25, -35);
        pen.bezierCurveTo(side * 22, -29, side * 12, -27, side * 5, -27);
        pen.fillStyle = '#c98f1f';
        pen.fill();
      }
      fillRoundRect(pen, '#ffeaa8', -7, -32, 14, 11, 4);
    }
  }
};

const folderArtCache = new Map();

/** Drawing of the folder as an image, so it collides with its shape and not with a square. */
export function drawnFolderImage(item) {
  if (item.look === 'mine') {
    return pictureCache[item.cover] || null;
  }
  const model = FOLDER_MODELS[item.look];
  if (!model) {
    return null;
  }
  const main = item.tint || model.main;
  const key = item.look + main;
  let image = folderArtCache.get(key);
  if (image) {
    return image;
  }
  if (folderArtCache.size > 60) {
    folderArtCache.clear();
  }
  image = document.createElement('canvas');
  image.width = model.size[0] * 4;
  image.height = model.size[1] * 4;
  const pen = image.getContext('2d');
  pen.scale(4, 4);
  pen.translate(model.size[0] / 2, model.size[1] / 2);
  model.paint(pen, main);
  image.fold = model;
  folderArtCache.set(key, image);
  return image;
}
