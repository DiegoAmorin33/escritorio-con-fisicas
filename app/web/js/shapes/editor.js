/**
 * Create mode: draws new shapes and water, and moves, stretches, joins and cuts them.
 */
import { closeFolderView } from '../files/folder-window.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { FLOOR_Y, MID_DEPTH, SCREEN_W } from '../core/constants.js';
import { byId, canvas } from '../core/page.js';
import { T } from '../core/i18n.js';
import { closeSearch } from '../search.js';
import { groupItems, selectItem, selectedGroup, setGroup } from '../boxes/selection.js';
import { markUndoPoint, pushUndo, redoLast, takeSnapshot, undo } from '../undo.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { removeFromDesktop } from '../physics/bodies.js';
import { releaseItem } from '../physics/power.js';
import { setTool } from '../physics/tools.js';
import { Body } from '../physics/engine.js';
import {
  addWater,
  buildWaterColumns,
  mergeTouchingWater,
  shiftPolygons,
  waterAt
} from './water.js';
import { createForm, itemsRestingOn, makeRoom, rebuildForm, worldBits } from './shapes.js';
import {
  allForms,
  bitDepth,
  bitPieces,
  bitPolygons,
  bitToWorld,
  formCenter,
  formToWorld,
  isForm,
  point,
  polygonBounds,
  polygonOperation,
  rotatePoint,
  totalArea
} from './geometry.js';
import { pickFields } from '../saving/save.js';
import { colorProxy, depthChoiceRows, textureRows } from '../menus/look.js';
import { openColorPicker } from '../menus/color-picker.js';
import { createIcon } from '../menus/icons.js';
import { closeMenu, showMenu } from '../menus/menu.js';
import { itemAt } from '../input/hit-testing.js';
import { updateDocks } from '../tierlist/edges.js';
import { closeTierEditor } from '../tierlist/editor.js';

export let creating = null;

// What is chosen in the create bar: color, texture, fill, border width, layer and draw mode.
export const brush = {
  tint: '#ff9f43',
  tex: undefined,
  hollow: false,
  w: 12,
  z: MID_DEPTH,
  how: 'new'
};

const DRAW_TOOLS = [
  ['move', T('Mover'), 'hand'],
  ['rect', T('Rectángulo'), 'sq'],
  ['round', T('Círculo'), 'circ'],
  ['tri', T('Triángulo'), 'tri'],
  ['half', T('Semicírculo'), 'half'],
  ['free', T('A mano'), 'edit'],
  ['water', T('Agua'), 'drop']
];

const DRAW_MODES = [
  ['new', T('Forma nueva')],
  ['join', T('Fusionar con lo que toque')],
  ['cut', T('Perforar lo que toque')]
];

/** Enters or leaves the mode for creating shapes. */
export function setCreateMode(enabled = true, toolName = 'rect') {
  closeFolderView();
  closeTierEditor();
  closeSearch();
  closeMenu();
  setTool(null);
  selectItem(null);
  setGroup([]);
  creating = enabled ? { tool: toolName } : null;
  state.stroke = state.editedShape = null;
  byId('make').hidden = !enabled;
  document.documentElement.classList.toggle('creando', enabled);
  if (enabled) {
    renderCreateBar();
    showToast(T('Arrastra para dibujar. Con Mayús sale proporcionado'));
  }
  canvas.style.cursor = 'default';
  updateDocks();
  wakeAll();
}

