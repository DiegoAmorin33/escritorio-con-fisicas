/**
 * Short messages on the screen.
 */
import { byId } from './page.js';

let toastTimer;

/** Shows a short message at the bottom of the screen. */
export function showToast(text) {
  byId('toast').textContent = text;
  byId('toast').style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (byId('toast').style.opacity = 0), 2200);
}
