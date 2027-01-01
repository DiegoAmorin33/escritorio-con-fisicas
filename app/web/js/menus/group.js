/**
 * Menu for several selected items: line up, resize and group.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { FLOOR_Y, ICON_SIZE, MID_DEPTH, SCREEN_W, floorY, looseFilter } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { setBoardMode, turnIntoGacha } from '../boxes/boxes.js';
import { countLabel, groupItems, setGroup } from '../boxes/selection.js';
import { bottomOf, removeSupport } from '../physics/supports.js';
import { setPinned } from '../physics/nails.js';
import { bin } from '../physics/bin.js';
import { addItem, rebuildBody, removeFromDesktop } from '../physics/bodies.js';
import { freezeItem, releaseItem, setPhysics } from '../physics/power.js';
import { PLANK_H, addShelf, plankHeights } from '../physics/shelves.js';
import { Body } from '../physics/engine.js';
import { isForm } from '../shapes/geometry.js';
import { densityMenu, formGroupRows } from '../shapes/menu.js';
import { depthChoiceRows } from './look.js';
import { showMenu } from './menu.js';
import { setItemDepth } from '../input/drag.js';
import { askThrowAway } from '../input/drop-in-bin.js';
import { freeEdges } from '../tierlist/edges.js';
import { openTierEditor } from '../tierlist/editor.js';
import { BOARD_FOOT, TAG_W, TILE_GAP } from '../tierlist/names.js';

/**
 * Lines items up from left to right, in more rows if they do not fit, and looks for a free spot
 * that covers nothing.
 */
function lineUpGroup() {
  const list = groupItems()
    .filter(item => !item.hang && !isForm(item))
    .sort((first, second) => first.body.position.x - second.body.position.x);
  if (!list.length) {
    return;
  }
  const cell =
    Math.max(...list.map(item => item.body.bounds.max.x - item.body.bounds.min.x)) +
    ICON_SIZE * 0.2;
  const depth = list[0].z;
  const [left, right] = state.physicsOn ? freeEdges(depth) : freeEdges();
  const cols = Math.max(1, Math.min(list.length, Math.floor((right - left - 12) / cell)));
  const rows = Math.ceil(list.length / cols);
  const baseY = Math.min(
    state.physicsOn ? floorY(depth) : FLOOR_Y - ICON_SIZE * 0.5,
    Math.max(...list.map(bottomOf))
  );
  const startX = Math.min(...list.map(item => item.body.bounds.min.x));
  const others = state.items.filter(
    other => !list.includes(other) && !other.board && !isForm(other)
  );
  const isTaken = (x, y) =>
    others.some(
      other =>
        other.body.bounds.max.x > x + 2 &&
        other.body.bounds.min.x < x + cols * cell - 2 &&
        other.body.bounds.max.y > y - rows * cell + 2 &&
        other.body.bounds.min.y < y - 2
    ) ||
    (bin.x < x + cols * cell && bin.x + bin.w > x && bin.y < y && bin.y + bin.h > y - rows * cell);
  let best = null;
  for (let y = baseY; !best && y - rows * cell > 0; y -= ICON_SIZE / 2) {
    for (let distance = 0; distance < SCREEN_W * state.screenCount; distance += ICON_SIZE / 3) {
      for (const side of [1, -1]) {
        const x = startX + distance * side;
        if (x >= left + 6 && x + cols * cell <= right - 6 && !isTaken(x, y)) {
          best = { x, y };
          break;
        }
      }
      if (best) {
        break;
      }
    }
  }
  best ||= { x: Math.max(left + 6, Math.min(right - 6 - cols * cell, startX)), y: baseY };
  list.forEach((item, index) => {
    releaseItem(item);
    if (item.pin) {
      setPinned(item, false);
    }
    removeSupport(item);
    item.turn = 0;
    item.tilt = 0;
    item.thrown = false;
    Body.setAngle(item.body, 0);
    Body.setPosition(item.body, {
      x: best.x + ((index % cols) + 0.5) * cell,
      y:
        best.y -
        Math.floor(index / cols) * cell -
        (item.body.bounds.max.y - item.body.bounds.min.y) / 2
    });
    freezeItem(item);
  });
}

