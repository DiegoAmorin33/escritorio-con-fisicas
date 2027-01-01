/**
 * Folds and unfolds the tier lists on the desktop.
 */
import { state } from '../core/state.js';
import { SCREEN_W } from '../core/constants.js';
import { ctx, menuEl, reducedMotion } from '../core/page.js';
import { T } from '../core/i18n.js';
import { requestPaint } from '../physics/loop.js';
import { releaseItem } from '../physics/power.js';
import { Body, Sleeping } from '../physics/engine.js';
import { depthChoiceRows } from '../menus/look.js';
import { isInsideRect } from '../input/hit-testing.js';
import { dockedSide, updateDocks } from './edges.js';
import { drawBoard } from './draw.js';
import { tagWidth } from './names.js';
import { heldItem, isInHand } from './board.js';

// A folded tier list slides to its edge of the screen and leaves only the arrow, or also the names.
// Fields: `fold` is '', 'arrow' or 'tags'; `shut`, folded; `open`, peeking for a moment; `over`,
// peeking on top of things without pushing; `out`, how much is visible, from 0 to 1.
const FOLD_TAB_W = 24;

/** Smooth curve: starts and ends slowly. */
function smoothStep(progress) {
  return progress * progress * (3 - 2 * progress);
}

/** 1 if the tier list is in the right half of the screen, -1 if it is in the left. */
export function boardSide(item) {
  return item.rect.x + item.rect.w / 2 > (SCREEN_W * state.screenCount) / 2 ? 1 : -1;
}

/** Part of the tier list that is visible while it folds. */
export function visibleRect(item, openness = smoothStep(item.out ?? 1)) {
  const rect = item.rect;
  const totalWidth = SCREEN_W * state.screenCount;
  const minWidth = item.fold === 'tags' ? tagWidth(item) : 0;
  if (openness >= 1) {
    return { ...rect, cx: rect.x };
  }
  if (boardSide(item) > 0) {
    const x = totalWidth - minWidth + (rect.x - totalWidth + minWidth) * openness;
    return { ...rect, x, w: Math.min(rect.w, totalWidth - x), cx: x };
  }
  if (minWidth) {
    const x = rect.x * openness;
    return { ...rect, x, w: minWidth + (rect.w - minWidth) * openness, cx: x };
  }
  const x = -rect.w + (rect.x + rect.w) * openness;
  return { ...rect, x, cx: x };
}

/** Puts the physical body where the tier list is seen. */
export function placeBoardBody(item) {
  const rect = item.rect;
  const visible = visibleRect(item);
  Body.setPosition(item.body, {
    x: boardSide(item) > 0 ? visible.x + rect.w / 2 : visible.x + visible.w - rect.w / 2,
    y: rect.y + rect.h / 2
  });
}

/** Is it folded, even partly? */
export function isFolded(item) {
  return (item.out ?? 1) < 1;
}

/** How far it should unfold: 1 open, 0 closed. */
export function targetOpenness(item) {
  return !item.fold || !item.shut || item.open ? 1 : 0;
}

/** Rectangle of the arrow that folds the tier list. */
export function foldTabRect(item) {
  const visible = visibleRect(item);
  const height = Math.min(76, visible.h);
  return {
    x: Math.max(
      0,
      Math.min(
        SCREEN_W * state.screenCount - FOLD_TAB_W,
        boardSide(item) > 0 ? visible.x - FOLD_TAB_W : visible.x + visible.w
      )
    ),
    y: visible.y + visible.h / 2 - height / 2,
    w: FOLD_TAB_W,
    h: height
  };
}

/** The folding tier list under the pointer: its arrow or, while folded, its visible part. */
export function foldedBoardAt(point) {
  return state.items.find(
    board =>
      board.board &&
      board.fold &&
      (isInsideRect(foldTabRect(board), point) ||
        (isFolded(board) && isInsideRect(visibleRect(board), point)))
  );
}

/** Folds or unfolds a tier list. */
export function setFolded(item, shut) {
  item.shut = shut;
  item.open = item.over = false;
  if (state.pickedBoard === item) {
    state.pickedBoard = null;
  }
  if (item.out === targetOpenness(item)) {
    placeBoardBody(item);
    updateDocks();
  }
  requestPaint();
}

let lastSlideTime = 0;

/** Advances the folding and opacity animations. Returns whether anything is still moving. */
export function animateBoards(now) {
  const elapsed = Math.min(40, now - lastSlideTime);
  lastSlideTime = now;
  let busy = false;
  for (const board of state.items) {
    if (board.board) {
      const target = targetOpenness(board);
      board.out ??= target;
      if (board.out !== target) {
        busy = true;
        board.out = reducedMotion
          ? target
          : target
            ? Math.min(1, board.out + elapsed / 300)
            : Math.max(0, board.out - elapsed / 300);
        if (!board.over) {
          placeBoardBody(board);
          if (target && state.physicsOn && dockedSide(board)) {
            pushItemsAway(board);
          }
          if (board.out === target) {
            updateDocks();
          }
        } else if (!target && board.out === 0) {
          board.over = false;
        }
      }
      const held = heldItem();
      const pointer = held ? held.p : state.hover?.pt;
      const active =
        !(board.demo > now) &&
        ((pointer && isInsideRect(visibleRect(board), pointer)) ||
          state.pickedBoard === board ||
          state.press?.board?.it === board ||
          state.openTierBox === board);
      const opacity = active ? 1 : (board.dim ?? 100) / 100;
      board.a ??= opacity;
      if (Math.abs(opacity - board.a) > 0.01) {
        board.a = reducedMotion ? opacity : board.a + (opacity - board.a) * 0.22;
        busy = true;
      } else {
        board.a = opacity;
      }
      if (board.demo > now) {
        busy = true;
      }
    }
  }
  return busy;
}

