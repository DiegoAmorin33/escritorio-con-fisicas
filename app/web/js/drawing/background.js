/**
 * Background: the Windows wallpaper, the drawn room, and one or more screens.
 */
import { state } from '../core/state.js';
import { SCREEN_H, SCREEN_W } from '../core/constants.js';
import { byId, canvas, stageEl } from '../core/page.js';
import { app } from '../core/host.js';
import { markRoomTable, paintRoom } from './room.js';
import { removeSupport } from '../physics/supports.js';
import { requestPaint, wakeAll } from '../physics/loop.js';

export const backgroundCanvas = document.createElement('canvas');

/** Is an animated wallpaper visible behind the window? */
export function isSeeThrough() {
  return !!app.vivo && state.scene === 'win' && !state.wallpaper;
}

/** Draws the background once on a separate canvas. Every frame then just copies it. */
export function renderBackground() {
  document.documentElement.classList.toggle('vivo', isSeeThrough());
  const pen = backgroundCanvas.getContext('2d');
  const ratio = canvas.width / (SCREEN_W * state.screenCount);
  backgroundCanvas.width = canvas.width;
  backgroundCanvas.height = canvas.height;
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  for (let screen = 0; screen < state.screenCount; screen++) {
    pen.save();
    pen.translate(screen * SCREEN_W, 0);
    pen.beginPath();
    pen.rect(0, 0, SCREEN_W, SCREEN_H);
    pen.clip();
    if (state.wallpaper) {
      const zoom = Math.max(SCREEN_W / state.wallpaper.width, SCREEN_H / state.wallpaper.height);
      pen.drawImage(
        state.wallpaper,
        (SCREEN_W - state.wallpaper.width * zoom) / 2,
        (SCREEN_H - state.wallpaper.height * zoom) / 2,
        state.wallpaper.width * zoom,
        state.wallpaper.height * zoom
      );
    } else if (state.scene === 'win') {
      paintWindowsWallpaper(pen);
    } else {
      paintRoom(pen, screen);
    }
    pen.restore();
  }
  if (state.screenCount > 1) {
    pen.fillStyle = '#05141b';
    pen.fillRect(SCREEN_W - 5, 0, 10, SCREEN_H);
  }
}

let windowsWallpaper = null;

/** Loads the Windows wallpaper image, or clears it when there is no source. */
export function setWindowsWallpaper(source) {
  if (!source) {
    windowsWallpaper = null;
    renderBackground();
    requestPaint();
    return;
  }
  const image = new Image();
  image.onload = () => {
    windowsWallpaper = image;
    renderBackground();
    requestPaint();
  };
  image.src = source;
}

/**
 * Paints the Windows wallpaper. It is fitted to the whole screen, while the window only covers the
 * area left free by the taskbar.
 */
function paintWindowsWallpaper(pen) {
  if (isSeeThrough()) {
    return;
  }
  pen.fillStyle = app.back || '#1b4a63';
  pen.fillRect(0, 0, SCREEN_W, SCREEN_H);
  if (!windowsWallpaper) {
    return;
  }
  const area = app.area;
  const x = area.x * SCREEN_W;
  const y = area.y * SCREEN_H;
  const width = area.w * SCREEN_W;
  const height = area.h * SCREEN_H;
  const zoom = Math.max(width / windowsWallpaper.width, height / windowsWallpaper.height);
  pen.drawImage(
    windowsWallpaper,
    x + (width - windowsWallpaper.width * zoom) / 2,
    y + (height - windowsWallpaper.height * zoom) / 2,
    windowsWallpaper.width * zoom,
    windowsWallpaper.height * zoom
  );
}

/** Switches between the Windows wallpaper and the drawn room. */
export function setScene(name) {
  state.scene = name;
  state.wallpaper = null;
  state.items.forEach(removeSupport);
  if (name === 'win') {
    state.bases = [];
    state.covers = [];
  } else {
    markRoomTable();
  }
  byId('win').setAttribute('aria-pressed', name === 'win');
  renderBackground();
  wakeAll();
}

/** Fits the canvas to the window size and the screen density. */
export function resizeCanvas() {
  const cssWidth = stageEl.clientWidth;
  const density = Math.min(2, devicePixelRatio || 1);
  state.viewScale = cssWidth / (SCREEN_W * state.screenCount);
  canvas.style.height = SCREEN_H * state.viewScale + 'px';
  canvas.width = Math.round(cssWidth * density);
  canvas.height = Math.round(SCREEN_H * state.viewScale * density);
  state.viewScale = 1;
  renderBackground();
  requestPaint();
}
