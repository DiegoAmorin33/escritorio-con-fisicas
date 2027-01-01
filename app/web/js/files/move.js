/**
 * Moves real Windows files, with the option to undo.
 */
import { refreshOpenViews } from './folders.js';
import { iconCache } from './icons.js';
import { syncFiles } from './sync.js';
import { reportLinkedFolders } from './subfolders.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { SCREEN_H, SCREEN_W } from '../core/constants.js';
import { byId } from '../core/page.js';
import { T } from '../core/i18n.js';
import { app, sendToHost } from '../core/host.js';
import { bounceBack, requestFolder } from '../boxes/boxes.js';
import { markUndoPoint, undoStack } from '../undo.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { unhang } from '../physics/nails.js';
import { addBackToDesktop, removeFromDesktop } from '../physics/bodies.js';
import { Body } from '../physics/engine.js';
import { renderTierEditor } from '../tierlist/editor.js';
import { moveToTier, tiersOf } from '../tierlist/tiers.js';

let moveCount = 0;

const pendingMoves = new Map();

// Moves that can be undone, in order.
const moveHistory = [];

/** Turns "Move files" mode on or off. In this mode, changes affect the disk. */
export function setMovesFiles(enabled) {
  state.movesFiles = enabled;
  byId('modo').hidden = !enabled;
  document.documentElement.classList.toggle('real', enabled);
  byId('mover').setAttribute('aria-pressed', enabled);
  if (!enabled) {
    byId('undo').hidden = true;
  }
  if (state.openTierBox) {
    renderTierEditor();
  }
  showToast(enabled ? T('Mover archivos: activado') : T('Mover objetos: tus archivos no se tocan'));
  requestPaint();
}

/** Takes an icon out of wherever it is: the desktop or its box. */
function detach(item) {
  if (state.items.includes(item)) {
    removeFromDesktop(item);
  } else {
    for (const box of state.items) {
      const index = box.inside?.indexOf(item) ?? -1;
      if (index >= 0) {
        box.inside.splice(index, 1);
      }
    }
  }
}

/** Returns an icon to the box and the tier it came from. */
function returnToBox(item, from, tier) {
  detach(item);
  item.rar = tier;
  if (state.items.includes(from.box)) {
    from.box.inside.splice(from.i, 0, item);
  }
}

/**
 * Moves a real file to a folder, or to the desktop without `box`. Waits for the answer from Windows
 * before taking it as done.
 */
export function moveFile(item, box, options = {}) {
  if (item.moving || !item.file) {
    return;
  }
  const id = ++moveCount;
  const last = undoStack[undoStack.length - 1];
  // On undo, the file goes back together with its place
  options.mark = last?.open ? last : markUndoPoint();
  item.moving = true;
  item.thrown = false;
  if (item.hang) {
    unhang(item);
  }
  // Still until Windows answers
  if (box && state.items.includes(item)) {
    Body.setStatic(item.body, true);
  }
  pendingMoves.set(id, {
    it: item,
    box,
    ...options,
    from: options.from || item.origin,
    was: item.rar
  });
  delete item.origin;
  sendToHost({ t: 'mover', id, file: item.file, a: box ? box.dir : '' });
}

/** Changes the path of an icon and keeps the picture it had. */
function updatePath(item, file) {
  const cached = iconCache.get(item.file);
  if (cached) {
    iconCache.set(file, cached);
  }
  item.file = file;
  item.copy = false;
}

let undoBarTimer;

/** Windows answered a move: confirms it or returns the item to its place. */
export function onFileMoved(message) {
  const move = pendingMoves.get(message.id);
  if (!move) {
    return;
  }
  pendingMoves.delete(message.id);
  const { it: item, box, from } = move;
  item.moving = false;
  if (!message.ok) {
    if (item.body && state.physicsOn && !item.pin && state.items.includes(item)) {
      Body.setStatic(item.body, false);
    }
    if (from) {
      returnToBox(item, from, move.was);
    } else if (box && state.items.includes(item)) {
      bounceBack(item, box, message.error);
    }
    showToast(message.error);
    refreshOpenViews();
    wakeAll();
    return;
  }
  const place = state.items.includes(item)
    ? { x: item.body.position.x, y: item.body.position.y }
    : null;
  updatePath(item, message.file);
  if (box) {
    detach(item);
    item.pin = false;
    item.z = box.z;
    item.rar = undefined;
    if (state.items.includes(box)) {
      const index = box.inside.findIndex(entry => entry.file === item.file);
      if (index >= 0) {
        box.inside.splice(index, 1);
      }
      box.inside.push(item);
      if (move.rar !== undefined && move.rar < tiersOf(box).length) {
        moveToTier(box, item, move.rar, move.before);
      }
      box.pop = 1;
    }
  } else if (state.items.includes(item)) {
    item.rar = undefined;
    item.sub = false;
  }
  moveHistory.push({ it: item, from, place, rar: move.was });
  if (moveHistory.length > 200) {
    moveHistory.shift();
  }
  move.mark.real = (move.mark.real || 0) + 1;
  state.undoStamp++;
  if (!undoStack.includes(move.mark)) {
    undoStack.push(move.mark);
  }
  byId('undot').textContent = `${item.name} → ${box ? box.name : T('Escritorio')}`;
  byId('undo').hidden = false;
  clearTimeout(undoBarTimer);
  undoBarTimer = setTimeout(() => {
    byId('undo').hidden = true;
  }, 10000);
  refreshOpenViews();
  wakeAll();
}

// What to do when Windows answers.
let afterRealUndo = null;

/** Undoes on the disk, one by one, the file moves of a step. */
export function undoRealMoves(entry, done) {
  let remaining = entry.real;
  const next = () => {
    afterRealUndo = null;
    if (remaining-- > 0 && moveHistory.length) {
      afterRealUndo = next;
      sendToHost({ t: 'deshacer' });
    } else {
      done();
    }
  };
  next();
}

/** After undoing, checks that what is shown matches what is on the disk. */
export function afterUndo(entry) {
  if (!entry.real) {
    syncFiles(app.files);
  }
  reportLinkedFolders();
  for (const box of state.items) {
    if (box.dir) {
      requestFolder(box, box.full);
    }
  }
}

/** Arrives from Windows: the result of undoing a move. */
export function onMoveUndone(message) {
  byId('undo').hidden = true;
  const move = moveHistory.pop();
  const next = afterRealUndo || (() => {});
  if (!move) {
    return next();
  }
  if (!message.ok) {
    next();
    showToast(T('No se pudo deshacer: ') + message.error);
    return;
  }
  const item =
    [move.it, ...state.items, ...state.items.flatMap(entry => entry.inside || [])].find(
      entry =>
        entry.file === message.old &&
        (state.items.includes(entry) || state.items.some(box => box.inside?.includes(entry)))
    ) || move.it;
  detach(item);
  updatePath(item, message.file);
  if (move.from) {
    returnToBox(item, move.from, move.rar);
  } else {
    item.rar = undefined;
    const place = move.place || { x: SCREEN_W / 2, y: SCREEN_H * 0.3 };
    addBackToDesktop(item, place.x, Math.min(place.y, SCREEN_H * 0.6));
    item.thrown = false;
    if (!state.physicsOn) {
      Body.setStatic(item.body, true);
    }
  }
  showToast(T('Deshecho: ') + item.name);
  refreshOpenViews();
  wakeAll();
  next();
}
