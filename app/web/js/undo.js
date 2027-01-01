/**
 * Undo and redo (Ctrl+Z and Ctrl+Y). Stores snapshots of the desktop and goes back to them,
 * including the moves of Windows files.
 */
import { afterUndo, undoRealMoves } from './files/move.js';
import { applyPanelStyle, closeFolderView, openFolderView } from './files/folder-window.js';
import { showToast } from './core/toast.js';
import { state } from './core/state.js';
import { T } from './core/i18n.js';
import { openSearch } from './search.js';
import { countLabel, selectItem, selectedGroup, setGroup } from './boxes/selection.js';
import { wakeAll } from './physics/loop.js';
import { attachRope } from './physics/nails.js';
import { buildOutline } from './physics/outlines.js';
import { BIN_FIELDS, bin, buildBin } from './physics/bin.js';
import { makeBody } from './physics/bodies.js';
import { freezeItem } from './physics/power.js';
import { buildShelf } from './physics/shelves.js';
import { Body, Composite, world } from './physics/engine.js';
import { buildWaterColumns, serializeWater } from './shapes/water.js';
import { canGrab } from './shapes/geometry.js';
import { ITEM_FIELDS, pickFields } from './saving/save.js';
import { applyLook, takeLook } from './saving/look.js';
import { closeMenu } from './menus/menu.js';
import { growToFit, setBoardRect, updateDocks } from './tierlist/edges.js';
import { closeTierEditor, renderTierEditor } from './tierlist/editor.js';

// Snapshots only store where each thing is and what it looks like. Files are not touched, except
// those moved in "Move files" mode. Before putting on a theme they also store the general `look`.
export const undoStack = [];

export const redoStack = [];

const UNDO_IGNORED = [
  'fk',
  'id',
  'name',
  'named',
  'kind',
  'file',
  'dir',
  'sub',
  'plain',
  'copy',
  'home'
];

const UNDO_KEPT = ITEM_FIELDS.filter(field => !UNDO_IGNORED.includes(field));

/** Snapshot of the current state, to be able to undo. */
export function takeSnapshot() {
  const keepOf = item => ({
    it: item,
    f: structuredClone(pickFields(item, UNDO_KEPT)),
    kind: item.kind,
    inside: item.inside && item.inside.map(entry => ({ it: entry, rar: entry.rar, z: entry.z }))
  });
  return {
    items: state.items.map(item => ({
      ...keepOf(item),
      x: item.body.position.x,
      y: item.body.position.y,
      a: item.body.angle,
      hang: item.hang,
      v: !item.body.isStatic && item.body.speed > 0.5 && { ...item.body.velocity }
    })),
    trash: state.trash.map(keepOf),
    bin: pickFields(bin, BIN_FIELDS),
    panel: { ...state.panelStyle },
    waters: state.waters.map(water => ({ w: water, f: serializeWater(water) })),
    nails: state.nails.map(nail => ({ n: nail, f: { ...nail } })),
    bases: structuredClone(state.bases),
    covers: structuredClone(state.covers),
    shelves: state.shelves.map(shelf => ({
      o: shelf,
      f: pickFields(shelf, ['x', 'y', 'w', 'h', 'tex', 'tint', 'angle', 'z'])
    })),
    outlines: state.outlines.map(outline => ({
      o: outline,
      z: outline.z,
      pts: structuredClone(outline.pts)
    }))
  };
}

/** Sums up a snapshot in a text, to know if two snapshots are equal. */
export function snapshotKey(snapshot) {
  return JSON.stringify([
    snapshot.items.map(entry => [
      entry.it.id,
      entry.kind,
      entry.f,
      Math.round(entry.x),
      Math.round(entry.y),
      Math.round(entry.a * 20),
      entry.hang?.id,
      entry.inside?.map(child => [child.it.id, child.rar])
    ]),
    snapshot.trash.map(entry => entry.it.id),
    snapshot.bin,
    snapshot.panel,
    snapshot.waters.map(entry => entry.f),
    snapshot.nails.map(entry => [entry.n.id, entry.f.x, entry.f.y, entry.f.len, entry.f.z]),
    snapshot.bases,
    snapshot.covers,
    snapshot.shelves.map(entry => entry.f),
    snapshot.outlines.map(entry => [entry.z, entry.pts])
  ]);
}

/** Adds a snapshot to the history. The last 40 are kept. */
export function pushUndo(snapshot) {
  state.undoStamp++;
  snapshot.open = true;
  undoStack.push(snapshot);
  if (undoStack.length > 40) {
    undoStack.shift();
  }
  redoStack.length = 0;
  return snapshot;
}

/** Stores how everything is now, just before a change. */
export function markUndoPoint() {
  const snapshot = pushUndo(takeSnapshot());
  setTimeout(() => {
    snapshot.open = false;
  }, 60);
  return snapshot;
}

/** All the icons, also those inside the user's own boxes (not those in Windows folders). */
function currentEntries() {
  const inBoxes = state.items.flatMap(box => (box.dir ? [] : box.inside || []));
  return [...state.items, ...state.trash, ...inBoxes];
}

