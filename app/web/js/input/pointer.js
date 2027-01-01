/**
 * Releasing the mouse button, clicks and right clicks on the desktop.
 */
import { moveFile } from '../files/move.js';
import { dropFolderTile, liftedFolderTile, openFolderView } from '../files/folder-window.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { canvas, menuEl } from '../core/page.js';
import { T } from '../core/i18n.js';
import { openItem } from '../core/host.js';
import { FOLDER_LOCKED_TEXT, openBoxItem } from '../boxes/boxes.js';
import {
  DOUBLE_CLICK_MS,
  countLabel,
  playOpenBurst,
  selectItem,
  selectedGroup,
  setGroup,
  tilePositions
} from '../boxes/selection.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { setPinned } from '../physics/nails.js';
import { bin } from '../physics/bin.js';
import { removeFromDesktop } from '../physics/bodies.js';
import { isNear } from '../physics/arrivals.js';
import { Composite, Vertices, world } from '../physics/engine.js';
import { creating, onCreateUp } from '../shapes/editor.js';
import { isForm } from '../shapes/geometry.js';
import { rollGacha } from '../gacha/draw-prize.js';
import { showItemMenu } from '../menus/items.js';
import { showCreateMenu } from '../menus/create.js';
import { openContextMenu } from '../menus/desktop.js';
import { showGroupMenu } from '../menus/group.js';
import { dropGroupAt, endDrag } from './drag.js';
import { askThrowAway } from './drop-in-bin.js';
import { pointerPosition } from './hit-testing.js';
import { updateDocks } from '../tierlist/edges.js';
import { openTierEditor, openTierNameEditor } from '../tierlist/editor.js';
import { moveToTier } from '../tierlist/tiers.js';
import { tagWidth } from '../tierlist/names.js';
import { boardHitTest, boardUnderPoint, layoutBoard } from '../tierlist/board.js';

/** Puts an icon that was taken from a box back in its place. */
export function returnToTierList(pressed) {
  if (state.drag?.link) {
    Composite.remove(world, state.drag.link);
  }
  state.drag = null;
  removeFromDesktop(pressed.item);
  pressed.from.box.inside.splice(pressed.from.i, 0, pressed.item);
  wakeAll();
}

/** The icon of the tier list under a point. */
export function iconInBoard(item, point) {
  return item?.board ? boardHitTest(item, point)?.it : null;
}

/** Really moves a file to the Windows folder it was dropped on. */
function dropIntoWindowsFolder(carried, targetFolder, pressed, point) {
  const leavesFolder = pressed.from?.box.dir;
  const spot = targetFolder.board ? boardHitTest(targetFolder, point) : {};
  if (
    spot.t !== undefined &&
    !layoutBoard(targetFolder, undefined, undefined, {
      it: carried,
      t: spot.t,
      before: spot.before
    }).fits
  ) {
    if (leavesFolder) {
      returnToTierList(pressed);
    } else {
      endDrag();
    }
    showToast(T('No entra: agranda la tier list desde un borde'));
    return;
  }
  if (state.drag.link) {
    Composite.remove(world, state.drag.link);
  }
  state.drag = null;
  moveFile(carried, targetFolder, { rar: spot.t, before: spot.before, from: pressed.from });
}

/**
 * Drops an icon in a tier list. It goes in if it fits, pushing the others. Returns whether it went
 * in.
 */
function dropIntoBoard(carried, board, point) {
  const spot = boardHitTest(board, point);
  const hasRoom =
    spot.t === undefined ||
    layoutBoard(board, undefined, undefined, { it: carried, t: spot.t, before: spot.before }).fits;
  if (hasRoom) {
    if (state.drag.link) {
      Composite.remove(world, state.drag.link);
    }
    state.drag = null;
    tilePositions.set(carried, { x: carried.body.position.x, y: carried.body.position.y });
    removeFromDesktop(carried);
    carried.thrown = false;
    carried.tilt = 0;
    board.inside.push(carried);
    moveToTier(board, carried, spot.t, spot.before);
    wakeAll();
    return true;
  }
  showToast(T('No entra: agranda la tier list desde un borde'));
  return false;
}

