/**
 * Dragging: grab, move, resize, rotate and release.
 */
import { moveFile } from '../files/move.js';
import { liftedFolderTile, moveFolderTile } from '../files/folder-window.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import {
  FLOOR_Y,
  ICON_SIZE,
  MAX_DEPTH,
  SCREEN_W,
  SOLID_BIT,
  WALL_BIT,
  floorY,
  looseFilter
} from '../core/constants.js';
import { canvas } from '../core/page.js';
import { T } from '../core/i18n.js';
import { FOLDER_LOCKED_TEXT } from '../boxes/boxes.js';
import {
  countLabel,
  groupItems,
  selectItem,
  selected,
  selectedGroup,
  setGroup,
  tilePositions
} from '../boxes/selection.js';
import { pushUndo, takeSnapshot, undoStack } from '../undo.js';
import { handleAt } from '../drawing/marks.js';
import { bottomOf, pointInPolygon, removeSupport } from '../physics/supports.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { hangFromNail, moveNail, setPinned } from '../physics/nails.js';
import { bin, buildBin, isInsideBin } from '../physics/bin.js';
import { addBackToDesktop, removeFromDesktop } from '../physics/bodies.js';
import { freezeItem, releaseItem } from '../physics/power.js';
import { buildShelf } from '../physics/shelves.js';
import { isNear, solidBodiesAt, storeInBox } from '../physics/arrivals.js';
import { addBasePoint } from '../physics/tools.js';
import {
  Body,
  Composite,
  Constraint,
  Sleeping,
  Vector,
  Vertices,
  world
} from '../physics/engine.js';
import { waterAt } from '../shapes/water.js';
import { creating, editGripPoints, onCreateDown, onCreateMove } from '../shapes/editor.js';
import { moveOutOfForms, rebuildForm } from '../shapes/shapes.js';
import { canGrab, formCenter, isForm } from '../shapes/geometry.js';
import { LAUNCH_AT, endPrizeShow } from '../gacha/prize-show.js';
import { openContextMenu } from '../menus/desktop.js';
import { closeMenu } from '../menus/menu.js';
import { askThrowAway } from './drop-in-bin.js';
import { iconInBoard, pinHeldItem, returnToTierList } from './pointer.js';
import { isInsideRect, itemAt, nailAt, pointerPosition, shelfAt } from './hit-testing.js';
import { freeEdges, gripAt, resizeBoard } from '../tierlist/edges.js';
import { moveToTier } from '../tierlist/tiers.js';
import { foldedBoardAt, peekBoards, setFolded } from '../tierlist/folding.js';
import { boardHitTest, boardUnderPoint, isBinOver, layoutBoard } from '../tierlist/board.js';

/** Grabs an item. With physics on, an invisible spring joins it to the mouse and pulls it. */
export function grabItem(item, point) {
  const others =
    selectedGroup.has(item) && !item.hang
      ? groupItems().filter(other => other !== item && !other.hang && !other.moving)
      : [];
  if (!state.physicsOn) {
    state.drag = {
      plain: item,
      x: point.x,
      y: point.y,
      dx: point.x - item.body.position.x,
      dy: point.y - item.body.position.y,
      more: others.map(other => ({
        it: other,
        ox: other.body.position.x - point.x,
        oy: other.body.position.y - point.y
      }))
    };
    return;
  }
  removeSupport(item);
  releaseItem(item);
  if (item.pin) {
    Body.setStatic(item.body, false);
  }
  item.thrown = false;
  item.ghost = true;
  // In the hand it goes through shelves, so that it can be placed on them. When moving files, it
  // does not push the boxes either
  item.body.collisionFilter.mask =
    state.movesFiles && item.file && !item.kind ? WALL_BIT : looseFilter(item.z).mask & ~SOLID_BIT;
  wakeAll();
  const dx = point.x - item.body.position.x;
  const dy = point.y - item.body.position.y;
  const link = Constraint.create({
    pointA: { ...point },
    bodyB: item.body,
    pointB: { x: dx, y: dy },
    length: 0.01,
    stiffness: 0.22,
    damping: 0.12
  });
  Composite.add(world, link);
  state.drag = {
    item,
    link,
    x: point.x,
    y: point.y,
    trail: [],
    more: others.map(other => {
      // The others follow with their own spring, each at its distance from the hand
      removeSupport(other);
      releaseItem(other);
      if (other.pin) {
        Body.setStatic(other.body, false);
      }
      other.thrown = false;
      other.ghost = true;
      other.body.collisionFilter.mask = looseFilter(other.z).mask & ~SOLID_BIT;
      const center = other.body.position;
      const companion = {
        it: other,
        ox: center.x - point.x,
        oy: center.y - point.y,
        link: Constraint.create({
          pointA: { ...center },
          bodyB: other.body,
          pointB: { x: 0, y: 0 },
          length: 0.01,
          stiffness: 0.22,
          damping: 0.12
        })
      };
      Composite.add(world, companion.link);
      return companion;
    })
  };
}