/** Does it stand for a file on the Windows desktop (and is not a copy)? */
function isDesktopFile(item) {
  return item.file && !item.copy;
}

/** The files that appear in a snapshot. */
function filesInSnapshot(snapshot) {
  const inBoxes = snapshot.items.flatMap(saved =>
    saved.kind && !saved.it.dir ? saved.inside || [] : []
  );
  const all = [...snapshot.items, ...snapshot.trash, ...inBoxes];
  return new Set(all.map(saved => saved.it.file).filter(Boolean));
}

/**
 * Matches the objects in the snapshot with the current ones. A file that is gone does not come
 * back, and if Windows has read it again, the current object is used. `used` remembers the ones
 * that already have a place.
 */
function createMatcher() {
  const byFile = new Map();
  const used = new Set();
  for (const item of currentEntries()) {
    if (isDesktopFile(item)) {
      byFile.set(item.file, item);
    }
  }
  const find = item => {
    const match = isDesktopFile(item) ? byFile.get(item.file) : item;
    if (match) {
      used.add(match);
    }
    return match;
  };
  return { find, used };
}

/** Gives an object back the data it had in the snapshot, also what it had inside. */
function restoreFields(saved, item, matcher, filesInPhoto) {
  if (item.kind === saved.kind) {
    for (const key of UNDO_KEPT) {
      item[key] = structuredClone(saved.f[key]);
    }
  }
  Object.assign(item, {
    held: false,
    thrown: false,
    ghost: false,
    scored: 0,
    plate: null,
    base: null,
    rope: null,
    hang: null,
    calm: null,
    spin: null
  });
  if (!saved.inside || item.kind !== saved.kind) {
    return;
  }
  const before = item.inside || [];
  const restored = saved.inside.map(child => {
    if (item.dir) {
      const same = before.find(
        entry => entry === child.it || (entry.file && entry.file === child.it.file)
      );
      if (same) {
        same.rar = child.rar;
        matcher.used.add(same);
      }
      return same;
    }
    const match = matcher.find(child.it);
    if (match) {
      match.rar = child.rar;
      match.z = child.z;
    }
    return match;
  });
  item.inside = restored.filter(Boolean);
  // What arrived after the snapshot stays
  const isNew = entry => item.dir || (isDesktopFile(entry) && !filesInPhoto.has(entry.file));
  item.inside.push(...before.filter(entry => !item.inside.includes(entry) && isNew(entry)));
}

/** Removes the current bodies from the physics world, before adding those in the snapshot. */
function clearBodies() {
  for (const item of state.items) {
    if (item.rope) {
      Composite.remove(world, item.rope);
    }
    if (item.plate) {
      Composite.remove(world, item.plate);
    }
    item.rope = item.plate = null;
    Composite.remove(world, item.body);
  }
  for (const owner of [...state.shelves, ...state.outlines]) {
    Composite.remove(world, owner.bodies);
  }
}

/** Restores shelves, outlines, nails, surfaces, the bin and the window style. */
function restoreFurniture(snapshot) {
  state.shelves = snapshot.shelves.map(({ o: shelf, f: fields }) =>
    Object.assign(shelf, { tint: undefined }, fields, { bodies: null })
  );
  state.shelves.forEach(buildShelf);
  state.outlines = snapshot.outlines.map(({ o: outline, z: depth, pts }) =>
    Object.assign(outline, { z: depth, pts: structuredClone(pts), bodies: null })
  );
  state.outlines.forEach(buildOutline);
  state.nails = snapshot.nails.map(({ n: nail, f: fields }) => Object.assign(nail, fields));
  state.bases = structuredClone(snapshot.bases);
  state.covers = structuredClone(snapshot.covers);
  for (const key of BIN_FIELDS) {
    bin[key] = snapshot.bin[key];
  }
  state.panelStyle = { ...snapshot.panel };
  buildBin();
  if (state.openBox || state.openTierBox) {
    applyPanelStyle(state.openBox || state.openTierBox);
  }
}

/** Gives an object the place, angle and state it had in the snapshot. */
function placeRestoredItem(saved, item) {
  item.out = undefined;
  item.body = makeBody(item, saved.x, saved.y, saved.a);
  state.items.push(item);
  Composite.add(world, item.body);
  if (item.board && item.rect) {
    setBoardRect(item, item.rect);
    growToFit(item);
  } else if (item.pin) {
    Body.setStatic(item.body, true);
  } else if (saved.hang) {
    item.hang = saved.hang;
    attachRope(item);
  } else if (saved.v && state.physicsOn) {
    Body.setVelocity(item.body, saved.v);
  } else {
    freezeItem(item);
  }
}

/** Files that arrived after the snapshot stay where they are. */
function keepNewFiles(previousItems, positions, used, filesInPhoto) {
  for (const item of previousItems) {
    const isLeaving = !item.dir && !state.items.includes(item);
    for (const file of [item, ...((isLeaving && item.inside) || [])]) {
      if (!isDesktopFile(file) || used.has(file) || filesInPhoto.has(file.file)) {
        continue;
      }
      used.add(file);
      const { x, y } = positions.get(item);
      file.hang = null;
      file.body = makeBody(file, x, y);
      state.items.push(file);
      Composite.add(world, file.body);
      if (file.pin) {
        Body.setStatic(file.body, true);
      } else {
        freezeItem(file);
      }
    }
  }
}

