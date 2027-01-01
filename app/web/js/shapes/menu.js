/**
 * Menus of shapes and water: color, texture, depth, density and more.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { T } from '../core/i18n.js';
import { groupItems, setGroup } from '../boxes/selection.js';
import { textureColors } from '../drawing/textures.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { setPinned } from '../physics/nails.js';
import { MATERIALS, removeFromDesktop } from '../physics/bodies.js';
import { releaseAll, releaseItem } from '../physics/power.js';
import { DENSITY_NAMES, densityOf } from './water.js';
import {
  carveForm,
  copyForm,
  creating,
  flipForm,
  joinForms,
  mergeForms,
  separateForm,
  setCreateMode,
  turnIntoWater
} from './editor.js';
import { changeForm, makeRoom, rebuildForm } from './shapes.js';
import {
  bitAt,
  bitDepth,
  formCenter,
  formToWorld,
  isForm,
  polygonOperation,
  updateFormFilter
} from './geometry.js';
import { colorMenu, colorProxy, depthChoiceRows, textureRows } from '../menus/look.js';
import { closeMenu, showMenu } from '../menus/menu.js';

/** Submenu to choose whether something floats or sinks. */
export function densityMenu(list) {
  const all = Array.isArray(list) ? list : [list];
  const common = densityOf(all[0]);
  return {
    sub: T('En el agua'),
    icon: 'drop',
    val: all.every(item => densityOf(item) === common)
      ? DENSITY_NAMES[common].split(',')[0]
      : T('Varias'),
    rows: () => [
      { cap: T('Densidad: qué hace cuando está dentro del agua') },
      ...[1, 2, 3, 4, 5].map(density => [
        `${density} · ${DENSITY_NAMES[density]}`,
        () => {
          all.forEach(item => {
            item.dens = density;
            releaseItem(item);
          });
          wakeAll();
        },
        all.every(item => densityOf(item) === density)
      ])
    ]
  };
}

/** Menu field to change the name. */
function nameInputRow(target) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  label.className = 'nm';
  label.textContent = T('Nombre');
  input.value = target.name;
  input.maxLength = 40;
  input.oninput = () => {
    target.name = input.value || target.name;
  };
  input.onkeydown = event => {
    event.stopPropagation();
    if (event.key === 'Enter' || event.key === 'Escape') {
      closeMenu();
    }
  };
  label.append(input);
  return { node: label };
}

/** Menu of a shape. */
export function showFormMenu(item, point) {
  const bit = bitAt(item, point) || item.bits[0];
  const home = () => showFormMenu(item, point);
  const rotate = direction => () => {
    item.tilt = direction ? (item.tilt || 0) + (direction * Math.PI) / 12 : 0;
    const center = formCenter(item);
    rebuildForm(item, center, item.tilt);
    makeRoom([item]);
  };
  showMenu(
    point,
    item.name,
    [
      {
        quick: [
          [
            item.pin ? T('Soltar') : T('Fijar'),
            () => {
              setPinned(item, !item.pin);
              updateFormFilter(item);
              if (item.pin) {
                makeRoom([item]);
              } else {
                showToast(T('{0} ahora cae, flota y se puede lanzar', item.name));
              }
            },
            !item.pin,
            'phys',
            item.pin ? T('Que caiga, flote y se mueva') : T('Dejarla fija')
          ],
          [T('Copiar'), () => copyForm(item), undefined, 'copy'],
          [
            T('Voltear'),
            () => flipForm(item),
            undefined,
            'flip',
            T('Reflejar de izquierda a derecha')
          ],
          ...(creating
            ? []
            : [
                [
                  T('Editar'),
                  () => {
                    setCreateMode(true, 'move');
                    state.editedShape = item;
                    requestPaint();
                  },
                  undefined,
                  'edit',
                  T('Mover, girar o cambiar el tamaño')
                ]
              ])
        ]
      },
      '-',
      nameInputRow(item),
      colorMenu(
        bit.tex
          ? {
              color: textureColors(bit)[0],
              tex: bit.tex,
              get tint() {
                return bit.tint;
              },
              set tint(value) {
                bit.tint = value || undefined;
              }
            }
          : colorProxy(bit, 'tint', '#ff9f43', () => {
              bit.tint ||= '#ff9f43';
            }),
        point,
        home
      ),
      {
        sub: T('Textura'),
        icon: 'mat',
        val: bit.tex ? T(bit.tex) : T('Color liso'),
        rows: () => [
          [
            T('Color liso'),
            () => {
              bit.tex = undefined;
              bit.tint ||= '#ff9f43';
            },
            !bit.tex
          ],
          '-',
          ...textureRows(bit)
        ]
      },
      {
        sw: T('Hueca, para meter cosas dentro'),
        icon: 'ring',
        on: !!bit.hollow,
        stay: true,
        run: () =>
          changeForm(item, () => {
            bit.hollow = !bit.hollow || undefined;
            bit.w ||= 12;
          })
      },
      ...(bit.hollow
        ? [
            {
              sub: T('Grosor del borde'),
              icon: 'size',
              val: bit.w || 10,
              rows: () => [
                {
                  row: [6, 10, 16, 24].map(width => [
                    String(width),
                    () =>
                      changeForm(item, () => {
                        bit.w = width;
                      }),
                    bit.w === width
                  ])
                }
              ]
            }
          ]
        : []),
      {
        sub: T('Opacidad'),
        icon: 'eye',
        val: (bit.op ?? 100) + ' %',
        rows: () => [
          {
            range: T('Opacidad'),
            min: 5,
            max: 100,
            get: () => bit.op ?? 100,
            set: value => {
              bit.op = value;
            }
          }
        ]
      },
      {
        sub: T('Profundidad'),
        icon: 'depth',
        val: bitDepth(item, bit),
        rows: () =>
          depthChoiceRows(
            () => bitDepth(item, bit),
            depth =>
              changeForm(item, () => {
                if (item.bits.length > 1) {
                  bit.dz = depth - item.z;
                } else {
                  item.z = depth;
                  bit.dz = 0;
                }
              })
          )
      },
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
      },
      {
        sub: T('Material'),
        icon: 'mat',
        val: MATERIALS[item.mat || 'normal'][0],
        rows: () =>
          Object.keys(MATERIALS).map(material => [
            MATERIALS[material][0],
            () =>
              changeForm(item, () => {
                item.mat = material;
              }),
            (item.mat || 'normal') === material
          ])
      },
      ...(item.pin ? [] : [densityMenu(item)]),
      '-',
      ...(item.bits.some(entry => entry.hollow)
        ? [[T('Llenar de agua'), () => turnIntoWater(item, true)]]
        : []),
      [T('Convertir en agua'), () => turnIntoWater(item)],
      ...(item.bits.length > 1 ? [[T('Separar'), () => separateForm(item)]] : []),
      [
        T('Quitar forma'),
        () => {
          if (state.editedShape === item) {
            state.editedShape = null;
          }
          releaseAll();
          removeFromDesktop(item);
        }
      ]
    ],
    { home }
  );
}

