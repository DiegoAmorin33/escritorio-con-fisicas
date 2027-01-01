/**
 * Tools for the detailed drawings: gradients, metal, wood and coins.
 */
import { shadeColor } from '../core/colors.js';
import { state } from '../core/state.js';
import { SCREEN_W } from '../core/constants.js';
import { canvas } from '../core/page.js';
import { fillDot, fillRoundRect, tracePath } from './strokes.js';

// Each drawing is made once, at screen resolution, and reused as an image.
const artCache = new Map();

/**
 * Draws something once into an image and reuses it. `unit` is the size in pixels of 100 drawing
 * units; `width` and `height` are the size of the drawing in those units; `min` is the lowest zoom.
 */
export function cachedDrawing(key, unit, width, height, paint, min = 0) {
  const zoom = Math.max(
    min,
    Math.min(4, ((unit / 100) * canvas.width) / (SCREEN_W * state.screenCount))
  );
  key += '|' + zoom.toFixed(3);
  let image = artCache.get(key);
  if (image) {
    return image;
  }
  if (artCache.size > 160) {
    artCache.delete(artCache.keys().next().value);
  }
  image = document.createElement('canvas');
  image.width = Math.max(1, Math.ceil(width * zoom));
  image.height = Math.max(1, Math.ceil(height * zoom));
  const pen = image.getContext('2d');
  pen.scale(zoom, zoom);
  pen.translate(width / 2, height / 2);
  paint(pen);
  artCache.set(key, image);
  return image;
}

/** Adds colors to a gradient, evenly spaced or at an exact position with [position, color]. */
export function gradientStops(gradient, list) {
  list.forEach((stop, i) =>
    gradient.addColorStop(
      Array.isArray(stop) ? stop[0] : i / (list.length - 1),
      Array.isArray(stop) ? stop[1] : stop
    )
  );
  return gradient;
}

/** Left-to-right gradient. */
export function horizontalGradient(pen, x0, x1, ...colors) {
  return gradientStops(pen.createLinearGradient(x0, 0, x1, 0), colors);
}

/** Top-to-bottom gradient. */
export function verticalGradient(pen, y0, y1, ...colors) {
  return gradientStops(pen.createLinearGradient(0, y0, 0, y1), colors);
}

/** Round gradient that makes a circle look like a ball. */
export function radialGradient(pen, x, y, radius, ...colors) {
  return gradientStops(
    pen.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.08, x, y, radius),
    colors
  );
}

// Tones of silver metal.
export const CHROME_STOPS = ['#76838e', '#eef4f8', '#b3bfc9', '#dfe7ec', '#6c7984'];

// Tones of gold metal.
export const GOLD_STOPS = ['#8f5c14', '#ffe8a0', '#e3aa35', '#fbd873', '#8a5510'];

/** Five tones of a color, to make a surface look curved. */
export function round5(color) {
  return [
    shadeColor(color, -0.42),
    color,
    shadeColor(color, 0.22),
    color,
    shadeColor(color, -0.48)
  ];
}

/** Strokes the outline of the current path. */
export function strokeOutline(pen, color, width) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.lineJoin = 'round';
  pen.stroke();
}

/** Writes centered text. */
export function drawText(
  pen,
  text,
  x,
  y,
  size,
  color,
  max,
  font = '600 {}px Fredoka,"Nunito Sans",sans-serif'
) {
  pen.font = font.replace('{}', size);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = color;
  pen.fillText(text, x, y, max);
}

/** Traces a star. */
export function starPath(pen, x, y, outer, inner = 0.45, points = 5) {
  return tracePath(
    pen,
    Array.from({ length: points * 2 }, (_, i) => {
      const angle = (i * Math.PI) / points - Math.PI / 2;
      const radius = i % 2 ? outer * inner : outer;
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    })
  );
}

/** Draws a coin. */
export function drawCoin(pen, x, y, radius) {
  pen.fillStyle = '#9a6414';
  pen.beginPath();
  pen.ellipse(x, y + radius * 0.22, radius, radius * 0.5, 0, 0, 7);
  pen.fill();
  pen.fillStyle = horizontalGradient(pen, x - radius, x + radius, '#f0b93c', '#fff0b8', '#e0a02a');
  pen.beginPath();
  pen.ellipse(x, y, radius, radius * 0.5, 0, 0, 7);
  pen.fill();
}