/** Does the tier list collide at that depth? Without its own depth, it collides with everything. */
export function collidesAtDepth(board, depth) {
  return !board.deep || board.deep === depth;
}

/** As it unfolds, the tier list pushes away the items it collides with. */
function pushItemsAway(board) {
  const visible = visibleRect(board);
  const side = boardSide(board);
  const edgeX = side > 0 ? visible.x : visible.x + visible.w;
  for (const item of state.items) {
    if (
      !item.board &&
      !item.hang &&
      !isInHand(item) &&
      collidesAtDepth(board, item.z) &&
      (side > 0 ? item.body.bounds.max.x > edgeX : item.body.bounds.min.x < edgeX)
    ) {
      releaseItem(item);
      item.thrown = false;
      if (!item.body.isStatic) {
        Sleeping.set(item.body, false);
        Body.setVelocity(item.body, { x: -side * 9, y: -4 });
      }
    }
  }
  updateDocks();
}

let peekTimer = 0;

/** Opens folded tier lists under the pointer and closes them shortly after it leaves. */
export function peekBoards(point) {
  const target = point && foldedBoardAt(point);
  if (target && target.shut && !target.open && (target.auto || state.drag?.item)) {
    target.open = target.over = true;
    requestPaint();
  }
  const toClose = state.items.filter(
    board =>
      board.board &&
      board.open &&
      !(
        point &&
        isInsideRect(
          {
            x: visibleRect(board).x - 34,
            y: visibleRect(board).y - 10,
            w: visibleRect(board).w + 68,
            h: visibleRect(board).h + 20
          },
          point
        )
      )
  );
  if (!toClose.length) {
    clearTimeout(peekTimer);
    peekTimer = 0;
  } else if (!peekTimer) {
    peekTimer = setTimeout(() => {
      peekTimer = 0;
      if (menuEl.style.display === 'block' || state.press) {
        return;
      }
      toClose.forEach(board => {
        board.open = false;
        if (state.pickedBoard === board) {
          state.pickedBoard = null;
        }
      });
      requestPaint();
    }, 450);
  }
}

/** Draws a desktop tier list, with its opacity and its folding arrow. */
export function drawFoldingBoard(item) {
  const rect = item.rect;
  const visible = visibleRect(item);
  const opacity = item.a ?? 1;
  if (opacity > 0.01) {
    ctx.save();
    ctx.globalAlpha = opacity;
    if (isFolded(item)) {
      ctx.beginPath();
      ctx.rect(visible.x, visible.y, visible.w, visible.h);
      ctx.clip();
    }
    ctx.translate(visible.cx + rect.w / 2, rect.y + rect.h / 2);
    drawBoard(item);
    ctx.restore();
  }
  if (!item.fold) {
    return;
  }
  const tab = foldTabRect(item);
  const side = boardSide(item);
  const direction = targetOpenness(item) ? side : -side;
  const x = tab.x + tab.w / 2;
  const y = tab.y + tab.h / 2;
  ctx.save();
  ctx.globalAlpha =
    state.hover?.pt && isInsideRect(tab, state.hover.pt) ? 1 : Math.max(0.6, opacity);
  ctx.fillStyle = '#1c2329';
  ctx.strokeStyle = '#ffffff55';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(tab.x, tab.y, tab.w, tab.h, side > 0 ? [10, 0, 0, 10] : [0, 10, 10, 0]);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - direction * 3.5, y - 9);
  ctx.lineTo(x + direction * 4, y);
  ctx.lineTo(x - direction * 3.5, y + 9);
  ctx.stroke();
  ctx.restore();
}

/** Menu rows for folding, opacity and depth. */
export function foldMenuRows(item) {
  return [
    {
      sub: T('Plegar'),
      icon: 'fold',
      val:
        item.fold === 'arrow'
          ? T('Solo la flecha')
          : item.fold === 'tags'
            ? T('Dejar las letras')
            : T('No'),
      rows: () => [
        [
          T('No plegar'),
          () => {
            item.fold = '';
            setFolded(item, false);
          },
          !item.fold
        ],
        [
          T('Dejar solo la flecha'),
          () => {
            item.fold = 'arrow';
            setFolded(item, true);
          },
          item.fold === 'arrow'
        ],
        [
          T('Dejar las letras'),
          () => {
            item.fold = 'tags';
            setFolded(item, true);
          },
          item.fold === 'tags'
        ],
        ...(item.fold
          ? [
              '-',
              {
                sw: T('Asomar al pasar el ratón'),
                icon: 'eye',
                on: item.auto,
                stay: true,
                run: () => {
                  item.auto = !item.auto;
                }
              }
            ]
          : [])
      ]
    },
    {
      sub: T('Opacidad en reposo'),
      icon: 'eye',
      val: (item.dim ?? 100) + ' %',
      rows: () => [
        { cap: T('Al pasar el ratón se ve entera') },
        {
          range: T('Opacidad en reposo'),
          min: 0,
          max: 100,
          get: () => item.dim ?? 100,
          set: value => {
            item.dim = value;
            item.demo = performance.now() + 1500;
          }
        }
      ]
    },
    {
      sub: T('Profundidad'),
      icon: 'depth',
      val: item.deep || T('Choca con todo'),
      rows: () => [
        [
          T('Choca con todo'),
          () => {
            item.deep = undefined;
            item.z = 1;
            updateDocks();
          },
          !item.deep
        ],
        { cap: T('O solo con lo que esté a su misma profundidad') },
        ...depthChoiceRows(
          () => item.deep,
          depth => {
            item.deep = item.z = depth;
            updateDocks();
          }
        )
      ]
    }
  ];
}
