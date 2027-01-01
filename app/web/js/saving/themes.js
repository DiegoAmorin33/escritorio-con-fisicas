/**
 * Themes: saves the look and the furniture of the desktop in a file to share, and puts on the ones
 * made by others. The icons, the folders and their contents always stay.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { storage } from '../core/storage.js';
import { readPicture } from '../core/images.js';
import { FLOOR_Y, ICON_SIZE, SCREEN_H, SCREEN_W } from '../core/constants.js';
import { byId } from '../core/page.js';
import { T } from '../core/i18n.js';
import { sendToHost } from '../core/host.js';
import { applySnapshot, markUndoPoint, undoStack } from '../undo.js';
import { setScene } from '../drawing/background.js';
import { TEXTURES, ownTextures } from '../drawing/textures.js';
import { applyPanelStyle } from '../files/folder-window.js';
import { wakeAll } from '../physics/loop.js';
import { BIN_SKINS, bin, buildBin } from '../physics/bin.js';
import { MATERIALS, removeFromDesktop } from '../physics/bodies.js';
import { Composite, world } from '../physics/engine.js';
import { addNail, unhang } from '../physics/nails.js';
import { freezeItem, releaseAll } from '../physics/power.js';
import { PLANK_H, buildShelf } from '../physics/shelves.js';
import { creating, setCreateMode } from '../shapes/editor.js';
import { allForms, polygonOperation } from '../shapes/geometry.js';
import { createForm, makeRoom, worldBits } from '../shapes/shapes.js';
import { addWater } from '../shapes/water.js';
import { updateDocks } from '../tierlist/edges.js';
import { sendBackup } from './backups.js';
import { applyLook, takeLook } from './look.js';
import { save } from './save.js';
import { MAX_IMAGE_CHARS, buildTheme, cleanTheme, placeTheme } from './theme-format.js';

// Light or dark menus: value of the setting -> value in the file.
const MENU_NAMES = { auto: 'auto', claro: 'light', oscuro: 'dark' };

const WALLPAPER_SIDES = [1600, 1200, 800];
// A small file can hold a huge picture that fills the memory.
const MAX_IMAGE_SIDE = 2560;
// Pictures of themes: 'imgt' and a summary of their content, so the same one is never stored twice.
const PICTURE_PREFIX = 'imgt';
// Room that has to be left in the storage for the desktop itself.
const SPARE_CHARS = 300_000;

/** Reads the text of a theme. Only the names that this program knows are accepted. */
function readTheme(text) {
  return cleanTheme(text, {
    textures: Object.keys(TEXTURES),
    materials: Object.keys(MATERIALS),
    binSkins: Object.keys(BIN_SKINS)
  });
}

/** Draws a picture again at a smaller size and returns it as text. */
function shrinkPicture(picture, side, type) {
  const buffer = document.createElement('canvas');
  const ratio = Math.min(1, side / Math.max(picture.width, picture.height));
  buffer.width = Math.max(1, picture.width * ratio);
  buffer.height = Math.max(1, picture.height * ratio);
  buffer.getContext('2d').drawImage(picture, 0, 0, buffer.width, buffer.height);
  return buffer.toDataURL(type, 0.8);
}

/** The background. The Windows wallpaper is private, so only its use is mentioned. */
function describeBackground() {
  if (!state.wallpaper) {
    return { type: state.scene === 'win' ? 'windows' : 'room' };
  }
  let image;
  for (const side of WALLPAPER_SIDES) {
    image = shrinkPicture(state.wallpaper, side, 'image/jpeg');
    if (image.length <= MAX_IMAGE_CHARS) {
      break;
    }
  }
  return { type: 'image', image };
}

/** Collects what goes into a theme. */
function describeDesktop() {
  const look = takeLook();
  return {
    name: T('Mi tema'),
    screen: { w: SCREEN_W * state.screenCount, h: SCREEN_H },
    menu: MENU_NAMES[look.menu],
    gravity: look.gravity,
    bounciness: look.bounciness,
    background: describeBackground(),
    panel: state.panelStyle,
    bin,
    shelves: state.shelves,
    shapes: allForms().map(form => ({
      pin: form.pin,
      dens: form.dens,
      mat: form.mat,
      bits: worldBits(form)
    })),
    waters: state.waters,
    nails: state.nails,
    imageOf: id => ownTextures[id] && shrinkPicture(ownTextures[id], 256, 'image/png')
  };
}

