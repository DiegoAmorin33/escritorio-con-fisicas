/**
 * Menu for creating things in an empty area of the desktop.
 */
import { state } from '../core/state.js';
import { ICON_SIZE } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { setBoardMode } from '../boxes/boxes.js';
import { addCradle, cradleCountRows } from '../physics/nails.js';
import { addOutline } from '../physics/outlines.js';
import { addItem, rebuildBody } from '../physics/bodies.js';
import { PLANK_H, addShelf, buildShelf } from '../physics/shelves.js';
import { addWater } from '../shapes/water.js';
import { setCreateMode } from '../shapes/editor.js';
import { showMenu } from './menu.js';
import { BOARD_FOOT, TAG_W, TILE_GAP } from '../tierlist/names.js';

/** Menu shown after drawing a rectangle in an empty spot. */
export function showCreateMenu(area, point) {
  showMenu(point, T('Crear aquí'), [
    [
      area.h > ICON_SIZE * 1.9 ? T('Estantería con baldas') : T('Estantería'),
      () => addShelf(area.x, area.y, area.w, Math.max(PLANK_H, area.h), 'Madera clara')
    ],
    [
      T('Rampa'),
      () => {
        const shelf = addShelf(
          area.x,
          area.y + area.h / 2 - PLANK_H / 2,
          Math.hypot(area.w, area.h),
          PLANK_H,
          'Metal'
        );
        shelf.x = area.x + area.w / 2 - shelf.w / 2;
        shelf.angle = Math.atan2(area.h, area.w);
        buildShelf(shelf);
      }
    ],
    [
      T('Caja (carpeta)'),
      () =>
        addItem(
          {
            name: T('Caja ') + state.nextId,
            kind: 'box',
            size: Math.max(
              ICON_SIZE * 1.1,
              Math.min(ICON_SIZE * 2.4, Math.min(area.w, area.h || area.w))
            ),
            tex: 'Madera clara',
            inside: []
          },
          area.x + area.w / 2,
          area.y + area.h / 2
        )
    ],
    [
      T('Tier list'),
      () => {
        const item = addItem(
          {
            name: T('Mi tier list'),
            kind: 'box',
            size: ICON_SIZE * 1.35,
            tex: 'Madera clara',
            inside: []
          },
          area.x + area.w / 2,
          area.y + area.h / 2
        );
        setBoardMode(item, true, {
          x: area.x,
          y: area.y,
          w: Math.max(TAG_W + ICON_SIZE + TILE_GAP * 3, area.w),
          h: Math.max(BOARD_FOOT + 160, area.h)
        });
      }
    ],
    {
      sub: T('Péndulo'),
      icon: 'hang',
      val: T('¿cuántos iconos?'),
      close: true,
      rows: () => cradleCountRows(count => addCradle(area.x, area.y, area.w, area.h, count))
    },
    [
      T('Agua'),
      () =>
        addWater([
          [
            [
              [area.x, area.y],
              [area.x + area.w, area.y],
              [area.x + area.w, area.y + area.h],
              [area.x, area.y + area.h]
            ]
          ]
        ])
    ],
    [T('Dibujar mis formas…'), () => setCreateMode()],
    [
      T('Contorno invisible'),
      () =>
        addOutline([
          { x: area.x, y: area.y },
          { x: area.x + area.w, y: area.y },
          { x: area.x + area.w, y: area.y + area.h },
          { x: area.x, y: area.y + area.h }
        ])
    ],
    [T('Cancelar'), () => {}]
  ]);
}

/** Turns a tier list or a gacha machine into a normal box. */
export function turnIntoBox(item) {
  if (item.board) {
    item.tint = null;
    setBoardMode(item, false);
  }
  if (item.gacha) {
    item.gacha = false;
    item.tint = null;
    rebuildBody(item);
  }
}
