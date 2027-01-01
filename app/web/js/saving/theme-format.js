/**
 * Format of the theme files: the look and the furniture of a desktop, without anything personal.
 *
 * This part does not touch the page, so it can be tested on its own. Themes come from strangers:
 * `cleanTheme` copies only the fields it knows, one by one, and refuses the file if any is wrong.
 */

export const THEME_TYPE = 'escritorio-fisico-theme';
export const THEME_VERSION = 1;

// The C# side has the same limit (ThemeCommands.cs).
export const MAX_THEME_CHARS = 4_000_000;
export const MAX_IMAGE_CHARS = 1_500_000;

const MAX_NAME = 60;
const MAX_LIST = 200;
const MAX_TEXTURES = 12;
const MAX_BITS = 50;
// Points in all the polygons together: splitting them into convex pieces gets slow with too many.
const MAX_POINTS = 4000;
const MAX_CRADLE = 10;
const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Rounds a number to five decimals: less than a tenth of a pixel on any screen. */
function round(value) {
  return Math.round(value * 1e5) / 1e5;
}

/** A position as a fraction of the screen. Things may stick out, but not by more than a screen. */
function fraction(value, total) {
  return round(Math.max(-1, Math.min(2, value / total)));
}

/** Applies a function to every point of some polygons with holes. */
function mapPoints(polys, change) {
  return polys.map(rings => rings.map(ring => ring.map(change)));
}

/** Separates the loose nails from the ones that form a Newton's cradle. */
function groupNails(nails, screen) {
  const describe = nail => ({
    x: fraction(nail.x, screen.w),
    y: fraction(nail.y, screen.h),
    len: fraction(nail.len, screen.h),
    z: nail.z
  });
  const groups = Map.groupBy(
    nails.filter(nail => nail.group),
    nail => nail.group
  );
  return {
    nails: nails.filter(nail => !nail.group).map(describe),
    cradles: [...groups.values()].map(row => ({
      ...describe(row.reduce((left, nail) => (nail.x < left.x ? nail : left))),
      count: row.length
    }))
  };
}

/**
 * Creates a theme. `desktop` has the current look, with positions in pixels and the polygons of the
 * shapes in screen coordinates; `imageOf` gives the picture of a user texture by its id. Each field
 * is named here on purpose, so that nothing new or private ends up in a theme by accident.
 */
export function buildTheme(desktop) {
  const { screen, bin, panel, background, imageOf } = desktop;
  const textures = new Map();
  const textureOf = tex => {
    if (!tex?.startsWith('img')) {
      return tex;
    }
    if (!textures.has(tex)) {
      const image = imageOf(tex);
      if (!image) {
        return undefined;
      }
      textures.set(tex, image);
    }
    return [...textures.keys()].indexOf(tex);
  };
  const relative = polys =>
    mapPoints(polys, ([x, y]) => [fraction(x, screen.w), fraction(y, screen.h)]);
  return {
    type: THEME_TYPE,
    version: THEME_VERSION,
    name: desktop.name,
    menu: desktop.menu,
    gravity: desktop.gravity,
    bounciness: desktop.bounciness,
    background: { type: background.type, image: background.image },
    window: { color: panel.color, op: panel.op, dim: panel.dim, blur: panel.blur },
    bin: {
      skin: bin.skin,
      // Fraction of the free space, so that a bin in a corner stays in the corner
      x: fraction(bin.x, screen.w - bin.w),
      y: fraction(bin.y, screen.h - bin.h),
      z: bin.z,
      c1: bin.c1,
      c2: bin.c2,
      c3: bin.c3
    },
    shelves: desktop.shelves.map(shelf => ({
      x: fraction(shelf.x, screen.w),
      y: fraction(shelf.y, screen.h),
      w: fraction(shelf.w, screen.w),
      h: fraction(shelf.h, screen.h),
      z: shelf.z,
      angle: round(Math.atan2(Math.sin(shelf.angle || 0), Math.cos(shelf.angle || 0))),
      tex: textureOf(shelf.tex),
      tint: shelf.tint
    })),
    shapes: desktop.shapes.map(shape => ({
      fixed: !!shape.pin,
      density: shape.dens,
      material: shape.mat,
      bits: shape.bits.map(bit => ({
        z: bit.z,
        tex: textureOf(bit.tex),
        tint: bit.tint,
        op: bit.op,
        border: bit.hollow ? bit.w || 10 : undefined,
        polys: relative(bit.polys)
      }))
    })),
    waters: desktop.waters.map(water => ({
      z: water.z,
      tint: water.tint,
      op: water.op,
      move: water.move,
      polys: relative(water.polys)
    })),
    ...groupNails(desktop.nails, screen),
    textures: [...textures.values()]
  };
}

