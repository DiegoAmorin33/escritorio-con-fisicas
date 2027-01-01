/**
 * Saves the desktop: which fields are stored and how they are read back.
 */
import { storage } from '../core/storage.js';
import { state } from '../core/state.js';
import { readPicture } from '../core/images.js';
import { ICON_SIZE, SCREEN_H, SCREEN_W } from '../core/constants.js';
import { byId } from '../core/page.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { BIN_FIELDS, bin } from '../physics/bin.js';
import { rebuildBody } from '../physics/bodies.js';
import { serializeWater } from '../shapes/water.js';

// What is saved of each item. See `Item` in core/state.js.
export const ITEM_FIELDS = [
  'sub',
  'fk',
  'id',
  'name',
  'kind',
  'glyph',
  'color',
  'tint',
  'shape',
  'size',
  'z',
  'mat',
  'tex',
  'depth',
  'pin',
  'gacha',
  'odds',
  'papers',
  'rar',
  'home',
  'turn',
  'tilt',
  'skin',
  'board',
  'rect',
  'tiers',
  'view',
  'file',
  'dir',
  'copy',
  'named',
  'plain',
  'look',
  'cover',
  'cap',
  'deep',
  'fold',
  'shut',
  'auto',
  'dim',
  'dye',
  'dyes',
  'win',
  'bits',
  'dens',
  'tag',
  'tagSet',
  'font'
];

/** Copies only the given fields of an object. */
export function pickFields(source, keys) {
  return Object.fromEntries(
    keys.filter(key => source[key] !== undefined).map(key => [key, source[key]])
  );
}

/** Rounds to two decimals. */
function round2(value) {
  return Math.round(value * 100) / 100;
}

/** Turns an item into plain data that can be saved. */
function serializeItem(item, loose = true) {
  const data = pickFields(item, ITEM_FIELDS);
  const body = item.body;
  if (item.img) {
    data.pic = item.img.pic;
  }
  if (item.inside) {
    // The content of an unsorted Windows folder is not saved: it is read again
    data.inside = (
      item.dir &&
      !item.board &&
      !item.gacha &&
      item.view !== 'tier' &&
      !item.inside.some(entry => entry.rar != null)
        ? []
        : item.inside
    ).map(entry => serializeItem(entry, false));
  }
  if (item.hang) {
    data.nail = item.hang.id;
  }
  if (loose && body) {
    data.at = [
      body.position.x,
      body.position.y,
      body.angle,
      body.velocity.x,
      body.velocity.y,
      body.angularVelocity
    ].map(round2);
  }
  return data;
}

/** Everything that is saved, in an object that can be turned into JSON. */
function serializeAll() {
  return {
    v: 3,
    quiet: state.pauseWhen,
    waters: state.waters.map(serializeWater),
    panel: state.panelStyle,
    names: state.showNames,
    W: SCREEN_W,
    H: SCREEN_H,
    S: ICON_SIZE,
    nextId: state.nextId,
    screens: state.screenCount,
    physics: state.physicsOn,
    wall: state.wallpaper?.pic,
    grav: byId('grav').value,
    boun: byId('boun').value,
    fps: byId('fps').value,
    tema: byId('tema').value,
    items: state.items.map(item => serializeItem(item)),
    trash: state.trash.map(item => serializeItem(item, false)),
    bin: pickFields(bin, BIN_FIELDS),
    scene: state.scene,
    shelves: state.shelves.map(shelf =>
      pickFields(shelf, ['x', 'y', 'w', 'h', 'tex', 'tint', 'angle', 'z'])
    ),
    outlines: state.outlines.map(outline => pickFields(outline, ['pts', 'z'])),
    bases: state.bases,
    covers: state.covers,
    nails: state.nails
  };
}

export let lastSaveTime = 0;

/** Saves if something changed. */
export function save() {
  clearTimeout(state.saveTimer);
  state.saveTimer = 0;
  if (state.savingLocked) {
    return;
  }
  lastSaveTime = performance.now();
  const text = JSON.stringify(serializeAll());
  if (text !== state.lastSavedText && storage.set('', text)) {
    state.lastSavedText = text;
  }
}

/** Recreates an item from its saved data. */
export function deserializeItem(data) {
  const item = { ...pickFields(data, ITEM_FIELDS), thrown: false };
  if (data.inside) {
    item.inside = data.inside.map(deserializeItem);
  }
  if (data.cover) {
    readPicture(data.cover, () => wakeAll());
  }
  if (data.pic) {
    item.custom = true;
  }
  if (data.pic) {
    readPicture(data.pic, img => {
      item.img = img;
      if (item.body && item.shape === 'image') {
        rebuildBody(item);
      } else {
        requestPaint();
      }
    });
  }
  return item;
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpSave() {
  addEventListener('pagehide', () => save());
}