/** The hand pulls everything it carries, without leaving the screen. */
export function carryItems() {
  if (state.drag.item) {
    state.drag.link.pointA = { x: state.drag.x, y: state.drag.y };
    Sleeping.set(state.drag.item.body, false);
  }
  for (const companion of state.drag.more || []) {
    const body = companion.it.body;
    const halfW = (body.bounds.max.x - body.bounds.min.x) / 2;
    const halfH = (body.bounds.max.y - body.bounds.min.y) / 2;
    const [left, right] = state.physicsOn
      ? freeEdges(companion.it.z)
      : [0, SCREEN_W * state.screenCount];
    const target = {
      x: Math.max(left + halfW, Math.min(right - halfW, state.drag.x + companion.ox)),
      y: Math.max(
        halfH,
        Math.min(
          (state.physicsOn ? floorY(companion.it.z) : FLOOR_Y) - halfH,
          state.drag.y + companion.oy
        )
      )
    };
    if (companion.link) {
      companion.link.pointA = target;
      Sleeping.set(body, false);
    } else {
      Body.setPosition(body, target);
    }
  }
}

/** Opens the hand without throwing anything. */
function releaseHand() {
  const dragged = state.drag;
  state.drag = null;
  if (!dragged) {
    return;
  }
  for (const companion of [{ it: dragged.item, link: dragged.link }, ...(dragged.more || [])]) {
    if (companion.link) {
      Composite.remove(world, companion.link);
      if (companion.it.pin) {
        setPinned(companion.it, true);
      }
    }
  }
}

/** When a group is released, everything keeps the momentum of the hand. */
function dropItemGroup(dragged) {
  const now = performance.now();
  const recent = dragged.trail.filter(sample => now - sample.t < 90);
  const first = recent[0];
  const latest = recent[recent.length - 1];
  const velocity =
    recent.length > 1 && latest.t - first.t > 4
      ? {
          x: ((latest.x - first.x) / (latest.t - first.t)) * 16.7,
          y: ((latest.y - first.y) / (latest.t - first.t)) * 16.7
        }
      : null;
  for (const companion of [{ it: dragged.item }, ...dragged.more]) {
    const item = companion.it;
    const body = item.body;
    if (companion.link) {
      Composite.remove(world, companion.link);
    }
    if (item.pin) {
      setPinned(item, true);
      continue;
    }
    item.thrown = false;
    item.tilt = 0;
    Body.setVelocity(body, velocity || Vector.mult(body.velocity, 0.3));
    if (body.speed < 4) {
      Body.setAngularVelocity(body, 0);
    }
    settleOnSurface(item);
  }
  wakeAll();
}

