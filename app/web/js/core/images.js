/**
 * Images: shrink, store and load the icons and photos that the user adds.
 */
import { storage } from './storage.js';
import { showToast } from './toast.js';
import { state } from './state.js';
import { T } from './i18n.js';
import { ownTextures } from '../drawing/textures.js';

// Id -> image. Each one is stored only once, apart from the positions.
export const pictureCache = {};

/** Shrinks an image if it is too big, stores it and returns it as a canvas. */
function storePicture(source, max, type) {
  const buffer = document.createElement('canvas');
  const ratio = Math.min(1, max / Math.max(source.width, source.height));
  const id = 'img' + Date.now() + state.nextId++;
  buffer.width = Math.max(1, source.width * ratio);
  buffer.height = Math.max(1, source.height * ratio);
  buffer.getContext('2d').drawImage(source, 0, 0, buffer.width, buffer.height);
  buffer.pic = id;
  pictureCache[id] = buffer;
  if (!storage.set(id, buffer.toDataURL(type || 'image/png', 0.85))) {
    showToast(T('Esta imagen no cabe en el guardado'));
  }
  return buffer;
}

/** Reads a stored image and passes it to done(). */
export function readPicture(id, done) {
  const data = storage.get(id);
  if (pictureCache[id]) {
    return done(pictureCache[id]);
  }
  if (!data) {
    return;
  }
  const img = new Image();
  img.onload = () => {
    const buffer = document.createElement('canvas');
    buffer.width = img.width;
    buffer.height = img.height;
    buffer.getContext('2d').drawImage(img, 0, 0);
    buffer.pic = id;
    pictureCache[id] = buffer;
    done(buffer);
  };
  img.src = data;
}

/** Loads an image file chosen by the user. */
export function loadImage(file, done, max = 256, type) {
  if (!file) {
    return;
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    done(storePicture(img, max, type));
    URL.revokeObjectURL(url);
  };
  img.onerror = () => showToast(T('Esa imagen no se pudo abrir'));
  img.src = url;
}

/** Registers a user image as a texture and returns its name. */
export function useOwnTexture(img) {
  ownTextures[img.pic] = img;
  return img.pic;
}
