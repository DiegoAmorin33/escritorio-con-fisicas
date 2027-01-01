/**
 * Menus of the items on the desktop: icons, folders, tier lists and gacha machines.
 */
import { lostFolderRows, turnIntoFolderBox, turnIntoPlainIcon } from '../files/folders.js';
import { activeUnzips, isZip, startUnzip } from '../files/unzip.js';
import { requestIconChange, setIcon } from '../files/icons.js';
import { setMovesFiles } from '../files/move.js';
import { subfolderRows } from '../files/subfolders.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { FLOOR_Y, ICON_SIZE, SCREEN_W } from '../core/constants.js';
import { T } from '../core/i18n.js';
import { app, openItem, sendToHost } from '../core/host.js';
import {
  duplicateBox,
  openBoxItem,
  removeBoxRows,
  requestFolder,
  setBoardMode,
  turnIntoGacha
} from '../boxes/boxes.js';
import { countLabel } from '../boxes/selection.js';
import { folderImage, untintedFolderImage } from '../drawing/boxes.js';
import { FOLDER_MODELS } from '../drawing/folder-models.js';
import { wakeAll } from '../physics/loop.js';
import { addNail, hangFromNail, setPinned, unhang } from '../physics/nails.js';
import { MATERIALS, addBackToDesktop, rebuildBody } from '../physics/bodies.js';
import { setPhysics } from '../physics/power.js';
import { SHAPES } from '../physics/hitbox.js';
import { isForm } from '../shapes/geometry.js';
import { densityMenu, showFormMenu } from '../shapes/menu.js';
import { globeModel } from '../gacha/capsule-machine.js';
import { prizeFontMenu } from '../gacha/fonts.js';
import { rollGacha } from '../gacha/draw-prize.js';
import { SLOT_MODELS, isSlotMachine } from '../gacha/slot-machine.js';
import {
  capsuleMenu,
  colorMenu,
  colorProxy,
  depthMenu,
  folderLookOptions,
  machineColorMenu,
  machineRows,
  ownFolderImageRow,
  setHitbox,
  sizeMenu,
  textureMenu
} from './look.js';
import { openColorPicker } from './color-picker.js';
import { turnIntoBox } from './create.js';
import { showMenu } from './menu.js';
import { newFileMenu, windowsRows } from './windows.js';
import { setItemDepth } from '../input/drag.js';
import { askThrowAway } from '../input/drop-in-bin.js';
import {
  dockedSide,
  growToFit,
  setBoardRect,
  sideBarRect,
  updateDocks
} from '../tierlist/edges.js';
import { openTierEditor, setPaletteOpen } from '../tierlist/editor.js';
import { tagWidthMenu } from '../tierlist/names.js';
import { foldMenuRows } from '../tierlist/folding.js';
import { boardHitTest, layoutBoard } from '../tierlist/board.js';

/** Applies a change to every folder shown as a box or an image. */
function applyToAllBoxes(change) {
  const boxes = state.items.filter(box => box.kind === 'box' && !box.board && !box.gacha);
  boxes.forEach(change);
  showToast(T('{0} con el mismo aspecto', countLabel(boxes.length)));
  wakeAll();
}

/** Copies the look of one folder to all the others. */
function copyFolderLook(item) {
  return applyToAllBoxes(box => {
    if (box !== item) {
      box.look = item.look || (untintedFolderImage(item) ? 'icon' : 'box');
      for (const key of ['cover', 'tex', 'tint', 'dye']) {
        box[key] = item[key];
      }
    }
  });
}

/** Row to show a folder as a normal icon or as a box. */
function plainFolderRow(item) {
  return item.kind === 'box'
    ? item.dir && !item.copy
      ? [
          [
            T('Icono normal'),
            () => {
              turnIntoBox(item);
              turnIntoPlainIcon(item);
            }
          ]
        ]
      : []
    : item.plain
      ? [
          [
            T('Ver como caja'),
            () => {
              turnIntoFolderBox(item, { file: item.file });
              requestFolder(item, false);
            }
          ]
        ]
      : [];
}

