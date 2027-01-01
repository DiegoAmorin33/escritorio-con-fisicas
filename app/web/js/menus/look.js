/**
 * Look options shared by several menus: model, color, texture, size and depth.
 */
import { state } from '../core/state.js';
import { useOwnTexture } from '../core/images.js';
import { ICON_SIZE } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { folderImage } from '../drawing/boxes.js';
import { CHROME_STOPS, verticalGradient } from '../drawing/details.js';
import { drawIcon } from '../drawing/icons.js';
import { FOLDER_MODELS } from '../drawing/folder-models.js';
import { TEXTURES, WOOD_COLORS, texturePattern } from '../drawing/textures.js';
import { fillDot, fillRoundRect } from '../drawing/strokes.js';
import { requestPaint } from '../physics/loop.js';
import { rebuildBody } from '../physics/bodies.js';
import { releaseItem, setPhysics } from '../physics/power.js';
import {
  CAPSULE_MODELS,
  CAPSULE_SIZE,
  GLOBE_MODELS,
  capsuleHeap,
  capsuleModel,
  globeModel,
  paintCapsule
} from '../gacha/capsule-machine.js';
import { gachaPool } from '../gacha/draw-prize.js';
import { SLOT_MODELS, drawSymbol, isSlotMachine } from '../gacha/slot-machine.js';
import { openColorPicker } from './color-picker.js';
import { showMenu } from './menu.js';
import { GACHA_TIERS } from '../tierlist/tiers.js';

/** Menu option with a texture sample. */
function textureOption(name, target) {
  return [
    T(name),
    () => {
      target.tex = name;
      target.tint = null;
    },
    target.tex === name && !target.tint,
    (pen, width, height) => {
      pen.beginPath();
      pen.roundRect(0, 0, width, height, 6);
      pen.clip();
      pen.scale(0.75, 0.75);
      pen.fillStyle = texturePattern({ tex: name });
      pen.fillRect(0, 0, width * 2, height * 2);
    },
    62,
    34
  ];
}

/** Menu rows with every texture and the option to use your own. */
export function textureRows(target) {
  const other = Object.keys(TEXTURES).filter(
    name => !WOOD_COLORS[name] && !name.startsWith('Madera')
  );
  return [
    { cap: T('Maderas') },
    {
      pics: Object.keys(TEXTURES)
        .filter(name => !other.includes(name))
        .map(name => textureOption(name, target))
    },
    { cap: T('Otros materiales') },
    { pics: other.map(name => textureOption(name, target)) },
    '-',
    {
      file: T('Mi propia textura…'),
      run: img => {
        target.tex = useOwnTexture(img);
        target.tint = null;
      }
    }
  ];
}

/** Draws a thumbnail, centered and to scale. */
function drawCentered(pen, width, height, unitHeight, paintShape) {
  const ratio = Math.min(width / 112, height / unitHeight);
  pen.translate(width / 2, height / 2);
  pen.scale(ratio, ratio);
  paintShape(pen);
}

/** Slot machine thumbnail for the menu. */
function drawSlotPreview(pen, model, main, list) {
  model.body(pen, main, T('Suerte'));
  const [winX, winY, winW, winH] = model.win;
  const paper = model.paper || ['#9d9aa6', '#fff', '#fff', '#9d9aa6'];
  for (let i = 0; i < 3; i++) {
    const reelW = winW / 3 - 1.2;
    const reelX = winX + i * (reelW + 1.8);
    pen.fillStyle = verticalGradient(pen, winY, winY + winH, ...paper);
    pen.fillRect(reelX, winY, reelW, winH);
    pen.save();
    pen.translate(reelX + reelW / 2, winY + winH / 2);
    if (list[i]?.ref) {
      drawIcon(pen, list[i].ref, reelW * 0.86);
    } else {
      drawSymbol(pen, [3, 0, 4][i], reelW * 0.95, model.neon);
    }
    pen.restore();
  }
  if (model.lever) {
    pen.strokeStyle = (model.lever[4] || CHROME_STOPS)[2];
    pen.lineWidth = 3.5;
    pen.beginPath();
    pen.moveTo(52, model.lever[2]);
    pen.lineTo(52, model.lever[2] - model.lever[3]);
    pen.stroke();
    pen.fillStyle = model.lever[0];
    fillDot(pen, 52, model.lever[2] - model.lever[3], 6.5);
  }
}

