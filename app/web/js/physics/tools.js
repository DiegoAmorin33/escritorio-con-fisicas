/**
 * Work modes: edit mode and marking surfaces by hand.
 */
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { FLOOR_Y, MID_DEPTH } from '../core/constants.js';
import { byId, canvas } from '../core/page.js';
import { T } from '../core/i18n.js';
import { requestPaint } from './loop.js';
import { addOutline } from './outlines.js';
import { showMenu } from '../menus/menu.js';

/** Enters or leaves edit mode, where the marked surfaces can be adjusted. */
export function setEditMode(enabled) {
  state.editMode = enabled;
  byId('edit').setAttribute('aria-pressed', enabled);
  byId('legend').hidden = !enabled;
  if (!enabled && state.baseTool) {
    setTool(null);
  }
  requestPaint();
}

/** Chooses the tool to mark surfaces, or none. */
export function setTool(name) {
  state.baseTool = name;
  state.draftPolygon = [];
  byId('base').setAttribute('aria-pressed', !!name);
  canvas.style.cursor = name ? 'crosshair' : 'default';
  requestPaint();
}

/** Adds a corner to the surface being marked, and closes it when back at the first one. */
export function addBasePoint(point) {
  if (
    state.draftPolygon.length > 2 &&
    Math.hypot(point.x - state.draftPolygon[0].x, point.y - state.draftPolygon[0].y) *
      state.viewScale <
      18
  ) {
    const ys = state.draftPolygon.map(corner => corner.y);
    if (Math.max(...ys) - Math.min(...ys) < 12) {
      showToast(T('La base necesita algo más de fondo'));
      return;
    }
    const pts = state.draftPolygon;
    setTool(null);
    showMenu(point, T('¿Qué has marcado?'), [
      [
        T('Una superficie, como una mesa'),
        () => {
          state.bases.push({ pts, z: MID_DEPTH });
          showToast(T('Base lista: suelta iconos encima'));
        }
      ],
      [T('Un contorno sólido, como una ventana'), () => addOutline(pts)],
      [
        T('Un objeto que tapa lo que está detrás'),
        () => {
          state.covers.push({ polys: [pts], z: MID_DEPTH });
          showToast(T('Listo: tapa lo que tenga una profundidad menor que 5'));
        }
      ],
      [T('Cancelar'), () => {}]
    ]);
    return;
  }
  state.draftPolygon.push({ x: point.x, y: Math.min(point.y, FLOOR_Y) });
  if (state.draftPolygon.length === 3) {
    showToast(T('Toca el primer punto para cerrarla'));
  }
  requestPaint();
}