/**
 * Finishes the rectangle: if it touched something, selects it. If not, offers to create something
 * there.
 */
function finishDraftRect(event) {
  const area = state.draftRect;
  if (selectedGroup.size) {
    state.groupRect = area;
    state.draftRect = null;
    requestPaint();
    if (selectedGroup.size > 1) {
      showToast(
        T(
          '{0} seleccionadas: arrastra una y van todas. Clic derecho para más',
          countLabel(selectedGroup.size)
        )
      );
    }
    return;
  }
  if (area.w < 50 || !state.physicsOn || creating) {
    state.draftRect = null;
    requestPaint();
    return;
  }
  showCreateMenu(area, pointerPosition(event));
}

/** The button is released: decides if it was a click, a throw, a change of place or a selection. */
function onPointerUp(event) {
  if (liftedFolderTile) {
    return dropFolderTile(event);
  }
  if (state.stroke) {
    return onCreateUp(event);
  }
  if (!state.press || event.pointerId !== state.press.id) {
    return;
  }
  const pressed = state.press;
  state.press = null;
  clearTimeout(pressed.timer);
  if (pressed.from && !pressed.moved) {
    returnToTierList(pressed);
    return onTap(pressed);
  }
  if (pressed.board && pressed.moved) {
    state.pickedBoard = pressed.board.it;
    updateDocks();
    return;
  }
  if (pressed.moved && state.drag?.more?.length) {
    return dropGroupAt(event, pointerPosition(event));
  }
  const carried = state.drag?.item || state.drag?.plain;
  const point = pointerPosition(event);
  const board =
    pressed.moved && carried && !carried.kind && !carried.hang && boardUnderPoint(point);
  // Is it leaving a Windows folder?
  const leavesFolder = pressed.from?.box.dir && board !== pressed.from.box;
  if (
    leavesFolder &&
    (!state.movesFiles || event.type === 'pointercancel' || isNear(carried, bin))
  ) {
    returnToTierList(pressed);
    showToast(
      state.movesFiles ? T('El cubo no borra archivos: vuelve a su carpeta') : FOLDER_LOCKED_TEXT
    );
    return;
  }
  const targetFolder =
    state.movesFiles &&
    carried?.file &&
    pressed.moved &&
    !carried.hang &&
    (board?.dir && board !== pressed.from?.box
      ? board
      : !board &&
        state.items.find(
          candidate =>
            candidate.dir &&
            !candidate.board &&
            candidate !== carried &&
            candidate !== pressed.from?.box &&
            Vertices.contains(candidate.body.vertices, point)
        ));
  if (targetFolder) {
    dropIntoWindowsFolder(carried, targetFolder, pressed, point);
    return;
  }
  // The rest goes on as usual: it stays on the desktop
  if (leavesFolder) {
    carried.origin = pressed.from;
    setTimeout(() => moveFile(carried, null));
  }
  if (board?.dir && board !== pressed.from?.box) {
    showToast(FOLDER_LOCKED_TEXT);
  } else if (board) {
    if (dropIntoBoard(carried, board, point)) {
      return;
    }
  }
  if (state.drag) {
    const plain = state.drag.plain;
    endDrag();
    if (plain && pressed.moved && isNear(plain, bin)) {
      askThrowAway(plain);
    }
  }
  if (pressed.item && !pressed.moved) {
    pressed.item.thrown = false;
  }
  if (!pressed.moved) {
    return onTap(pressed);
  }
  if (state.draftRect) {
    finishDraftRect(event);
  }
}