/** Capsule machine thumbnail for the menu. */
function drawGlobePreview(pen, model, main, cap) {
  model.back(pen, main);
  pen.save();
  model.glass(pen);
  pen.clip();
  capsuleHeap(model).forEach(([capsuleX, capsuleY], i) => {
    pen.save();
    pen.translate(capsuleX, capsuleY);
    pen.rotate(i * 2.3);
    pen.scale(CAPSULE_SIZE / 100, CAPSULE_SIZE / 100);
    paintCapsule(pen, GACHA_TIERS[(i * 3) % 5][1], cap || model.cap);
    pen.restore();
  });
  pen.restore();
  model.front(pen, main, T('Gacha'));
}

/** Menu rows with every gacha machine model. */
export function machineRows(item) {
  return [
    { cap: T('Tragaperras') },
    {
      pics: Object.entries(SLOT_MODELS).map(([key, model]) => [
        model.name,
        () => {
          item.skin = key;
          item.tint = null;
          item.dyes = undefined;
        },
        item.skin === key,
        (pen, width, height) =>
          drawCentered(pen, width, height, 160, pen =>
            drawSlotPreview(pen, model, model.main, gachaPool(item))
          ),
        74,
        104
      ])
    },
    { cap: T('Máquinas de cápsulas') },
    {
      pics: Object.entries(GLOBE_MODELS).map(([key, model]) => [
        model.name,
        () => {
          item.skin = key;
          item.tint = null;
          item.dyes = undefined;
        },
        !isSlotMachine(item) && globeModel(item) === model,
        (pen, width, height) =>
          drawCentered(pen, width, height, 160, pen =>
            drawGlobePreview(pen, model, model.main, item.cap)
          ),
        74,
        104
      ])
    }
  ];
}

const MACHINE_PARTS = {
  trim: T('Detalles y metal'),
  lever: T('Palanca'),
  reel: T('Fondo de los rodillos'),
  lamp: T('Luces'),
  crank: T('Perilla'),
  glass: T('Cristal'),
  caps: T('Cápsulas')
};

/** Submenu to change the color of each part of a gacha machine. */
export function machineColorMenu(item, point, home) {
  const model = SLOT_MODELS[item.skin] || globeModel(item);
  const again = () => showMenu(point, T('Colores'), rows(), { back: home, again });
  const list = isSlotMachine(item)
    ? ['trim', model.lever && 'lever', 'reel', model.bulbs && 'lamp']
    : ['trim', model.crank && 'crank', 'glass', 'caps'];
  const base = {
    trim: '#dfe7ec',
    lever: model.lever?.[0],
    reel: '#ffffff',
    lamp: model.lamp || '#ffd977',
    crank: '#dfe7ec',
    glass: '#cfe6ef',
    caps: '#ff6f82'
  };
  const rows = () => [
    colorMenu(item, point, again, item.skin === 'slot-cute' ? T('Lazos y botones') : T('Cuerpo')),
    ...list.filter(Boolean).map(part => {
      const proxyTarget = {
        color: base[part],
        get tint() {
          return item.dyes?.[part];
        },
        set tint(value) {
          const nextDyes = { ...item.dyes };
          if (value) {
            nextDyes[part] = value;
          } else {
            delete nextDyes[part];
          }
          item.dyes = Object.keys(nextDyes).length ? nextDyes : undefined;
        }
      };
      return colorMenu(
        proxyTarget,
        point,
        again,
        item.skin === 'slot-cute' && part === 'trim' ? T('Cuerpo') : MACHINE_PARTS[part]
      );
    }),
    '-',
    [
      T('Colores de fábrica'),
      () => {
        item.tint = null;
        item.dyes = undefined;
      }
    ]
  ];
  return { sub: T('Colores'), icon: 'color', run: again };
}

/** Submenu to choose the capsule style. */
export function capsuleMenu(item) {
  return {
    sub: T('Cápsulas'),
    icon: 'gacha',
    val: CAPSULE_MODELS[capsuleModel(item)],
    rows: () => [
      {
        pics: Object.entries(CAPSULE_MODELS).map(([key, name]) => [
          name,
          () => {
            item.cap = key;
          },
          capsuleModel(item) === key,
          (pen, width, height) =>
            drawCentered(pen, width, height, 112, pen => paintCapsule(pen, '#ff5d73', key)),
          62,
          58
        ])
      }
    ]
  };
}

