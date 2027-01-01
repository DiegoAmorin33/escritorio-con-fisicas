/**
 * Settings panel: theme, gravity, bounce, background, language, pause and backups.
 */
import { setMovesFiles } from './files/move.js';
import { syncFiles } from './files/sync.js';
import { closeFolderView } from './files/folder-window.js';
import { storage } from './core/storage.js';
import { showToast } from './core/toast.js';
import { state } from './core/state.js';
import { loadImage } from './core/images.js';
import { FLOOR_Y, ICON_SIZE, SCREEN_W } from './core/constants.js';
import { askEl, byId } from './core/page.js';
import { T } from './core/i18n.js';
import { app, sendToHost } from './core/host.js';
import { markUndoPoint, undo } from './undo.js';
import { renderBackground, resizeCanvas, setScene } from './drawing/background.js';
import { removeSupport } from './physics/supports.js';
import { requestPaint, updatePause, wakeAll } from './physics/loop.js';
import { moveNail } from './physics/nails.js';
import { bin, buildBin } from './physics/bin.js';
import { releaseAll, setPhysics } from './physics/power.js';
import { buildShelf } from './physics/shelves.js';
import { setEditMode, setTool } from './physics/tools.js';
import { Body, engine } from './physics/engine.js';
import { buildWalls } from './physics/walls.js';
import { buildWaterColumns, shiftPolygons } from './shapes/water.js';
import { creating, setCreateMode } from './shapes/editor.js';
import { polygonOperation } from './shapes/geometry.js';
import { sendBackup } from './saving/backups.js';
import { save } from './saving/save.js';
import { resetWorld } from './saving/restore.js';
import { closeMenu } from './menus/menu.js';
import { growToFit, setBoardRect, updateDocks } from './tierlist/edges.js';
import { closeTierEditor, closeTierNameEditor } from './tierlist/editor.js';

// Theme of the menus: the one from Windows, or the one chosen in the settings.
const darkQuery = matchMedia('(prefers-color-scheme:dark)');

/** Applies the light or dark theme that was chosen (or the one from Windows, if automatic). */
export function applyTheme() {
  const choice = byId('tema').value;
  document.documentElement.classList.toggle(
    'oscuro',
    choice === 'auto' ? darkQuery.matches : choice === 'oscuro'
  );
}

/** Opens or closes the settings panel. */
export function toggleSettings(open = byId('bar').hidden) {
  byId('bar').hidden = !open;
  if (open) {
    byId('quieto').value = state.pauseWhen;
    sendToHost({ t: 'copias' });
  }
}

/** Starts marking a surface on the background. */
function onMarkBaseClick() {
  if (!state.physicsOn) {
    setPhysics(true);
  }
  setTool(state.baseTool ? null : 'base');
  if (state.baseTool) {
    showToast(T('Marca las esquinas de una mesa o repisa del fondo'));
  }
}

/** Shakes the desktop: pushes all the icons upwards. */
function onShakeClick() {
  if (!state.physicsOn) {
    return;
  }
  markUndoPoint();
  releaseAll();
  wakeAll();
  for (const item of state.items) {
    removeSupport(item);
    Body.setVelocity(item.body, { x: (Math.random() - 0.5) * 22, y: -8 - Math.random() * 12 });
    Body.setAngularVelocity(item.body, (Math.random() - 0.5) * 0.3);
  }
}

/** Switches between one and two screens, and moves back what would be left outside. */
function onScreenCountClick() {
  state.screenCount = 3 - state.screenCount;
  byId('two').setAttribute('aria-pressed', state.screenCount > 1);
  closeMenu();
  if (state.screenCount === 1) {
    for (const nail of state.nails) {
      if (nail.x > SCREEN_W) {
        moveNail(nail, SCREEN_W * 0.8 - nail.x, 0);
      }
    }
    for (const item of state.items) {
      if (item.body.position.x > SCREEN_W - ICON_SIZE) {
        Body.setPosition(item.body, {
          x: SCREEN_W - ICON_SIZE - Math.random() * SCREEN_W * 0.4,
          y: item.body.position.y
        });
      }
    }
    bin.x = Math.min(bin.x, SCREEN_W - bin.w);
    buildBin();
    state.shelves.forEach(shelf => {
      if (shelf.x + shelf.w > SCREEN_W) {
        shelf.x = Math.max(0, SCREEN_W - shelf.w);
        buildShelf(shelf);
      }
    });
  }
  state.waters = state.waters
    .map(water => {
      const { x, w: waterWidth } = water.box;
      const coversAll = x < 2 && waterWidth > SCREEN_W * (3 - state.screenCount) - 4;
      if (state.screenCount === 1) {
        water.polys =
          polygonOperation('cross', water.polys, [
            [
              [
                [0, 0],
                [SCREEN_W, 0],
                [SCREEN_W, FLOOR_Y],
                [0, FLOOR_Y]
              ]
            ]
          ]) || [];
        return water.polys.length ? buildWaterColumns(water) : null;
      }
      if (coversAll) {
        water.polys =
          polygonOperation('union', water.polys, shiftPolygons(water.polys, SCREEN_W, 0)) ||
          water.polys;
        buildWaterColumns(water);
      }
      return water;
    })
    .filter(Boolean);
  buildWalls();
  state.items.forEach(box => {
    if (box.board) {
      const rect = { ...box.rect };
      if (
        (state.screenCount === 1 && rect.x + rect.w > SCREEN_W) ||
        (state.screenCount > 1 && rect.x + rect.w >= SCREEN_W - 1 && rect.w < SCREEN_W * 0.5)
      ) {
        rect.x = SCREEN_W * state.screenCount - rect.w;
      }
      setBoardRect(box, rect);
      growToFit(box);
    }
  });
  updateDocks();
  wakeAll();
  resizeCanvas();
}

