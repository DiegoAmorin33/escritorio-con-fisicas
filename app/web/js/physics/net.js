/**
 * Net of the goal or the hoop: points joined by threads that move with the items.
 */
import { state } from '../core/state.js';
import { ICON_SIZE } from '../core/constants.js';
import { RIM_HEIGHT, bin, binDepthX, binSide } from './bin.js';
import { Body, Vector } from './engine.js';
import { isInHand } from '../tierlist/board.js';

export let net = null;

/** Creates the net: points (nodes) joined by threads (ties). */
export function buildNet() {
  const { y, w: width, h: height, skin } = bin;
  const key = skin + binSide();
  if (skin !== 'goal' && skin !== 'hoop') {
    net = null;
    return;
  }
  const isGoal = skin === 'goal';
  const rows = isGoal ? 11 : 7;
  const cols = isGoal ? 11 : 9;
  const home = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const down = row / (rows - 1);
      const across = col / (cols - 1);
      const centered = across * 2 - 1;
      if (isGoal) {
        // Grid inside the triangle; the extra points lie on the diagonal
        home.push({
          x: binDepthX(6 + (width - 10) * Math.min(across, down)),
          y: y + 6 + (height - 8) * down
        });
      } else {
        // Hangs from the front edge of the rim
        const halfWidth = ((width - ICON_SIZE * 0.42) / 2) * (1 - 0.4 * Math.sqrt(down));
        home.push({
          x: binDepthX((width - ICON_SIZE * 0.42) / 2 + 3 + centered * halfWidth),
          y:
            y +
            RIM_HEIGHT +
            down * ICON_SIZE * 1.2 +
            9 * Math.sqrt(1 - centered * centered) * (1 - down)
        });
      }
    }
  }
  if (net?.key === key) {
    const dx = home[0].x - net.home[0].x;
    const dy = home[0].y - net.home[0].y;
    for (const node of net.nodes) {
      node.x += dx;
      node.px += dx;
      node.y += dy;
      node.py += dy;
    }
    net.home = home;
    return;
  }
  const nodes = home.map((place, index) => ({
    ...place,
    px: place.x,
    py: place.y,
    fix:
      index < cols ||
      (isGoal &&
        (index >= cols * (rows - 1) ||
          index % cols === 0 ||
          index % cols > Math.floor(index / cols)))
  }));
  const ties = [];
  const link = (from, to) =>
    ties.push([
      from,
      to,
      Math.hypot(home[from].x - home[to].x, home[from].y - home[to].y) * (isGoal ? 1.12 : 1.03)
    ]);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const index = row * cols + col;
      if (isGoal && col > row) {
        continue;
      }
      if (col + 1 < cols && (!isGoal || col < row)) {
        link(index, index + 1);
      }
      if (row + 1 < rows) {
        link(index, index + cols);
      }
      if (isGoal && col === row && row + 1 < rows) {
        link(index, index + cols + 1);
      }
    }
  }
  net = { key, R: rows, C: cols, nodes, ties, home: home };
  state.netMoving = true;
}

/**
 * Moves the net with Verlet integration: the speed comes from the previous position, and then the
 * length of each thread is corrected.
 */
export function updateNet() {
  if (!net) {
    state.netMoving = false;
    return;
  }
  const isGoal = bin.skin === 'goal';
  const nearItems = state.items.filter(
    item =>
      item.z === bin.z &&
      (!isGoal || item.scored) &&
      !item.body.isStatic &&
      !item.body.isSleeping &&
      !item.kind &&
      !isInHand(item)
  );
  let maxMotion = 0;
  for (const [index, node] of net.nodes.entries()) {
    if (node.fix) {
      node.x = node.px = net.home[index].x;
      node.y = node.py = net.home[index].y;
      continue;
    }
    const vx = (node.x - node.px) * 0.95;
    const vy = (node.y - node.py) * 0.95;
    const home = net.home[index];
    node.px = node.x;
    node.py = node.y;
    node.x += vx + (home.x - node.x) * 0.012;
    node.y += vy + (home.y - node.y) * 0.012;
    maxMotion = Math.max(maxMotion, Math.abs(vx) + Math.abs(vy));
  }
  for (const item of nearItems) {
    const center = item.body.position;
    const radius = item.size * 0.5;
    let touching = 0;
    for (const node of net.nodes) {
      if (node.fix) {
        continue;
      }
      const dx = node.x - center.x;
      const dy = node.y - center.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance > radius) {
        continue;
      }
      touching++;
      if (isGoal) {
        // The net stretches towards where the item was going
        node.x += item.body.velocity.x * 0.8 + (dx / distance) * (radius - distance) * 0.25;
        node.y += item.body.velocity.y * 0.8 + (dy / distance) * (radius - distance) * 0.25;
      } else {
        node.x += (dx < 0 ? -1 : 1) * (radius - distance) * 0.5;
      }
    }
    if (touching) {
      maxMotion = 1;
    }
    if (isGoal) {
      // Caught: it slows down and does not come out through the front
      const { x: vx, y: vy } = item.body.velocity;
      const escapeSide = (center.x - binDepthX(0)) * binSide() < radius + 12 ? binSide() : 0;
      Body.setVelocity(item.body, {
        x: escapeSide && vx * escapeSide < 0 ? -vx * 0.25 : vx * 0.84,
        y: vy * 0.95
      });
    } else if (touching) {
      Body.setVelocity(item.body, Vector.mult(item.body.velocity, 0.97));
    }
  }
  // The goal net gives way, but does not crumple
  const limitStretch = () => {
    if (isGoal) {
      net.nodes.forEach((node, index) => {
        if (node.fix) {
          return;
        }
        const home = net.home[index];
        const dx = node.x - home.x;
        const dy = node.y - home.y;
        const distance = Math.hypot(dx, dy);
        const limit = index % net.C === Math.floor(index / net.C) ? 9 : 16;
        if (distance > limit) {
          node.x = home.x + (dx / distance) * limit;
          node.y = home.y + (dy / distance) * limit;
        }
        node.y = Math.min(node.y, bin.y + bin.h - 3);
      });
    }
  };
  for (let pass = 0; pass < 4; pass++) {
    for (const [fromIndex, toIndex, len] of net.ties) {
      const from = net.nodes[fromIndex];
      const to = net.nodes[toIndex];
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < len) {
        continue;
      }
      const correction = (distance - len) / distance / (from.fix || to.fix ? 1 : 2);
      if (!from.fix) {
        from.x += dx * correction;
        from.y += dy * correction;
      }
      if (!to.fix) {
        to.x -= dx * correction;
        to.y -= dy * correction;
      }
    }
  }
  limitStretch();
  state.netMoving = maxMotion > 0.05;
}