/** Repaints whatever is open, or closes it if it no longer exists. */
function refreshOpenPanels() {
  if (state.openTierBox) {
    if (state.items.includes(state.openTierBox)) {
      renderTierEditor();
    } else {
      closeTierEditor();
    }
  }
  if (state.openBox && state.openBox !== bin && !state.openBox.visit) {
    if (state.items.includes(state.openBox)) {
      openFolderView(state.openBox);
    } else {
      closeFolderView();
    }
  }
}

/** Leaves the desktop as it was in a snapshot. */
export function applySnapshot(snapshot) {
  closeMenu();
  setGroup([]);
  selectItem(null);
  state.pickedBoard = null;
  state.lastDraggedItem = null;
  if (snapshot.look) {
    applyLook(snapshot.look);
  }

  const matcher = createMatcher();
  const filesInPhoto = filesInSnapshot(snapshot);
  const previousItems = state.items;
  const previousTrash = [...state.trash];
  const positions = new Map(previousItems.map(item => [item, { ...item.body.position }]));

  clearBodies();
  state.items = [];
  restoreFurniture(snapshot);

  state.trash.length = 0;
  for (const saved of snapshot.trash) {
    const item = matcher.find(saved.it);
    if (item) {
      restoreFields(saved, item, matcher, filesInPhoto);
      state.trash.push(item);
    }
  }
  for (const saved of snapshot.items) {
    const item = matcher.find(saved.it);
    if (item) {
      restoreFields(saved, item, matcher, filesInPhoto);
      placeRestoredItem(saved, item);
    }
  }
  state.trash.push(...previousTrash.filter(item => isDesktopFile(item) && !matcher.used.has(item)));
  keepNewFiles(previousItems, positions, matcher.used, filesInPhoto);

  state.waters = snapshot.waters.map(({ w: water, f: fields }) =>
    buildWaterColumns(Object.assign(water, structuredClone(fields)))
  );
  if (!state.items.includes(state.editedShape) && !state.waters.includes(state.editedShape)) {
    state.editedShape = null;
  }
  updateDocks();
  refreshOpenPanels();
  wakeAll();
}

/**
 * Takes a snapshot from one stack, applies it and puts the current state on the other. It works for
 * both undo and redo.
 */
function travelHistory(from, to, none, text) {
  if (
    state.press ||
    state.stroke ||
    state.drag ||
    state.pendingTrash ||
    state.prizeShow ||
    travelHistory.busy
  ) {
    return;
  }
  let entry;
  let now = takeSnapshot();
  let key = snapshotKey(now);
  // Steps that changed nothing are skipped
  while ((entry = from.pop()) && !entry.real && !entry.look && snapshotKey(entry) === key);
  if (!entry) {
    return showToast(none);
  }
  state.undoStamp++;
  if (entry.real) {
    travelHistory.busy = true;
    undoRealMoves(entry, () => {
      travelHistory.busy = false;
      applySnapshot(entry);
      afterUndo(entry);
    });
    redoStack.length = 0;
    return;
  }
  if (entry.look) {
    now.look = takeLook();
  }
  to.push(now);
  applySnapshot(entry);
  afterUndo(entry);
  showToast(text);
}

/** Undoes the last change. */
export function undo() {
  return travelHistory(undoStack, redoStack, T('No hay nada que deshacer'), T('Deshecho'));
}

/** Redoes the last thing that was undone. */
export function redoLast() {
  return travelHistory(redoStack, undoStack, T('No hay nada que rehacer'), T('Rehecho'));
}

/** Shortcuts: Ctrl+Z, Ctrl+Y, Ctrl+A and Ctrl+F. */
function onShortcut(event) {
  if (
    !(event.ctrlKey || event.metaKey) ||
    event.altKey ||
    /INPUT|TEXTAREA/.test(event.target.tagName)
  ) {
    return;
  }
  const key = event.key.toLowerCase();
  if (key === 'z' || key === 'y') {
    event.preventDefault();
    if (key === 'y' || event.shiftKey) {
      redoLast();
    } else {
      undo();
    }
  } else if (key === 'a' && !state.openBox && !state.openTierBox) {
    event.preventDefault();
    selectItem(null);
    setGroup(state.items.filter(item => !item.board && canGrab(item)));
    state.groupRect = null;
    if (selectedGroup.size > 1) {
      showToast(T('{0} seleccionadas: arrastra una y van todas', countLabel(selectedGroup.size)));
    }
  } else if (key === 'f') {
    event.preventDefault();
    openSearch();
  }
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpUndo() {
  for (const eventName of ['pointerup', 'pointercancel']) {
    addEventListener(eventName, () => {
      const latest = undoStack[undoStack.length - 1];
      if (latest?.open) {
        setTimeout(() => {
          latest.open = false;
        }, 60);
      }
    });
  }
  addEventListener('keydown', onShortcut);
}
