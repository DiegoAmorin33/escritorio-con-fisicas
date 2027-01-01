/**
 * Dropping things in the bin.
 */
import { state } from '../core/state.js';
import { looseFilter } from '../core/constants.js';
import { askEl, byId } from '../core/page.js';
import { T } from '../core/i18n.js';
import { countLabel, setGroup } from '../boxes/selection.js';
import { applySnapshot, markUndoPoint, pushUndo } from '../undo.js';
import { wakeAll } from '../physics/loop.js';
import { bin, binSide, isInsideBin } from '../physics/bin.js';
import { removeFromDesktop } from '../physics/bodies.js';
import { setPhysics } from '../physics/power.js';
import { isNear } from '../physics/arrivals.js';
import { Body } from '../physics/engine.js';
import { net } from '../physics/net.js';

let several = null;

/** Question asked before throwing several things in the bin. */
function binQuestion(count) {
  return T(
    '¿Echar {0} al cubo? En esta versión los archivos no se borran: solo dejan de verse aquí.',
    countLabel(count)
  );
}

/** Asks before throwing something in the bin. */
export function askThrowAway(item, list, back) {
  if (item.kind) {
    return;
  }
  state.pendingTrash = item;
  item.thrown = false;
  several = list?.length > 1 ? { list, back } : null;
  if (back && !several) {
    pushUndo(back);
  }
  byId('askt').textContent = several
    ? binQuestion(list.length)
    : T(
        '¿Echar “{0}” al cubo? En esta versión el archivo no se borra: solo deja de verse aquí.',
        item.name
      );
  askEl.style.display = 'block';
  byId('no').focus({ preventScroll: true });
  wakeAll();
}

/** Answers the bin question: throw it in or return it to its place. */
export function answerThrowAway(yes) {
  const item = state.pendingTrash;
  state.pendingTrash = null;
  askEl.style.display = 'none';
  if (several) {
    const { list, back } = several;
    several = null;
    if (yes) {
      if (back) {
        pushUndo(back);
      } else {
        markUndoPoint();
      }
      for (const entry of list) {
        if (state.items.includes(entry)) {
          removeFromDesktop(entry);
          state.trash.push(entry);
        }
      }
      setGroup([]);
    } else if (back) {
      applySnapshot(back);
    }
    return wakeAll();
  }
  if (yes) {
    if (state.lastDraggedItem !== item) {
      markUndoPoint();
    }
    state.lastDraggedItem = null;
    removeFromDesktop(item);
    state.trash.push(item);
  } else if (!state.physicsOn) {
    setPhysics(false);
  } else if (bin.skin === 'goal') {
    // The net throws it back
    Body.setVelocity(item.body, { x: -binSide() * 13, y: -7 });
    if (net) {
      net.nodes.forEach(node => {
        if (!node.fix) {
          node.px += binSide() * 7;
        }
      });
    }
    state.netMoving = true;
  } else if (bin.skin === 'hoop') {
    Body.setVelocity(item.body, { x: -binSide() * 4, y: -6 });
  } else if (isInsideBin(item) || isNear(item, bin)) {
    // It is thrown out of the top
    Body.setPosition(item.body, { x: bin.x + bin.w / 2, y: bin.y - item.size });
    Body.setVelocity(item.body, { x: -binSide() * 7, y: -11 });
    Object.assign(item.body.collisionFilter, looseFilter(item.z));
  }
  wakeAll();
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpBinDrop() {
  byId('yes').onclick = () => answerThrowAway(true);
  byId('no').onclick = () => answerThrowAway(false);
}
