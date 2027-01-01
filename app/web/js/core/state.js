/**
 * Shared state: what the program knows at each moment. It is all in one object, so that any part
 * can read it or change it with `state.something`.
 */
import { SCREEN_W, SCREEN_H, DEFAULT_PANEL } from './constants.js';
import { T } from './i18n.js';

export const state = {
  // Visible background: 'win' is the Windows one and 'room' is the drawn room.
  scene: 'room',
  // Is edit mode on?
  editMode: false,
  // Nails that things can hang from.
  nails: [],
  showHitboxes: false,
  screenCount: 1,
  viewScale: 1,
  // Is physics on?
  physicsOn: true,
  baseTool: null,
  draftPolygon: [],
  hover: null,
  bounciness: 0.3,
  frameCount: 0,
  // Everything on the desktop: icons, boxes, tier lists, gachas and shapes. See `Item` below.
  items: [],
  shelves: [],
  // Surfaces marked on the background.
  bases: [],
  // Background areas that hide what goes behind them.
  covers: [],
  // What is being dragged now.
  drag: null,
  // The rectangle being drawn with the mouse, to select things or create one.
  draftRect: null,
  pendingTrash: null,
  // The box that is open in its window.
  openBox: null,
  wallpaper: null,
  nextId: 1,
  // Icons in the bin. No file is deleted.
  trash: [],
  // "Move files" mode: what is dragged to a folder is really moved on the disk.
  movesFiles: false,
  // The selected tier list, which shows its handles.
  pickedBoard: null,
  // Is any icon of a tier list still sliding to its place?
  tilesSliding: false,
  // The rectangle that was drawn to select the current group.
  groupRect: null,
  // What was already selected when a Ctrl + drag selection started.
  groupBefore: [],
  walls: [],
  netMoving: false,
  // Invisible outlines that make a part of the background solid.
  outlines: [],
  tableTop: null,
  // Names always visible. If not, only on hover or when the icon is selected.
  showNames: false,
  lastSavedText: '',
  saveTimer: null,
  // While a backup is being restored, the current desktop is no longer saved.
  savingLocked: false,
  // Prize: the capsule comes out, opens by itself and launches what was won. It is only a drawing,
  // not an object on the desktop.
  prizeShow: null,
  windowsFonts: null,
  // Box open in the tier list editor, tile chosen with a tap and tile in the hand.
  openTierBox: null,
  chosenTile: null,
  liftedTile: null,

  // When to pause: 'algo' (some window on top), 'todo' (fully covered) or 'nunca' (never). While
  // paused there is no physics or animation: it only repaints, once, if something changes.
  pauseWhen: 'algo',
  // What is on top according to Windows: 0 nothing, 1 some window, 2 fully covered.
  coverLevel: 0,
  // Mouse button held down: what was pressed and where.
  press: null,
  lastTap: { t: 0 },
  nameInputPoint: { x: SCREEN_W / 2, y: SCREEN_H / 2 },
  newItemPoint: null,
  newFileTypes: [{ ext: '.txt', nombre: T('Bloc de notas') }],
  // How open folders look. Each one can have its own style in `win`.
  panelStyle: { ...DEFAULT_PANEL },
  // The last thing that was dragged. Its undo point is already saved.
  lastDraggedItem: null,
  // Goes up each time the undo history changes.
  undoStamp: 0,
  formCount: 0,
  waters: [],
  stroke: null,
  // The shape or water selected in Create mode.
  editedShape: null
};

