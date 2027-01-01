/**
 * Communication with the Windows program (C#): sends messages and opens files.
 */
import { enterFolder } from '../files/subfolders.js';
import { showToast } from './toast.js';
import { T } from './i18n.js';

// What Windows sent at startup: {port, files, wall, back, area…}.
export const app = self.APP;

/** Sends a message to the Windows program (C#). */
export function sendToHost(message) {
  return app.port.postMessage(JSON.stringify(message));
}

export let notifyTimer;

/** Tells Windows what is selected, in case Icon Changer is open. */
export function notifySelected(item) {
  clearTimeout(notifyTimer);
  if (item?.file) {
    notifyTimer = setTimeout(() => sendToHost({ t: 'elegido', file: item.file }), 350);
  }
}

/** Opens an icon: subfolders open here, and Windows opens the rest. */
export function openItem(item) {
  clearTimeout(notifyTimer);
  if (item.file && item.sub) {
    enterFolder(item);
  } else if (item.file) {
    sendToHost({ t: 'open', file: item.file });
    showToast(T('Abriendo {0}…', item.name));
  } else {
    showToast(T('{0} no está enlazado a ningún archivo', item.name));
  }
}
