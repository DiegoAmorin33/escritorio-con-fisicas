/**
 * Boxes: ask for their content, duplicate them, remove them and turn them into a gacha or a tier
 * list.
 */
import { reportLinkedFolders } from '../files/subfolders.js';
import { closeFolderView, openFolderView } from '../files/folder-window.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { FLOOR_Y, ICON_SIZE, MID_DEPTH, SCREEN_W } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { notifyTimer, sendToHost } from '../core/host.js';
import { wakeAll } from '../physics/loop.js';
import { unhang } from '../physics/nails.js';
import { addBackToDesktop, addItem, rebuildBody, removeFromDesktop } from '../physics/bodies.js';
import { setPhysics } from '../physics/power.js';
import { Body } from '../physics/engine.js';
import { ITEM_FIELDS, pickFields } from '../saving/save.js';
import { showMenu } from '../menus/menu.js';
import { growToFit, setBoardRect, updateDocks } from '../tierlist/edges.js';
import { closeTierEditor, closeTierNameEditor, openTierEditor } from '../tierlist/editor.js';
import { DEFAULT_ODDS, tiersOf } from '../tierlist/tiers.js';
import { autoTagWidth } from '../tierlist/names.js';

/**
 * Asks Windows for the content of a folder. Without `full`, only the first two icons, for the
 * cover.
 */
export function requestFolder(box, full = true) {
  if (!box.dir || box.full || (!full && box.peek)) {
    return;
  }
  if (full) {
    box.full = true;
  } else {
    box.peek = [];
  }
  sendToHost({ t: 'dir', dir: box.dir, max: full ? 300 : 2 });
}

// A linked box (dir) shows a Windows folder. It can be sorted here, but nothing goes in or out
// unless "Move files" is on.
export const FOLDER_LOCKED_TEXT = T(
  'Es una carpeta de Windows: para meter o sacar archivos, activa “Mover archivos”'
);

/** Throws back what cannot go into a box and explains why. */
export function bounceBack(item, box, reason = FOLDER_LOCKED_TEXT) {
  item.thrown = false;
  const boxBody = box.body;
  Body.setPosition(item.body, { x: boxBody.position.x, y: boxBody.bounds.min.y - item.size * 0.6 });
  Body.setVelocity(item.body, {
    x: (boxBody.position.x > (SCREEN_W * state.screenCount) / 2 ? -1 : 1) * 5,
    y: -7
  });
  if (!state.physicsOn) {
    Body.setStatic(item.body, true);
  }
  showToast(reason);
  wakeAll();
}

/** Turns a box into a gacha machine. */
export function turnIntoGacha(item) {
  item.gacha = true;
  item.tint = null;
  item.view = '';
  item.papers ||= [];
  item.odds = tiersOf(item).map((_, tier) => item.odds?.[tier] ?? DEFAULT_ODDS[tier] ?? 1);
  rebuildBody(item);
  requestFolder(item);
}

/** Creates another view of the same box, with its own order, colours and mode. */
export function duplicateBox(source) {
  closeFolderView();
  closeTierEditor();
  closeTierNameEditor();
  state.pickedBoard = null;
  const cloneItem = copy => ({
    ...structuredClone(pickFields(copy, ITEM_FIELDS)),
    id: state.nextId++,
    img: copy.img,
    custom: copy.custom,
    copy: true,
    ...(copy.inside ? { inside: copy.inside.map(cloneItem) } : {})
  });
  const copy = cloneItem(source);
  const base = source.name.replace(/ \d+$/, '');
  const origin = source.board
    ? { x: source.rect.x + source.rect.w / 2, y: source.rect.y + ICON_SIZE }
    : source.body.position;
  let number = 2;
  while (state.items.some(entry => entry.name === `${base} ${number}`)) {
    number++;
  }
  for (const key of [
    'board',
    'rect',
    'pin',
    'home',
    'gacha',
    'tint',
    'skin',
    'tilt',
    'deep',
    'fold',
    'shut',
    'auto',
    'dim'
  ]) {
    delete copy[key];
  }
  Object.assign(copy, {
    name: `${base} ${number}`,
    named: true,
    turn: 0,
    z: MID_DEPTH,
    view: '',
    full: source.full,
    total: source.total,
    peek: source.peek
  });
  const x =
    origin.x + source.size * 1.5 < SCREEN_W * state.screenCount - ICON_SIZE
      ? origin.x + source.size * 1.5
      : origin.x - source.size * 1.5;
  const item = addItem(copy, Math.max(ICON_SIZE, x), Math.max(ICON_SIZE, origin.y - ICON_SIZE));
  if (!state.physicsOn) {
    Body.setStatic(item.body, true);
  }
  updateDocks();
  showMenu(
    { x: item.body.position.x + ICON_SIZE, y: item.body.position.y - ICON_SIZE },
    T('¿Cómo quieres “{0}”?', item.name),
    [
      [T('Normal'), () => {}],
      [T('Tier list'), () => openTierEditor(item)],
      [T('Tier list en el escritorio'), () => setBoardMode(item, true)],
      [T('Gacha'), () => turnIntoGacha(item)]
    ]
  );
}

