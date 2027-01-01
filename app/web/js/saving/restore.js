/**
 * Restores the saved desktop at startup.
 */
import { applyTheme } from '../settings.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { readPicture } from '../core/images.js';
import { DEFAULT_PANEL, FLOOR_Y, ICON_SIZE, SCREEN_H, SCREEN_W } from '../core/constants.js';
import { byId } from '../core/page.js';
import { renderBackground } from '../drawing/background.js';
import { ownTextures, patternCache } from '../drawing/textures.js';
import { requestPaint } from '../physics/loop.js';
import { attachRope } from '../physics/nails.js';
import { buildOutline } from '../physics/outlines.js';
import { BIN_SKINS, bin, buildBin } from '../physics/bin.js';
import { addItem } from '../physics/bodies.js';
import { PHYSICS_OFF_TEXT, freezeItem } from '../physics/power.js';
import { buildShelf } from '../physics/shelves.js';
import { Body, Composite, engine, world } from '../physics/engine.js';
import { buildWalls } from '../physics/walls.js';
import { deserializeWater } from '../shapes/water.js';
import { deserializeItem } from './save.js';
import { fitToScreen, migrateSave, wasInOldGrid } from './migrations.js';
import { growToFit, setBoardRect, updateDocks } from '../tierlist/edges.js';
import { autoTagWidth } from '../tierlist/names.js';

/** Leaves the desktop empty, like the first time. */
export function resetWorld() {
  Composite.clear(world, false);
  state.items = [];
  state.waters = [];
  state.editedShape = state.stroke = null;
  state.shelves = [];
  state.outlines = [];
  state.nails = [];
  state.walls = [];
  bin.parts = [];
  bin.skin = 'steel';
  bin.w = ICON_SIZE * 1.75;
  bin.h = ICON_SIZE * 1.95;
  state.scene = 'room';
  state.trash.length = 0;
  state.panelStyle = { ...DEFAULT_PANEL };
  for (const key of ['c1', 'c2', 'c3', 'win']) {
    delete bin[key];
  }
  state.pendingTrash = state.drag = state.draftRect = state.hover = null;
  state.draftPolygon = [];
  buildWalls();
  state.tableTop = {
    x: SCREEN_W * 0.33,
    y: FLOOR_Y - SCREEN_H * 0.3,
    w: Math.min(SCREEN_W * 0.4, 470),
    d: SCREEN_H * 0.085
  };
  state.scene = 'win';
  state.bases = [];
  state.covers = [];
  bin.x = SCREEN_W - bin.w - SCREEN_W * 0.03;
  bin.y = FLOOR_Y - bin.h;
  buildBin();
  engine.gravity.y = +byId('grav').value;
}

/** Empties the desktop before adding what was saved. */
function emptyDesktop() {
  state.wallpaper = null;
  resetWorld();
  Composite.clear(world, false);
  state.items = [];
  state.walls = [];
  bin.parts = [];
  state.shelves = [];
  state.outlines = [];
}

/** Gives the settings back their saved values. */
function restoreSettings(data) {
  state.screenCount = data.screens;
  for (const id of ['grav', 'boun', 'fps']) {
    byId(id).value = data[id];
  }
  byId('tema').value = data.tema || 'auto';
  applyTheme();
  engine.gravity.y = +data.grav;
  state.bounciness = +data.boun;
  state.nextId = data.nextId;
  state.scene = data.scene || 'room';
}

/** Restores the bin with its model, place and colours, and the style of the windows. */
function restoreBin(data) {
  // Saved by an earlier version
  if (data.bin.steel === false) {
    data.bin.skin = 'plain';
  }
  // A model that no longer exists
  if (data.bin.skin && !BIN_SKINS[data.bin.skin]) {
    data.bin.skin = 'steel';
  }
  delete data.bin.steel;
  for (const key of ['c1', 'c2', 'c3', 'win']) {
    delete bin[key];
  }
  Object.assign(bin, data.bin);
  state.panelStyle = { ...DEFAULT_PANEL, ...data.panel };
  bin.w = ICON_SIZE * BIN_SKINS[bin.skin][1];
  bin.h = ICON_SIZE * BIN_SKINS[bin.skin][2];
  buildBin();
}

/** Loads the textures that are user images. */
function loadOwnTextures(data) {
  const entries = data.items.flatMap(entry => [entry, ...(entry.inside || [])]);
  for (const entry of [...data.shelves, ...entries]) {
    if (entry.tex?.startsWith('img')) {
      readPicture(entry.tex, image => {
        ownTextures[entry.tex] = image;
        for (const key in patternCache) {
          delete patternCache[key];
        }
        requestPaint();
      });
    }
  }
}

/** Puts an icon or a box back on the desktop. `at` holds x, y, angle, x and y speed, and spin. */
function restoreItem(entry, data) {
  const [x, y, angle, speedX, speedY, spin] = entry.at;
  const item = addItem(deserializeItem(entry), x, y);
  Body.setAngle(item.body, angle);
  Body.setVelocity(item.body, { x: speedX, y: speedY });
  Body.setAngularVelocity(item.body, spin);
  if (entry.nail) {
    item.hang = state.nails.find(nail => nail.id === entry.nail);
  }
  const home = item.home;
  item.home = null;
  // Versions that put everything in columns when physics was turned off
  if (!data.physics && home && wasInOldGrid(item, data.items)) {
    Body.setPosition(item.body, home);
    Body.setAngle(item.body, home.a || 0);
    item.turn = home.t || 0;
  }
  if (item.pin) {
    Body.setStatic(item.body, true);
  } else if (item.hang) {
    attachRope(item);
  } else if (!data.physics || Math.hypot(speedX, speedY) < 0.3) {
    freezeItem(item);
  }
}

/** Places the tier lists once everything else is there. */
function restoreBoards() {
  for (const board of state.items) {
    if (board.board) {
      setBoardRect(board, board.rect);
      growToFit(board);
      if (!board.tag) {
        autoTagWidth(board);
      }
    }
  }
  updateDocks();
}

/** Restores the saved desktop. */
export function restoreSave(data) {
  state.pauseWhen = ['todo', 'nunca'].includes(data.quiet) ? data.quiet : 'algo';
  migrateSave(data);
  fitToScreen(data);
  // Capsules used to be loose objects
  data.items = data.items.filter(entry => entry.kind !== 'capsule');

  emptyDesktop();
  state.nails = data.nails;
  state.bases = data.bases;
  state.covers = data.covers;
  restoreSettings(data);
  state.physicsOn = true; // until everything is in its place
  buildWalls();
  restoreBin(data);
  loadOwnTextures(data);
  for (const shelf of data.shelves) {
    state.shelves.push(shelf);
    buildShelf(shelf);
  }
  for (const outline of data.outlines) {
    buildOutline(outline);
    state.outlines.push(outline);
  }
  state.waters = (data.waters || []).map(deserializeWater);
  state.trash.push(...data.trash.map(deserializeItem));
  data.items.forEach(entry => restoreItem(entry, data));

  state.physicsOn = data.physics;
  state.showNames = !!data.names;
  if (!state.physicsOn) {
    setTimeout(() => state.physicsOn || showToast(PHYSICS_OFF_TEXT), 900);
  }
  restoreBoards();
  if (data.wall) {
    readPicture(data.wall, image => {
      state.wallpaper = image;
      renderBackground();
      requestPaint();
    });
  }
  byId('win').setAttribute('aria-pressed', state.scene === 'win');
  byId('phys').setAttribute('aria-pressed', state.physicsOn);
  byId('two').setAttribute('aria-pressed', state.screenCount > 1);
}