/** Can its icon be changed in Windows? Only for folders, shortcuts and programs. */
function canChangeIcon(item) {
  return !!item.dir || /\.(lnk|url|exe)$/i.test(item.file || '');
}

/** Menu row to go back to the file's own icon after using a custom image. */
function canChangeIconRows(item) {
  return [
    ...(item.file && item.img?.pic
      ? [
          [
            T('Volver a su icono'),
            () => {
              const file = app.files.find(file => file.file === item.file);
              item.img = null;
              item.custom = false;
              if (file) {
                setIcon(item, file);
              }
              if (item.shape === 'image') {
                setHitbox(item, 'image');
              }
            }
          ]
        ]
      : [])
  ];
}

/** Quick row to change the icon or to find a lost folder. */
export function quickIconRow(item) {
  return item.lost
    ? lostFolderRows(item)
    : item.file && canChangeIcon(item) && !item.img?.pic
      ? [[T('Cambiar icono…'), () => requestIconChange(item)]]
      : [];
}

/** Menu rows for the look of a folder. */
function folderLookRows(item) {
  return [
    {
      sub: T('Aspecto'),
      icon: 'img',
      val:
        item.look === 'mine'
          ? T('Mi imagen')
          : FOLDER_MODELS[item.look]?.name || (folderImage(item) ? T('Su icono') : T('Caja')),
      rows: () => [
        ...(item.dir
          ? [
              [
                T('Su icono de Windows'),
                () => {
                  item.look = 'icon';
                },
                item.look === 'icon' || (!item.look && !!folderImage(item))
              ],
              '-'
            ]
          : []),
        folderLookOptions(item),
        '-',
        ownFolderImageRow(item),
        [T('Poner este aspecto a todas'), () => copyFolderLook(item)]
      ]
    },
    ...canChangeIconRows(item),
    ...(folderImage(item) ? [] : [textureMenu(item)])
  ];
}

/** "Mode" submenu: box, tier list, tier list on the desktop, gacha or plain icon. */
function boxModeMenu(item) {
  return {
    sub: T('Modo'),
    icon: 'mode',
    close: true,
    val: item.gacha
      ? T('Gacha')
      : item.board
        ? T('En el escritorio')
        : item.view === 'tier'
          ? T('Tier list')
          : T('Caja'),
    rows: () => [
      [
        T('Caja normal'),
        () => {
          turnIntoBox(item);
          item.view = '';
        },
        !item.gacha && !item.board && item.view !== 'tier'
      ],
      [
        T('Tier list'),
        () => {
          turnIntoBox(item);
          openTierEditor(item);
        },
        !item.gacha && !item.board && item.view === 'tier'
      ],
      [
        T('Tier list en el escritorio'),
        () => {
          if (item.board) {
            return;
          }
          turnIntoBox(item);
          setBoardMode(item, true);
        },
        !!item.board
      ],
      [
        T('Gacha'),
        () => {
          if (item.gacha) {
            return;
          }
          turnIntoBox(item);
          turnIntoGacha(item);
          showToast(T('Tócala para tirar. Clic derecho para ordenar los niveles'));
        },
        !!item.gacha
      ],
      ...plainFolderRow(item)
    ]
  };
}

/** Menu switch for "Move files". */
export function moveFilesSwitch() {
  return {
    sw: T('Mover archivos'),
    icon: 'move',
    on: state.movesFiles,
    run: () => setMovesFiles(!state.movesFiles)
  };
}

/** Extra menu rows for a Windows folder. */
function fileRows(item) {
  return item.dir
    ? [
        moveFilesSwitch(),
        newFileMenu({ x: item.body.position.x, y: item.body.position.y - item.size }, item.dir)
      ]
    : [];
}

/** Quick button to open a Windows folder in Explorer. */
function fileQuick(item) {
  return item.dir
    ? [
        [
          T('Explorador'),
          () => sendToHost({ t: 'open', file: item.dir }),
          undefined,
          'exp',
          T('Abrir en el Explorador')
        ]
      ]
    : [];
}

