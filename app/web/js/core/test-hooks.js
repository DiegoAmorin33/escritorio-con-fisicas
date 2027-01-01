/**
 * Access points for the automated tests: they let a test look at and touch what is normally
 * internal. The program does not use them.
 */
import { toggleSettings } from '../settings.js';
import { activeUnzips, flyingFiles, freeSpotBeside, startUnzip } from '../files/unzip.js';
import { syncFiles } from '../files/sync.js';
import { applyPanelStyle, openFolderView } from '../files/folder-window.js';
import { state } from './state.js';
import { FLOOR_Y, ICON_SIZE, MAX_DEPTH, MID_DEPTH, SCREEN_H, SCREEN_W } from './constants.js';
import { locatePing, openSearch, searchResults } from '../search.js';
import { duplicateBox, setBoardMode, turnIntoGacha } from '../boxes/boxes.js';
import { selected, selectedGroup, setGroup } from '../boxes/selection.js';
import { redoLast, redoStack, snapshotKey, takeSnapshot, undo, undoStack } from '../undo.js';
import { folderImage, tintImage } from '../drawing/boxes.js';
import { setScene } from '../drawing/background.js';
import { FOLDER_MODELS } from '../drawing/folder-models.js';
import { TEXTURES } from '../drawing/textures.js';
import { wakeAll } from '../physics/loop.js';
import { addCradle, addNail, hangFromNail, setPinned } from '../physics/nails.js';
import { bin, setBinSkin } from '../physics/bin.js';
import { setPhysics } from '../physics/power.js';
import { net } from '../physics/net.js';
import { addWater, waveHeight } from '../shapes/water.js';
import {
  brush,
  creating,
  joinForms,
  mergeForms,
  setCreateMode,
  turnIntoWater
} from '../shapes/editor.js';
import { createForm, moveOutOfForms } from '../shapes/shapes.js';
import { allForms, bitDepth, bodiesOverlap, bodyParts, formCenter } from '../shapes/geometry.js';
import { CAPSULE_MODELS, GLOBE_MODELS } from '../gacha/capsule-machine.js';
import { drawPrize, rollGacha } from '../gacha/draw-prize.js';
import { SLOT_MODELS } from '../gacha/slot-machine.js';
import { save } from '../saving/save.js';
import { setHitbox } from '../menus/look.js';
import { setItemDepth } from '../input/drag.js';
import { setBoardRect, updateDocks } from '../tierlist/edges.js';
import { openTierEditor } from '../tierlist/editor.js';
import { addTier, tiersOf } from '../tierlist/tiers.js';
import { foldTabRect, setFolded, visibleRect } from '../tierlist/folding.js';
import { boardHitTest, layoutBoard } from '../tierlist/board.js';

self.__demo = {
  forms: allForms,
  waters: () => state.waters,
  making: () => creating,
  aim: () => state.editedShape,
  brush,
  startMake: setCreateMode,
  newForm: createForm,
  addWater,
  centreOf: formCenter,
  partsOf: bodyParts,
  clash2: bodiesOverlap,
  zOf: bitDepth,
  place: moveOutOfForms,
  fuse: mergeForms,
  unite: joinForms,
  wetForm: turnIntoWater,
  flow: waveHeight,
  FRONT: MAX_DEPTH,
  MID: MID_DEPTH,
  physics: () => state.physicsOn,
  winAll: () => state.panelStyle,
  paintWin: applyPanelStyle,
  dyed: tintImage,
  group: selectedGroup,
  setGroup,
  past: undoStack,
  future: redoStack,
  undoMove: undo,
  redoMove: redoLast,
  snap: takeSnapshot,
  sig: snapshotKey,
  openFind: openSearch,
  found: () => searchResults,
  ping: () => locatePing,
  drag: () => state.drag,
  shown: visibleRect,
  tabOf: foldTabRect,
  setShut: setFolded,
  beside: freeSpotBeside,
  SLOTS: SLOT_MODELS,
  GLOBES: GLOBE_MODELS,
  FOLDS: FOLDER_MODELS,
  CAPSULES: CAPSULE_MODELS,
  TEX: TEXTURES,
  setMachine: (i, k, c) => {
    i.skin = k;
    i.cap = c;
    wakeAll();
  },
  select: () => selected,
  unzip: startUnzip,
  zips: activeUnzips,
  flies: () => flyingFiles,
  faceOf: folderImage,
  copyBox: duplicateBox,
  openFolder: openFolderView,
  toGacha: turnIntoGacha,
  hangBoard: setBoardMode,
  openTiers: openTierEditor,
  dock: updateDocks,
  tiersOf,
  layout: layoutBoard,
  setRect: setBoardRect,
  addTier,
  boardAt: boardHitTest,
  setBin: setBinSkin,
  setScene,
  net: () => net,
  items: () => state.items,
  bin,
  trash: state.trash,
  bases: () => state.bases,
  shelves: () => state.shelves,
  outlines: () => state.outlines,
  scale: () => state.viewScale,
  size: { W: SCREEN_W, H: SCREEN_H, S: ICON_SIZE, FLOOR: FLOOR_Y },
  setShape: setHitbox,
  setDepth: setItemDepth,
  pin: setPinned,
  hang: hangFromNail,
  addNail,
  addCradle,
  nails: () => state.nails,
  roll: rollGacha,
  draw1: drawPrize,
  save,
  syncFiles,
  panel: toggleSettings,
  setPhysics,
  covers: () => state.covers
};