/** Draws a shape with a neon glow. */
export function drawGlowing(pen, color, blur, paintShape) {
  pen.save();
  pen.shadowColor = color;
  pen.shadowBlur = blur * pen.getTransform().a;
  paintShape();
  paintShape();
  pen.restore();
}

/** Traces an arch (the top of a classic machine). */
export function traceArch(pen, x, y, width, bottom) {
  pen.beginPath();
  pen.moveTo(x, bottom);
  pen.lineTo(x, y + width * 0.42);
  pen.bezierCurveTo(x, y + width * 0.1, x + width * 0.24, y, x + width / 2, y);
  pen.bezierCurveTo(x + width * 0.76, y, x + width, y + width * 0.1, x + width, y + width * 0.42);
  pen.lineTo(x + width, bottom);
  pen.closePath();
}

/** Draws a wooden board with its grain. `up` makes the grain vertical. */
export function drawWood(pen, tone, x, y, width, height, radius, up) {
  pen.save();
  pen.beginPath();
  pen.roundRect(x, y, width, height, radius);
  pen.fillStyle = up
    ? horizontalGradient(
        pen,
        x,
        x + width,
        shadeColor(tone, -0.3),
        tone,
        shadeColor(tone, 0.12),
        tone,
        shadeColor(tone, -0.34)
      )
    : verticalGradient(pen, y, y + height, shadeColor(tone, 0.16), tone, shadeColor(tone, -0.18));
  pen.fill();
  pen.clip();
  pen.strokeStyle = shadeColor(tone, -0.42);
  pen.globalAlpha = 0.4;
  pen.lineWidth = 0.7;
  for (let line = 1; line < (up ? width : height) / 4.5; line++) {
    const offset = line * 4.5;
    pen.beginPath();
    for (let step = 0; step <= 10; step++) {
      const along = step / 10;
      const wave = Math.sin(along * 7 + line * 1.7) * 1.3;
      if (up) {
        pen.lineTo(x + offset + wave, y + height * along);
      } else {
        pen.lineTo(x + width * along, y + offset + wave);
      }
    }
    pen.stroke();
  }
  pen.restore();
}

/** Draws screws at the given points. */
export function drawScrews(pen, ...points) {
  return points.forEach(([x, y]) => {
    pen.fillStyle = '#5d3b0c';
    fillDot(pen, x + 0.3, y + 0.5, 1.7);
    pen.fillStyle = '#ffe08a';
    fillDot(pen, x, y, 1.4);
  });
}

/** Draws the metal frame of a window. */
export function drawBezel(pen, metal, x, y, width, height, radius = 6) {
  fillRoundRect(pen, horizontalGradient(pen, x, x + width, ...metal), x, y, width, height, radius);
  pen.strokeStyle = '#0005';
  pen.lineWidth = 0.8;
  pen.stroke();
  fillRoundRect(pen, '#160d14', x + 3.4, y + 3.4, width - 6.8, height - 6.8, radius - 2);
}

/** Draws the prize tray, with coins unless told otherwise. */
export function drawTray(pen, metal, y, coins = true, width = 56) {
  fillRoundRect(
    pen,
    horizontalGradient(pen, -width / 2, width / 2, ...metal),
    -width / 2,
    y,
    width,
    13,
    [3, 3, 8, 8]
  );
  fillRoundRect(pen, '#1a1016', -width / 2 + 4, y + 2.5, width - 8, 7.5, [2, 2, 5, 5]);
  if (coins) {
    for (const [x, offsetY] of [
      [-14, 8],
      [2, 8.5],
      [13, 8],
      [-6, 6.5],
      [7, 6.3]
    ]) {
      drawCoin(pen, x, y + offsetY, 5);
    }
  }
}

/** Shadow under the machine. */
export function drawBaseShadow(pen) {
  pen.fillStyle = '#0005';
  pen.beginPath();
  pen.ellipse(0, 76, 47, 2.6, 0, 0, 7);
  pen.fill();
}
