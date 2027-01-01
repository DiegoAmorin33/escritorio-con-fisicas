/**
 * Menu of the desktop background, and of nails, shelves and the bin.
 */
import { toggleSettings } from '../settings.js';
import { openFolderView } from '../files/folder-window.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { FLOOR_Y, ICON_SIZE, solidFilter } from '../core/constants.js';
import { byId } from '../core/page.js';
import { T } from '../core/i18n.js';
import { sendToHost } from '../core/host.js';
import { openSearch } from '../search.js';
import { groupItems, selectedGroup, setGroup } from '../boxes/selection.js';
import { redoLast, redoStack, undo, undoStack } from '../undo.js';
import { BIN_PARTS } from '../drawing/bin.js';
import { pointInPolygon, removeSupport } from '../physics/supports.js';
import {
  addNail,
  cradleCountRows,
  cradleNails,
  hangFromNail,
  removeNail,
  setCradleSize,
  unhang
} from '../physics/nails.js';
import { BIN_SKINS, bin, buildBin, setBinSkin } from '../physics/bin.js';
import { releaseItem, releaseItemsOn, setPhysics } from '../physics/power.js';
import { buildShelf } from '../physics/shelves.js';
import { setEditMode } from '../physics/tools.js';
import { Composite, world } from '../physics/engine.js';
import { waterAt } from '../shapes/water.js';
import { creating, setCreateMode } from '../shapes/editor.js';
import { showWaterMenu, waterMenuRows } from '../shapes/menu.js';
import { colorMenu, colorProxy, depthMenu, textureMenu } from './look.js';
import { moveFilesSwitch, showItemMenu } from './items.js';
import { showGroupMenu } from './group.js';
import { showMenu } from './menu.js';
import { desktopWindowsRows, newFileMenu } from './windows.js';
import { isInsideRect, itemAt, nailAt, shelfAt } from '../input/hit-testing.js';
import { foldedBoardAt } from '../tierlist/folding.js';
import { isBinOver } from '../tierlist/board.js';

/** Menu of a nail or a pendulum. */
function showNailMenu(nail, point) {
  // This nail was removed when the pendulum shrank
  if (!state.nails.includes(nail)) {
    nail = cradleNails(nail)[0];
  }
  const all = state.nails.filter(
    other => other === nail || (nail.group && other.group === nail.group)
  );
  const longer = change => () => {
    for (const other of all) {
      other.len = Math.max(20, other.len + change);
      state.items.forEach(item => {
        if (item.hang === other) {
          hangFromNail(item, other);
        }
      });
    }
  };
  showMenu(
    point,
    nail.group ? T('Péndulo') : T('Clavo'),
    [
      ...(nail.group
        ? [
            {
              sub: T('Cuántos iconos'),
              icon: 'hang',
              val: all.length,
              rows: () =>
                cradleCountRows(
                  count => setCradleSize(nail, count),
                  () => cradleNails(nail).length
                )
            }
          ]
        : []),
      {
        sub: T('Largo de la cuerda'),
        icon: 'size',
        rows: () => [
          [T('Cuerda más corta'), longer(-24)],
          [T('Más larga'), longer(24)]
        ]
      },
      '-',
      [
        T('Descolgar todo'),
        () =>
          state.items.forEach(item => {
            if (all.includes(item.hang)) {
              unhang(item);
            }
          })
      ],
      [nail.group ? T('Quitar péndulo') : T('Quitar clavo'), () => removeNail(nail)]
    ],
    { home: () => showNailMenu(nail, point) }
  );
}

/** Menu of the bin. */
function showBinMenu(point) {
  showMenu(
    point,
    T('Cubo'),
    [
      [T('Ver lo que hay dentro'), () => openFolderView(bin)],
      [T('Abrir la Papelera de Windows'), () => sendToHost({ t: 'recycle' })],
      '-',
      {
        sub: T('Estilo'),
        icon: 'color',
        val: BIN_SKINS[bin.skin][0],
        rows: () =>
          Object.keys(BIN_SKINS).map(key => [
            BIN_SKINS[key][0],
            () => setBinSkin(key),
            bin.skin === key
          ])
      },
      ...BIN_PARTS[bin.skin].map(([key, name, fallback]) =>
        colorMenu(colorProxy(bin, key, fallback), point, () => showBinMenu(point), name)
      ),
      depthMenu(bin, depth => {
        bin.z = depth;
        buildBin();
      })
    ],
    { home: () => showBinMenu(point) }
  );
}

/** Menu of a shelf. */
function showShelfMenu(shelf, point) {
  const home = () => showShelfMenu(shelf, point);
  const rotate = direction => () => {
    shelf.angle += direction * 0.12;
    buildShelf(shelf);
  };
  showMenu(
    point,
    T('Estantería'),
    [
      textureMenu(shelf),
      colorMenu(shelf, point, home),
      depthMenu(shelf, depth => {
        shelf.z = depth;
        buildShelf(shelf);
      }),
      ...(shelf.h > ICON_SIZE * 1.9
        ? []
        : [
            {
              sub: T('Girar'),
              icon: 'turn',
              rows: () => [
                {
                  tiles: [
                    [T('A la izquierda'), rotate(-1), undefined, 'turnl'],
                    [T('A la derecha'), rotate(1), undefined, 'turn']
                  ]
                }
              ]
            }
          ]),
      '-',
      [
        T('Quitar estantería'),
        () => {
          releaseItemsOn(shelf.bodies);
          Composite.remove(world, shelf.bodies);
          state.shelves = state.shelves.filter(other => other !== shelf);
        }
      ]
    ],
    { home }
  );
}