/** Builds the bar of Create mode for the chosen tool. */
function renderCreateBar() {
  const bar = byId('make');
  const makeButton = (text, action, pressed, iconName, title) => {
    const button = document.createElement('button');
    if (iconName) {
      button.append(createIcon(iconName));
    }
    if (text) {
      const label = document.createElement('span');
      label.textContent = text;
      button.append(label);
    }
    if (pressed !== undefined) {
      button.setAttribute('aria-pressed', !!pressed);
    }
    button.title = title || text;
    button.onclick = () => {
      action(button);
      if (creating) {
        renderCreateBar();
      }
    };
    return button;
  };
  const makeGroup = (...children) => {
    const node = document.createElement('div');
    node.append(...children);
    return node;
  };
  const pointBelow = button => {
    const bounds = button.getBoundingClientRect();
    const canvasBounds = canvas.getBoundingClientRect();
    return point(
      (bounds.left - canvasBounds.left) / state.viewScale,
      (bounds.bottom - canvasBounds.top + 6) / state.viewScale
    );
  };
  bar.textContent = '';
  const isWater = creating.tool === 'water';
  const sample = document.createElement('i');
  sample.className = 'sample';
  sample.style.background = brush.tint;
  bar.append(
    makeGroup(
      ...DRAW_TOOLS.map(([tool, text, iconName]) =>
        makeButton(
          text,
          () => {
            creating.tool = tool;
            if (tool !== 'move') {
              state.editedShape = null;
            }
            if (tool === 'tri' || tool === 'half') {
              showToast(T('Arrastra hacia abajo o hacia arriba para darle la vuelta'));
            }
            if (tool === 'free') {
              showToast(T('Dibuja sin soltar: al soltar se cierra y se rellena sola'));
            }
            requestPaint();
          },
          creating.tool === tool,
          iconName
        )
      )
    )
  );
  const options = makeGroup();
  if (isWater) {
    options.append(
      makeButton(
        T('Llenar toda la pantalla'),
        () => {
          markUndoPoint();
          state.editedShape = addWater([
            [
              [
                [0, 0],
                [SCREEN_W * state.screenCount, 0],
                [SCREEN_W * state.screenCount, FLOOR_Y],
                [0, FLOOR_Y]
              ]
            ]
          ]);
          creating.tool = 'move';
        },
        undefined,
        'screen'
      )
    );
  } else {
    const colorButton = makeButton(
      T('Color'),
      button =>
        openColorPicker(
          colorProxy(brush, 'tint', '#ff9f43', () => {
            brush.tint ||= '#ff9f43';
            brush.tex = undefined;
            sample.style.background = brush.tint;
            renderCreateBar();
          }),
          pointBelow(button),
          null,
          T('Color')
        ),
      undefined
    );
    colorButton.prepend(sample);
    options.append(
      colorButton,
      makeButton(
        brush.tex ? T(brush.tex) : T('Liso'),
        button =>
          showMenu(pointBelow(button), T('Textura'), [
            [
              T('Color liso'),
              () => {
                brush.tex = undefined;
                renderCreateBar();
              },
              !brush.tex
            ],
            '-',
            ...textureRows({
              get tex() {
                return brush.tex;
              },
              set tex(value) {
                brush.tex = value;
                setTimeout(renderCreateBar);
              },
              get tint() {
                return null;
              },
              set tint(value) {}
            })
          ]),
        undefined,
        'mat',
        T('Textura')
      ),
      makeButton(
        brush.hollow ? T('Hueco') : T('Relleno'),
        () => {
          brush.hollow = !brush.hollow;
        },
        brush.hollow,
        brush.hollow ? 'ring' : 'sq',
        T('Relleno, o hueco para meter cosas dentro')
      ),
      makeButton(
        { new: T('Forma nueva'), join: T('Fusionar'), cut: T('Perforar') }[brush.how],
        button =>
          showMenu(
            pointBelow(button),
            T('Al dibujar'),
            DRAW_MODES.map(([mode, text]) => [
              text,
              () => {
                brush.how = mode;
                renderCreateBar();
              },
              brush.how === mode
            ])
          ),
        undefined,
        'fuse',
        T('Nueva, fusionar o perforar')
      )
    );
  }
  if (!isWater) {
    options.append(
      makeButton(
        T('Capa ') + brush.z,
        button =>
          showMenu(
            pointBelow(button),
            T('Profundidad'),
            depthChoiceRows(
              () => brush.z,
              depth => {
                brush.z = depth;
                renderCreateBar();
              }
            )
          ),
        undefined,
        'depth',
        T('Profundidad de lo que dibujes')
      )
    );
  }
  bar.append(
    options,
    makeGroup(
      makeButton('', () => undo(), undefined, 'undo', T('Deshacer (Ctrl + Z)')),
      makeButton('', () => redoLast(), undefined, 'redo', T('Rehacer (Ctrl + Y)')),
      makeButton(T('Listo'), () => setCreateMode(false), true)
    )
  );
}

/** Points spread along an arc of an ellipse. */
function arcPoints(centerX, centerY, radiusX, radiusY, from, to, count) {
  return Array.from({ length: count }, (_, index) => {
    const angle = from + ((to - from) * index) / (count - (to - from > 6.28 ? 0 : 1));
    return [centerX + Math.cos(angle) * radiusX, centerY + Math.sin(angle) * radiusY];
  });
}