/** Rectangle around several items. */
function boundsAround(list) {
  const bounds = list.map(item => item.body.bounds);
  const x = Math.min(...bounds.map(box => box.min.x));
  const y = Math.min(...bounds.map(box => box.min.y));
  return {
    x,
    y,
    w: Math.max(...bounds.map(box => box.max.x)) - x,
    h: Math.max(...bounds.map(box => box.max.y)) - y
  };
}

/** Creates a box, tier list or gacha machine with the selected icons already inside. */
function groupIntoBox(mode) {
  const list = groupItems().filter(entry => !entry.kind && !entry.hang);
  if (!list.length) {
    return showToast(T('Dentro solo van iconos sueltos'));
  }
  const area = state.groupRect || boundsAround(list);
  list.forEach(entry => {
    removeFromDesktop(entry);
    entry.rar = undefined;
    entry.thrown = false;
    entry.tilt = 0;
  });
  const name =
    mode === 'tier'
      ? T('Mi tier list')
      : mode === 'gacha'
        ? T('Mi gacha')
        : T('Caja ') + state.nextId;
  const box = addItem(
    { name, kind: 'box', size: ICON_SIZE * 1.35, tex: 'Madera clara', inside: list },
    area.x + area.w / 2,
    area.y + area.h / 2
  );
  box.pop = 1;
  if (mode === 'tier') {
    setBoardMode(box, true, {
      x: area.x,
      y: area.y,
      w: Math.max(TAG_W + ICON_SIZE * 4 + TILE_GAP * 6, area.w),
      h: Math.max(BOARD_FOOT + 160, area.h)
    });
  } else {
    if (mode === 'gacha') {
      turnIntoGacha(box);
    }
    if (!state.physicsOn) {
      setPhysics(false);
    }
  }
  setGroup([]);
  showToast(T('{0} en {1}', countLabel(list.length), box.name));
  if (mode === 'tier') {
    openTierEditor(box);
  }
}

/** Creates a shelf unit around the selection, with everything resting on its planks. */
function groupOnShelf() {
  const list = groupItems().filter(
    item =>
      !item.hang &&
      !isForm(item) &&
      item.body.bounds.max.y - item.body.bounds.min.y < ICON_SIZE * 1.55
  );
  if (!list.length) {
    return showToast(T('Eso no cabe en una estantería'));
  }
  const area = state.groupRect || boundsAround(list);
  const cell = Math.max(...list.map(item => item.body.bounds.max.x - item.body.bounds.min.x)) + 6;
  const [left, right] = freeEdges(MID_DEPTH);
  let width = Math.max(area.w, cell + 16);
  let cols;
  let rows;
  let height;
  for (; ; width += cell) {
    cols = Math.max(1, Math.floor((width - 12) / cell));
    rows = Math.ceil(list.length / cols);
    height = Math.max(area.h, rows * ICON_SIZE * 1.72 + PLANK_H + 2);
    if (height < FLOOR_Y * 0.8 || width + cell > right - left - 12) {
      break;
    }
  }
  height = Math.min(height, FLOOR_Y - 8);
  const x = Math.max(left + 6, Math.min(right - width - 6, area.x + area.w / 2 - width / 2));
  const y = Math.max(ICON_SIZE * 0.3, Math.min(FLOOR_Y - height, area.y));
  const shelf = addShelf(x, y, width, height, 'Madera clara');
  const heights = plankHeights(shelf).slice(-rows);
  // What is above stays above, and what is on the left stays on the left
  list.sort((first, second) => first.body.position.y - second.body.position.y);
  for (let row = 0; row < rows; row++) {
    list
      .slice(row * cols, row * cols + cols)
      .sort((first, second) => first.body.position.x - second.body.position.x)
      .forEach((item, index, rowItems) => {
        if (item.pin) {
          setPinned(item, false);
        }
        releaseItem(item);
        removeSupport(item);
        item.z = shelf.z;
        Object.assign(item.body.collisionFilter, looseFilter(item.z));
        item.turn = 0;
        item.tilt = 0;
        item.thrown = false;
        item.ghost = false;
        Body.setAngle(item.body, 0);
        const bounds = item.body.bounds;
        const spacing = Math.min(width / rowItems.length, cell * 1.3);
        Body.setPosition(item.body, {
          x: x + width / 2 + (index - (rowItems.length - 1) / 2) * spacing,
          y: heights[Math.min(row, heights.length - 1)] - (bounds.max.y - item.body.position.y)
        });
        freezeItem(item);
      });
  }
  setGroup([]);
  showToast(T('Estantería lista, con todo en su balda'));
}

