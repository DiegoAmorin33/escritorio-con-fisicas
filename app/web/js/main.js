/**
 * Entry point: starts each part of the program in order, restores the saved desktop and reacts to
 * changes in the window size. To understand the program, start here.
 */
import './core/test-hooks.js';
import { setUpTextures } from './drawing/textures.js';
import { setUpNames } from './tierlist/names.js';
import { setUpSubfolders } from './files/subfolders.js';
import { setUpSave } from './saving/save.js';
import { setUpEditor } from './tierlist/editor.js';
import { setUpPower } from './physics/power.js';
import { setUpLoop } from './physics/loop.js';
import { setUpDrag } from './input/drag.js';
import { setUpPointer } from './input/pointer.js';
import { setUpSettings } from './settings.js';
import { setUpMenu } from './menus/menu.js';
import { setUpKeyboard } from './input/keyboard.js';
import { setUpFolderWindow } from './files/folder-window.js';
import { setUpUndo } from './undo.js';
import { setUpDepth } from './physics/depth.js';
import { setUpWater } from './shapes/water.js';
import { setUpShapePaint } from './shapes/draw.js';
import { setUpSearch } from './search.js';
import { setUpBinDrop } from './input/drop-in-bin.js';
import { setUpMessages } from './core/messages.js';
import { syncFiles } from './files/sync.js';
import { reportLinkedFolders } from './files/subfolders.js';
import { storage } from './core/storage.js';
import { showToast } from './core/toast.js';
import { state } from './core/state.js';
import { SCREEN_H, SCREEN_W } from './core/constants.js';
import { byId, reducedMotion, stageEl } from './core/page.js';
import { T } from './core/i18n.js';
import { app, sendToHost } from './core/host.js';
import { resizeCanvas, setWindowsWallpaper } from './drawing/background.js';
import { requestPaint, stepPhysics } from './physics/loop.js';
import { sendBackup } from './saving/backups.js';
import { save } from './saving/save.js';
import { resetWorld, restoreSave } from './saving/restore.js';
import { setUpThemes } from './saving/themes.js';

setUpTextures();
setUpNames();
setUpSubfolders();
setUpSave();
setUpEditor();
setUpPower();
setUpLoop();
setUpDrag();
setUpPointer();
setUpSettings();
setUpThemes();
setUpMenu();
setUpKeyboard();
setUpFolderWindow();
setUpUndo();
setUpDepth();
setUpWater();
setUpShapePaint();
setUpSearch();
setUpBinDrop();
setUpMessages();

let restored = false;

// Before touching anything, just as it was left last time.
if (app.copiar) {
  sendBackup();
}

let saved = null;

try {
  saved = JSON.parse(storage.get(''));
} catch {
  // unreadable save: start from scratch
}

if ([1, 2, 3].includes(saved?.v)) {
  try {
    restoreSave(saved);
    restored = true;
  } catch (e) {
    console.warn('No se pudo recuperar lo guardado', e);
  }
}

if (!restored) {
  sendToHost({ t: 'copias', roto: true });
  resetWorld();
  byId('win').setAttribute('aria-pressed', true);
  if (reducedMotion) {
    for (let i = 0; i < 800; i++) {
      stepPhysics();
    }
  }
}

resizeCanvas();

new ResizeObserver(() => {
  if (Math.abs(stageEl.clientWidth - state.viewScale * SCREEN_W * state.screenCount) > 1) {
    resizeCanvas();
  }
}).observe(stageEl);

document.fonts?.ready.then(requestPaint);

setWindowsWallpaper(app.wall);

syncFiles(app.files);

if (!restored) {
  showToast(T('Lanza un icono, o arrastra en un hueco vacío para crear algo'));
}

let resizeTimer;

addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (
      innerWidth > 300 &&
      innerHeight > 300 &&
      (innerWidth !== SCREEN_W || innerHeight !== SCREEN_H)
    ) {
      save();
      location.reload();
    }
  }, 500);
});

sendToHost({ t: 'listo' });

reportLinkedFolders();