/** Outline of the figure that fits between the two points of the drag. */
function shapeOutline(kind, start, end, shift) {
  let width = end.x - start.x;
  let height = end.y - start.y;
  if (shift) {
    const longest = Math.max(Math.abs(width), Math.abs(height));
    width = longest * Math.sign(width || 1);
    height = longest * Math.sign(height || 1);
    if (kind === 'half') {
      height /= 2;
    }
  }
  const x = Math.min(start.x, start.x + width);
  const y = Math.min(start.y, start.y + height);
  const isUp = height < 0;
  const absW = Math.abs(width);
  const absH = Math.abs(height);
  const segments = Math.max(24, Math.min(64, Math.round((absW + absH) / 8)));
  if (kind === 'round') {
    return arcPoints(x + absW / 2, y + absH / 2, absW / 2, absH / 2, 0, Math.PI * 2, segments);
  }
  // When dragging upwards, the tip points down
  if (kind === 'tri') {
    return isUp
      ? [
          [x, y],
          [x + absW, y],
          [x + absW / 2, y + absH]
        ]
      : [
          [x + absW / 2, y],
          [x + absW, y + absH],
          [x, y + absH]
        ];
  }
  if (kind === 'half') {
    return isUp
      ? arcPoints(x + absW / 2, y, absW / 2, absH, 0, Math.PI, segments)
      : arcPoints(x + absW / 2, y + absH, absW / 2, absH, Math.PI, Math.PI * 2, segments);
  }
  return [
    [x, y],
    [x + absW, y],
    [x + absW, y + absH],
    [x, y + absH]
  ];
}

/**
 * Removes the shake of the hand and keeps only the points that are needed (Ramer-Douglas-Peucker
 * algorithm).
 */
function smoothStroke(pts, tolerance = 1.5) {
  for (let pass = 0; pass < 2; pass++) {
    pts = pts.map((current, index) =>
      index && index < pts.length - 1
        ? [
            (pts[index - 1][0] + current[0] * 2 + pts[index + 1][0]) / 4,
            (pts[index - 1][1] + current[1] * 2 + pts[index + 1][1]) / 4
          ]
        : current
    );
  }
  const simplify = line => {
    if (line.length < 3) {
      return line;
    }
    const [first, last] = [line[0], line[line.length - 1]];
    const length = Math.hypot(last[0] - first[0], last[1] - first[1]);
    let maxDistance = 0;
    let farthest = 0;
    line.forEach((current, index) => {
      const distance =
        length < 1
          ? Math.hypot(current[0] - first[0], current[1] - first[1])
          : Math.abs(
              (last[0] - first[0]) * (current[1] - first[1]) -
                (last[1] - first[1]) * (current[0] - first[0])
            ) / length;
      if (distance > maxDistance) {
        maxDistance = distance;
        farthest = index;
      }
    });
    return maxDistance < tolerance
      ? [first, last]
      : [...simplify(line.slice(0, farthest + 1)).slice(0, -1), ...simplify(line.slice(farthest))];
  };
  return simplify(pts);
}

/** Corners that a drawing can snap to. */
function snapCorners(skip) {
  return [
    ...allForms()
      .filter(form => !skip.includes(form))
      .flatMap(form =>
        formToWorld(form)
          .flat(1)
          .filter(ring => ring.length < 14)
          .flat()
      ),
    ...state.waters.filter(water => !skip.includes(water)).flatMap(water => water.polys.flat(2))
  ];
}

/**
 * Snaps a point to the nearest corner within 8 pixels or, if there is none, lines it up with nearby
 * corners and screen edges.
 */
function snapTo(pointer, list) {
  let best = null;
  let distance = 8 / state.viewScale;
  for (const corner of list) {
    const gap = Math.hypot(corner[0] - pointer.x, corner[1] - pointer.y);
    if (gap < distance) {
      distance = gap;
      best = corner;
    }
  }
  if (best) {
    return point(...best);
  }
  const nearX = list.find(corner => Math.abs(corner[0] - pointer.x) < 5 / state.viewScale);
  const nearY = list.find(corner => Math.abs(corner[1] - pointer.y) < 5 / state.viewScale);
  const result = point(nearX ? nearX[0] : pointer.x, nearY ? nearY[1] : pointer.y);
  for (const edge of [0, SCREEN_W * state.screenCount]) {
    if (Math.abs(result.x - edge) < 7) {
      result.x = edge;
    }
  }
  for (const edge of [0, FLOOR_Y]) {
    if (Math.abs(result.y - edge) < 7) {
      result.y = edge;
    }
  }
  return result;
}

