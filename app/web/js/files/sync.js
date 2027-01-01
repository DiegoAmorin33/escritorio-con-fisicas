/**
 * Sync: compares the Windows desktop with what is on the screen and fixes the differences.
 */
import { hasOrder, turnIntoFolderBox } from './folders.js';
import { finishUnzip, freeSpotBeside, incomingFolders, placeAtSpot } from './unzip.js';
import { allItems, setIcon } from './icons.js';
import { openFolderView } from './folder-window.js';
import { state } from '../core/state.js';
import { ICON_SIZE, SCREEN_H, SCREEN_W } from '../core/constants.js';
import { requestFolder } from '../boxes/boxes.js';
import { wakeAll } from '../physics/loop.js';
import { bin } from '../physics/bin.js';
import { addItem, removeFromDesktop } from '../physics/bodies.js';
import { setPhysics } from '../physics/power.js';
import { askFileName } from '../menus/windows.js';

/**
 * Compares the files on the Windows desktop with what is drawn: adds what is new and removes what
 * no longer exists.
 */
export function syncFiles(files) {
  const byPath = new Map(files.map(file => [file.file, file]));
  const known = new Set();
  for (const item of allItems()) {
    if (item.file) {
      const file = byPath.get(item.file);
      if (file && (item.copy || !known.has(item.file))) {
        if (!item.copy) {
          known.add(item.file);
        }
        if (
          file.dir &&
          !item.kind &&
          !item.plain &&
          state.items.includes(item) &&
          item !== state.drag?.item &&
          item !== state.drag?.plain &&
          item !== state.pendingTrash
        ) {
          turnIntoFolderBox(item, file);
        }
        setIcon(item, file);
        continue;
      }
      if (item.dir && !item.bye && !item.sub && hasOrder(item) && state.items.includes(item)) {
        item.full = false;
        continue;
      }
      if (
        (item.sub && item.dir) ||
        item.moving ||
        item === state.drag?.item ||
        item === state.drag?.plain ||
        item === state.pendingTrash
      ) {
        continue;
      }
      if (state.trash.includes(item)) {
        state.trash.splice(state.trash.indexOf(item), 1);
      } else if (state.items.includes(item)) {
        removeFromDesktop(item);
      } else {
        for (const box of state.items) {
          if (box.inside?.includes(item)) {
            box.inside.splice(box.inside.indexOf(item), 1);
          }
        }
      }
    }
  }
  const newFiles = files.filter(file => !file.enlace && !known.has(file.file));
  const step = ICON_SIZE * 1.35;
  const cols = Math.max(1, Math.floor((SCREEN_W - bin.w - ICON_SIZE * 2) / step));
  newFiles.forEach((file, index) => {
    const from = incomingFolders.get(file.file);
    const spot = from?.at
      ? from.at
      : from && state.items.includes(from.it)
        ? freeSpotBeside(from.it)
        : {
            x: ICON_SIZE + (index % cols) * step + Math.random() * 8,
            y:
              ICON_SIZE * 0.7 +
              (Math.floor(index / cols) % Math.max(1, Math.floor((SCREEN_H * 0.6) / step))) * step
          };
    const item = addItem(
      { name: file.name, file: file.file, glyph: 'lines', color: '#f6f1e7' },
      spot.x,
      spot.y
    );
    if (file.dir) {
      turnIntoFolderBox(item, file);
    }
    setIcon(item, file);
    if (from && !from.at) {
      placeAtSpot(item, spot);
    }
    if (from) {
      incomingFolders.delete(file.file);
      if (from.at) {
        setTimeout(() => askFileName(file.file, file.name, from.at), 300);
      } else {
        finishUnzip(from.it, item, from.n);
      }
    }
  });
  for (const item of state.items) {
    if (item.dir) {
      requestFolder(
        item,
        item.board || item.gacha || item.view === 'tier' || item.inside.length > 0
      );
    }
  }
  if (newFiles.length && !state.physicsOn) {
    setPhysics(false);
  }
  if (state.openBox && !state.openBox.dir) {
    openFolderView(state.openBox);
  }
  wakeAll();
}