/** Button to pin an item in place or release it. Only shown while physics is on. */
function pinButton(item) {
  if (!state.physicsOn) {
    return [];
  }
  const short = item.pin ? T('Soltar') : T('Anclar');
  const long = item.pin ? T('Soltar') : T('Anclar aquí');
  return [[short, () => setPinned(item, !item.pin), !!item.pin, 'pin', long]];
}

/** Button to make a copy of a box. */
function copyButton(item) {
  return [T('Copiar'), () => duplicateBox(item), undefined, 'copy', T('Copiar carpeta')];
}

/** Hangs an item from a new nail right above it, or takes it down. */
function toggleHang(item) {
  if (item.hang) {
    unhang(item);
    return;
  }
  const { x, y } = item.body.position;
  const top = y - item.size / 2;
  const len = Math.min(ICON_SIZE * 1.6, Math.max(20, top - 14));
  hangFromNail(item, addNail(x, top - len, { z: item.z, len }));
}

/** Row to hang an item or take it down. */
function hangRows(item) {
  return state.physicsOn
    ? [[item.hang ? T('Descolgar del clavo') : T('Colgar de un clavo'), () => toggleHang(item)]]
    : [];
}

/** Submenu to rotate a pinned item in steps of 15 degrees. */
function turnRows(item) {
  const rotate = direction => () => {
    item.tilt = direction ? (item.tilt || 0) + (direction * Math.PI) / 12 : 0;
    setPinned(item, true);
  };
  return item.pin
    ? [
        {
          sub: T('Girar'),
          icon: 'turn',
          val: Math.round(((item.tilt || 0) * 180) / Math.PI) + '°',
          rows: () => [
            {
              tiles: [
                [T('A la izquierda'), rotate(-1), undefined, 'turnl'],
                [T('Derecho'), rotate(0), !item.tilt, 'flat'],
                [T('A la derecha'), rotate(1), undefined, 'turn']
              ]
            }
          ]
        }
      ]
    : [];
}

/** Resizes some icons of a tier list. If they do not fit, they go back to their old size. */
function resizeInBoard(board, list, factor) {
  const old = list.map(icon => icon.size);
  list.forEach(icon => {
    icon.size = Math.max(34, Math.min(140, icon.size * factor));
  });
  if (!layoutBoard(board).fits) {
    list.forEach((icon, index) => {
      icon.size = old[index];
    });
    showToast(T('No entran más grandes: agranda primero la tier list'));
  }
}

/**
 * Gives a tier list another size and place, growing it to fit its contents. If they still do not
 * fit, it goes back to the old one.
 */
function reshapeBoard(board, rect) {
  board.shut = board.open = board.over = false;
  board.out = 1;
  const old = board.rect;
  setBoardRect(board, rect);
  if (!layoutBoard(board).fits) {
    growToFit(board);
  }
  if (!layoutBoard(board).fits) {
    setBoardRect(board, old);
  }
  state.pickedBoard = board;
  updateDocks();
}

/** Menu of an icon inside a tier list. */
function showBoardIconMenu(item, innerItem, point, home) {
  return showMenu(
    point,
    innerItem.name,
    [
      [T('Abrir'), () => openItem(innerItem)],
      ...quickIconRow(innerItem),
      ...subfolderRows(innerItem),
      '-',
      {
        sub: T('Tamaño'),
        icon: 'size',
        rows: () => [
          [T('Más pequeño'), () => resizeInBoard(item, [innerItem], 0.8)],
          [T('Más grande'), () => resizeInBoard(item, [innerItem], 1.25)]
        ]
      },
      '-',
      ...(item.dir
        ? []
        : [
            [
              T('Sacar al escritorio'),
              () => {
                item.inside.splice(item.inside.indexOf(innerItem), 1);
                addBackToDesktop(
                  innerItem,
                  Math.max(
                    ICON_SIZE,
                    Math.min(
                      SCREEN_W * state.screenCount - ICON_SIZE,
                      dockedSide(item) === 'right'
                        ? item.rect.x - ICON_SIZE
                        : item.rect.x + item.rect.w + ICON_SIZE
                    )
                  ),
                  point.y
                );
                if (!state.physicsOn) {
                  setPhysics(false);
                }
              }
            ]
          ]),
      ...windowsRows(innerItem, point)
    ],
    { home }
  );
}