/** Uses a user image as the background. */
function onBackgroundChosen(event) {
  loadImage(
    event.target.files[0],
    img => {
      state.wallpaper = img;
      state.items.forEach(removeSupport);
      state.bases = [];
      state.covers = [];
      renderBackground();
      wakeAll();
      showToast(T('Fondo puesto. Usa “Marcar fondo” para tu mesa o tu ventana'));
    },
    1600,
    'image/jpeg'
  );
  event.target.value = '';
}

/** Changes how much the icons bounce. */
export function setBounciness(value) {
  state.bounciness = value;
  state.items.forEach(item => {
    if (item.mat === 'normal') {
      item.body.restitution = state.bounciness;
    }
  });
  wakeAll();
}

/** Starts again from scratch. It takes a second click to confirm. */
function onResetClick() {
  if (creating) {
    setCreateMode(false);
  }
  if (!byId('reset').sure) {
    byId('reset').sure = 1;
    byId('reset').textContent = T('¿Seguro? Pulsa otra vez');
    setTimeout(() => {
      byId('reset').sure = 0;
      byId('reset').textContent = T('Reiniciar');
    }, 3000);
    return;
  }
  save();
  sendBackup(true);
  state.pickedBoard = null;
  closeTierNameEditor();
  storage.clear();
  state.lastSavedText = '';
  setEditMode(false);
  state.prizeShow = null;
  closeTierEditor();
  state.wallpaper = null;
  state.screenCount = 1;
  state.physicsOn = true;
  byId('two').setAttribute('aria-pressed', false);
  byId('phys').setAttribute('aria-pressed', true);
  askEl.style.display = 'none';
  closeFolderView();
  closeMenu();
  setTool(null);
  resetWorld();
  byId('win').setAttribute('aria-pressed', true);
  resizeCanvas();
  syncFiles(app.files);
}

/** Goes back to a backup. It takes a second click to confirm. */
function onRestoreBackupClick() {
  const button = byId('volver');
  if (!button.sure) {
    button.sure = 1;
    button.textContent = T('¿Seguro? Pulsa otra vez');
    setTimeout(() => {
      button.sure = 0;
      button.textContent = T('Volver a esta copia');
    }, 3000);
    return;
  }
  sendToHost({ t: 'volver', id: byId('copias').value });
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpSettings() {
  darkQuery.onchange = applyTheme;
  byId('tema').onchange = () => {
    applyTheme();
    save();
  };
  applyTheme();
  byId('phys').onclick = () => setPhysics(!state.physicsOn);
  byId('base').onclick = onMarkBaseClick;
  byId('shake').onclick = onShakeClick;
  byId('two').onclick = onScreenCountClick;
  byId('bgf').onchange = onBackgroundChosen;
  byId('grav').oninput = event => {
    engine.gravity.y = +event.target.value;
    releaseAll();
    wakeAll();
  };
  byId('boun').oninput = event => setBounciness(+event.target.value);
  byId('fps').onchange = requestPaint;
  byId('win').onclick = () => setScene(state.scene === 'win' ? 'room' : 'win');
  byId('edit').onclick = () => setEditMode(!state.editMode);
  byId('hit').onclick = () => {
    state.showHitboxes = !state.showHitboxes;
    byId('hit').setAttribute('aria-pressed', state.showHitboxes);
    requestPaint();
  };
  byId('reset').onclick = onResetClick;
  byId('idioma').value = app.elegido || 'auto';
  byId('idioma').onchange = () => {
    save();
    sendToHost({ t: 'idioma', v: byId('idioma').value });
  };
  byId('quieto').onchange = () => {
    state.pauseWhen = byId('quieto').value;
    updatePause();
    save();
  };
  byId('volver').onclick = onRestoreBackupClick;
  byId('guardarc').onclick = () => {
    save();
    sendToHost({ t: 'exportar', d: storage.all() });
  };
  byId('abrirc').onclick = () => sendToHost({ t: 'importar' });
  if (sessionStorage.getItem('copia')) {
    sessionStorage.removeItem('copia');
    showToast(T('Listo: todo está como en la copia'));
  }
  byId('barx').onclick = () => toggleSettings(false);
  byId('mover').onclick = () => setMovesFiles(!state.movesFiles);
  byId('modox').onclick = () => setMovesFiles(false);
  byId('undob').onclick = undo;
}