/** Center, size and rotation of the shape being edited. */
export function editedBounds() {
  if (!state.editedShape) {
    return null;
  }
  if (state.editedShape.polys) {
    return {
      c: point(
        state.editedShape.box.x + state.editedShape.box.w / 2,
        state.editedShape.box.y + state.editedShape.box.h / 2
      ),
      w: state.editedShape.box.w,
      h: state.editedShape.box.h,
      a: 0
    };
  }
  const bounds = polygonBounds(
    state.editedShape.bits.flatMap(bit => bitPolygons(state.editedShape, bit))
  );
  return {
    c: formCenter(state.editedShape),
    w: bounds.w,
    h: bounds.h,
    a: state.editedShape.body.angle
  };
}

const EDIT_GRIPS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0]
];

/** Screen position of the handles to stretch and rotate. */
export function editGripPoints() {
  const bounds = editedBounds();
  if (!bounds) {
    return [];
  }
  const toScreen = (x, y) => {
    const turned = rotatePoint(point(x, y), bounds.a);
    return point(bounds.c.x + turned.x, bounds.c.y + turned.y);
  };
  return [
    ...EDIT_GRIPS.map(([x, y]) => ({ x, y, at: toScreen((x * bounds.w) / 2, (y * bounds.h) / 2) })),
    ...(state.editedShape.polys
      ? []
      : [{ turn: true, at: toScreen(0, -bounds.h / 2 - 30 / state.viewScale) }])
  ];
}

/** Create mode: starts a stroke or grabs a shape. */
export function onCreateDown(point, event) {
  const grip =
    creating.tool === 'move' &&
    editGripPoints().find(
      gripPoint =>
        Math.hypot(gripPoint.at.x - point.x, gripPoint.at.y - point.y) * state.viewScale < 12
    );
  if (grip) {
    state.stroke = {
      grip,
      box: editedBounds(),
      snap: takeSnapshot(),
      bits: state.editedShape.bits && structuredClone(state.editedShape.bits),
      size: state.editedShape.size,
      polys: state.editedShape.polys && structuredClone(state.editedShape.polys),
      id: event.pointerId,
      p: point
    };
    return true;
  }
  if (creating.tool !== 'move') {
    selectItem(null);
    setGroup([]);
    state.stroke = {
      draw: creating.tool,
      a: creating.tool === 'free' ? point : snapTo(point, snapCorners([])),
      b: point,
      pts: [[point.x, point.y]],
      id: event.pointerId
    };
    return true;
  }
  const item = itemAt(point);
  const water = !item && waterAt(point);
  if ((item && !isForm(item)) || (!item && !water)) {
    if (!item) {
      state.editedShape = null;
      requestPaint();
    }
    return false;
  }
  if ((event.ctrlKey || event.metaKey) && item) {
    const next = new Set(selectedGroup);
    if (isForm(state.editedShape)) {
      next.add(state.editedShape);
    }
    if (!next.delete(item)) {
      next.add(item);
    }
    setGroup([...next]);
    state.editedShape = next.has(item) ? item : null;
    requestPaint();
    return true;
  }
  if (selectedGroup.size && !selectedGroup.has(item)) {
    setGroup([]);
  }
  const list = item
    ? selectedGroup.has(item)
      ? groupItems().filter(entry => !entry.board && !entry.hang)
      : [item]
    : [water];
  state.editedShape = item || water;
  const cargo = item ? itemsRestingOn(list.filter(isForm)) : [];
  state.stroke = {
    move: list,
    cargo,
    from: [...list, ...cargo].map(entry => (entry.body ? { ...entry.body.position } : null)),
    polys: water && water.polys,
    snap: takeSnapshot(),
    id: event.pointerId,
    p: point,
    own: list.flatMap(entry =>
      entry.polys
        ? entry.polys.flat(2)
        : isForm(entry)
          ? formToWorld(entry)
              .flat(1)
              .filter(ring => ring.length < 14)
              .flat()
          : []
    ),
    to: snapCorners(list),
    dx: 0,
    dy: 0
  };
  requestPaint();
  return true;
}