/** Menu for several selected items. */
export function showGroupMenu(point) {
  const list = groupItems();
  const loose = list.filter(entry => !entry.hang);
  const icons = list.filter(entry => !entry.kind && !entry.hang);
  const solidOnly = list.every(isForm);
  const pinned = loose.length && loose.every(entry => entry.pin);
  const depth = list[0].z;
  showMenu(
    point,
    T('{0} seleccionadas', countLabel(list.length)),
    [
      ...formGroupRows(),
      ...(solidOnly
        ? []
        : [
            [T('Ordenar en fila'), lineUpGroup],
            {
              sub: T('Tamaño'),
              icon: 'size',
              rows: () => [
                {
                  range: T('Tamaño'),
                  min: 60,
                  max: 200,
                  get: () =>
                    list.find(entry => !entry.kind)
                      ? (list.find(entry => !entry.kind).size / ICON_SIZE) * 100
                      : (list[0].size / ICON_SIZE / 1.35) * 100,
                  set: percent => {
                    for (const item of groupItems()) {
                      if (!isForm(item)) {
                        item.size = ((ICON_SIZE * percent) / 100) * (item.kind ? 1.35 : 1);
                        rebuildBody(item);
                        releaseItem(item);
                      }
                    }
                    if (!state.physicsOn) {
                      setPhysics(false);
                    }
                  }
                }
              ]
            }
          ]),
      ...(state.waters.length ? [densityMenu(list)] : []),
      {
        sub: T('Profundidad'),
        icon: 'depth',
        val: list.every(entry => entry.z === depth) ? depth : T('Varias'),
        rows: () =>
          depthChoiceRows(
            () => (list.every(entry => entry.z === depth) ? depth : 0),
            newDepth =>
              loose.forEach(entry => {
                releaseItem(entry);
                setItemDepth(entry, newDepth);
              })
          )
      },
      [
        pinned ? T('Soltar todo') : T('Anclar todo aquí'),
        () => loose.forEach(entry => setPinned(entry, !pinned))
      ],
      '-',
      ...(solidOnly
        ? [
            [
              T('Quitar las formas'),
              () => {
                list.forEach(removeFromDesktop);
                setGroup([]);
              }
            ]
          ]
        : [{ cap: T('Crear con todo ya dentro') }, [T('Estantería'), groupOnShelf]]),
      ...(icons.length
        ? [
            [T('Caja'), () => groupIntoBox('box')],
            [T('Tier list'), () => groupIntoBox('tier')],
            [T('Gacha'), () => groupIntoBox('gacha')],
            '-',
            [TO_BIN_TEXT, () => askThrowAway(icons[0], icons)]
          ]
        : []),
      '-',
      [T('Quitar la selección'), () => setGroup([])]
    ],
    { home: () => showGroupMenu(point) }
  );
}

const TO_BIN_TEXT = T('Echar al cubo');