/** Quick settings button in the desktop menu. */
function desktopQuickRow() {
  return [[T('Ajustes'), () => toggleSettings(), undefined, 'cfg']];
}

/** First rows of the desktop menu. */
function desktopTopRows(point) {
  return [newFileMenu(point), moveFilesSwitch()];
}

/** Display options in the desktop menu. */
function desktopViewRows() {
  return [
    {
      sw: T('Nombres de los iconos'),
      icon: 'names',
      on: state.showNames,
      stay: true,
      run: () => {
        state.showNames = !state.showNames;
      }
    }
  ];
}

/** Decides which menu to open depending on what is at that point. */
export function openContextMenu(point) {
  state.draftRect = null;
  const foldedBoard = foldedBoardAt(point);
  if (foldedBoard) {
    return showItemMenu(foldedBoard, point);
  }
  const shelf = state.physicsOn && shelfAt(point);
  let item = itemAt(point);
  if (item?.board && isBinOver(item, point)) {
    item = null;
  }
  const nail = state.physicsOn && nailAt(point);
  if (selectedGroup.has(item) && groupItems().length > 1) {
    return showGroupMenu(point);
  }
  setGroup([]);
  if (nail) {
    showNailMenu(nail, point);
  } else if (item) {
    showItemMenu(item, point);
  } else if (isInsideRect(bin, point)) {
    showBinMenu(point);
  } else if (shelf) {
    showShelfMenu(shelf, point);
  } else if (creating && waterAt(point)) {
    showWaterMenu(waterAt(point), point);
  } else {
    showDesktopMenu(point);
  }
}

/** Menu of the background, including any marked surfaces under the pointer. */
function showDesktopMenu(point) {
  const rows = [];
  const contains = owner => pointInPolygon(owner.pts, point.x, point.y);
  for (const surface of state.bases) {
    if (contains(surface)) {
      rows.push(
        depthMenu(
          surface,
          depth => {
            surface.z = depth;
            state.items.forEach(
              item => item.base === surface && (removeSupport(item), releaseItem(item))
            );
          },
          T('Profundidad de la base')
        ),
        [
          T('Quitar base'),
          () => {
            state.items.forEach(
              item => item.base === surface && (removeSupport(item), releaseItem(item))
            );
            state.bases = state.bases.filter(entry => entry !== surface);
          }
        ]
      );
    }
  }
  for (const owner of state.outlines) {
    if (contains(owner)) {
      rows.push(
        depthMenu(
          owner,
          depth => {
            owner.z = depth;
            owner.bodies.forEach(body => Object.assign(body.collisionFilter, solidFilter(depth)));
          },
          T('Profundidad del contorno')
        ),
        [
          T('Quitar contorno'),
          () => {
            releaseItemsOn(owner.bodies);
            Composite.remove(world, owner.bodies);
            state.outlines = state.outlines.filter(entry => entry !== owner);
          }
        ]
      );
    }
  }
  for (const owner of state.covers) {
    if (owner.polys.some(polygon => pointInPolygon(polygon, point.x, point.y))) {
      rows.push(
        depthMenu(
          owner,
          depth => {
            owner.z = depth;
          },
          T('Profundidad de lo que tapa')
        ),
        [
          T('Dejar de tapar'),
          () => {
            state.covers = state.covers.filter(entry => entry !== owner);
          }
        ]
      );
    }
  }
  const wet = point.y < FLOOR_Y && waterAt(point);
  showMenu(
    point,
    T('Escritorio'),
    [
      {
        quick: [
          ...(state.physicsOn && point.y < FLOOR_Y
            ? [
                [
                  T('Clavo'),
                  () => {
                    addNail(point.x, point.y);
                    showToast(T('Suelta iconos junto al clavo para colgarlos'));
                  },
                  undefined,
                  'nail',
                  T('Poner un clavo aquí')
                ]
              ]
            : []),
          [
            T('Marcar'),
            () => byId('base').click(),
            undefined,
            'area',
            T('Marcar una mesa, una ventana o algo que tapa')
          ],
          ...(undoStack.length
            ? [[T('Deshacer'), undo, undefined, 'undo', T('Deshacer (Ctrl + Z)')]]
            : []),
          ...(redoStack.length
            ? [[T('Rehacer'), redoLast, undefined, 'redo', T('Rehacer (Ctrl + Y)')]]
            : []),
          ...desktopQuickRow()
        ]
      },
      '-',
      [T('Buscar…'), () => openSearch()],
      [T('Crear formas y agua…'), () => setCreateMode()],
      ...(wet
        ? [
            {
              sub: wet.name,
              icon: 'drop',
              rows: () => waterMenuRows(wet, point, () => showDesktopMenu(point))
            }
          ]
        : []),
      '-',
      ...rows,
      '-',
      ...desktopTopRows(point),
      '-',
      ...desktopViewRows(),
      {
        sw: T('Modo edición'),
        icon: 'edit',
        on: state.editMode,
        stay: true,
        run: () => setEditMode(!state.editMode)
      },
      {
        sw: T('Física'),
        icon: 'phys',
        on: state.physicsOn,
        run: () => setPhysics(!state.physicsOn)
      },
      ...desktopWindowsRows(point)
    ],
    { home: () => showDesktopMenu(point) }
  );
}
