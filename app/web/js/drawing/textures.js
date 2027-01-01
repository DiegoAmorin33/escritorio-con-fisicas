/**
 * Textures: wood and other materials, drawn once and reused.
 */
import { shadeColor } from '../core/colors.js';
import { ctx } from '../core/page.js';

// Shelf materials: [color, shadow, light].
export const TEXTURES = {
  'Madera clara': ['#d9a15f', '#b97f42', '#efc488'],
  'Madera oscura': ['#7a4a2b', '#5a331c', '#9c6843'],
  Metal: ['#9fb0b8', '#7d8f98', '#d3dee2'],
  Piedra: ['#8d8a85', '#6f6c68', '#aeaaa4']
};

export const patternCache = {};

export const ownTextures = {};

export const WOOD_COLORS = {
  Pino: '#e6c088',
  Roble: '#c18a4c',
  Abedul: '#eadcc2',
  Cerezo: '#b0583a',
  Caoba: '#74291d',
  Nogal: '#5c3d28',
  Ébano: '#2f2725',
  Blanca: '#eeebe4',
  Gris: '#98948c',
  Azul: '#4a7da6',
  Celeste: '#8fc3dc',
  Verde: '#5c8d63',
  Roja: '#ba4238',
  Rosa: '#e39aae',
  Amarilla: '#e4b53d',
  Morada: '#77589f'
};

/** Colors of a shelf's material, tinted or not: [color, shadow, light]. */
export function textureColors(shelf) {
  return shelf.tint
    ? [shelf.tint, shadeColor(shelf.tint, -0.3), shadeColor(shelf.tint, 0.35)]
    : TEXTURES[shelf.tex] || TEXTURES['Madera oscura'];
}

/** Creates the repeating pattern used to paint a material. */
export function texturePattern(shelf) {
  const key = shelf.tex + (shelf.tint || '');
  if (patternCache[key]) {
    return patternCache[key];
  }
  if (Object.keys(patternCache).length > 80) {
    for (const oldKey in patternCache) {
      delete patternCache[oldKey];
    }
  }
  const img = ownTextures[shelf.tex];
  const tile = document.createElement('canvas');
  const pen = tile.getContext('2d');
  tile.width = img ? img.width : 240;
  tile.height = img ? img.height : 96;
  if (img) {
    pen.drawImage(img, 0, 0);
    if (shelf.tint) {
      pen.globalCompositeOperation = 'color';
      pen.fillStyle = shelf.tint;
      pen.fillRect(0, 0, tile.width, tile.height);
      pen.globalCompositeOperation = 'destination-in';
      pen.drawImage(img, 0, 0);
    }
    return (patternCache[key] = ctx.createPattern(tile, 'repeat'));
  }
  const [base, dark] = textureColors(shelf);
  pen.fillStyle = base;
  pen.fillRect(0, 0, 240, 96);
  pen.strokeStyle = pen.fillStyle = dark;
  pen.globalAlpha = 0.45;
  if (shelf.tex === 'Piedra') {
    for (let i = 0; i < 90; i++) {
      pen.fillRect((i * 97) % 240, (i * 53) % 96, 3 + (i % 4), 2 + (i % 3));
    }
  } else if (shelf.tex === 'Metal') {
    for (let y = 0; y < 96; y += 4) {
      pen.fillRect(0, y, 240, 1);
    }
  } else {
    // Grain: thin lines that bend around a few knots and match up when repeated
    const knots = [
      [62, 9, 5],
      [188, 40, 7],
      [96, 72, 6]
    ];
    const light = shadeColor(base, 0.16);
    for (let i = 0; i < 38; i++) {
      const y = i * 2.55 + 1;
      pen.globalAlpha = 0.16 + ((i * 7) % 5) * 0.08;
      pen.strokeStyle = i % 4 === 1 ? light : dark;
      pen.lineWidth = 0.6 + ((i * 5) % 3) * 0.35;
      pen.beginPath();
      for (let x = 0; x <= 240; x += 6) {
        let waveY = y + Math.sin((x / 240) * Math.PI * 2 + i * 0.22) * 1.8;
        for (const [knotX, knotY, knotSize] of knots) {
          const distance = waveY - knotY;
          waveY +=
            Math.sign(distance || 1) *
            knotSize *
            Math.exp(-((x - knotX) ** 2) / 260 - (distance * distance) / 90);
        }
        if (x) {
          pen.lineTo(x, waveY);
        } else {
          pen.moveTo(x, waveY);
        }
      }
      pen.stroke();
    }
    pen.globalAlpha = 0.55;
    pen.fillStyle = dark;
    for (const [knotX, knotY, knotSize] of knots) {
      pen.beginPath();
      pen.ellipse(knotX, knotY, knotSize * 0.95, knotSize * 0.42, 0, 0, 7);
      pen.fill();
    }
  }
  return (patternCache[key] = ctx.createPattern(tile, 'repeat'));
}

/** Prepares the three tones of each wood. Called once, from main.js. */
export function setUpTextures() {
  for (const [name, color] of Object.entries(WOOD_COLORS)) {
    TEXTURES[name] = [color, shadeColor(color, -0.3), shadeColor(color, 0.3)];
  }
}
