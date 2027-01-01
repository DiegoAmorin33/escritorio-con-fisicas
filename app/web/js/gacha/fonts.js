/**
 * Letters of the signs: fonts and sizes to fit the space.
 */
import { showToast } from '../core/toast.js';
import { textColorOn } from '../core/colors.js';
import { state } from '../core/state.js';
import { T } from '../core/i18n.js';
import { sendToHost } from '../core/host.js';
import { markUndoPoint } from '../undo.js';
import { fillRoundRect } from '../drawing/strokes.js';
import { wakeAll } from '../physics/loop.js';
import { repaintMenu } from '../menus/menu.js';
import { tiersOf } from '../tierlist/tiers.js';

const PRIZE_FONTS = {
  fredoka: [T('Redonda'), 'Fredoka', 600, 1],
  lilita: [T('Gruesa'), 'Lilita One', 400, 1.06],
  bangers: [T('Cómic'), 'Bangers', 400, 1.12],
  pixel: [T('Píxel'), 'Press Start 2P', 400, 0.72],
  orbitron: [T('Futurista'), 'Orbitron', 900, 0.9],
  marker: [T('Rotulador'), 'Permanent Marker', 400, 1],
  cinzel: [T('Épica'), 'Cinzel', 800, 0.98],
  pacifico: [T('Caligrafía'), 'Pacifico', 400, 0.98]
};

/** Data of a font: the chosen one or the default one. */
function prizeFont(font) {
  return (
    PRIZE_FONTS[font] ||
    (font?.startsWith('win:') ? [font.slice(4), font.slice(4), 700, 1] : PRIZE_FONTS.fredoka)
  );
}

/** CSS text of a font at the given size. */
function prizeFontCss(font, px) {
  const [, name, weight, ratio] = prizeFont(font);
  return `${weight} ${Math.max(5, px * ratio).toFixed(1)}px "${name.replace(/["\\]/g, '')}",Fredoka,"Nunito Sans",sans-serif`;
}

/** Loads a font before using it on the canvas. */
export function loadPrizeFont(font) {
  return document.fonts?.load(prizeFontCss(font, 40), 'Añg').catch(() => {});
}

/**
 * Text centred by the height of its capitals. It shrinks if it does not fit, without squashing the
 * letters.
 */
export function fitText(pen, text, x, y, size, font, maxWidth) {
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  pen.font = prizeFontCss(font, size);
  const width = pen.measureText(text).width;
  if (width > maxWidth) {
    pen.font = prizeFontCss(font, (size *= (maxWidth / width) * 0.99));
  }
  const metrics = pen.measureText(text);
  const capHeight = pen.measureText('H').actualBoundingBoxAscent;
  return {
    w: Math.min(maxWidth, metrics.width),
    h: capHeight,
    px: size,
    put: color => {
      pen.fillStyle = color;
      pen.fillText(text, x, y + capHeight / 2, maxWidth);
    }
  };
}

/** Draws a label as wide as its text. */
export function drawBadge(pen, text, color, x, y, size, font, maxWidth) {
  const pad = size * 0.8;
  const fitted = fitText(pen, text, x, y, size, font, maxWidth - pad * 2);
  const height = Math.max(fitted.h * 2.3, size * 1.5);
  const width = Math.max(height * 1.5, fitted.w + pad * 2);
  fillRoundRect(pen, color, x - width / 2, y - height / 2, width, height, height / 2);
  fitted.put(textColorOn(color));
  return { w: width, h: height };
}

/** List of the fonts installed in Windows. */
function windowsFontRows(item) {
  if (!state.windowsFonts) {
    sendToHost({ t: 'letras' });
    return [{ cap: T('Buscando las letras de tu Windows…') }];
  }
  const select = document.createElement('select');
  select.className = 'letras';
  select.setAttribute('aria-label', T('Letras de tu Windows'));
  select.append(
    new Option(T('Elegir entre ') + state.windowsFonts.length + '…', ''),
    ...state.windowsFonts.map(name => {
      const option = new Option(name, 'win:' + name);
      option.style.fontFamily = `"${name.replace(/["\\\\]/g, '')}"`;
      return option;
    })
  );
  select.value = item.font?.startsWith('win:') ? item.font : '';
  select.onchange = () => {
    if (!select.value) {
      return;
    }
    markUndoPoint();
    item.font = select.value;
    repaintMenu?.();
    wakeAll();
  };
  return [
    { cap: T('Letras de tu Windows') },
    { node: select },
    ...(item.font?.startsWith('win:')
      ? [
          {
            pics: [
              [
                T('Así se ve'),
                () => {},
                true,
                (pen, width, height) =>
                  drawBadge(
                    pen,
                    tiersOf(item).at(-1)[0],
                    tiersOf(item).at(-1)[1],
                    width / 2,
                    height / 2,
                    21,
                    item.font,
                    width - 4
                  ),
                250,
                44
              ]
            ]
          }
        ]
      : [])
  ];
}

/** Submenu to choose the font of the prize. */
export function prizeFontMenu(item) {
  const top = tiersOf(item).at(-1);
  const [name, color] = top;
  const fontOption = key => [
    PRIZE_FONTS[key][0],
    () => {
      item.font = key === 'fredoka' ? undefined : key;
    },
    (PRIZE_FONTS[item.font] || item.font ? item.font : 'fredoka') === key,
    (pen, width, height) => drawBadge(pen, name, color, width / 2, height / 2, 21, key, width - 4),
    126,
    44
  ];
  return {
    sub: T('Letra del premio'),
    icon: 'text',
    val: prizeFont(item.font)[0],
    rows: () => [
      { pics: Object.keys(PRIZE_FONTS).map(fontOption) },
      ...windowsFontRows(item),
      '-',
      [
        T('Usar esta letra en todos los gachas'),
        () => {
          for (const machine of state.items) {
            if (machine.gacha) {
              machine.font = item.font;
            }
          }
          showToast(T('Todos los gachas usan esta letra'));
        }
      ]
    ]
  };
}