/** Menu of a tier list on the desktop. */
function showBoardMenu(item, point, home) {
  return showMenu(
    point,
    item.name,
    [
      {
        quick: [
          [T('En grande'), () => openTierEditor(item), undefined, 'size', T('Ordenar en grande')],
          [
            T('Colores'),
            () => {
              openTierEditor(item);
              setPaletteOpen(true);
            },
            undefined,
            'color',
            T('Combinaciones de colores')
          ],
          copyButton(item),
          ...fileQuick(item)
        ]
      },
      '-',
      ...quickIconRow(item),
      boxModeMenu(item),
      ...fileRows(item),
      '-',
      {
        sub: T('Tamaño'),
        icon: 'board',
        rows: () => [
          [
            T('Barra al lado'),
            () =>
              reshapeBoard(
                item,
                sideBarRect(
                  item.rect.x + item.rect.w / 2 < (SCREEN_W * state.screenCount) / 2
                    ? 'left'
                    : 'right'
                )
              )
          ],
          [
            T('Mediana'),
            () =>
              reshapeBoard(item, {
                x: SCREEN_W * 0.3,
                y: FLOOR_Y * 0.12,
                w: SCREEN_W * 0.42,
                h: FLOOR_Y * 0.76
              })
          ],
          [
            T('Pantalla completa'),
            () =>
              reshapeBoard(item, {
                x: item.rect.x >= SCREEN_W ? SCREEN_W : 0,
                y: 0,
                w: SCREEN_W,
                h: FLOOR_Y
              })
          ]
        ]
      },
      {
        sub: T('Tamaño de los iconos'),
        icon: 'icon',
        rows: () => [
          [T('Más pequeños'), () => resizeInBoard(item, item.inside, 0.8)],
          [T('Más grandes'), () => resizeInBoard(item, item.inside, 1.25)]
        ]
      },
      tagWidthMenu(item),
      colorMenu(item, point, home, T('Color del fondo')),
      '-',
      ...foldMenuRows(item),
      '-',
      ...removeBoxRows(item),
      ...windowsRows(item, point)
    ],
    { home }
  );
}

/** Menu of a box, a folder or a gacha machine. */
function showBoxMenu(item, point, home) {
  return showMenu(
    point,
    item.name,
    [
      {
        quick: [
          ...pinButton(item),
          copyButton(item),
          ...(item.gacha
            ? []
            : [
                [
                  T('Tier list'),
                  () => setBoardMode(item, true),
                  undefined,
                  'board',
                  T('Tier list en el escritorio')
                ]
              ]),
          ...fileQuick(item)
        ]
      },
      '-',
      ...(item.gacha
        ? [
            [T('Tirar'), () => rollGacha(item)],
            [T('Tier list y probabilidades'), () => openTierEditor(item)]
          ]
        : [[T('Abrir'), () => openBoxItem(item)]]),
      ...quickIconRow(item),
      '-',
      boxModeMenu(item),
      ...fileRows(item),
      '-',
      ...(item.gacha
        ? [
            {
              sub: T('Modelo'),
              icon: 'gacha',
              val: (SLOT_MODELS[item.skin] || globeModel(item)).name,
              rows: () => machineRows(item)
            },
            prizeFontMenu(item),
            ...(isSlotMachine(item) ? [] : [capsuleMenu(item)])
          ]
        : folderLookRows(item)),
      ...(item.gacha
        ? [machineColorMenu(item, point, home)]
        : [
            colorMenu(
              untintedFolderImage(item) && !FOLDER_MODELS[item.look]
                ? colorProxy(item, 'dye', '#ffca4a')
                : item,
              point,
              home,
              T('Color'),
              color =>
                applyToAllBoxes(box => {
                  if (untintedFolderImage(box) && !FOLDER_MODELS[box.look]) {
                    box.dye = color || undefined;
                  } else {
                    box.tint = color;
                  }
                })
            )
          ]),
      sizeMenu(item),
      depthMenu(item, depth => setItemDepth(item, depth)),
      ...(state.waters.length ? [densityMenu(item)] : []),
      '-',
      ...hangRows(item),
      ...turnRows(item),
      '-',
      ...(item.dir || item.gacha
        ? []
        : [
            [
              T('Sacar todo'),
              () => {
                item.inside
                  .splice(0)
                  .forEach((innerItem, i) =>
                    addBackToDesktop(
                      innerItem,
                      item.body.position.x + ((i % 5) - 2) * ICON_SIZE,
                      Math.max(
                        ICON_SIZE,
                        item.body.position.y - ICON_SIZE * (1.3 + Math.floor(i / 5) * 1.1)
                      )
                    )
                  );
                if (!state.physicsOn) {
                  setPhysics(false);
                }
              }
            ]
          ]),
      ...removeBoxRows(item),
      ...windowsRows(item, point)
    ],
    { home }
  );
}

