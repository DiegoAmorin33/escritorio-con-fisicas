/**
 * Folder window: opens a folder without leaving the desktop.
 */
import { subfolderRows, updateFolderButtons, visitedFolders } from './subfolders.js';
import { luminance, shadeColor, textColorOn } from '../core/colors.js';
import { state } from '../core/state.js';
import { DEFAULT_PANEL, SCREEN_H, SCREEN_W } from '../core/constants.js';
import { byId, veilEl } from '../core/page.js';
import { T } from '../core/i18n.js';
import { notifySelected, openItem, sendToHost } from '../core/host.js';
import { duplicateBox, requestFolder } from '../boxes/boxes.js';
import { DOUBLE_CLICK_MS } from '../boxes/selection.js';
import { markUndoPoint } from '../undo.js';
import { drawIcon } from '../drawing/icons.js';
import { requestPaint } from '../physics/loop.js';
import { bin } from '../physics/bin.js';
import { addBackToDesktop } from '../physics/bodies.js';
import { setPhysics } from '../physics/power.js';
import { Body } from '../physics/engine.js';
import { colorMenu } from '../menus/look.js';
import { quickIconRow } from '../menus/items.js';
import { closeMenu, showMenu } from '../menus/menu.js';
import { newFileMenu, windowsRows } from '../menus/windows.js';
import { grabItem } from '../input/drag.js';
import { openTierEditor } from '../tierlist/editor.js';

export let liftedFolderTile = null;

/** Menu for something inside a folder (right click). Only for files. */
export function showTileMenu(item, event) {
  if (item.file) {
    state.nameInputPoint = { x: event.clientX, y: event.clientY };
    showMenu(
      state.nameInputPoint,
      item.name,
      [
        [T('Abrir'), () => openItem(item)],
        ...quickIconRow(item),
        ...subfolderRows(item),
        ...windowsRows(item, state.nameInputPoint)
      ],
      { home: () => showTileMenu(item, event) }
    );
  }
}

/** Extra rows for the window menu: "New", only in Windows folders. */
function veilRows(point) {
  return state.openBox?.dir ? [newFileMenu(point, state.openBox.dir)] : [];
}

/** Turns a #rrggbb colour into rgba() with transparency. */
function toRgba(hex, alpha) {
  return `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join()},${alpha})`;
}

/** Gives the window of a folder its colour, opacity and blur. */
export function applyPanelStyle(box) {
  const style = box.win || state.panelStyle;
  const soft = style.op < 45;
  const blur = style.blur ? `blur(${style.blur * 0.24}px)` : 'none';
  const deep = shadeColor(
    style.color,
    -Math.max(0, 1 - 0.34 / Math.max(0.01, luminance(style.color)))
  );
  veilEl.style.background = `rgba(6,22,29,${style.dim / 100})`;
  for (const element of [veilEl, byId('tl')]) {
    element.style.backdropFilter = element.style.webkitBackdropFilter = blur;
  }
  const panel = byId('folder');
  panel.style.setProperty('--wp', toRgba(style.color, style.op / 100));
  panel.style.setProperty('--wi', soft ? '#ffffff' : textColorOn(style.color));
  panel.classList.toggle('soft', soft);
  byId('tl').style.background = toRgba(deep, Math.max(style.op, 60) / 100);
}