/** Thumbnails of every folder model. */
export function folderLookOptions(item) {
  return {
    pics: [
      [
        T('Caja'),
        () => {
          item.look = 'box';
        },
        !folderImage(item),
        (pen, width, height) =>
          drawCentered(pen, width, height, 108, pen => {
            pen.fillStyle = '#2a1a0e';
            pen.fillRect(-48, -48, 96, 96);
            pen.fillStyle = texturePattern({ tex: item.tex });
            pen.fillRect(-48, -24, 96, 72);
            pen.fillStyle = TEXTURES[item.tex]?.[1] || '#5a331c';
            pen.fillRect(-48, -48, 7, 96);
            pen.fillRect(41, -48, 7, 96);
            fillRoundRect(pen, '#f6f1e7', -34, 0, 68, 24, 4);
          })
      ],
      ...Object.entries(FOLDER_MODELS).map(([key, model]) => [
        model.name,
        () => {
          item.look = key;
          item.tint = null;
        },
        item.look === key,
        (pen, width, height) =>
          drawCentered(pen, width, height, 108, pen => model.paint(pen, model.main))
      ])
    ]
  };
}

/** Row to use your own picture as the folder image. */
export function ownFolderImageRow(item) {
  return {
    file: T('Usar una imagen mía…'),
    run: img => {
      item.cover = img.pic;
      item.look = 'mine';
    }
  };
}

/** Submenu to choose the depth of an item, a shelf, the bin or a marked part of the background. */
export function depthMenu(target, apply, name = T('Profundidad')) {
  return {
    sub: name,
    icon: 'depth',
    val: target.z,
    rows: () => depthChoiceRows(() => target.z, apply)
  };
}

/** Texture submenu. */
export function textureMenu(target) {
  return {
    sub: T('Textura'),
    icon: 'mat',
    val: TEXTURES[target.tex] ? T(target.tex) : T('La mía'),
    rows: () => textureRows(target)
  };
}

/** Row that opens the color picker. */
export function colorMenu(target, point, home, name = T('Color'), all) {
  return { sub: name, icon: 'color', run: () => openColorPicker(target, point, home, name, all) };
}

/** Size submenu. */
export function sizeMenu(item) {
  const max = item.kind === 'box' ? 240 : 14000 / ICON_SIZE;
  const min = item.kind === 'box' ? 80 : 3400 / ICON_SIZE;
  const now = () => (item.size / ICON_SIZE) * 100;
  return {
    sub: T('Tamaño'),
    icon: 'size',
    val: Math.round(now()) + ' %',
    rows: () => [
      {
        range: T('Tamaño'),
        min: Math.ceil(min),
        max: Math.floor(max),
        get: now,
        set: percent => {
          item.size = (ICON_SIZE * percent) / 100;
          rebuildBody(item);
          releaseItem(item);
          if (!state.physicsOn) {
            setPhysics(false);
          }
        }
      }
    ]
  };
}

/** Changes the hitbox of an icon and shows it for a moment. */
export function setHitbox(item, shape) {
  item.shape = shape;
  item.turn = 0;
  item.peek = performance.now() + 2500;
  setTimeout(requestPaint, 2550);
  rebuildBody(item);
  releaseItem(item);
  if (!state.physicsOn) {
    setPhysics(false);
  }
}

/** Lets the color picker, which always changes `tint`, change another field instead. */
export function colorProxy(target, key, color, after) {
  return {
    color,
    get tint() {
      return target[key];
    },
    set tint(value) {
      if (value) {
        target[key] = value;
      } else {
        delete target[key];
      }
      after?.();
    }
  };
}

/** Buttons from 1 to 10 to choose the depth. */
export function depthChoiceRows(get, set) {
  return [
    {
      cap: T('1 es detrás y 10 es delante. Lo normal es 5'),
      row: [1, 2, 3, 4, 5].map(depth => [String(depth), () => set(depth), get() === depth])
    },
    { row: [6, 7, 8, 9, 10].map(depth => [String(depth), () => set(depth), get() === depth]) }
  ];
}
