/**
 * Main physics loop: what happens in each step (gravity, water, ropes, rest) and each frame.
 */
import { state } from '../core/state.js';
import { FLOOR_Y, MAX_SPEED, SCREEN_W, STEP_MS, looseFilter } from '../core/constants.js';
import { byId } from '../core/page.js';
import { T } from '../core/i18n.js';
import { sendToHost } from '../core/host.js';
import { hasAnimations } from '../boxes/selection.js';
import { updateFolderBody } from '../drawing/boxes.js';
import { drawAll } from '../drawing/scene.js';
import { updateSupports } from './supports.js';
import { updateCradles, updateRopes } from './nails.js';
import { bin, isBucket } from './bin.js';
import { SHAPES } from './hitbox.js';
import { checkArrival, isBlocked } from './arrivals.js';
import { Body, Engine, Sleeping, Vector, Vertices, engine } from './engine.js';
import { net, updateNet } from './net.js';
import { isWaterMoving } from '../shapes/water.js';
import { moveOutOfForms } from '../shapes/shapes.js';
import { allForms, bodyParts, isForm, updateFormFilter } from '../shapes/geometry.js';
import { startPrizeShow } from '../gacha/prize-show.js';
import { SLOT_MODELS } from '../gacha/slot-machine.js';
import { lastSaveTime, save } from '../saving/save.js';
import { carryItems } from '../input/drag.js';
import { animateBoards } from '../tierlist/folding.js';
import { isInHand } from '../tierlist/board.js';

let frameRequest = 0;

let lastFrameTime = 0;

// Time the physics still has to catch up on.
let timeDebt = 0;

let needsPaint = true;

/** Wakes everything that was asleep and asks for a repaint. */
export function wakeAll() {
  for (const item of state.items) {
    if (item.body.isSleeping) {
      Sleeping.set(item.body, false);
    }
  }
  requestPaint();
}

// Paused: no physics and no animations.
let frozen = false;

let frozenPaintTimer = 0;

/** Decides whether to pause, and tells Windows. */
export function updatePause() {
  const shouldFreeze =
    state.pauseWhen !== 'nunca' && state.coverLevel >= (state.pauseWhen === 'todo' ? 2 : 1);
  if (shouldFreeze === frozen) {
    return;
  }
  if (shouldFreeze) {
    save();
  }
  frozen = shouldFreeze;
  sendToHost({ t: 'quieta', si: shouldFreeze });
  if (!shouldFreeze) {
    requestPaint();
  }
}

/** Asks for a repaint. If nothing moves, the loop stops and uses no resources. */
export function requestPaint() {
  needsPaint = true;
  if (frozen) {
    frozenPaintTimer ||= setTimeout(() => {
      frozenPaintTimer = 0;
      if (frozen) {
        needsPaint = false;
        state.items.forEach(updateFolderBody);
        drawAll();
        state.frameCount++;
      }
    }, 80);
    return;
  }
  if (!frameRequest) {
    lastFrameTime = performance.now();
    timeDebt = 0;
    frameRequest = requestAnimationFrame(renderFrame);
  }
}

let stepCount = 0;

/** Has any icon just been thrown? */
function isAnythingThrown() {
  return state.items.some(item => item.thrown && !item.kind);
}

/** Is anything moving? If everything sleeps, the physics can rest. */
function isAnythingMoving() {
  return state.physicsOn && state.items.some(item => !item.body.isSleeping && !item.body.isStatic);
}

/** Rotates only the drawing, so that the icon looks upright on the side it landed on. */
function straightenIcons() {
  let busy = false;
  for (const item of state.items) {
    const body = item.body;
    const sides = SHAPES[item.shape][1];
    const faceAngle = sides ? (Math.PI * 2) / sides : 1e-9;
    // With the image hitbox, straightening the drawing would pull it away from its outline
    if (item.gacha || item.hang || sides === 1 || isForm(item)) {
      item.turn = 0;
      continue;
    }
    const isSlow = body.speed < 0.6 && Math.abs(body.angularVelocity) < 0.012 && !isInHand(item);
    if (!isSlow) {
      continue;
    }
    const target = -Math.round(body.angle / faceAngle) * faceAngle;
    const difference = Math.atan2(Math.sin(target - item.turn), Math.cos(target - item.turn));
    if (Math.abs(difference) > 0.01) {
      item.turn += difference * 0.16;
      busy = true;
    } else {
      item.turn += difference;
    }
  }
  return busy;
}