/** Sends the current look to Windows, which asks where to save it. */
export function exportTheme() {
  // Read back as if it came from a stranger: what cannot be opened is not saved
  const theme = readTheme(JSON.stringify(buildTheme(describeDesktop())));
  if (!theme) {
    return showToast(T('Este escritorio tiene demasiadas cosas para un tema'));
  }
  sendToHost({ t: 'exportar-tema', d: JSON.stringify(theme) });
}

/** Checks that a picture can be opened and that it is not too big. */
function checkPicture(data) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () =>
      Math.max(image.naturalWidth, image.naturalHeight) <= MAX_IMAGE_SIDE ? resolve() : reject();
    image.onerror = reject;
    image.src = data;
  });
}

/** The id under which a picture is stored. It depends only on its content. */
async function pictureId(data) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
  const bytes = [...new Uint8Array(digest)].slice(0, 12);
  return PICTURE_PREFIX + bytes.map(byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Stores the pictures of a theme, or none of them if they do not all fit. */
function storePictures(pictures) {
  const added = pictures.filter(({ id }) => storage.get(id) === null);
  const fits =
    added.every(({ id, data }) => storage.set(id, data)) &&
    storage.set('spare', ' '.repeat(SPARE_CHARS));
  storage.remove('spare');
  if (!fits) {
    added.forEach(({ id }) => storage.remove(id));
  }
  return fits;
}

/** Checks and stores the pictures, and returns them ready to draw. Null if they do not fit. */
async function loadPictures(theme) {
  const all = [...theme.textures, ...(theme.background.image ? [theme.background.image] : [])];
  await Promise.all(all.map(checkPicture));
  const pictures = await Promise.all(all.map(async data => ({ id: await pictureId(data), data })));
  if (!storePictures(pictures)) {
    return null;
  }
  const images = await Promise.all(
    pictures.map(({ id }) => new Promise(resolve => readPicture(id, resolve)))
  );
  return {
    textures: images.slice(0, theme.textures.length),
    wallpaper: theme.background.image ? images.at(-1) : null
  };
}

/** Removes the shelves, shapes, water and nails. What was hanging falls. */
function clearFurniture() {
  releaseAll();
  allForms().forEach(removeFromDesktop);
  state.items.filter(item => item.hang).forEach(unhang);
  state.nails = [];
  state.waters = [];
  state.editedShape = null;
  Composite.remove(
    world,
    state.shelves.flatMap(shelf => shelf.bodies)
  );
  state.shelves = [];
}

/** Changes the background. What was marked on the old one goes away with it. */
function putBackground(background, wallpaper) {
  const scene = background.type === 'room' ? 'room' : 'win';
  if (scene === state.scene && !wallpaper && !state.wallpaper) {
    return;
  }
  setScene(scene);
  Composite.remove(
    world,
    state.outlines.flatMap(outline => outline.bodies)
  );
  state.outlines = [];
  state.wallpaper = wallpaper;
}

/** Puts the bin of the theme in its place. */
function putBin({ x, y, ...look }) {
  delete bin.win;
  Object.assign(bin, look);
  const [, width, height] = BIN_SKINS[bin.skin];
  bin.w = ICON_SIZE * width;
  bin.h = ICON_SIZE * height;
  const clamp = value => Math.max(0, Math.min(1, value));
  bin.x = clamp(x) * (SCREEN_W * state.screenCount - bin.w);
  bin.y = clamp(y) * (FLOOR_Y - bin.h);
  buildBin();
}

/** Adds a shelf, always inside the screen. */
function putShelf(shelf, tex) {
  const w = Math.max(ICON_SIZE / 2, shelf.w);
  const h = Math.max(PLANK_H, shelf.h);
  const placed = {
    ...shelf,
    tex,
    w,
    h,
    x: Math.max(0, Math.min(SCREEN_W * state.screenCount - w, shelf.x)),
    y: Math.max(0, Math.min(FLOOR_Y - h, shelf.y))
  };
  state.shelves.push(placed);
  buildShelf(placed);
}

/** Adds a shape, unless it is too small for this screen. */
function putShape(shape, textureName) {
  const bits = shape.bits
    .map(({ border, tex, polys, ...bit }) => ({
      ...bit,
      tex: textureName(tex),
      hollow: border ? true : undefined,
      w: border,
      polys: polygonOperation('union', polys) || []
    }))
    .filter(bit => bit.polys.length);
  return bits.length
    ? [createForm(bits, { pin: shape.fixed, dens: shape.density, mat: shape.material })]
    : [];
}

/** Adds the loose nails and the Newton's cradles, without anything hanging. */
function putNails(nails, cradles) {
  const width = SCREEN_W * state.screenCount;
  const inside = (value, max) => Math.max(10, Math.min(max, value));
  const lengthOf = nail => Math.max(ICON_SIZE * 0.8, nail.len);
  for (const nail of nails) {
    addNail(inside(nail.x, width - 10), inside(nail.y, FLOOR_Y - ICON_SIZE), {
      len: lengthOf(nail),
      z: nail.z
    });
  }
  for (const cradle of cradles) {
    const group = state.nextId++;
    const gap = ICON_SIZE + 1;
    const x = inside(cradle.x, width - ICON_SIZE - gap * (cradle.count - 1));
    for (let slot = 0; slot < cradle.count; slot++) {
      addNail(x + slot * gap, inside(cradle.y, FLOOR_Y - ICON_SIZE), {
        group,
        slot,
        gap,
        len: lengthOf(cradle),
        z: cradle.z
      });
    }
  }
}

/** Replaces the furniture and the look with those of the theme. */
function putTheme(theme, pictures) {
  const physicsWasOn = state.physicsOn;
  // While it is off nothing can be moved out of the way
  state.physicsOn = true;
  clearFurniture();
  putBackground(theme.background, pictures.wallpaper);
  applyLook({
    ...takeLook(),
    gravity: theme.gravity,
    bounciness: theme.bounciness,
    menu: Object.keys(MENU_NAMES).find(key => MENU_NAMES[key] === theme.menu)
  });
  state.panelStyle = theme.window;
  if (state.openBox || state.openTierBox) {
    applyPanelStyle(state.openBox || state.openTierBox);
  }
  putBin(theme.bin);

  for (const picture of pictures.textures) {
    ownTextures[picture.pic] = picture;
  }
  const textureName = tex => (typeof tex === 'number' ? pictures.textures[tex].pic : tex);
  const placed = placeTheme(theme, { w: SCREEN_W * state.screenCount, h: SCREEN_H });
  placed.shelves.forEach(shelf => putShelf(shelf, textureName(shelf.tex)));
  putNails(placed.nails, placed.cradles);
  const shapes = placed.shapes.flatMap(shape => putShape(shape, textureName));
  placed.waters.forEach(({ polys, ...water }) => addWater(polys, water));
  updateDocks();
  makeRoom(shapes);

  state.physicsOn = physicsWasOn;
  if (!physicsWasOn) {
    state.items.forEach(freezeItem);
  }
  wakeAll();
}

/** Arrives from Windows: the text of a theme file. Puts it on, as a single step that can be undone. */
export async function openTheme(text) {
  const theme = readTheme(text);
  const invalid = () => showToast(T('Ese archivo no es un tema válido'));
  if (!theme) {
    return invalid();
  }
  let pictures;
  try {
    pictures = await loadPictures(theme);
  } catch {
    return invalid();
  }
  if (!pictures) {
    return showToast(T('Las imágenes del tema no caben en el guardado'));
  }
  save();
  sendBackup(true);
  if (creating) {
    setCreateMode(false);
  }
  const before = markUndoPoint();
  before.look = takeLook();
  const physicsWasOn = state.physicsOn;
  try {
    putTheme(theme, pictures);
  } catch (error) {
    console.warn('theme', error);
    state.physicsOn = physicsWasOn;
    undoStack.splice(undoStack.indexOf(before), 1);
    applySnapshot(before);
    return invalid();
  }
  save();
  showToast(T('Tema “{0}” puesto. Ctrl+Z lo deshace', theme.name || T('Mi tema')));
}

/** Forgets the pictures of earlier themes. At startup nothing can be undone, so nobody needs them. */
function forgetUnusedPictures() {
  const saved = storage.get('') || '';
  for (const key of storage.keys()) {
    if (key.startsWith(PICTURE_PREFIX) && !saved.includes(key)) {
      storage.remove(key);
    }
  }
}

/** Connects this part's controls. Called once, from main.js, before restoring the desktop. */
export function setUpThemes() {
  forgetUnusedPictures();
  byId('guardart').onclick = exportTheme;
  byId('abrirt').onclick = () => sendToHost({ t: 'importar-tema' });
}