/** Create mode: follows the stroke or moves what was grabbed. */
export function onCreateMove(pointer, event) {
  if (event.pointerId !== state.stroke.id) {
    return;
  }
  const y = Math.min(pointer.y, FLOOR_Y);
  if (state.stroke.draw) {
    state.stroke.shift = event.shiftKey;
    if (state.stroke.draw === 'free') {
      const lastPoint = state.stroke.pts[state.stroke.pts.length - 1];
      if (Math.hypot(pointer.x - lastPoint[0], y - lastPoint[1]) > 2.5) {
        state.stroke.pts.push([pointer.x, y]);
      }
    } else {
      state.stroke.b = snapTo(point(pointer.x, y), snapCorners([]));
    }
    return requestPaint();
  }
  if (!state.stroke.on) {
    if (
      Math.hypot(pointer.x - state.stroke.p.x, pointer.y - state.stroke.p.y) * state.viewScale <
      4
    ) {
      return;
    }
    state.stroke.on = true;
    pushUndo(state.stroke.snap);
  }
  if (state.stroke.grip) {
    return stretchShape(pointer, event.shiftKey);
  }
  let dx = pointer.x - state.stroke.p.x;
  let dy = pointer.y - state.stroke.p.y;
  let best = null;
  let distance = 8 / state.viewScale;
  for (const corner of state.stroke.own) {
    for (const target of state.stroke.to) {
      const gap = Math.hypot(corner[0] + dx - target[0], corner[1] + dy - target[1]);
      if (gap < distance) {
        distance = gap;
        best = [target[0] - corner[0], target[1] - corner[1]];
      }
    }
  }
  if (best) {
    [dx, dy] = best;
  }
  state.stroke.dx = dx;
  state.stroke.dy = dy;
  if (state.stroke.polys) {
    Object.assign(state.editedShape, { polys: shiftPolygons(state.stroke.polys, dx, dy) });
    buildWaterColumns(state.editedShape);
    return requestPaint();
  }
  [...state.stroke.move, ...state.stroke.cargo].forEach((entry, index) => {
    Body.setPosition(
      entry.body,
      point(state.stroke.from[index].x + dx, state.stroke.from[index].y + dy)
    );
    if (!entry.body.isStatic) {
      Body.setVelocity(entry.body, point(0, 0));
    }
  });
  wakeAll();
}

/** Handle: stretches the shape while the opposite side stays in place, or rotates it. */
function stretchShape(pointer, shift) {
  const { grip, box: startBounds } = state.stroke;
  if (grip.turn) {
    let angle = Math.atan2(pointer.y - startBounds.c.y, pointer.x - startBounds.c.x) + Math.PI / 2;
    const snapAngle = Math.PI / 12;
    const rounded = Math.round(angle / snapAngle) * snapAngle;
    if (shift || Math.abs(angle - rounded) < 0.035) {
      angle = rounded;
    }
    state.editedShape.tilt = angle;
    rebuildForm(state.editedShape, startBounds.c, angle);
    return;
  }
  const local = rotatePoint(
    point(pointer.x - startBounds.c.x, pointer.y - startBounds.c.y),
    -startBounds.a
  );
  const { x: gripX, y: gripY } = grip;
  let scaleX = gripX ? Math.max(14, gripX * local.x + startBounds.w / 2) / startBounds.w : 1;
  let scaleY = gripY ? Math.max(14, gripY * local.y + startBounds.h / 2) / startBounds.h : 1;
  if (shift && gripX && gripY) {
    scaleX = scaleY = Math.max(scaleX, scaleY);
  }
  const offset = rotatePoint(
    point((gripX * startBounds.w * (scaleX - 1)) / 2, (gripY * startBounds.h * (scaleY - 1)) / 2),
    startBounds.a
  );
  const center = point(startBounds.c.x + offset.x, startBounds.c.y + offset.y);
  if (state.stroke.polys) {
    state.editedShape.polys = state.stroke.polys.map(rings =>
      rings.map(ring =>
        ring.map(([x, y]) => [
          center.x + (x - startBounds.c.x) * scaleX,
          center.y + (y - startBounds.c.y) * scaleY
        ])
      )
    );
    buildWaterColumns(state.editedShape);
    return requestPaint();
  }
  const size = Math.max(startBounds.w * scaleX, startBounds.h * scaleY);
  state.editedShape.size = size;
  state.editedShape.bits.forEach((bit, index) => {
    bit.polys = state.stroke.bits[index].polys.map(rings =>
      rings.map(ring =>
        ring.map(([x, y]) => [
          (x * state.stroke.size * scaleX) / size,
          (y * state.stroke.size * scaleY) / size
        ])
      )
    );
  });
  rebuildForm(state.editedShape, center);
}