/** Nothing stays inside a solid shape: takes out the icons that ended up in a fixed one. */
function pushOutOfForms() {
  const fixedForms = allForms().filter(form => form.body.isStatic);
  const isInside = (item, form) =>
    bodyParts(form.body).some(
      part => part.fz === item.z && Vertices.contains(part.vertices, item.body.position)
    );
  for (const item of state.items) {
    const body = item.body;
    if (isForm(item) || body.isStatic || body.isSleeping || isInHand(item)) {
      continue;
    }
    if (fixedForms.some(form => isInside(item, form))) {
      moveOutOfForms(item);
    }
  }
}

/** Adjusts the spin and speed of an item so that it moves naturally. */
function adjustMotion(item) {
  const body = item.body;
  // An item hanging almost still comes to rest
  if (item.hang && !isInHand(item) && body.speed < 0.7) {
    Body.setVelocity(body, Vector.mult(body.velocity, 0.985));
  }
  if (isInHand(item) && !item.hang) {
    // While held, it turns upright by itself
    const turnError = (item.tilt || 0) - item.turn - body.angle;
    const shortestTurn = Math.atan2(Math.sin(turnError), Math.cos(turnError));
    Body.setAngularVelocity(body, body.angularVelocity * 0.72 + shortestTurn * 0.05);
  } else if (item.shape !== 'round' && !item.hang) {
    Body.setAngularVelocity(body, body.angularVelocity * 0.99);
  }
  // A slow ball ends up stopping
  if (item.shape === 'round' && body.speed < 2) {
    Body.setAngularVelocity(body, body.angularVelocity * 0.98);
  }
  if (body.speed > MAX_SPEED) {
    Body.setVelocity(body, Vector.mult(body.velocity, MAX_SPEED / body.speed));
  }
}

/**
 * Hanging items tremble just enough to never fall asleep: if one does not move for 90 steps, it is
 * put to sleep here.
 */
function sleepIfRopeIsStill(item) {
  const body = item.body;
  if (!item.hang || body.isSleeping || isInHand(item)) {
    return;
  }
  const hasMoved =
    !item.calm || Math.hypot(body.position.x - item.calm.x, body.position.y - item.calm.y) > 0.4;
  if (hasMoved) {
    item.calm = { x: body.position.x, y: body.position.y, n: 0 };
  } else if (++item.calm.n > 90) {
    item.calm = null;
    Sleeping.set(body, true);
  }
}

/** Nothing can leave the screen, no matter how hard it is thrown. */
function keepOnScreen(item) {
  const width = SCREEN_W * state.screenCount;
  const half = item.size / 2;
  const { x, y } = item.body.position;
  if (x < 0 || x > width || y < 0 || y > FLOOR_Y) {
    Body.setPosition(item.body, {
      x: Math.max(half, Math.min(width - half, x)),
      y: Math.max(half, Math.min(FLOOR_Y - half, y))
    });
    Body.setVelocity(item.body, { x: 0, y: 0 });
  }
}

/** One physics step. */
export function stepPhysics() {
  if (state.drag?.item) {
    carryItems();
  }
  updateSupports();
  updateRopes();
  for (const item of state.items) {
    if (isForm(item)) {
      updateFormFilter(item);
    }
  }
  // Nothing stays inside a solid shape
  if (stepCount % 40 === 0) {
    pushOutOfForms();
  }
  Engine.update(engine, STEP_MS);
  updateCradles();
  if (++stepCount % 2 && (state.netMoving || (net && state.items.some(item => item.thrown)))) {
    updateNet();
  }
  for (const item of state.items) {
    const body = item.body;
    if (body.isStatic) {
      continue;
    }
    adjustMotion(item);
    if (item.ghost && !isInHand(item) && !isBlocked(item)) {
      item.ghost = false;
      if (!item.plate) {
        Object.assign(body.collisionFilter, looseFilter(item.z));
      }
    }
    sleepIfRopeIsStill(item);
    keepOnScreen(item);
    if (!isInHand(item)) {
      checkArrival(item);
    }
    if (item.thrown && !item.scored && body.speed < 0.3 && performance.now() - item.thrown > 600) {
      item.thrown = false;
    }
  }
}