/** Decides where a group lands: bin, box, tier list or desktop. */
export function dropGroupAt(event, point) {
  const lead = state.drag.item || state.drag.plain;
  const carried = [lead, ...state.drag.more.map(companion => companion.it)];
  const storable = carried.filter(entry => !entry.kind && !entry.hang);
  const board = boardUnderPoint(point);
  const spot = board ? boardHitTest(board, point) : {};
  // Just above a box also counts: with physics on, you would push the box on the way in
  const box =
    board ||
    state.items.find(
      candidate =>
        candidate.kind === 'box' &&
        !candidate.board &&
        !carried.includes(candidate) &&
        !lead.kind &&
        candidate.z === lead.z &&
        (Vertices.contains(candidate.body.vertices, point) ||
          (state.physicsOn &&
            Math.abs(lead.body.position.x - candidate.body.position.x) < candidate.size / 2 &&
            lead.body.position.y < candidate.body.position.y &&
            lead.body.position.y > candidate.body.bounds.min.y - lead.size))
    );
  if (event.type === 'pointercancel' || !storable.length) {
    return endDrag();
  }
  if (!box && isNear(lead, bin)) {
    releaseHand();
    return askThrowAway(storable.includes(lead) ? lead : storable[0], storable, undoStack.pop());
  }
  if (!box) {
    return endDrag();
  }
  if (box.dir && !(state.movesFiles && storable.some(entry => entry.file))) {
    endDrag();
    showToast(FOLDER_LOCKED_TEXT);
    return;
  }
  releaseHand();
  let count = 0;
  let full = false;
  for (const entry of storable) {
    if (box.dir) {
      if (entry.file) {
        moveFile(entry, box, { rar: spot.t, before: spot.before });
        count++;
      }
      continue;
    }
    if (!board) {
      storeInBox(entry, box);
      count++;
      continue;
    }
    if (
      spot.t !== undefined &&
      !layoutBoard(box, undefined, undefined, { it: entry, t: spot.t, before: spot.before }).fits
    ) {
      full = true;
      continue;
    }
    tilePositions.set(entry, { ...entry.body.position });
    removeFromDesktop(entry);
    entry.thrown = false;
    entry.tilt = 0;
    box.inside.push(entry);
    moveToTier(box, entry, spot.t, spot.before);
    count++;
  }
  setGroup([]);
  showToast(
    full
      ? T('Solo caben {0}: agranda la tier list desde un borde', count)
      : T('{0} en {1}', countLabel(count), box.name)
  );
  if (!state.physicsOn) {
    state.items.forEach(freezeItem);
  }
  wakeAll();
}

/** Changes the depth of an item, from 1 to 10. */
export function setItemDepth(item, depth) {
  item.z = Math.max(1, Math.min(MAX_DEPTH, depth));
  item.ghost = true;
  if (!item.body) {
    return;
  }
  if (isForm(item)) {
    return rebuildForm(item, formCenter(item));
  }
  removeSupport(item);
  Object.assign(item.body.collisionFilter, looseFilter(item.z));
  item.body.collisionFilter.mask &= ~SOLID_BIT;
  if (bottomOf(item) > floorY(item.z)) {
    Body.translate(item.body, { x: 0, y: floorY(item.z) - bottomOf(item) });
  }
}

/**
 * Releases what you carry. The speed of the hand in the last 90 ms is the strength of the throw.
 */
export function endDrag() {
  const dragged = state.drag;
  state.drag = null;
  if (!dragged?.item) {
    requestPaint();
    return;
  }
  Composite.remove(world, dragged.link);
  if (dragged.more.length) {
    return dropItemGroup(dragged);
  }
  // What is pinned can be moved, but it stays pinned where you leave it
  if (dragged.item.pin) {
    setPinned(dragged.item, true);
    return;
  }
  const item = dragged.item;
  const startX = item.body.position.x;
  item.thrown = performance.now();
  item.from = startX;
  // Strength: the speed of the hand on release
  const recent = dragged.trail.filter(sample => item.thrown - sample.t < 90);
  const first = recent[0];
  const latest = recent[recent.length - 1];
  if (recent.length > 1 && latest.t - first.t > 4) {
    Body.setVelocity(item.body, {
      x: ((latest.x - first.x) / (latest.t - first.t)) * 16.7,
      y: ((latest.y - first.y) / (latest.t - first.t)) * 16.7
    });
  } else {
    Body.setVelocity(item.body, Vector.mult(item.body.velocity, 0.3));
  }
  item.tilt = 0;
  // Released gently, it falls flat
  if (item.body.speed < 4) {
    Body.setAngularVelocity(item.body, 0);
  }
  if (item.hang) {
    item.thrown = false;
    wakeAll();
    return;
  }
  if (!item.kind) {
    for (const nail of state.nails) {
      // Released next to a nail: it stays hanging
      const center = item.body.position;
      const isClose =
        Math.hypot(center.x - nail.x, center.y - nail.y) < ICON_SIZE * 0.8 ||
        (nail.group &&
          Math.hypot(center.x - nail.x, center.y - nail.y - nail.len - item.size / 2) <
            ICON_SIZE * 0.6);
      if (isClose && !(nail.group && state.items.some(item => item.hang === nail))) {
        hangFromNail(item, nail);
        showToast(T('{0}: colgado del clavo', item.name));
        return;
      }
    }
  }
  if (!isForm(item) && isInsideBin(item)) {
    setItemDepth(item, bin.z);
  }
  settleOnSurface(item);
  for (const box of state.items) {
    if (
      !item.kind &&
      !item.hang &&
      box.kind === 'box' &&
      !box.board &&
      Vertices.contains(box.body.vertices, item.body.position)
    ) {
      storeInBox(item, box);
      return;
    }
  }
  wakeAll();
}