/** Create mode: ends the stroke or drops the shape. */
export function onCreateUp(event) {
  if (event.pointerId !== state.stroke.id) {
    return;
  }
  const done = state.stroke;
  state.stroke = null;
  if (event.type === 'pointercancel') {
    if (done.on) {
      undo();
    }
    return requestPaint();
  }
  if (done.draw) {
    finishStroke(done);
    return requestPaint();
  }
  if (!done.on) {
    return requestPaint();
  }
  if (done.polys) {
    buildWaterColumns(state.editedShape);
    state.editedShape = mergeTouchingWater(state.editedShape);
  } else {
    makeRoom(done.grip ? [state.editedShape] : done.move.filter(isForm));
  }
  for (const entry of done.cargo || []) {
    releaseItem(entry);
  }
  wakeAll();
}

/** If the stroke crosses itself near its ends, removes what is left outside the crossing. */
function trimStrokeEnds(line) {
  const count = line.length;
  const limit = Math.ceil(count * 0.3);
  const hitAt = (p1, p2, p3, p4) => {
    const dx1 = p2[0] - p1[0];
    const dy1 = p2[1] - p1[1];
    const dx2 = p4[0] - p3[0];
    const dy2 = p4[1] - p3[1];
    const cross = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(cross) < 1e-9) {
      return null;
    }
    const along = ((p3[0] - p1[0]) * dy2 - (p3[1] - p1[1]) * dx2) / cross;
    const alongOther = ((p3[0] - p1[0]) * dy1 - (p3[1] - p1[1]) * dx1) / cross;
    return along >= 0 && along <= 1 && alongOther >= 0 && alongOther <= 1
      ? [p1[0] + dx1 * along, p1[1] + dy1 * along]
      : null;
  };
  for (let index = 0; index < limit; index++) {
    for (let other = count - 2; other > count - limit && other > index + 2; other--) {
      const crossing = hitAt(line[index], line[index + 1], line[other], line[other + 1]);
      if (crossing) {
        return [crossing, ...line.slice(index + 1, other + 1)];
      }
    }
  }
  return line;
}

/** Final outline of a stroke: smoothed if drawn freehand, exact if it is a figure. */
export function strokePoints(finished) {
  return finished.draw === 'free'
    ? smoothStroke(trimStrokeEnds(finished.pts))
    : shapeOutline(
        finished.draw === 'water' ? 'rect' : finished.draw,
        finished.a,
        finished.b,
        finished.shift
      );
}

/** Do they overlap or share an edge? */
function polygonsTouch(first, second) {
  const one = polygonOperation('union', ...first.map(polygon => [polygon]));
  const two = one && polygonOperation('union', one, second);
  return !!two && two.length < one.length + second.length;
}

/** Turns the stroke into a shape, water or a cut, depending on the mode. */
function finishStroke(finished) {
  const points = strokePoints(finished);
  if (points.length < 3) {
    return;
  }
  const polys = polygonOperation('union', [[points]]);
  if (!polys?.length || totalArea(polys) < 180) {
    showToast(T('Muy pequeña: arrastra un poco más'));
    return;
  }
  if (finished.draw === 'water') {
    markUndoPoint();
    state.editedShape = addWater(polys);
    creating.tool = 'move';
    renderCreateBar();
    return;
  }
  const touched = allForms().filter(
    form =>
      (brush.how === 'cut' || form.bits.some(bit => bitDepth(form, bit) === brush.z)) &&
      polygonsTouch(formToWorld(form), polys)
  );
  if (brush.how === 'cut') {
    if (!touched.length) {
      return showToast(T('Dibuja el agujero encima de una forma'));
    }
    markUndoPoint();
    touched.forEach(form => carveForm(form, polys));
    return;
  }
  markUndoPoint();
  const newBit = {
    polys,
    tint: brush.tint,
    tex: brush.tex,
    hollow: brush.hollow || undefined,
    w: brush.hollow ? brush.w : undefined,
    z: brush.z
  };
  if (brush.how === 'join' && touched.length) {
    state.editedShape = null;
    mergeForms([...touched], newBit);
    return;
  }
  makeRoom([createForm([newBit])]);
}

