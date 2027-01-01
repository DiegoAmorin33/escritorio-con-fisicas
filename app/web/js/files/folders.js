/**
 * Folders: shows them as a box or as an icon, keeps their content up to date and finds the lost
 * ones.
 */
import { setIcon } from './icons.js';
import { reportLinkedFolders, visitedFolders } from './subfolders.js';
import { liftedFolderTile, openFolderView } from './folder-window.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { ICON_SIZE, MID_DEPTH } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { app, sendToHost } from '../core/host.js';
import { removeBox, requestFolder } from '../boxes/boxes.js';
import { requestPaint } from '../physics/loop.js';
import { unhang } from '../physics/nails.js';
import { rebuildBody, removeFromDesktop } from '../physics/bodies.js';
import { Body } from '../physics/engine.js';
import { save } from '../saving/save.js';
import { onFileRenamed } from '../menus/windows.js';
import { editingTier, renderTierEditor } from '../tierlist/editor.js';

/** The icon of a folder becomes a box that shows its content. */
export function turnIntoFolderBox(item, file) {
  if (item.hang) {
    unhang(item);
  }
  Object.assign(item, {
    kind: 'box',
    dir: file.file,
    plain: false,
    size: ICON_SIZE * 1.35,
    tex: item.tex || 'Madera clara',
    shape: 'square',
    inside: [],
    img: null,
    full: false,
    peek: null,
    turn: 0
  });
  if (item.body) {
    rebuildBody(item);
    if (!state.physicsOn) {
      Body.setStatic(item.body, true);
    }
  }
}

/** Turns a folder into a normal icon, without showing its content. */
export function turnIntoPlainIcon(item) {
  item.plain = true;
  for (const key of ['kind', 'dir', 'inside', 'peek', 'view', 'tint', 'full']) {
    delete item[key];
  }
  item.size = ICON_SIZE;
  item.glyph = 'lines';
  item.color = '#ffd566';
  rebuildBody(item);
  if (!state.physicsOn) {
    Body.setStatic(item.body, true);
  }
  const file = app.files.find(file => file.file === item.file);
  if (file) {
    setIcon(item, file);
  }
}

/**
 * Is it a folder that the user has sorted? If it goes missing, its order is kept and it is searched
 * for.
 */
export function hasOrder(item) {
  return (
    !!item.dir &&
    (item.board ||
      item.gacha ||
      item.view === 'tier' ||
      item.inside?.some(entry => entry.rar != null))
  );
}

/** Did most of its sorted files disappear at once? */
function lostItsContent(box, files) {
  if (!hasOrder(box) || box.visit) {
    return false;
  }
  if (box.sure) {
    box.sure = false;
    return false;
  }
  const present = new Set(files.map(file => file.file));
  const missing = box.inside.filter(entry => entry.rar != null && !present.has(entry.file)).length;
  return missing > 3 && missing > box.inside.length / 2;
}

/** The name of a file, from its full path. */
function fileName(path) {
  return path.slice(path.lastIndexOf('\\') + 1);
}

/** Asks Windows to locate a folder by the names of what it contains. */
function askForFolder(type, box) {
  sendToHost({ t: type, dir: box.dir, nombres: box.inside.map(entry => fileName(entry.file)) });
}

/** Arrives from Windows: that folder is no longer where it was. Tries to find it automatically. */
export function onFolderLost(dir) {
  const boxes = [...state.items, ...visitedFolders].filter(box => box.dir === dir);
  if (!boxes.length) {
    return;
  }
  for (const box of boxes) {
    if (!box.lost) {
      box.lost = 1;
    }
    box.full = false;
  }
  askForFolder(
    'hallar',
    boxes.reduce((best, box) => (box.inside.length > best.inside.length ? box : best))
  );
}