/** Menu to change the look of a folder window. */
function showPanelMenu(point, box, more = []) {
  const currentStyle = () => box.win || state.panelStyle;
  const home = () => showPanelMenu(point, box, more);
  const set = key => value => {
    currentStyle()[key] = value;
    applyPanelStyle(box);
  };
  const get = key => () => currentStyle()[key];
  showMenu(
    point,
    T('Aspecto de la carpeta'),
    [
      ...more,
      ...(more.length ? ['-'] : []),
      { cap: box.visit ? T('Se aplica a todas las carpetas') : T('Lo que cambies se aplica a') },
      ...(box.visit
        ? []
        : [
            {
              row: [
                [
                  T('Solo esta'),
                  () => {
                    box.win ||= { ...state.panelStyle };
                  },
                  !!box.win
                ],
                [
                  T('Todas'),
                  () => {
                    if (box.win) {
                      state.panelStyle = box.win;
                      for (const other of [bin, ...state.items]) {
                        delete other.win;
                      }
                    }
                  },
                  !box.win
                ]
              ]
            }
          ]),
      colorMenu(
        {
          color: currentStyle().color,
          get tint() {
            return currentStyle().color;
          },
          set tint(value) {
            set('color')(value || DEFAULT_PANEL.color);
          }
        },
        point,
        home,
        T('Color de la ventana')
      ),
      { range: T('Opacidad'), min: 0, max: 100, get: get('op'), set: set('op') },
      { range: T('Oscurecer el fondo'), min: 0, max: 90, get: get('dim'), set: set('dim') },
      { range: T('Desenfocar el fondo'), min: 0, max: 100, get: get('blur'), set: set('blur') },
      '-',
      [
        T('Como venía de fábrica'),
        () => {
          Object.assign(currentStyle(), DEFAULT_PANEL);
          applyPanelStyle(box);
        }
      ]
    ],
    { home, stay: true }
  );
}

/** Opens the window with what is inside a box, a folder or the bin. */
export function openFolderView(box) {
  closeMenu();
  state.openBox = box;
  if (box !== bin) {
    box.view = '';
    requestFolder(box);
  }
  const list = box === bin ? state.trash : box.inside;
  const grid = byId('grid');
  applyPanelStyle(box);
  byId('fname').textContent = box === bin ? T('Cubo') : box.name;
  byId('fhint').textContent = box.dir
    ? T(
        'Doble clic para abrir.{0} Toca fuera para cerrar. Clic derecho en el fondo: color y opacidad.',
        box.total > list.length ? T(' Se muestran {0} de {1}.', list.length, box.total) : ''
      )
    : list.length
      ? T(
          'Doble clic para abrir. Arrastra fuera del recuadro para sacarlo. Toca fuera para cerrar. Clic derecho: color y opacidad.'
        )
      : T('Toca fuera para cerrar.');
  grid.textContent = '';
  if (!list.length) {
    const emptyText = document.createElement('p');
    emptyText.textContent = box.dir
      ? T('Esta carpeta está vacía.')
      : T('Está vacía. Suéltale un icono encima.');
    grid.append(emptyText);
  }
  for (const item of list) {
    const button = document.createElement('button');
    const buffer = document.createElement('canvas');
    const pen = buffer.getContext('2d');
    buffer.width = buffer.height = 128;
    pen.translate(64, 64);
    drawIcon(pen, item, 116);
    button.append(buffer, item.name);
    button.oncontextmenu = event => {
      event.preventDefault();
      liftedFolderTile = null;
      button.style.transform = '';
      showTileMenu(item, event);
    };
    button.addEventListener('pointerdown', event => {
      if (event.button === 2) {
        return;
      }
      event.preventDefault();
      if (button.hasPointerCapture?.(event.pointerId)) {
        button.releasePointerCapture(event.pointerId);
      }
      liftedFolderTile = {
        it: item,
        list,
        b: button,
        x: event.clientX,
        y: event.clientY,
        id: event.pointerId
      };
    });
    button.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !box.dir) {
        markUndoPoint();
        closeFolderView();
        list.splice(list.indexOf(item), 1);
        addBackToDesktop(item, SCREEN_W / 2, SCREEN_H * 0.2);
        if (!state.physicsOn) {
          setPhysics(false);
        }
      }
    });
    grid.append(button);
  }
  byId('ftabs').hidden = byId('fcopy').hidden = box === bin;
  byId('fexp').hidden = !box.dir;
  updateFolderButtons(box);
  byId('folder').classList.toggle('wide', list.length > 16);
  veilEl.style.display = 'grid';
}