/** Menu of a loose icon. */
function showIconMenu(item, point, home) {
  showMenu(
    point,
    item.name,
    [
      {
        quick: [
          ...pinButton(item),
          ...(state.physicsOn
            ? [
                [
                  item.hang ? T('Descolgar') : T('Colgar'),
                  () => toggleHang(item),
                  !!item.hang,
                  'hang',
                  item.hang ? T('Descolgar del clavo') : T('Colgar de un clavo')
                ]
              ]
            : []),
          ...(item.img
            ? []
            : [[T('Color'), () => openColorPicker(item, point, home), undefined, 'color']]),
          [T('Al cubo'), () => askThrowAway(item), undefined, 'bin', T('Echar al cubo')]
        ]
      },
      '-',
      [T('Abrir'), () => openItem(item)],
      ...quickIconRow(item),
      ...(isZip(item)
        ? [
            [
              activeUnzips.has(item) ? T('Descomprimiendo…') : T('Descomprimir'),
              () => startUnzip(item)
            ]
          ]
        : []),
      ...plainFolderRow(item),
      '-',
      ...canChangeIconRows(item),
      sizeMenu(item),
      {
        file: T('Poner mi imagen…'),
        run: img => {
          item.img = img;
          if (item.shape === 'image') {
            setHitbox(item, 'image');
          }
        }
      },
      ...turnRows(item),
      '-',
      {
        sub: T('Forma al chocar'),
        icon: 'shape',
        val: SHAPES[item.shape][0],
        rows: () => [
          {
            tiles: Object.keys(SHAPES).map(shape => [
              SHAPES[shape][0],
              () => setHitbox(item, shape),
              item.shape === shape,
              shape
            ])
          }
        ]
      },
      depthMenu(item, depth => setItemDepth(item, depth)),
      {
        sub: T('Material'),
        icon: 'mat',
        val: MATERIALS[item.mat || 'normal'][0],
        rows: () =>
          Object.keys(MATERIALS).map(materialId => [
            MATERIALS[materialId][0],
            () => {
              item.mat = materialId;
              rebuildBody(item);
              if (!state.physicsOn) {
                setPhysics(false);
              }
            },
            (item.mat || 'normal') === materialId
          ])
      },
      ...(state.waters.length ? [densityMenu(item)] : []),
      ...windowsRows(item, point)
    ],
    { home }
  );
}

/** Right click on an item: opens the menu that matches it. */
export function showItemMenu(
  item,
  point,
  innerItem = item.board ? boardHitTest(item, point)?.it : null
) {
  if (isForm(item)) {
    return showFormMenu(item, point);
  }
  const home = () => showItemMenu(item, point, innerItem || null);
  if (item.board) {
    return innerItem
      ? showBoardIconMenu(item, innerItem, point, home)
      : showBoardMenu(item, point, home);
  }
  return item.kind === 'box' ? showBoxMenu(item, point, home) : showIconMenu(item, point, home);
}