/** Arrives from Windows: the result of looking for a lost folder. */
export function onFolderFound(message) {
  const boxes = state.items.filter(box => box.dir === message.dir);
  if (!boxes.length) {
    return;
  }
  const name = boxes[0].name;
  if (!message.ok) {
    if (message.elegida) {
      showToast(T('En esa carpeta no están las cosas de “{0}”. No cambié nada', name));
    } else if (boxes.some(box => box.lost === 1)) {
      boxes.forEach(box => {
        box.lost = 2;
      });
      showToast(
        T('No encuentro la carpeta de “{0}”. Clic derecho en ella > Buscar su carpeta', name)
      );
    }
    return requestPaint();
  }
  if (message.a === message.dir) {
    boxes.forEach(box => {
      box.lost = 0;
      box.sure = true;
      requestFolder(box);
    });
    return;
  }
  // The same folder, just read as if it were new
  if (message.arriba && boxes.some(box => !box.copy)) {
    for (const item of state.items.filter(
      item => item.file === message.a && !item.copy && !boxes.includes(item)
    )) {
      removeFromDesktop(item);
    }
  }
  for (const box of boxes) {
    box.lost = 0;
    box.sub = !message.arriba;
  }
  onFileRenamed({ ok: true, old: message.dir, file: message.a, name: message.name });
  reportLinkedFolders();
  showToast(T('Encontré la carpeta de “{0}”: todo conserva su orden', name));
  save();
  // Maybe the others went to the same place
  for (const box of state.items) {
    if (box.lost) {
      box.full = false;
      requestFolder(box);
    }
  }
}

/** Menu rows for a folder that Windows cannot find. */
export function lostFolderRows(item) {
  return item.lost
    ? [
        [T('Buscar su carpeta…'), () => askForFolder('elegir', item)],
        ...(item.copy ? [] : [[T('Quitar del escritorio'), () => removeBox(item)]])
      ]
    : [];
}

/** Creates an icon from a Windows file, without placing it on the desktop yet. */
export function createEntry(file) {
  const item = {
    id: state.nextId++,
    name: file.name,
    file: file.file,
    sub: !!file.dir,
    glyph: 'lines',
    color: file.dir ? '#ffd566' : '#f6f1e7',
    shape: 'square',
    size: ICON_SIZE,
    turn: 0,
    z: MID_DEPTH,
    mat: 'normal',
    depth: 0.5
  };
  setIcon(item, file);
  return item;
}

let refreshTimer;

/** Repaints the open window or editor, grouping several notices into one. */
export function refreshOpenViews() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    if (state.openBox?.dir && !liftedFolderTile) {
      openFolderView(state.openBox);
    }
    if (state.openTierBox?.dir && !state.liftedTile && !editingTier) {
      renderTierEditor();
    }
    requestPaint();
  }, 150);
}

/** The content of a folder arrived: removes what is gone, updates the rest and adds what is new. */
export function onFolderContent(message) {
  for (const box of [...state.items, ...visitedFolders]) {
    if (box.dir === message.dir) {
      if (message.max < 3) {
        if (!box.full) {
          box.peek = message.files.map(createEntry);
        }
        continue;
      }
      if (!box.full) {
        continue;
      }
      if (lostItsContent(box, message.files)) {
        onFolderLost(message.dir);
        continue;
      }
      const pending = new Map(message.files.map(file => [file.file, file]));
      const held = state.press?.from?.box === box ? state.press.item : null;
      box.inside = box.inside.filter(entry => pending.has(entry.file));
      box.total = message.total;
      for (const entry of box.inside) {
        entry.sub = !!pending.get(entry.file).dir;
        setIcon(entry, pending.get(entry.file));
        pending.delete(entry.file);
      }
      if (held) {
        pending.delete(held.file);
      }
      for (const file of pending.values()) {
        box.inside.push(createEntry(file));
      }
    }
  }
  refreshOpenViews();
}

/** Arrives from Windows: the icons of the files in a folder. */
export function onFolderIcons(message) {
  for (const box of [...state.items, ...visitedFolders]) {
    if (box.dir === message.dir) {
      for (const entry of [...box.inside, ...(box.peek || [])]) {
        if (message.icons[entry.file]) {
          setIcon(entry, { file: entry.file, name: entry.name, icon: message.icons[entry.file] });
        }
      }
    }
  }
  refreshOpenViews();
}