/** Places it properly if it was released touching an edge or over a marked surface. */
function settleOnSurface(item) {
  if (isForm(item)) {
    return;
  }
  moveOutOfForms(item);
  const footY = bottomOf(item);
  const x = item.body.position.x;
  for (const body of [
    ...solidBodiesAt(state.shelves, item.z),
    ...solidBodiesAt(state.outlines, item.z)
  ]) {
    // Released touching an edge: it goes on top
    const flat = Math.abs(Math.sin(body.angle)) < 0.02;
    if (
      flat &&
      item.body.position.y < body.bounds.min.y &&
      Matter.Collision.collides(item.body, body)
    ) {
      Body.translate(item.body, { x: 0, y: body.bounds.min.y - bottomOf(item) - 0.5 });
    }
  }
  item.depth = 0.5;
  for (const { pts: polygon, z: depth } of state.bases) {
    if (depth === item.z && pointInPolygon(polygon, x, footY)) {
      // Released over the surface: it stays at that height
      const ys = polygon.map(point => point.y);
      const top = Math.min(...ys);
      const bottom = Math.max(...ys);
      item.depth = Math.max(0, Math.min(1, (footY + 1 - top) / (bottom - top)));
    }
  }
}

/** With an icon in the hand, the wheel brings it closer or further. With Shift, it rotates it. */
function onWheel(event) {
  if (!state.drag?.item) {
    return;
  }
  event.preventDefault();
  if (performance.now() - (state.drag.spun || 0) < 90) {
    return;
  }
  state.drag.spun = performance.now();
  if (event.shiftKey) {
    state.drag.item.tilt =
      (state.drag.item.tilt || 0) + (Math.sign(event.deltaY || event.deltaX) * Math.PI) / 12;
    requestPaint();
    return;
  }
  for (const dragged of [state.drag.item, ...state.drag.more.map(companion => companion.it)]) {
    setItemDepth(dragged, dragged.z + (event.deltaY > 0 ? 1 : -1));
  }
  requestPaint();
}

/** Ctrl + click: adds an item to the group or removes it. */
function toggleInGroup(item) {
  const nextGroup = new Set(selectedGroup);
  if (selected && state.items.includes(selected) && !selected.board) {
    nextGroup.add(selected);
  }
  if (!nextGroup.delete(item)) {
    nextGroup.add(item);
  }
  selectItem(null);
  setGroup([...nextGroup]);
  state.groupRect = null;
}

// A long press has just opened a menu and the finger is still down.
let menuUnderFinger = false;

/** With a finger or a pen, press and hold opens the menu, like a right click. */
function startLongPress() {
  menuUnderFinger = false;
  state.press.timer = setTimeout(() => {
    if (state.press && !state.press.moved) {
      if (state.drag) {
        if (state.drag.item) {
          state.drag.trail = [];
        }
        endDrag();
      }
      const pressed = state.press;
      state.press = null;
      if (pressed.from) {
        returnToTierList(pressed);
      }
      openContextMenu(pressed.p);
      menuUnderFinger = true;
    }
  }, 550);
}

/**
 * Lifting the finger after a long press. The menu has opened right under it, so the browser would
 * count it as a tap on one of its rows.
 */
function onTouchEnd(event) {
  if (menuUnderFinger) {
    menuUnderFinger = false;
    event.preventDefault();
  }
}

