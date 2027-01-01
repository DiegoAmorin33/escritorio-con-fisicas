/**
 * Backups: sends them to Windows, lists them and goes back to one.
 */
import { toggleSettings } from '../settings.js';
import { storage } from '../core/storage.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { byId } from '../core/page.js';
import { T } from '../core/i18n.js';
import { sendToHost } from '../core/host.js';
import { save } from './save.js';

/** Checks that a backup has a known version and a list of items. */
function isValidBackup(text) {
  try {
    const data = JSON.parse(JSON.parse(text)['']);
    return [1, 2, 3].includes(data.v) && Array.isArray(data.items);
  } catch {
    return false;
  }
}

/** Sends Windows a copy of everything saved, if it is valid. */
export function sendBackup(before) {
  const data = storage.all();
  if (isValidBackup(data)) {
    sendToHost({ t: 'copia', d: data, antes: !!before });
  }
}

/** Arrives from Windows: the list of backups. */
export function onBackupList(message) {
  byId('copias').replaceChildren(
    ...message.lista.map(backup => new Option(backup.texto, backup.id))
  );
  byId('copias').disabled = byId('volver').disabled = !message.lista.length;
  if (!message.lista.length) {
    byId('copias').append(new Option(T('Todavía no hay ninguna')));
  } else if (message.roto) {
    toggleSettings(true);
    showToast(T('No encontré tu orden guardado. Puedes volver a una copia desde aquí'));
  }
}

/** Goes back to a backup. If it does not fit, leaves everything as it was. */
export function restoreBackup(text) {
  if (!isValidBackup(text)) {
    return showToast(T('Ese archivo no es una copia de este programa'));
  }
  save();
  const current = storage.all();
  const writeAll = data => {
    storage.clear();
    return Object.entries(JSON.parse(data)).every(
      ([key, value]) => typeof value === 'string' && storage.set(key, value)
    );
  };
  sendBackup(true);
  state.savingLocked = true;
  if (!writeAll(text)) {
    writeAll(current);
    state.savingLocked = false;
    return showToast(T('La copia no cabe en el guardado, así que todo sigue como estaba'));
  }
  sessionStorage.setItem('copia', 1);
  location.reload();
}