/**
 * Something on the desktop, in the bin or inside a box. Most fields are optional.
 *
 * @typedef {object} Item
 *
 * What it is:
 * @property {number} id
 * @property {string} name
 * @property {boolean} [named] The user chose the name, so the one from Windows is ignored.
 * @property {'box'|'form'} [kind] Box or drawn shape. Icons have no kind.
 * @property {boolean} [gacha] The box is a gacha machine.
 * @property {boolean} [board] The box is a tier list placed on the desktop.
 * @property {string} [view] 'tier' if the box opens in the tier list editor.
 *
 * Files:
 * @property {string} [file] Path of the Windows file it stands for.
 * @property {string} [dir] Path of the Windows folder that the box shows.
 * @property {boolean} [sub] It is a subfolder, not something from the Windows desktop.
 * @property {boolean} [copy] Another view of something that is already on the desktop.
 * @property {boolean} [plain] A folder shown as a normal icon.
 * @property {boolean} [moving] Waiting for Windows to move the file.
 * @property {number} [lost] Folder not found: 1 while looking for it, 2 if it did not appear.
 *
 * Contents of a box:
 * @property {Item[]} [inside]
 * @property {boolean} [full] The whole content of the folder was already requested.
 * @property {number} [total] How many files the folder has, even if not all are shown.
 * @property {Item[]|number} [peek] In a folder box, its first items, for the cover. In an icon,
 * the time until which its hitbox is shown.
 *
 * Place and movement:
 * @property {object} body Its Matter.js body. Only things on the desktop have one.
 * @property {number} size Side in pixels.
 * @property {number} z Depth, from 1 (the back) to 10 (the closest).
 * @property {number} depth Place on a surface marked on the background: 0 back, 1 front.
 * @property {string} shape Hitbox: a key of SHAPES or 'image' for the outline of its picture.
 * @property {string} mat Weight and bounce: a key of MATERIALS.
 * @property {{x: number, y: number}} [off] From the centre of the drawing to the centre of mass.
 * @property {number} turn Rotation of the drawing only, so that it looks upright.
 * @property {number} [tilt] Angle chosen by the user, in radians.
 * @property {boolean} [pin] Anchored where it is.
 * @property {object} [hang] The nail it hangs from.
 * @property {object} [rope] The constraint that joins it to its nail.
 * @property {boolean} [held] At rest: it stays still until something moves it.
 * @property {number|boolean} thrown When it was released, while it is flying. If not, false.
 * @property {boolean} [ghost] It goes through solid things until it is clear of them.
 * @property {object} [plate] Invisible support that holds it on a marked surface.
 *
 * Look:
 * @property {string} [glyph] Drawing used without a picture: a key of GLYPHS.
 * @property {string} [color] Background colour of that drawing.
 * @property {string} [tint] Colour chosen by the user.
 * @property {string} [tex] Texture of a box: its name or the id of a user image.
 * @property {HTMLCanvasElement} [img] Its picture.
 * @property {boolean} [custom] The user chose the picture.
 * @property {string} [look] Folder look: 'box', 'icon', 'mine' or a key of FOLDER_MODELS.
 * @property {string} [cover] Id of the user image for the 'mine' look.
 * @property {string} [dye] Colour applied over the picture of a folder.
 * @property {number[]} [fk] Width and height of a folder's picture, relative to its size.
 * @property {object} [win] Window style of this box, instead of the common one.
 *
 * Tiers and gacha:
 * @property {number} [rar] Index of its tier, from last to first.
 * @property {Array<[string, string]>} [tiers] Name and colour of each tier, from last to first.
 * @property {number[]} [odds] Gacha: chance of each tier.
 * @property {Array<{name: string, rar: number}>} [papers] Gacha: prizes that are only a name.
 * @property {string} [skin] Gacha: machine model, a key of GLOBE_MODELS or SLOT_MODELS.
 * @property {string} [cap] Gacha: capsule style, a key of CAPSULE_MODELS.
 * @property {object} [dyes] Gacha: colours of the parts of the machine.
 * @property {string} [font] Gacha: font of the prize.
 * @property {object} [spin] Slot machine: the spin in progress, with its prize.
 * @property {object[][]} [reel] Slot machine: what goes past on each reel.
 *
 * Tier list on the desktop:
 * @property {{x: number, y: number, w: number, h: number}} [rect]
 * @property {number} [tag] Width of the column with the tier names.
 * @property {boolean} [tagSet] The user set that width.
 * @property {string} [fold] How it folds: '' (it does not), 'arrow' or 'tags'.
 * @property {boolean} [shut] It is folded.
 * @property {boolean} [open] Folded, but peeking out for a moment.
 * @property {boolean} [over] Peeking out over the rest, without pushing anything.
 * @property {number} [out] How much of it is visible, from 0 to 1.
 * @property {boolean} [auto] It peeks out when the mouse goes over it.
 * @property {number} [deep] The only depth it collides with. Without it, it collides with all.
 * @property {number} [dim] Opacity at rest, from 0 to 100.
 *
 * Drawn shapes:
 * @property {object[]} [bits] The pieces of the shape.
 * @property {number} [dens] Density.
 */