/** Stops the reading of a theme. */
function refuse() {
  throw new TypeError('Not a valid theme');
}

function readNumber(value, min, max) {
  return typeof value === 'number' && value >= min && value <= max ? value : refuse();
}

function readInteger(value, min, max) {
  return Number.isInteger(value) ? readNumber(value, min, max) : refuse();
}

function readChoice(value, choices) {
  return choices.includes(value) ? value : refuse();
}

function readObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : refuse();
}

function readColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : refuse();
}

function readImage(value) {
  return typeof value === 'string' && value.length <= MAX_IMAGE_CHARS && IMAGE.test(value)
    ? value
    : refuse();
}

/** Text to show. Control characters and marks that change the reading direction are removed. */
function readName(value) {
  return typeof value === 'string' && value.length <= MAX_NAME
    ? value.replace(/\p{C}/gu, '').trim()
    : refuse();
}

/** Reads a field that may be missing. */
function readOptional(value, read, ...limits) {
  return value === undefined || value === null ? undefined : read(value, ...limits);
}

/** Reads each element of a list. A missing list is an empty one. */
function readList(value, max, read) {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) && value.length <= max ? value.map(entry => read(entry)) : refuse();
}

const readPosition = value => readNumber(value, -1, 2);
const readSize = value => readNumber(value, 0, 2);
const readDepth = value => readInteger(value, 1, 10);
const readPercent = value => readNumber(value, 0, 100);

function readBackground(value) {
  const { type, image } = readObject(value);
  return type === 'image'
    ? { type, image: readImage(image) }
    : { type: readChoice(type, ['windows', 'room']) };
}

function readWindow(value) {
  const { color, op, dim, blur } = readObject(value);
  return {
    color: readColor(color),
    op: readPercent(op),
    dim: readPercent(dim),
    blur: readPercent(blur)
  };
}

function readBin(value, skins) {
  const bin = readObject(value);
  return {
    skin: readChoice(bin.skin, skins),
    x: readPosition(bin.x),
    y: readPosition(bin.y),
    z: readDepth(bin.z),
    c1: readOptional(bin.c1, readColor),
    c2: readOptional(bin.c2, readColor),
    c3: readOptional(bin.c3, readColor)
  };
}

function readNail(value) {
  const { x, y, len, z } = readObject(value);
  return { x: readPosition(x), y: readPosition(y), len: readSize(len), z: readDepth(z) };
}

/** Creates the reader of polygons. It counts the points of the whole theme. */
function createPolygonReader() {
  let count = 0;
  const readPoint = value => {
    count++;
    return count <= MAX_POINTS && Array.isArray(value) && value.length === 2
      ? value.map(readPosition)
      : refuse();
  };
  const readRing = value => {
    const ring = readList(value, MAX_POINTS, readPoint);
    return ring.length > 2 ? ring : refuse();
  };
  const readRings = value => {
    const rings = readList(value, MAX_LIST, readRing);
    return rings.length ? rings : refuse();
  };
  return value => {
    const polys = readList(value, MAX_LIST, readRings);
    return polys.length ? polys : refuse();
  };
}