/** Closes the folder window. */
export function closeFolderView() {
  visitedFolders.length = 0;
  veilEl.style.display = 'none';
  state.openBox = null;
  liftedFolderTile = null;
  requestPaint();
}

/** Drags a tile inside the folder window. Outside the grid, it goes to the desktop. */
export function moveFolderTile(event, point) {
  if (event.pointerId !== liftedFolderTile.id) {
    return;
  }
  const dx = event.clientX - liftedFolderTile.x;
  const dy = event.clientY - liftedFolderTile.y;
  liftedFolderTile.b.style.transform = `translate(${dx}px,${dy}px)`;
  const bounds = byId('grid').getBoundingClientRect();
  if (
    (event.clientX > bounds.left &&
      event.clientX < bounds.right &&
      event.clientY > bounds.top &&
      event.clientY < bounds.bottom) ||
    state.openBox?.visit ||
    (state.openBox?.dir && !(state.movesFiles && liftedFolderTile.it.file))
  ) {
    return;
  }
  const undoPoint = markUndoPoint();
  const { it: item, list, id } = liftedFolderTile;
  const from = state.openBox?.dir ? { box: state.openBox, i: list.indexOf(item) } : null;
  list.splice(list.indexOf(item), 1);
  closeFolderView();
  addBackToDesktop(item, point.x, point.y);
  if (!state.physicsOn) {
    Body.setStatic(item.body, true);
  }
  undoPoint.open = true;
  state.lastDraggedItem = item;
  state.press = { p: point, id, item: item, moved: true, from };
  grabItem(item, point);
}

/** Releases the tile: one tap selects it and two open it. */
export function dropFolderTile(event) {
  const tileData = liftedFolderTile;
  liftedFolderTile = null;
  tileData.b.style.transform = '';
  if (Math.hypot(event.clientX - tileData.x, event.clientY - tileData.y) < 6) {
    const now = performance.now();
    const twice = state.lastTap.key === tileData.it && now - state.lastTap.t < DOUBLE_CLICK_MS;
    state.lastTap = { key: tileData.it, t: twice ? 0 : now };
    for (const button of byId('grid').children) {
      button.classList.toggle('sel', button === tileData.b);
    }
    if (!twice) {
      notifySelected(tileData.it);
    }
    if (twice) {
      tileData.b.classList.remove('go');
      void tileData.b.offsetWidth;
      tileData.b.classList.add('go');
      openItem(tileData.it);
    }
  }
}

let veilPressed = false;

/** Right click on the folder window: opens its style menu. */
function onPanelRightClick(event) {
  if (event.target.closest('button')) {
    return;
  }
  event.preventDefault();
  if (state.openBox) {
    showPanelMenu(
      { x: event.clientX, y: event.clientY },
      state.openBox,
      veilRows({ x: event.clientX, y: event.clientY })
    );
  }
}

/** Right click on the tier list editor: opens its style menu. */
function onTierEditorRightClick(event) {
  if (event.target.closest('button,input,select,textarea')) {
    return;
  }
  event.preventDefault();
  if (state.openTierBox) {
    showPanelMenu({ x: event.clientX, y: event.clientY }, state.openTierBox);
  }
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpFolderWindow() {
  veilEl.addEventListener('contextmenu', onPanelRightClick);
  byId('tl').addEventListener('contextmenu', onTierEditorRightClick);
  byId('fview').onclick = () => openTierEditor(state.openBox);
  byId('fexp').onclick = () => sendToHost({ t: 'open', file: state.openBox.dir });
  byId('fcopy').onclick = () => duplicateBox(state.openBox);
  byId('tlcopy').onclick = () => duplicateBox(state.openTierBox);
  veilEl.addEventListener('pointerdown', event => {
    veilPressed = event.target === veilEl;
  });
  // Releasing a dragged icon outside does not close it.
  veilEl.addEventListener('click', event => {
    if (event.target === veilEl && veilPressed) {
      closeFolderView();
    }
  });
}
