/**
 * Prize: animation from the machine to the winning icon.
 */
import { state } from '../core/state.js';
import { SCREEN_H, SCREEN_W } from '../core/constants.js';
import { ctx, reducedMotion } from '../core/page.js';
import { openItem } from '../core/host.js';
import { drawIcon } from '../drawing/icons.js';
import { fillRoundRect, tracePath } from '../drawing/strokes.js';
import { requestPaint } from '../physics/loop.js';
import { drawCapsule } from './capsule-machine.js';
import { drawBadge, fitText } from './fonts.js';
import { closeMenu } from '../menus/menu.js';

// Moments of the animation, in milliseconds: it falls, shakes, opens, the icon travels to the
// centre and is launched.
const DROP_END = 420;

const SHAKE_END = 880;

const OPEN_END = 1160;

const FLY_END = 1780;

export const LAUNCH_AT = 2250;

const CLOSE_AT = 4800;

/** Starts the prize animation. */
export function startPrizeShow(options) {
  closeMenu();
  state.prizeShow = {
    ...options,
    t0: performance.now() - (reducedMotion ? FLY_END : options.skip ? OPEN_END - 60 : 0)
  };
  requestPaint();
}

/** Ends the prize animation. */
export function endPrizeShow() {
  state.prizeShow = null;
  requestPaint();
}

/** Curve that starts fast and slows down at the end. */
function easeOut(t) {
  return 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;
}

/**
 * Draws the prize frame by frame: the capsule falls, shakes, opens and the icon travels to the
 * centre.
 */
export function drawPrizeShow(now) {
  const { prize, x, y, r: radius } = state.prizeShow;
  const elapsed = now - state.prizeShow.t0;
  const unit = Math.min(SCREEN_W, SCREEN_H) * 0.13;
  const color = prize.color;
  if (elapsed > CLOSE_AT) {
    state.prizeShow = null;
    return;
  }
  // On the screen where the machine is
  const centerX = x < SCREEN_W ? SCREEN_W / 2 : SCREEN_W * 1.5;
  const centerY = SCREEN_H * 0.42;
  const open = state.prizeShow.skip ? 1 : easeOut((elapsed - SHAKE_END) / (OPEN_END - SHAKE_END));
  const travel = Math.max(0, Math.min(1, (elapsed - OPEN_END + 60) / (FLY_END - OPEN_END + 60)));
  const fly = travel < 0.5 ? 4 * travel ** 3 : 1 - (2 - 2 * travel) ** 3 / 2;
  const glare = easeOut((elapsed - FLY_END + 180) / 420);
  const fall = Math.min(1, elapsed / DROP_END);
  const bounceY = Math.abs(Math.cos(fall * Math.PI * 1.5)) * (1 - fall) * radius * 2.2;
  const size = state.prizeShow.skip
    ? radius
    : radius * (1 + 0.5 * easeOut((elapsed - DROP_END) / 300));
  const capsuleY = state.prizeShow.skip ? y : y + radius * 1.2 - bounceY;
  ctx.fillStyle = `rgba(10,33,43,${0.62 * fly})`;
  ctx.fillRect(0, 0, SCREEN_W * state.screenCount, SCREEN_H);
  if (glare > 0) {
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(elapsed / 2600);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.4 * glare;
    for (let index = 0; index < 12; index++) {
      ctx.rotate(Math.PI / 6);
      tracePath(ctx, [
        [-10, 0],
        [10, 0],
        [unit * 0.42, -unit * 2.3 * glare],
        [-unit * 0.42, -unit * 2.3 * glare]
      ]);
      if (index % 2 || prize.best) {
        ctx.fill();
      }
    }
    ctx.restore();
  }
  if (!state.prizeShow.skip && elapsed < OPEN_END + 260) {
    // Capsule: it rolls out, shakes and its two halves split next to the machine
    const fade = easeOut((elapsed - OPEN_END + 100) / 360);
    ctx.save();
    ctx.translate(x, capsuleY);
    ctx.rotate(
      elapsed < DROP_END
        ? fall * 6.28
        : elapsed < SHAKE_END
          ? (Math.sin((elapsed - DROP_END) / 30) * 0.22 * (elapsed - DROP_END)) /
            (SHAKE_END - DROP_END)
          : 0
    );
    ctx.globalAlpha = 1 - fade;
    for (const isTop of [1, 0]) {
      ctx.save();
      ctx.translate((isTop ? -1 : 1) * open * size * 0.5, (isTop ? -1 : 0.35) * open * size * 1.5);
      ctx.rotate((isTop ? -1 : 1) * open * 0.7);
      ctx.beginPath();
      ctx.rect(-size * 2, isTop ? -size * 2 : 0, size * 4, size * 2);
      ctx.clip();
      drawCapsule(ctx, state.prizeShow.tone || color, size * 2, state.prizeShow.cap);
      ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  if (state.prizeShow.skip || elapsed > SHAKE_END + 60) {
    // The icon comes out of there and grows until it is big
    const startSize = state.prizeShow.skip ? radius * 1.72 : size * 1.15 * open;
    const iconSize =
      startSize +
      (unit * 1.3 * (1 + 0.1 * Math.sin(Math.min(1, glare) * Math.PI)) - startSize) * fly;
    ctx.save();
    ctx.translate(
      x + (centerX - x) * fly,
      capsuleY + (centerY - capsuleY) * fly - Math.sin(fly * Math.PI) * SCREEN_H * 0.06
    );
    if (!reducedMotion) {
      ctx.rotate(Math.sin(fly * Math.PI) * -0.25 * (x < centerX ? -1 : 1));
    }
    if (iconSize > 1) {
      drawPrizeFace(prize, iconSize);
    }
    ctx.restore();
  }
  if (glare > 0) {
    ctx.globalAlpha = glare;
    fitText(
      ctx,
      prize.name,
      centerX,
      centerY + unit * 1.35,
      unit * 0.36,
      prize.font,
      SCREEN_W * 0.8
    ).put('#fff');
    if (prize.tier.trim()) {
      drawBadge(
        ctx,
        prize.tier,
        color,
        centerX,
        centerY + unit * 1.95,
        unit * 0.27,
        prize.font,
        SCREEN_W * 0.8
      );
    }
    ctx.globalAlpha = 1;
  }
  if (elapsed > LAUNCH_AT && !state.prizeShow.ran) {
    state.prizeShow.ran = true;
    if (prize.icon) {
      openItem(prize.icon);
    }
  }
}

/** The icon or, if it was a paper, the paper with its lines of text. */
export function drawPrizeFace(prize, size) {
  if (prize.icon) {
    return drawIcon(ctx, prize.icon, size);
  }
  fillRoundRect(ctx, '#f6f1e7', -size / 2, -size / 2, size, size, size * 0.12);
  ctx.fillStyle = prize.color;
  ctx.fillRect(-size * 0.3, -size * 0.3, size * 0.6, size * 0.13);
  ctx.fillStyle = '#5b6b72';
  for (const line of [-0.06, 0.1, 0.26]) {
    ctx.fillRect(-size * 0.3, size * line, size * (line > 0.2 ? 0.36 : 0.6), size * 0.06);
  }
}