/** Removes the box. What is not a copy and does not come from a folder goes back to the desktop. */
export function removeBox(item) {
  const origin = { ...item.body.position };
  const back = item.dir ? [] : item.inside.filter(entry => !entry.copy || !item.copy);
  if (state.pickedBoard === item) {
    state.pickedBoard = null;
  }
  removeFromDesktop(item);
  back.forEach((entry, index) =>
    addBackToDesktop(
      entry,
      Math.max(
        ICON_SIZE,
        Math.min(SCREEN_W * state.screenCount - ICON_SIZE, origin.x + ((index % 5) - 2) * ICON_SIZE)
      ),
      Math.max(ICON_SIZE, origin.y - ICON_SIZE * Math.floor(index / 5))
    )
  );
  updateDocks();
  if (!state.physicsOn) {
    setPhysics(false);
  }
}

/** Menu row to remove a box. It only appears if the box can be removed. */
export function removeBoxRows(item) {
  if (item.copy) {
    return [
      [
        item.sub ? T('Quitar del escritorio') : T('Quitar esta copia'),
        () => {
          removeBox(item);
          if (item.sub) {
            reportLinkedFolders();
          }
        }
      ]
    ];
  }
  return item.dir ? [] : [[T('Quitar caja'), () => removeBox(item)]];
}

/** Places a box as a tier list on the desktop, or turns it back into a box. */
export function setBoardMode(item, on, rect) {
  requestFolder(item);
  if (item.hang) {
    unhang(item);
  }
  const origin = item.body.position;
  item.board = on;
  item.deep = undefined;
  item.fold = '';
  item.shut = item.open = item.over = false;
  item.out = 1;
  item.z = on ? 1 : MID_DEPTH;
  item.pin = on;
  item.tilt = 0;
  item.turn = 0;
  if (state.pickedBoard === item) {
    state.pickedBoard = null;
  }
  if (on) {
    item.rect = rect || {
      x: origin.x - ICON_SIZE * 2.7,
      y: origin.y - ICON_SIZE * 7,
      w: ICON_SIZE * 5.4,
      h: ICON_SIZE * 6
    };
    rebuildBody(item);
    setBoardRect(item, item.rect);
    growToFit(item);
    autoTagWidth(item);
    state.pickedBoard = item;
  } else {
    const center = {
      x: item.rect.x + item.rect.w / 2,
      y: Math.min(FLOOR_Y - item.size, item.rect.y + item.rect.h / 2)
    };
    item.rect = null;
    item.ghost = true;
    rebuildBody(item);
    Body.setAngle(item.body, 0);
    Body.setPosition(item.body, {
      x: Math.max(item.size, Math.min(SCREEN_W * state.screenCount - item.size, center.x)),
      y: center.y
    });
    if (!state.physicsOn) {
      Body.setStatic(item.body, true);
    }
  }
  updateDocks();
}

/** Opens a box in its view: folder window or tier list editor. */
export function openBoxItem(item) {
  clearTimeout(notifyTimer);
  return item.view === 'tier' ? openTierEditor(item) : openFolderView(item);
}