/** Copies a theme field by field. Throws if something is wrong. */
function readTheme(data, allowed) {
  if (readObject(data).type !== THEME_TYPE || data.version !== THEME_VERSION) {
    refuse();
  }
  const readPolygons = createPolygonReader();
  const textures = readList(data.textures, MAX_TEXTURES, readImage);
  // A material of the program, or the place of a picture in `textures`
  const readTexture = value =>
    typeof value === 'number'
      ? readInteger(value, 0, textures.length - 1)
      : readChoice(value, allowed.textures);
  const readShelf = value => {
    const shelf = readObject(value);
    return {
      x: readPosition(shelf.x),
      y: readPosition(shelf.y),
      w: readSize(shelf.w),
      h: readSize(shelf.h),
      z: readDepth(shelf.z),
      angle: readNumber(shelf.angle ?? 0, -4, 4),
      tex: readOptional(shelf.tex, readTexture),
      tint: readOptional(shelf.tint, readColor)
    };
  };
  const readBit = value => {
    const bit = readObject(value);
    return {
      z: readDepth(bit.z),
      tex: readOptional(bit.tex, readTexture),
      tint: readOptional(bit.tint, readColor),
      op: readOptional(bit.op, readPercent),
      border: readOptional(bit.border, readNumber, 1, 100),
      polys: readPolygons(bit.polys)
    };
  };
  const readShape = value => {
    const shape = readObject(value);
    const bits = readList(shape.bits, MAX_BITS, readBit);
    return {
      fixed: readChoice(shape.fixed, [true, false]),
      density: readInteger(shape.density ?? 1, 1, 5),
      material: readChoice(shape.material ?? 'normal', allowed.materials),
      bits: bits.length ? bits : refuse()
    };
  };
  const readWater = value => {
    const water = readObject(value);
    return {
      z: readDepth(water.z),
      tint: readColor(water.tint),
      op: readPercent(water.op),
      move: readInteger(water.move ?? 0, 0, 2),
      polys: readPolygons(water.polys)
    };
  };
  return {
    type: THEME_TYPE,
    version: THEME_VERSION,
    name: readName(data.name ?? ''),
    menu: readChoice(data.menu, ['auto', 'light', 'dark']),
    gravity: readNumber(data.gravity, 0, 2.5),
    bounciness: readNumber(data.bounciness, 0, 0.9),
    background: readBackground(data.background),
    window: readWindow(data.window),
    bin: readBin(data.bin, allowed.binSkins),
    shelves: readList(data.shelves, MAX_LIST, readShelf),
    shapes: readList(data.shapes, MAX_LIST, readShape),
    waters: readList(data.waters, MAX_LIST, readWater),
    nails: readList(data.nails, MAX_LIST, readNail),
    cradles: readList(data.cradles, MAX_LIST, value => ({
      ...readNail(value),
      count: readInteger(value.count, 1, MAX_CRADLE)
    })),
    textures
  };
}

/**
 * Reads the text of a theme file. Returns a new object with only the known fields, or null if it is
 * not valid. `allowed` lists the names that exist: textures, materials and binSkins.
 */
export function cleanTheme(text, allowed) {
  if (typeof text !== 'string' || text.length > MAX_THEME_CHARS) {
    return null;
  }
  try {
    // Some editors add an invisible mark at the start of the file
    return readTheme(JSON.parse(text.replace(/^\uFEFF/, '')), allowed);
  } catch {
    return null;
  }
}

/** Turns the fractions of the furniture into pixels of a screen. The bin depends on its own size. */
export function placeTheme(theme, screen) {
  const place = ({ x, y, ...rest }) => ({ ...rest, x: x * screen.w, y: y * screen.h });
  const placePolygons = owner => ({
    ...owner,
    polys: mapPoints(owner.polys, ([x, y]) => [x * screen.w, y * screen.h])
  });
  const placeNail = nail => ({ ...place(nail), len: nail.len * screen.h });
  return {
    shelves: theme.shelves.map(shelf => ({
      ...place(shelf),
      w: shelf.w * screen.w,
      h: shelf.h * screen.h
    })),
    shapes: theme.shapes.map(shape => ({ ...shape, bits: shape.bits.map(placePolygons) })),
    waters: theme.waters.map(placePolygons),
    nails: theme.nails.map(placeNail),
    cradles: theme.cradles.map(placeNail)
  };
}
