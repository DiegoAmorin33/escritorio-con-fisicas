/**
 * Subfolders: visits them and puts them on the desktop as a box, a tier list or a gacha.
 */
import { setIcon } from './icons.js';
import { closeFolderView, openFolderView } from './folder-window.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { FLOOR_Y, ICON_SIZE, SCREEN_H, SCREEN_W } from '../core/constants.js';
import { byId } from '../core/page.js';
import { T } from '../core/i18n.js';
import { sendToHost } from '../core/host.js';
import { requestFolder, setBoardMode, turnIntoGacha } from '../boxes/boxes.js';
import { wakeAll } from '../physics/loop.js';
import { addItem } from '../physics/bodies.js';
import { setPhysics } from '../physics/power.js';
import { closeMenu, showMenu } from '../menus/menu.js';
import { newFileRows } from '../menus/windows.js';
import { closeTierEditor, openTierEditor } from '../tierlist/editor.js';

// Subfolders are visited right here, without saving anything. To sort one, it is put on the
// desktop: it is another view of the same folder, and the disk does not change.
export const visitedFolders = [];

/** Tells Windows which subfolders are being shown, so that it reports their changes. */
export function reportLinkedFolders() {
  sendToHost({
    t: 'enlaces',
    dirs: [...new Set(state.items.filter(item => item.dir && item.sub).map(item => item.dir))]
  });
}

/** Opens a subfolder without putting it on the desktop. */
export function enterFolder(item) {
  const visit = {
    visit: true,
    name: item.name,
    file: item.file,
    dir: item.file,
    inside: [],
    from: state.openBox || state.openTierBox,
    tl: !state.openBox && !!state.openTierBox
  };
  closeMenu();
  byId('tl').style.display = 'none';
  state.openTierBox = state.chosenTile = state.liftedTile = null;
  visitedFolders.push(visit);
  openFolderView(visit);
}

/** Goes from a subfolder back to the previous folder. */
function leaveFolder() {
  const visit = visitedFolders.pop();
  const previous = visit?.from;
  if (!previous || (!previous.visit && !state.items.includes(previous))) {
    return closeFolderView();
  }
  if (visit.tl) {
    openTierEditor(previous);
  } else {
    openFolderView(previous);
  }
}

/** Puts a subfolder on the desktop as a box, a tier list or a gacha. */
function placeFolderOnDesktop(item, mode) {
  closeFolderView();
  closeTierEditor();
  closeMenu();
  const box = addItem(
    {
      name: item.name,
      file: item.file,
      dir: item.file,
      sub: true,
      copy: true,
      kind: 'box',
      size: ICON_SIZE * 1.35,
      tex: 'Madera clara',
      inside: []
    },
    SCREEN_W / 2,
    SCREEN_H * 0.3
  );
  setIcon(box, { file: box.file, name: box.name });
  if (mode === 'tier') {
    setBoardMode(box, true, {
      x: SCREEN_W * 0.3,
      y: FLOOR_Y * 0.12,
      w: SCREEN_W * 0.42,
      h: FLOOR_Y * 0.76
    });
  } else if (mode === 'gacha') {
    turnIntoGacha(box);
  } else {
    requestFolder(box, false);
  }
  if (!state.physicsOn) {
    setPhysics(false);
  }
  reportLinkedFolders();
  wakeAll();
  if (mode === 'tier') {
    openTierEditor(box);
  }
  showToast(T('“{0}” ya está en el escritorio. Tus archivos siguen en su sitio', item.name));
}

/** Menu rows to choose how to put a subfolder on the desktop. */
function placeFolderRows(item) {
  return [
    [T('Como caja'), () => placeFolderOnDesktop(item, 'box')],
    [T('Como tier list'), () => placeFolderOnDesktop(item, 'tier')],
    [T('Como gacha'), () => placeFolderOnDesktop(item, 'gacha')]
  ];
}

/** Menu rows for a subfolder. */
export function subfolderRows(item) {
  return item.sub && !item.dir
    ? [
        {
          sub: T('Poner en el escritorio'),
          icon: 'out',
          close: true,
          rows: () => placeFolderRows(item)
        },
        [T('Abrir en el Explorador'), () => sendToHost({ t: 'open', file: item.file })]
      ]
    : [];
}

const backButton = document.createElement('button');

const placeButton = document.createElement('button');

const newButton = document.createElement('button');

/** Shows the buttons that apply: back, put on the desktop or new. */
export function updateFolderButtons(box) {
  newButton.hidden = !box.dir;
  backButton.hidden = placeButton.hidden = !box.visit;
  if (box.visit) {
    byId('ftabs').hidden = byId('fcopy').hidden = true;
    backButton.textContent = box.from ? T('‹ Volver a {0}', box.from.name) : T('Cerrar');
  }
}

/** Opens the "New" menu to create something inside the open folder. */
function onNewButtonClick() {
  const bounds = newButton.getBoundingClientRect();
  showMenu(
    { x: bounds.left, y: bounds.bottom },
    T('Nuevo'),
    newFileRows({ x: bounds.left, y: bounds.bottom }, state.openBox.dir)
  );
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpSubfolders() {
  newButton.id = 'fnew';
  newButton.textContent = T('+ Nuevo');
  newButton.onclick = onNewButtonClick;
  backButton.id = 'fback';
  placeButton.id = 'fput';
  placeButton.textContent = T('Poner en el escritorio');
  byId('facts').prepend(backButton, placeButton, newButton);
  backButton.onclick = leaveFolder;
  placeButton.onclick = () => {
    const box = state.openBox;
    const bounds = placeButton.getBoundingClientRect();
    showMenu({ x: bounds.left, y: bounds.top }, T('Poner en el escritorio'), placeFolderRows(box));
  };
}