/** Cuts a part out of a shape. If nothing is left, the shape disappears. */
export function carveForm(form, polys) {
  const bits = worldBits(form)
    .map(bit => ({ ...bit, polys: polygonOperation('minus', bit.polys, polys) || bit.polys }))
    .filter(bit => bit.polys.length);
  if (state.editedShape === form) {
    state.editedShape = null;
  }
  const more = { ...pickFields(form, ['name', 'mat', 'dens', 'pin']) };
  removeFromDesktop(form);
  if (!bits.length) {
    return;
  }
  const item = createForm(bits, more);
  if (!item.pin) {
    wakeAll();
  }
  makeRoom([item]);
  return item;
}

/** Merges several shapes into one, with the color of the first. */
export function mergeForms(list, extra) {
  const all = [...list.flatMap(worldBits), ...(extra ? [extra] : [])];
  const polys = polygonOperation('union', all[0].polys, ...all.slice(1).map(bit => bit.polys));
  if (!polys?.length) {
    return showToast(T('No se pudieron fusionar'));
  }
  const { polys: _, dz, ...style } = all[0];
  const more = pickFields(list[0], ['name', 'mat', 'dens', 'pin']);
  list.forEach(removeFromDesktop);
  setGroup([]);
  const item = createForm([{ ...style, polys }], more);
  makeRoom([item]);
  if (creating) {
    state.editedShape = item;
  }
  return item;
}

/** Joins several shapes so that they move together. Each one keeps its color and layer. */
export function joinForms(list) {
  const bits = list.flatMap(worldBits);
  const more = pickFields(list[0], ['name', 'mat', 'dens', 'pin']);
  list.forEach(removeFromDesktop);
  setGroup([]);
  const item = createForm(bits, more);
  makeRoom([item]);
  if (creating) {
    state.editedShape = item;
  }
  showToast(T('Unidas: se mueven juntas y cada una guarda su color y su capa'));
  return item;
}

/** Splits a shape into its pieces. */
export function separateForm(form) {
  const bits = worldBits(form);
  if (state.editedShape === form) {
    state.editedShape = null;
  }
  const more = pickFields(form, ['mat', 'dens', 'pin']);
  removeFromDesktop(form);
  bits.forEach(bit => createForm([bit], more));
  wakeAll();
}

/** Copies a shape, slightly shifted. */
export function copyForm(form) {
  const item = createForm(
    worldBits(form).map(bit => ({ ...bit, polys: shiftPolygons(bit.polys, 26, -26) })),
    { ...pickFields(form, ['mat', 'dens', 'pin']), name: form.name + T(' (copia)') }
  );
  if (creating) {
    state.editedShape = item;
  }
  makeRoom([item]);
}

/** Flips a shape from left to right. */
export function flipForm(form) {
  const center = formCenter(form);
  for (const bit of form.bits) {
    bit.polys = bit.polys.map(rings => rings.map(ring => ring.map(([x, y]) => [-x, y])));
  }
  form.tilt = -(form.tilt || 0);
  rebuildForm(form, center, -form.body.angle);
  makeRoom([form]);
}

/** Turns the inside of a hollow shape, or the whole shape, into water. */
export function turnIntoWater(form, onlyInside) {
  const polys = onlyInside
    ? form.bits
        .filter(bit => bit.hollow)
        .flatMap(bit => {
          const all = bitToWorld(form, bit);
          const wall = bitPieces(form, bit).map(piece => [
            piece.map(corner => {
              const turned = rotatePoint(corner, form.body.angle);
              const center = formCenter(form);
              return [turned.x + center.x, turned.y + center.y];
            })
          ]);
          return polygonOperation('minus', all, ...wall.map(polygon => [polygon])) || [];
        })
    : polygonOperation('union', ...formToWorld(form).map(polygon => [polygon]));
  if (!polys?.length) {
    return showToast(T('No queda sitio para el agua'));
  }
  if (onlyInside) {
    const bounds = polygonBounds(polys);
    const y = bounds.y + bounds.h * 0.16;
    const lowered = polygonOperation('cross', polys, [
      [
        [
          [bounds.x - 1, y],
          [bounds.x + bounds.w + 1, y],
          [bounds.x + bounds.w + 1, bounds.y + bounds.h + 1],
          [bounds.x - 1, bounds.y + bounds.h + 1]
        ]
      ]
    ]);
    addWater(lowered?.length ? lowered : polys);
  } else {
    if (state.editedShape === form) {
      state.editedShape = null;
    }
    removeFromDesktop(form);
    addWater(polys);
  }
}
