/**
 * Color picker with a wheel.
 */
import { T } from '../core/i18n.js';
import { markUndoPoint } from '../undo.js';
import { FOLDER_MODELS } from '../drawing/folder-models.js';
import { textureColors } from '../drawing/textures.js';
import { requestPaint } from '../physics/loop.js';
import { globeModel } from '../gacha/capsule-machine.js';
import { SLOT_MODELS } from '../gacha/slot-machine.js';
import { showMenu } from './menu.js';

/**
 * Color wheel: the angle is the hue, the distance to the center the saturation, and the slider the
 * brightness (HSV model).
 */
export function openColorPicker(target, point, home, name = T('Color'), all) {
  let first = true;
  const size = 208;
  const radius = size / 2 - 4;
  const box = document.createElement('div');
  const wheel = document.createElement('canvas');
  const pen = wheel.getContext('2d');
  const brightness = document.createElement('input');
  const hex = document.createElement('input');
  box.className = 'wheel';
  wheel.width = wheel.height = size;
  brightness.type = 'range';
  brightness.min = 15;
  brightness.max = 100;
  brightness.id = 'bright';
  brightness.setAttribute('aria-label', T('Brillo'));
  hex.id = 'hex';
  hex.maxLength = 7;
  hex.spellcheck = false;
  hex.setAttribute('aria-label', T('Código del color'));
  wheel.setAttribute('aria-label', T('Rueda de color'));
  let hue = 0;
  let saturation = 0;
  let value = 1;
  const toRgb = (hue, saturation, value) =>
    [5, 3, 1].map(offset => {
      const color = (offset + hue / 60) % 6;
      return Math.round(
        255 * (value - value * saturation * Math.max(0, Math.min(color, 4 - color, 1)))
      );
    });
  const readHex = text => {
    const [red, green, blue] = [1, 3, 5].map(col => parseInt(text.slice(col, col + 2), 16) / 255);
    const max = Math.max(red, green, blue);
    const range = max - Math.min(red, green, blue);
    value = Math.max(0.15, max);
    saturation = max ? range / max : 0;
    hue = range
      ? (60 *
          (max === red
            ? (green - blue) / range + 6
            : max === green
              ? (blue - red) / range + 2
              : (red - green) / range + 4)) %
        360
      : 0;
  };
  const render = () => {
    const image = pen.createImageData(size, size);
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const dx = col - size / 2;
        const dy = row - size / 2;
        const distance = Math.hypot(dx, dy);
        if (distance <= radius) {
          image.data.set(
            [
              ...toRgb(
                ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360,
                distance / radius,
                value
              ),
              255
            ],
            (row * size + col) * 4
          );
        }
      }
    }
    pen.putImageData(image, 0, 0);
    const hueAngle = (hue * Math.PI) / 180;
    pen.beginPath();
    pen.arc(
      size / 2 + Math.cos(hueAngle) * saturation * radius,
      size / 2 + Math.sin(hueAngle) * saturation * radius,
      8,
      0,
      7
    );
    pen.lineWidth = 5;
    pen.strokeStyle = '#1c2b30';
    pen.stroke();
    pen.lineWidth = 2.5;
    pen.strokeStyle = '#fff';
    pen.stroke();
  };
  const currentHex = () =>
    '#' +
    toRgb(hue, saturation, value)
      .map(channel => channel.toString(16).padStart(2, '0'))
      .join('');
  const apply = () => {
    if (first) {
      first = false;
      markUndoPoint();
    }
    target.tint = currentHex();
    hex.value = target.tint;
    brightness.value = value * 100;
    render();
    requestPaint();
  };
  const pickAt = event => {
    const bounds = wheel.getBoundingClientRect();
    const dx = event.clientX - bounds.left - bounds.width / 2;
    const dy = event.clientY - bounds.top - bounds.height / 2;
    hue = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    saturation = Math.min(1, Math.hypot(dx, dy) / ((radius * bounds.width) / size));
    apply();
  };
  wheel.onpointerdown = event => {
    wheel.setPointerCapture(event.pointerId);
    pickAt(event);
  };
  wheel.onpointermove = event => {
    if (wheel.hasPointerCapture(event.pointerId)) {
      pickAt(event);
    }
  };
  brightness.oninput = () => {
    value = brightness.value / 100;
    apply();
  };
  hex.oninput = () => {
    if (/^#[0-9a-f]{6}$/i.test(hex.value)) {
      readHex(hex.value);
      apply();
    }
  };
  readHex(
    target.tint ||
      (target.board
        ? '#1a1a1a'
        : target.gacha
          ? (SLOT_MODELS[target.skin] || globeModel(target)).main
          : FOLDER_MODELS[target.look]
            ? FOLDER_MODELS[target.look].main
            : target.tex
              ? textureColors(target)[0]
              : target.color)
  );
  hex.value = currentHex();
  brightness.value = value * 100;
  render();
  const quick = document.createElement('div');
  quick.className = 'cols';
  for (const color of [
    '#ff5d73',
    '#ff8fc7',
    '#ffc145',
    '#2fb5a5',
    '#3d8bfd',
    '#9b6bf2',
    '#f3efe6',
    '#23272b'
  ]) {
    const swatch = document.createElement('span');
    swatch.tabIndex = 0;
    swatch.setAttribute('role', 'button');
    swatch.setAttribute('aria-label', T('Color ') + color);
    swatch.style.background = color;
    swatch.onclick = () => {
      readHex(color);
      apply();
    };
    swatch.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        swatch.onclick();
      }
    };
    quick.append(swatch);
  }
  box.append(quick, wheel, brightness, hex);
  showMenu(
    point,
    name,
    [
      { node: box },
      {
        row: [
          [
            T('Quitar color'),
            () => {
              target.tint = null;
            }
          ],
          ...(all ? [[T('En todas'), () => all(target.tint || null)]] : []),
          [T('Listo'), () => {}]
        ]
      }
    ],
    { back: home }
  );
}
