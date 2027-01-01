/**
 * Icons that Windows sends for each file.
 */
import { state } from '../core/state.js';
import { sendToHost } from '../core/host.js';
import { requestPaint } from '../physics/loop.js';
import { rebuildBody } from '../physics/bodies.js';

/**
 * Everything on the desktop, in the bin and inside boxes. The content of Windows folders is left
 * out.
 */
export function allItems() {
  return [
    ...state.items,
    ...state.trash,
    ...state.items.flatMap(item => (item.dir ? [] : item.inside || []))
  ];
}

// File -> {src, img}: each icon is prepared only once, even if it appears in several copies.
export const iconCache = new Map();

/** Gives an item the icon that Windows sent. Each icon is prepared only once. */
export function setIcon(item, file) {
  if (!item.named) {
    item.name = file.name;
  }
  const apply = image => {
    if (item.kind) {
      return requestPaint();
    }
    // An icon set by hand is respected
    if (item.custom || item.img?.pic || item.img === image) {
      return;
    }
    item.img = image;
    if (item.body && item.shape === 'image' && state.drag?.item !== item) {
      rebuildBody(item);
    } else {
      requestPaint();
    }
  };
  let cached = iconCache.get(file.file);
  if (file.icon && cached?.src !== file.icon) {
    // Its icon has just been changed: show it
    if (cached && file.own) {
      for (const entry of state.items) {
        if (entry.file === file.file && entry.look) {
          entry.look = 'icon';
        }
      }
    }
    iconCache.set(file.file, (cached = { src: file.icon, wait: [] }));
    const img = new Image();
    const entry = cached;
    img.onload = () => {
      const image = document.createElement('canvas');
      image.width = img.width;
      image.height = img.height;
      image.getContext('2d').drawImage(img, 0, 0);
      entry.img = image;
      entry.wait.forEach(callback => callback(image));
      entry.wait = null;
    };
    img.onerror = () => {
      entry.wait = null;
    };
    img.src = file.icon;
  }
  if (cached && file.own !== undefined) {
    cached.own = file.own;
  }
  if (cached?.img) {
    apply(cached.img);
  } else {
    cached?.wait?.push(apply);
  }
}

/** Opens the Windows icon change for that file. */
export function requestIconChange(item) {
  sendToHost({ t: 'icono', file: item.file });
}
