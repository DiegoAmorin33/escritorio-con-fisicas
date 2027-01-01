/**
 * The general look: gravity, bounce, light or dark menus and background. Undo snapshots only carry
 * it when a theme changed it.
 */
import { applyTheme, setBounciness } from '../settings.js';
import { state } from '../core/state.js';
import { byId } from '../core/page.js';
import { renderBackground } from '../drawing/background.js';
import { engine } from '../physics/engine.js';

/** The current look, to be able to go back to it. */
export function takeLook() {
  return {
    gravity: +byId('grav').value,
    bounciness: +byId('boun').value,
    menu: byId('tema').value,
    scene: state.scene,
    wallpaper: state.wallpaper
  };
}

/** Changes the look. Marks on the background are not touched. */
export function applyLook(look) {
  byId('grav').value = look.gravity;
  engine.gravity.y = +byId('grav').value;
  byId('boun').value = look.bounciness;
  setBounciness(+byId('boun').value);
  byId('tema').value = look.menu;
  applyTheme();
  state.scene = look.scene;
  state.wallpaper = look.wallpaper;
  byId('win').setAttribute('aria-pressed', state.scene === 'win');
  renderBackground();
}