/** On press: looks at what is there, from the closest to the furthest, and remembers it. */
function onPointerDown(event) {
  if (event.button) {
    return;
  }
  if (state.prizeShow) {
    if (performance.now() - state.prizeShow.t0 > LAUNCH_AT) {
      endPrizeShow();
    }
    return;
  }
  closeMenu();
  const point = pointerPosition(event);
  if (state.baseTool === 'base') {
    addBasePoint(point);
    return;
  }
  if (state.pendingTrash || point.y > FLOOR_Y) {
    return;
  }
  canvas.setPointerCapture(event.pointerId);
  if (creating && onCreateDown(point, event)) {
    return requestPaint();
  }
  const handle = state.editMode && handleAt(point);
  const nail = !handle && state.physicsOn && nailAt(point);
  if (handle || nail) {
    state.press = {
      snap: takeSnapshot(),
      p: point,
      id: event.pointerId,
      handle,
      nail,
      moved: false,
      touch: event.pointerType !== 'mouse'
    };
    return;
  }
  const flap = foldedBoardAt(point);
  if (flap) {
    setFolded(flap, !flap.shut);
    return;
  }
  let item = itemAt(point);
  let from = null;
  if (item && !canGrab(item)) {
    item = null;
  }
  // The bin is in front
  if (item?.board && isBinOver(item, point)) {
    item = null;
  }
  if ((event.ctrlKey || event.metaKey) && item && !item.board && !isInsideRect(bin, point)) {
    toggleInGroup(item);
    return;
  }
  state.groupBefore = event.ctrlKey || event.metaKey ? groupItems() : [];
  if (selectedGroup.size && !selectedGroup.has(item) && !state.groupBefore.length) {
    setGroup([]);
  }
  const before = takeSnapshot();
  if (selected && selected !== item && selected !== iconInBoard(item, point)) {
    selectItem(null);
  }
  const was = state.pickedBoard;
  if (state.pickedBoard && item !== state.pickedBoard) {
    state.pickedBoard = null;
    requestPaint();
  }
  const edge = item?.board && gripAt(item, point, event.pointerType !== 'mouse');
  const spot = item?.board && !edge && boardHitTest(item, point);
  // An icon is taken from the tier list
  if (spot?.it) {
    from = { box: item, i: item.inside.indexOf(spot.it) };
    item.inside.splice(from.i, 1);
    item = spot.it;
    addBackToDesktop(item, spot.x, spot.y);
    if (!state.physicsOn) {
      Body.setStatic(item.body, true);
    }
  }
  const overBin = isInsideRect(bin, point);
  const shelf = !item && state.physicsOn && shelfAt(point);
  state.press = {
    snap: before,
    from,
    was,
    board: item?.board && { it: item, grip: edge, start: { ...item.rect } },
    p: point,
    id: event.pointerId,
    item,
    bin: !item && overBin,
    shelf,
    moved: false,
    touch: event.pointerType !== 'mouse'
  };
  // What is at rest is not released by a click, only when it is moved
  if (item && !item.board && !(item.held && state.physicsOn)) {
    grabItem(item, point);
  }
  if (state.press.touch) {
    startLongPress();
  }
}

/** The mouse has moved far enough for it to be a drag and not a click. */
function startMoving() {
  state.press.moved = true;
  clearTimeout(state.press.timer);
  if (
    state.press.snap &&
    (state.press.item ||
      state.press.bin ||
      state.press.shelf ||
      state.press.nail ||
      state.press.handle)
  ) {
    pushUndo(state.press.snap);
    state.lastDraggedItem = state.press.item;
  }
  if (!state.drag && state.press.item && !state.press.item.board) {
    grabItem(state.press.item, state.press.p);
  }
}

/** Moves what was grabbed: a tier list, a nail, an icon, the bin, a shelf… */
function movePressed(point) {
  if (state.press.board) {
    resizeBoard(state.press.board, point.x - state.press.p.x, point.y - state.press.p.y);
  } else if (state.press.handle) {
    state.press.handle.move(point.x - state.press.p.x, point.y - state.press.p.y);
    state.press.p = point;
  } else if (state.press.nail) {
    moveNail(state.press.nail, point.x - state.press.p.x, point.y - state.press.p.y);
    state.press.p = point;
    wakeAll();
  } else if (state.drag?.item) {
    state.drag.x = point.x;
    state.drag.y = Math.max(4, Math.min(point.y, FLOOR_Y - 4));
    peekBoards(point);
    state.drag.trail.push({ t: performance.now(), x: point.x, y: point.y });
    if (state.drag.trail.length > 40) {
      state.drag.trail.shift();
    }
  } else if (state.drag?.plain) {
    state.drag.x = point.x;
    state.drag.y = point.y;
    carryItems();
    Body.setPosition(state.drag.plain.body, {
      x: point.x - state.drag.dx,
      y: Math.min(point.y - state.drag.dy, FLOOR_Y - ICON_SIZE * 0.8)
    });
  } else if (state.press.bin) {
    const [left, right] = freeEdges(bin.z);
    bin.x = Math.max(left, Math.min(right - bin.w, bin.x + point.x - state.press.p.x));
    bin.y = Math.max(20, Math.min(FLOOR_Y - bin.h, bin.y + point.y - state.press.p.y));
    state.press.p = point;
    buildBin();
    wakeAll();
  } else if (state.press.shelf) {
    const shelf = state.press.shelf;
    shelf.x += point.x - state.press.p.x;
    shelf.y += point.y - state.press.p.y;
    state.press.p = point;
    buildShelf(shelf);
    wakeAll();
  } else {
    updateDraftRect(point);
  }
}