/** Opens the bin lid while something is dragged or thrown. Returns where the lid is heading. */
function updateBinLid() {
  const dragged = state.drag?.item;
  const shouldOpen =
    isBucket() &&
    state.physicsOn &&
    ((dragged && !dragged.kind && !dragged.hang) || isAnythingThrown() || state.pendingTrash);
  const target = shouldOpen ? 1 : 0;
  bin.lid += (target - bin.lid) * 0.25;
  if (Math.abs(target - bin.lid) < 0.01) {
    bin.lid = target;
  }
  if (bin.lidBody) {
    bin.lidBody.isSensor = bin.lid > 0.1;
  }
  return target;
}

/** When the reels of a slot machine stop, the prize comes out of its window. */
function showSlotPrize(item) {
  const { prize } = item.spin;
  item.spin = null;
  const center = item.body.position;
  const [x, y, width, height] = SLOT_MODELS[item.skin]?.win || [0, 0, 0, 0];
  const unit = item.size / 100;
  startPrizeShow({
    prize,
    x: center.x + (x + width / 2) * unit,
    y: center.y + (y + height / 2) * unit,
    r: item.size * 0.11,
    skip: true
  });
}

/**
 * Advances the reels that are spinning and the small jump of items. Returns whether anything moves.
 */
function updateGachas(now) {
  let busy = false;
  for (const item of state.items) {
    if (item.spin) {
      busy = true;
      if (now > item.spin.end) {
        showSlotPrize(item);
      }
    }
    if (item.pop) {
      item.pop = item.pop > 0.05 ? item.pop * 0.85 : 0;
      busy = true;
    }
  }
  return busy;
}

/**
 * One animation frame: advances the physics as needed, draws, and decides whether another frame is
 * needed.
 */
function renderFrame(now) {
  frameRequest = 0;
  if (frozen) {
    return;
  }
  const minFrameTime = 1000 / +byId('fps').value;
  if (now - lastFrameTime < minFrameTime - 2) {
    frameRequest = requestAnimationFrame(renderFrame);
    return;
  }
  timeDebt = Math.min(timeDebt + now - lastFrameTime, 90);
  lastFrameTime = now;
  state.items.forEach(updateFolderBody);
  if (state.physicsOn) {
    while (timeDebt >= STEP_MS) {
      stepPhysics();
      timeDebt -= STEP_MS;
    }
  }
  const lidTarget = updateBinLid();
  let busy = straightenIcons() || state.tilesSliding;
  state.tilesSliding = false;
  if (animateBoards(now)) {
    busy = true;
  }
  if (updateGachas(now)) {
    busy = true;
  }
  needsPaint = false;
  drawAll();
  state.frameCount++;
  if (now - lastSaveTime > 2000) {
    save();
  } else if (!state.saveTimer) {
    state.saveTimer = setTimeout(save, 2000);
  }
  if (
    needsPaint ||
    busy ||
    isWaterMoving() ||
    state.prizeShow ||
    hasAnimations(now) ||
    state.drag?.item ||
    isAnythingMoving() ||
    (state.netMoving && state.physicsOn) ||
    bin.lid !== lidTarget
  ) {
    frameRequest = requestAnimationFrame(renderFrame);
  }
}

/**
 * Counts the frames per second and wakes the desktop when it is touched. Called once, from main.js.
 */
export function setUpLoop() {
  // Touching the desktop resumes it at once, without waiting for Windows.
  addEventListener(
    'pointerdown',
    () => {
      if (frozen) {
        state.coverLevel = 0;
        updatePause();
      }
    },
    true
  );
  setInterval(() => {
    if (byId('bar').hidden) {
      state.frameCount = 0;
      return;
    }
    byId('load').innerHTML = state.frameCount
      ? T('<b>{0}</b> fotogramas por segundo', state.frameCount)
      : T('<b>0</b> fotogramas: en reposo');
    state.frameCount = 0;
  }, 1000);
}
