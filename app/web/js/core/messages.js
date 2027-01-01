/**
 * Messages that arrive from Windows (C#). Each type of message has its function in HANDLERS.
 */
import { toggleSettings } from '../settings.js';
import { onFolderContent, onFolderFound, onFolderIcons, onFolderLost } from '../files/folders.js';
import { activeUnzips, incomingFolders, onUnzipped } from '../files/unzip.js';
import { onFileMoved, onMoveUndone, setMovesFiles } from '../files/move.js';
import { syncFiles } from '../files/sync.js';
import { visitedFolders } from '../files/subfolders.js';
import { showToast } from './toast.js';
import { state } from './state.js';
import { menuEl } from './page.js';
import { app } from './host.js';
import { onSearchResults } from '../search.js';
import { requestFolder } from '../boxes/boxes.js';
import { setWindowsWallpaper } from '../drawing/background.js';
import { updatePause } from '../physics/loop.js';
import { onBackupList, restoreBackup, sendBackup } from '../saving/backups.js';
import { save } from '../saving/save.js';
import { openTheme } from '../saving/themes.js';
import { repaintMenu } from '../menus/menu.js';
import { askFileName, onFileRenamed } from '../menus/windows.js';

const HANDLERS = {
  files(message) {
    app.files = message.files;
    syncFiles(message.files);
  },
  wall(message) {
    app.back = message.back;
    app.area = message.area;
    app.vivo = message.vivo;
    setWindowsWallpaper(message.wall);
  },
  dir: onFolderContent,
  perdida(message) {
    onFolderLost(message.dir);
  },
  hallada: onFolderFound,
  iconos: onFolderIcons,
  movido: onFileMoved,
  deshecho: onMoveUndone,
  descomprimido: onUnzipped,
  buscado: onSearchResults,
  renombrado: onFileRenamed,
  avance(message) {
    for (const [item, job] of activeUnzips) {
      if (item.file === message.file) {
        job.p = message.p;
      }
    }
  },
  pedirnombre(message) {
    askFileName(message.file, message.name);
  },
  creada(message) {
    if (message.en) {
      if (!app.files.some(file => file.file === message.dir)) {
        setTimeout(() => askFileName(message.dir, message.name), 350);
      }
    } else if (state.newItemPoint) {
      incomingFolders.set(message.dir, { at: state.newItemPoint });
    }
    state.newItemPoint = null;
  },
  tipos(message) {
    state.newFileTypes = message.lista;
  },
  modo() {
    setMovesFiles(!state.movesFiles);
  },
  cambio(message) {
    for (const box of [...state.items, ...visitedFolders]) {
      if (box.dir === message.dir && box.full) {
        box.full = false;
        requestFolder(box);
      }
    }
  },
  encima(message) {
    state.coverLevel = message.n;
    updatePause();
  },
  idioma() {
    location.reload();
  },
  copias: onBackupList,
  letras(message) {
    state.windowsFonts = message.lista;
    if (menuEl.style.display === 'block') {
      repaintMenu?.();
    }
  },
  copia(message) {
    restoreBackup(message.d);
  },
  tema(message) {
    openTheme(message.d);
  },
  copiar() {
    save();
    sendBackup();
  },
  panel() {
    toggleSettings(true);
  },
  toast(message) {
    showToast(message.text);
  }
};

/** Starts listening to the messages from Windows. Called once, from main.js. */
export function setUpMessages() {
  app.on = message => HANDLERS[message.t]?.(message);
}