/** With nothing grabbed, the mouse draws a rectangle that selects what it touches. */
function updateDraftRect(point) {
  const corner = state.press.p;
  const pointY = Math.min(point.y, FLOOR_Y);
  state.draftRect = {
    x: Math.min(corner.x, point.x),
    y: Math.min(corner.y, pointY),
    w: Math.abs(corner.x - point.x),
    h: Math.abs(corner.y - pointY)
  };
  setGroup([
    ...new Set([
      ...state.groupBefore,
      ...state.items.filter(item => {
        const bounds = item.body.bounds;
        return (
          !item.board &&
          canGrab(item) &&
          (!isForm(item) ||
            !creating ||
            (bounds.min.x > state.draftRect.x - 1 &&
              bounds.max.x < state.draftRect.x + state.draftRect.w + 1 &&
              bounds.min.y > state.draftRect.y - 1 &&
              bounds.max.y < state.draftRect.y + state.draftRect.h + 1)) &&
          bounds.max.x > state.draftRect.x &&
          bounds.min.x < state.draftRect.x + state.draftRect.w &&
          bounds.max.y > state.draftRect.y &&
          bounds.min.y < state.draftRect.y + state.draftRect.h
        );
      })
    ])
  ]);
}

const RESIZE_CURSORS = {
  n: 'ns-resize',
  s: 'ns-resize',
  w: 'ew-resize',
  e: 'ew-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  tag: 'col-resize'
};

/** Which cursor to use, depending on what is under the mouse. */
function cursorAt(point, item) {
  if (state.baseTool || (creating && creating.tool !== 'move')) {
    return 'crosshair';
  }
  if (creating) {
    const isOnGrip = editGripPoints().some(
      grip => Math.hypot(grip.at.x - point.x, grip.at.y - point.y) * state.viewScale < 12
    );
    if (isOnGrip) {
      return 'nwse-resize';
    }
    if (isForm(item) || (!item && waterAt(point))) {
      return 'move';
    }
  }
  if (foldedBoardAt(point)) {
    return 'pointer';
  }
  if (state.hover.grip) {
    return RESIZE_CURSORS[state.hover.grip];
  }
  if (item?.board && !state.hover.tile) {
    return 'move';
  }
  if (item && canGrab(item)) {
    return 'grab';
  }
  const canMoveHere =
    isInsideRect(bin, point) ||
    shelfAt(point) ||
    nailAt(point) ||
    (state.editMode && handleAt(point));
  return canMoveHere ? 'move' : 'default';
}

/** Remembers what is under the mouse, to highlight it. */
function updateHover(point) {
  peekBoards(point);
  if (
    foldedBoardAt(point) ||
    state.items.some(item => (item.board && (item.a ?? 1) < 1) || (item.board && item.dim < 100))
  ) {
    requestPaint();
  }
  const item = itemAt(point);
  const was = state.hover;
  state.hover = {
    item,
    pt: point,
    tile: item?.board ? boardHitTest(item, point)?.it : null,
    grip: item?.board && !isBinOver(item, point) ? gripAt(item, point) : ''
  };
  canvas.style.cursor = cursorAt(point, item);
  if (was?.item !== item || was?.tile !== state.hover.tile || state.draftPolygon.length) {
    requestPaint();
  }
}

/** On mouse move: highlights what is under it or drags what was grabbed. */
function onPointerMove(event) {
  const point = pointerPosition(event);
  if (liftedFolderTile) {
    return moveFolderTile(event, point);
  }
  if (state.stroke) {
    return onCreateMove(point, event);
  }
  if (state.press && event.pointerId === state.press.id) {
    if (event.buttons === 3 && state.drag?.item) {
      return pinHeldItem();
    }
    if (
      !state.press.moved &&
      Math.hypot(point.x - state.press.p.x, point.y - state.press.p.y) * state.viewScale < 5
    ) {
      return;
    }
    if (!state.press.moved) {
      startMoving();
    }
    movePressed(point);
    requestPaint();
  } else if (event.target === canvas) {
    updateHover(point);
  }
}

/** The mouse leaves the desktop: the highlight is removed. */
function onPointerLeave() {
  if (state.press) {
    return;
  }
  state.hover = null;
  peekBoards(null);
  requestPaint();
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpDrag() {
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('pointerdown', onPointerDown);
  addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('touchend', onTouchEnd);
}
