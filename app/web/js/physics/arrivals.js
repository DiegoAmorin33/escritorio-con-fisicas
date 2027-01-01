/**
 * Arrivals: items that fall into the bin or into a box.
 */
import { moveFile } from '../files/move.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { T } from '../core/i18n.js';
import { bounceBack } from '../boxes/boxes.js';
import { wakeAll } from './loop.js';
import { bin, isBucket, isInsideBin } from './bin.js';
import { removeFromDesktop } from './bodies.js';
import { net } from './net.js';
import { isStuckInForm } from '../shapes/shapes.js';
import { askThrowAway } from '../input/drop-in-bin.js';
import { tiersOf } from '../tierlist/tiers.js';

/** Bodies of the objects in a list that are at a given depth. */
export function solidBodiesAt(list, depth) {
  return list.filter(owner => owner.z === depth).flatMap(owner => owner.bodies);
}

/** Does the item collide with a shelf, an outline, the bin or a fixed shape? */
export function isBlocked(item) {
  return (
    [
      ...solidBodiesAt(state.shelves, item.z),
      ...solidBodiesAt(state.outlines, item.z),
      ...(bin.skin !== 'plain' && bin.z === item.z
        ? bin.parts.filter(part => part !== bin.lidBody)
        : [])
    ].some(body => Matter.Collision.collides(item.body, body)) || isStuckInForm(item)
  );
}

/** Checks whether a thrown item has landed in the bin or in a box. */
export function checkArrival(item) {
  const center = item.body.position;
  if (!item.thrown || item.kind || item.hang || state.pendingTrash) {
    return;
  }
  const target = bin;
  if (bin.z === item.z) {
    if (net) {
      // Goal or basket: the net moves for a moment and only then the app asks
      if (item.scored) {
        if (performance.now() > item.scored) {
          item.scored = 0;
          return askThrowAway(item);
        }
      } else if (isInsideBin(item)) {
        item.scored = performance.now() + (bin.skin === 'goal' ? 800 : 650);
      }
      if (item.scored) {
        return;
      }
    } else if (
      isBucket()
        ? center.x > target.x &&
          center.x < target.x + target.w &&
          center.y > target.y + item.size * 0.35 &&
          center.y < target.y + target.h
        : isNear(item, target)
    ) {
      return askThrowAway(item);
    }
  }
  for (const box of state.items) {
    if (box.kind === 'box' && !box.board && box !== item && box.z === item.z) {
      const boxCenter = box.body.position;
      const half = box.size / 2;
      if (
        Math.abs(center.x - boxCenter.x) < half &&
        center.y < boxCenter.y &&
        center.y > box.body.bounds.min.y - item.size * 0.62 &&
        item.body.velocity.y >= -1
      ) {
        return storeInBox(item, box);
      }
    }
  }
}

/** Is the item over a rectangle, with a small margin? */
export function isNear(item, target) {
  const center = item.body.position;
  const margin = item.size / 2 + 3;
  return (
    center.x > target.x - margin &&
    center.x < target.x + target.w + margin &&
    center.y > target.y - margin &&
    center.y < target.y + target.h + margin
  );
}

/** Puts an item into a box. */
export function storeInBox(item, box) {
  if (box.dir) {
    return state.movesFiles && item.file ? moveFile(item, box) : bounceBack(item, box);
  }
  removeFromDesktop(item);
  if (item.rar >= tiersOf(box).length) {
    item.rar = undefined;
  }
  item.thrown = false;
  item.z = box.z;
  box.inside.push(item);
  box.pop = 1;
  showToast(T('Guardado en {0}: {1}', box.name, item.name));
  wakeAll();
}