/** A click without moving: selects, and the second one opens. */
function onTap(pressed) {
  if (selectedGroup.size) {
    setGroup([]);
  }
  if (isForm(pressed.item)) {
    return selectItem(pressed.item);
  }
  if (pressed.item?.gacha) {
    return rollGacha(pressed.item);
  }
  if (pressed.item?.board) {
    // First tap: select. On the letter, if already selected (or with a double click): edit
    const item = pressed.item;
    const spot = boardHitTest(item, pressed.p);
    const now = performance.now();
    const isDouble = state.lastTap.key === item && now - state.lastTap.t < 420;
    const wasPicked = pressed.was === item;
    state.lastTap = { key: item, t: now };
    state.pickedBoard = item;
    requestPaint();
    if (spot?.foot) {
      if (wasPicked || isDouble) {
        const bounds = canvas.getBoundingClientRect();
        openTierNameEditor(item, undefined, {
          left: bounds.left + item.rect.x * state.viewScale,
          right: bounds.left + (item.rect.x + tagWidth(item)) * state.viewScale,
          top: bounds.top + (item.rect.y + item.rect.h) * state.viewScale - 90
        });
      }
      return;
    }
    if (spot?.tag && (wasPicked || isDouble)) {
      const bounds = canvas.getBoundingClientRect();
      const y = bounds.top + (item.rect.y + spot.row.y) * state.viewScale;
      const x = bounds.left + item.rect.x * state.viewScale;
      openTierNameEditor(item, spot.t, {
        left: x,
        right: x + tagWidth(item) * state.viewScale,
        top: y
      });
    } else if (isDouble) {
      openTierEditor(item);
    }
    return;
  }
  const now = performance.now();
  const key = pressed.item || (pressed.bin && bin);
  const isDouble = key && state.lastTap.key === key && now - state.lastTap.t < DOUBLE_CLICK_MS;
  state.lastTap = { key, t: isDouble ? 0 : now };
  if (pressed.item) {
    selectItem(pressed.item);
  }
  if (!isDouble) {
    return;
  }
  if (pressed.item?.kind === 'box') {
    selectItem(pressed.item);
    return openBoxItem(pressed.item);
  }
  if (pressed.item) {
    playOpenBurst(pressed.item, pressed.p.x, pressed.p.y);
    openItem(pressed.item);
  } else {
    openFolderView(bin);
  }
}

let pinnedAt = 0;

/** Right click with an icon in the hand: pins it right there and opens its menu. */
export function pinHeldItem() {
  // What was taken from a Windows folder goes back to it
  if (state.press?.from?.box.dir) {
    const pressed = state.press;
    state.press = null;
    clearTimeout(pressed.timer);
    return returnToTierList(pressed);
  }
  const item = state.drag.item;
  const more = state.drag.more.map(companion => companion.it);
  for (const companion of state.drag.more) {
    Composite.remove(world, companion.link);
  }
  Composite.remove(world, state.drag.link);
  state.drag = null;
  more.forEach(other => setPinned(other, true));
  clearTimeout(state.press?.timer);
  state.press = null;
  pinnedAt = performance.now();
  if (!item.hang) {
    setPinned(item, true);
  } else {
    wakeAll();
  }
  if (more.length) {
    showGroupMenu(item.body.position);
  } else {
    showItemMenu(item, item.body.position);
  }
}

/** Right click: pins the icon in the hand. If there is none, opens the menu. */
function onRightClick(event) {
  event.preventDefault();
  if (state.prizeShow || state.stroke) {
    return;
  }
  if (state.drag?.item && !state.press?.touch) {
    return pinHeldItem();
  }
  if (performance.now() - pinnedAt < 1500 && menuEl.style.display === 'block') {
    return;
  }
  if (state.baseTool) {
    return;
  }
  if (state.press) {
    const pressed = state.press;
    clearTimeout(pressed.timer);
    state.press = null;
    if (pressed.from?.box.dir) {
      returnToTierList(pressed);
    } else if (state.drag) {
      endDrag();
    }
  }
  openContextMenu(pointerPosition(event));
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpPointer() {
  addEventListener('pointerup', onPointerUp);
  addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('contextmenu', onRightClick);
}