/** Menu rows for water: color, opacity, movement and layer. */
export function waterMenuRows(water, point, home) {
  return [
    nameInputRow(water),
    colorMenu(
      colorProxy(water, 'tint', '#2f9fe0', () => {
        water.tint ||= '#2f9fe0';
      }),
      point,
      home
    ),
    {
      range: T('Opacidad'),
      min: 10,
      max: 100,
      get: () => water.op,
      set: value => {
        water.op = value;
      }
    },
    {
      sub: T('Movimiento'),
      icon: 'wave',
      val: [T('Al tocarla'), T('Suave'), T('Olas')][water.move || 0],
      rows: () => [
        [
          T('Solo cuando algo la mueve'),
          () => {
            water.move = 0;
          },
          !water.move
        ],
        [
          T('Suave, siempre'),
          () => {
            water.move = 1;
          },
          water.move === 1
        ],
        [
          T('Con olas, siempre'),
          () => {
            water.move = 2;
          },
          water.move === 2
        ],
        { cap: T('Quieta no gasta nada. Si se mueve siempre, dibuja sin parar') }
      ]
    },
    {
      sub: T('Tapa hasta la capa'),
      icon: 'depth',
      val: water.z,
      rows: () =>
        depthChoiceRows(
          () => water.z,
          depth => {
            water.z = depth;
          }
        )
    },
    '-',
    ...(creating
      ? []
      : [
          [
            T('Mover o cambiar tamaño'),
            () => {
              setCreateMode(true, 'move');
              state.editedShape = water;
              requestPaint();
            }
          ]
        ]),
    [
      T('Quitar agua'),
      () => {
        if (state.editedShape === water) {
          state.editedShape = null;
        }
        state.waters = state.waters.filter(entry => entry !== water);
        wakeAll();
      }
    ]
  ];
}

/** Water menu. */
export function showWaterMenu(water, point) {
  const home = () => showWaterMenu(water, point);
  showMenu(point, water.name, waterMenuRows(water, point, home), { home });
}

/** Menu rows for several shapes: merge, join and cut. */
export function formGroupRows() {
  const list = groupItems().filter(isForm);
  if (list.length < 2) {
    return [];
  }
  const cut = (first, second) => [
    T('Recortar “{0}” con “{1}”', first.name, second.name),
    () => {
      const polys = formToWorld(second);
      setGroup([]);
      removeFromDesktop(second);
      carveForm(first, polygonOperation('union', ...polys.map(polygon => [polygon])));
    }
  ];
  return [
    [T('Fusionar en una sola'), () => mergeForms(list)],
    [T('Unir para moverlas juntas'), () => joinForms(list)],
    ...(list.length === 2 ? [cut(list[0], list[1]), cut(list[1], list[0])] : []),
    '-'
  ];
}
