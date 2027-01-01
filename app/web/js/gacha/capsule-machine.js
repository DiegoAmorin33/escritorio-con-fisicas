/**
 * Capsule machine: models, capsules and drawing.
 */
import { shadeColor } from '../core/colors.js';
import { ctx } from '../core/page.js';
import { T } from '../core/i18n.js';
import {
  CHROME_STOPS,
  GOLD_STOPS,
  cachedDrawing,
  drawBaseShadow,
  drawGlowing,
  drawScrews,
  drawText,
  drawWood,
  gradientStops,
  horizontalGradient,
  radialGradient,
  round5,
  starPath,
  strokeOutline,
  verticalGradient
} from '../drawing/details.js';
import { fillDot, fillRoundRect, tracePath } from '../drawing/strokes.js';
import { gachaPool } from './draw-prize.js';
import {
  drawSlot,
  isSlotMachine,
  placeSymbol,
  recolorTrim,
  trimHull,
  withTrim
} from './slot-machine.js';
import { tiersOf } from '../tierlist/tiers.js';

// Capsules: the drawing depends on the style, and the colour on the tier.
export const CAPSULE_MODELS = {
  two: T('Dos colores'),
  clear: T('Transparente'),
  star: T('Con estrella'),
  metal: T('Metálica'),
  neon: T('Luminosa')
};

/** Draws a capsule in the given style. */
export function paintCapsule(pen, color, style) {
  const radius = 48;
  const circle = () => {
    pen.beginPath();
    pen.arc(0, 0, radius, 0, 7);
  };
  if (style === 'neon') {
    drawGlowing(pen, color, 7, () => {
      pen.beginPath();
      pen.arc(0, 0, 42, 0, 7);
      pen.fillStyle = '#151029';
      pen.fill();
      strokeOutline(pen, color, 4);
    });
    for (const half of [0, 1]) {
      pen.beginPath();
      pen.arc(0, 0, 30, half * Math.PI + 0.5, half * Math.PI + 2.6);
      strokeOutline(pen, color, 4);
    }
    drawGlowing(pen, color, 6, () => {
      starPath(pen, 0, 0, 18, 0.5, 4);
      pen.fillStyle = shadeColor(color, 0.55);
      pen.fill();
    });
    return;
  }
  pen.save();
  circle();
  pen.clip();
  if (style === 'clear') {
    // The present inside shows through
    pen.fillStyle = shadeColor(color, 0.72);
    pen.fillRect(-radius, -radius, 96, 96);
    pen.save();
    pen.translate(0, 8);
    pen.rotate(-0.2);
    fillRoundRect(pen, shadeColor(color, -0.1), -21, -14, 42, 34, 5);
    fillRoundRect(pen, '#fff', -5, -14, 10, 34, 0);
    fillRoundRect(pen, shadeColor(color, -0.3), -25, -21, 50, 11, 3);
    fillRoundRect(pen, '#fff', -5, -21, 10, 11, 0);
    pen.restore();
    pen.fillStyle = color;
    pen.globalAlpha = 0.28;
    pen.fillRect(-radius, -radius, 96, 96);
    pen.globalAlpha = 0.4;
    pen.fillRect(-radius, 0, 96, radius);
    pen.globalAlpha = 1;
  } else {
    pen.fillStyle = style === 'metal' ? '#c4ced6' : '#fbf8f2';
    pen.fillRect(-radius, -radius, 96, radius);
    pen.fillStyle = color;
    pen.fillRect(-radius, 0, 96, radius);
  }
  pen.fillStyle = gradientStops(pen.createRadialGradient(-16, -20, 6, 0, 0, 50), [
    [0, '#ffffff55'],
    [0.45, '#ffffff00'],
    [0.74, '#00102018'],
    [1, '#00102080']
  ]);
  pen.fillRect(-radius, -radius, 96, 96);
  fillRoundRect(pen, shadeColor(color, -0.42), -radius, -4.5, 96, 9, 0);
  fillRoundRect(pen, shadeColor(color, 0.35), -radius, -4.5, 96, 3, 0);
  pen.restore();
  if (style === 'star') {
    pen.fillStyle = '#fff';
    fillDot(pen, 0, 0, 20);
    starPath(pen, 0, 0, 16);
    pen.fillStyle = color;
    pen.fill();
  }
  if (style === 'metal') {
    pen.fillStyle = '#4b5963';
    fillDot(pen, 0, 0, 15);
    pen.fillStyle = '#eef4f8';
    fillDot(pen, 0, 0, 10);
  }
  pen.fillStyle = '#ffffffd8';
  pen.beginPath();
  pen.ellipse(-20, -26, 12, 6, -0.75, 0, 7);
  pen.fill();
  pen.fillStyle = '#ffffff90';
  fillDot(pen, -33, -8, 3);
  circle();
  strokeOutline(pen, '#0a1a2466', 2);
}

/** Draws a capsule that is already prepared, at the given size. */
export function drawCapsule(pen, color, size, style = 'two') {
  const zoom = size * 1.25;
  pen.drawImage(
    cachedDrawing(`c${style}${color}`, size, 125, 125, cachePen =>
      paintCapsule(cachePen, color, style)
    ),
    -zoom / 2,
    -zoom / 2,
    zoom,
    zoom
  );
}

// Capsule machine models.
export const GLOBE_MODELS = {
  capsule: {
    name: T('Clásica de bola'),
    main: '#e3263f',
    cap: 'two',
    mouth: [0, 60],
    crank: [0, 35, 11],
    glass(pen) {
      pen.beginPath();
      pen.arc(0, -32, 43, 0, 7);
    },
    floor: 4,
    back(pen) {
      pen.beginPath();
      pen.arc(0, -32, 43, 0, 7);
      pen.fillStyle = gradientStops(pen.createRadialGradient(-12, -46, 5, 0, -32, 43), [
        '#ffffff',
        '#dff1f7',
        '#a9cfdc'
      ]);
      pen.fill();
    },
    front(pen, main, name) {
      pen.beginPath();
      pen.arc(0, -32, 43, 0, 7);
      strokeOutline(pen, '#ffffffa8', 2.2);
      pen.beginPath();
      pen.arc(0, -32, 36, Math.PI * 1.06, Math.PI * 1.4);
      pen.lineCap = 'round';
      strokeOutline(pen, '#ffffffe0', 5.5);
      pen.beginPath();
      pen.arc(0, -32, 36, Math.PI * 0.1, Math.PI * 0.22);
      strokeOutline(pen, '#ffffff90', 3);
      pen.lineCap = 'butt';
      pen.beginPath();
      pen.moveTo(-24, -68);
      pen.bezierCurveTo(-18, -79, 18, -79, 24, -68);
      pen.closePath();
      pen.fillStyle = horizontalGradient(pen, -24, 24, ...round5(main));
      pen.fill();
      fillRoundRect(pen, horizontalGradient(pen, -26, 26, ...CHROME_STOPS), -26, -70, 52, 4.5, 2);
      tracePath(pen, [
        [-31, 6],
        [31, 6],
        [39, 70],
        [-39, 70]
      ]);
      pen.fillStyle = horizontalGradient(pen, -39, 39, ...round5(main));
      pen.fill();
      fillRoundRect(pen, horizontalGradient(pen, -36, 36, ...CHROME_STOPS), -36, 0, 72, 8, 3);
      fillRoundRect(
        pen,
        horizontalGradient(pen, -43, 43, ...round5(shadeColor(main, -0.15))),
        -43,
        68,
        86,
        9,
        3
      );
      pen.fillStyle = radialGradient(pen, 0, 35, 15, '#ffffff', '#c3ced6', '#75828d');
      fillDot(pen, 0, 35, 15);
      fillRoundRect(
        pen,
        horizontalGradient(pen, -15, 15, ...CHROME_STOPS),
        -15,
        52,
        30,
        15,
        [7, 7, 2, 2]
      );
      fillRoundRect(pen, '#24060c', -11.5, 55, 23, 12, [5, 5, 1, 1]);
      fillRoundRect(pen, '#fffaf2', -30, 6, 60, 12, 6);
      drawText(pen, name, 0, 12.5, 9, '#5a1420', 52);
    }
  },
  'cap-gacha': {
    name: T('Gachapón'),
    main: '#ff4d6d',
    cap: 'clear',
    mouth: [20, 60],
    crank: [-18, 48, 13],
    floor: 14,
    glass(pen) {
      pen.beginPath();
      pen.roundRect(-39, -54, 78, 69, 5);
    },
    back(pen) {
      drawBaseShadow(pen);
      fillRoundRect(
        pen,
        horizontalGradient(pen, -47, 47, ...trimHull('#d6dde3', '#ffffff', '#f3f6f8', '#c2ccd4')),
        -47,
        -77,
        94,
        153,
        [9, 9, 5, 5]
      );
      fillRoundRect(pen, verticalGradient(pen, -54, 15, '#cfe6ef', '#f0fafd'), -39, -54, 78, 69, 5);
    },
    front(pen, main, name) {
      fillRoundRect(
        pen,
        horizontalGradient(pen, -47, 47, ...round5(main)),
        -47,
        -77,
        94,
        20,
        [9, 9, 0, 0]
      );
      drawText(pen, name, 0, -66.5, 12, '#fff', 80);
      pen.beginPath();
      pen.roundRect(-39, -54, 78, 69, 5);
      strokeOutline(pen, '#8b99a4', 2.4);
      tracePath(pen, [
        [-33, -52],
        [-14, -52],
        [-30, 13],
        [-37, 13],
        [-37, -48]
      ]);
      pen.fillStyle = '#ffffff55';
      pen.fill();
      tracePath(pen, [
        [-7, -52],
        [0, -52],
        [-16, 13],
        [-23, 13]
      ]);
      pen.fill();
      fillRoundRect(pen, horizontalGradient(pen, -47, 47, ...round5(main)), -47, 19, 94, 5, 0);
      fillRoundRect(pen, '#eef2f5', -41, 28, 46, 41, 5);
      strokeOutline(pen, '#aab6c0', 1.2);
      pen.fillStyle = shadeColor(main, -0.35);
      fillDot(pen, -18, 49.2, 16.5);
      pen.fillStyle = radialGradient(
        pen,
        -18,
        48,
        16.5,
        shadeColor(main, 0.5),
        main,
        shadeColor(main, -0.25)
      );
      fillDot(pen, -18, 48, 16.5);
      fillRoundRect(pen, '#8b99a4', 10, 28, 30, 6, 2);
      fillRoundRect(pen, '#24323c', 13, 30, 24, 2, 1);
      fillRoundRect(pen, '#8b99a4', 8, 39, 34, 31, 5);
      fillRoundRect(pen, verticalGradient(pen, 42, 67, '#1c2830', '#42535f'), 11, 42, 28, 25, 3);
    }
  },
  'cap-antique': {
    name: T('Madera y latón'),
    main: '#7a4322',
    cap: 'metal',
    mouth: [0, 62],
    crank: [0, 38, 11, GOLD_STOPS],
    floor: 9,
    glass(pen) {
      tracePath(pen, [
        [-28, -58],
        [28, -58],
        [38, -44],
        [38, 10],
        [-38, 10],
        [-38, -44]
      ]);
    },
    back(pen) {
      drawBaseShadow(pen);
      tracePath(pen, [
        [-28, -58],
        [28, -58],
        [38, -44],
        [38, 10],
        [-38, 10],
        [-38, -44]
      ]);
      pen.fillStyle = verticalGradient(pen, -58, 10, '#fbf3dc', '#d9c79b');
      pen.fill();
    },
    front(pen, main, name) {
      tracePath(pen, [
        [-28, -58],
        [28, -58],
        [38, -44],
        [38, 10],
        [-38, 10],
        [-38, -44]
      ]);
      strokeOutline(pen, horizontalGradient(pen, -38, 38, ...GOLD_STOPS), 3.4);
      for (const x of [-15, 15]) {
        pen.beginPath();
        pen.moveTo(x, -58);
        pen.lineTo(x * 1.2, 10);
        strokeOutline(pen, horizontalGradient(pen, x - 3, x + 3, ...GOLD_STOPS), 2);
      }
      tracePath(pen, [
        [-34, -40],
        [-25, -54],
        [-19, -54],
        [-23, 6],
        [-34, 6]
      ]);
      pen.fillStyle = '#ffffff4d';
      pen.fill();
      drawWood(pen, main, -33, -66, 66, 9, 3);
      pen.beginPath();
      pen.moveTo(-24, -66);
      pen.quadraticCurveTo(0, -80, 24, -66);
      pen.fillStyle = shadeColor(main, -0.15);
      pen.fill();
      pen.fillStyle = radialGradient(pen, 0, -73.5, 3.8, '#fff3c0', '#e3aa35', '#8f5c14');
      fillDot(pen, 0, -73.5, 3.8);
      drawWood(pen, shadeColor(main, -0.12), -45, 9, 90, 9, 2);
      drawWood(pen, main, -40, 18, 80, 50, 2, true);
      drawWood(pen, shadeColor(main, -0.25), -45, 67, 90, 9, [2, 2, 3, 3]);
      pen.fillStyle = horizontalGradient(pen, -17, 17, ...GOLD_STOPS);
      fillDot(pen, 0, 38, 15.5);
      pen.fillStyle = '#5a330f';
      fillDot(pen, 0, 38, 12.5);
      fillRoundRect(
        pen,
        horizontalGradient(pen, -15, 15, ...GOLD_STOPS),
        -15,
        55,
        30,
        13,
        [6, 6, 1, 1]
      );
      fillRoundRect(pen, '#1d0f06', -11.5, 58, 23, 10, [4, 4, 0, 0]);
      drawScrews(pen, [-36, 23], [36, 23], [-36, 62], [36, 62]);
      fillRoundRect(pen, horizontalGradient(pen, -30, 30, ...GOLD_STOPS), -30, 8, 60, 11, 2);
      drawText(pen, name, 0, 14, 8.5, '#4a2508', 54, '700 {}px Georgia,serif');
    }
  },
  'cap-future': {
    name: T('Futurista'),
    main: '#25c8ff',
    cap: 'neon',
    mouth: [0, 60],
    crank: null,
    floor: 24,
    glass(pen) {
      pen.beginPath();
      pen.roundRect(-34, -60, 68, 86, 8);
    },
    back(pen) {
      drawBaseShadow(pen);
      fillRoundRect(
        pen,
        horizontalGradient(pen, -34, 34, '#0a1430', '#1d3566', '#0a1430'),
        -34,
        -62,
        68,
        90,
        8
      );
    },
    front(pen, main, name) {
      fillRoundRect(
        pen,
        horizontalGradient(pen, -34, 34, '#ffffff50', '#ffffff08', '#ffffff00', '#ffffff30'),
        -34,
        -60,
        68,
        86,
        6
      );
      fillRoundRect(pen, '#ffffff66', -28, -52, 4, 66, 2);
      fillRoundRect(
        pen,
        horizontalGradient(
          pen,
          -42,
          42,
          ...trimHull('#59667a', '#f1f5fa', '#c6d0dc', '#8693a6', '#3d4759')
        ),
        -42,
        -77,
        84,
        20,
        [16, 16, 4, 4]
      );
      fillRoundRect(
        pen,
        horizontalGradient(
          pen,
          -45,
          45,
          ...trimHull('#59667a', '#f1f5fa', '#c6d0dc', '#8693a6', '#3d4759')
        ),
        -45,
        24,
        90,
        52,
        [4, 4, 12, 12]
      );
      for (const y of [-57, 24]) {
        drawGlowing(pen, main, 6, () => fillRoundRect(pen, main, -40, y, 80, 2.6, 1.3));
      }
      drawText(pen, name, 0, -66.5, 10.5, '#17233a', 66);
      fillRoundRect(pen, '#0a1430', -36, 31, 72, 15, 4);
      drawGlowing(pen, main, 5, () => {
        for (let i = 0; i < 9; i++) {
          fillRoundRect(
            pen,
            main,
            -31 + i * 7,
            41 - (3 + Math.abs(Math.sin(i * 1.9)) * 6),
            4,
            3 + Math.abs(Math.sin(i * 1.9)) * 6,
            1
          );
        }
      });
      fillRoundRect(pen, '#0a1430', -17, 51, 34, 19, 9.5);
      drawGlowing(pen, main, 5, () => {
        pen.beginPath();
        pen.roundRect(-17, 51, 34, 19, 9.5);
        strokeOutline(pen, main, 1.8);
      });
    }
  },
  'cap-bear': {
    name: T('Osito'),
    main: '#c98f5a',
    cap: 'star',
    mouth: [0, 60],
    crank: [0, 35, 11],
    floor: 3,
    glass(pen) {
      pen.beginPath();
      pen.ellipse(0, -30, 41, 37, 0, 0, 7);
    },
    back(pen, main) {
      drawBaseShadow(pen);
      for (const side of [-1, 1]) {
        pen.fillStyle = main;
        fillDot(pen, side * 31, -60, 15);
        pen.fillStyle = shadeColor(main, 0.5);
        fillDot(pen, side * 31, -59, 8.5);
      }
      pen.beginPath();
      pen.ellipse(0, -30, 45, 41, 0, 0, 7);
      pen.fillStyle = main;
      pen.fill();
      pen.beginPath();
      pen.ellipse(0, -30, 41, 37, 0, 0, 7);
      pen.fillStyle = verticalGradient(pen, -67, 7, '#ffffff', '#ffeedd');
      pen.fill();
    },
    front(pen, main, name) {
      pen.beginPath();
      pen.arc(0, -30, 34, Math.PI * 1.12, Math.PI * 1.38);
      pen.lineCap = 'round';
      strokeOutline(pen, '#ffffffe0', 5);
      pen.lineCap = 'butt';
      pen.beginPath();
      pen.ellipse(0, -30, 43, 39, 0, 0, 7);
      strokeOutline(pen, main, 4);
      fillRoundRect(
        pen,
        horizontalGradient(
          pen,
          -42,
          42,
          ...[shadeColor(main, -0.25), main, shadeColor(main, 0.2), main, shadeColor(main, -0.28)]
        ),
        -42,
        6,
        84,
        70,
        [18, 18, 16, 16]
      );
      pen.beginPath();
      pen.ellipse(0, 43, 29, 30, 0, 0, 7);
      pen.fillStyle = shadeColor(main, 0.62);
      pen.fill();
      for (const side of [-1, 1]) {
        pen.fillStyle = shadeColor(main, -0.1);
        pen.beginPath();
        pen.ellipse(side * 39, 32, 7, 14, side * 0.35, 0, 7);
        pen.fill();
      }
      fillRoundRect(pen, '#fffaf2', -33, 7, 66, 13, 6.5);
      drawText(pen, name, 0, 14, 9, '#6b4326', 58);
      pen.fillStyle = shadeColor(main, -0.35);
      fillDot(pen, 0, 36, 14);
      pen.fillStyle = '#fff6ea';
      fillDot(pen, 0, 35, 14);
      fillRoundRect(pen, shadeColor(main, -0.45), -13, 54, 26, 14, 7);
    }
  }
};

/** Capsule machine model of a gacha. */
export function globeModel(item) {
  return GLOBE_MODELS[item.skin] || GLOBE_MODELS.capsule;
}

/** Capsule style of a gacha. */
export function capsuleModel(item) {
  return item.cap || globeModel(item).cap;
}

export const CAPSULE_SIZE = 20;

/** Pile of capsules: placed from bottom to top, where they fit whole inside the glass. */
export function capsuleHeap(model) {
  if (model.spots) {
    return model.spots;
  }
  const probe = document.createElement('canvas').getContext('2d');
  const radius = CAPSULE_SIZE / 2;
  model.glass(probe);
  model.spots = [];
  const fits = (x, y) => {
    for (let step = 0; step < 8; step++) {
      if (
        !probe.isPointInPath(
          500 + x + Math.cos(step * 0.785) * radius * 0.97,
          500 + y + Math.sin(step * 0.785) * radius * 0.97
        )
      ) {
        return false;
      }
    }
    return true;
  };
  probe.setTransform(1, 0, 0, 1, 500, 500);
  model.glass(probe);
  for (let y = 40; y > model.floor - CAPSULE_SIZE * 3.4 && model.spots.length < 15; y -= 0.5) {
    for (let i = 0; i < 90; i++) {
      const x = (i % 2 ? 1 : -1) * (44 - i / 2 + (model.floor % 3));
      if (
        fits(x, y) &&
        model.spots.every(
          ([ballX, ballY]) => Math.hypot(ballX - x, ballY - y) > CAPSULE_SIZE * 0.97
        )
      ) {
        model.spots.push([x, y]);
      }
    }
  }
  return model.spots;
}

/** Draws a gacha, either a slot machine or a capsule machine. */
export function drawGacha(item) {
  return withTrim(item.dyes?.trim, () => (isSlotMachine(item) ? drawSlot(item) : drawGlobe(item)));
}

/** Draws the capsule machine: back, capsules, front and crank. */
function drawGlobe(item) {
  const own = item.dyes || {};
  const unit = item.size;
  const model = globeModel(item);
  const main = item.tint || model.main;
  const list = gachaPool(item);
  const pop = item.pop || 0;
  const cacheKey = `${item.skin in GLOBE_MODELS ? item.skin : 'capsule'}${main}${own.trim || ''}`;
  ctx.save();
  ctx.scale(unit / 100, unit / 100);
  placeSymbol(
    cachedDrawing('b' + cacheKey, unit, 124, 170, pen => model.back(pen, main)),
    124,
    170
  );
  ctx.save();
  model.glass(ctx);
  ctx.clip();
  if (list.length) {
    capsuleHeap(model).forEach(([x, y], i) => {
      const entry = list[(i * 7) % list.length];
      ctx.save();
      ctx.translate(x, y - Math.abs(Math.sin(pop * 9 + i)) * pop * 7);
      ctx.rotate(i * 2.3 + pop * 2);
      drawCapsule(
        ctx,
        own.caps || tiersOf(item)[Math.min(tiersOf(item).length - 1, entry.rar || 0)][1],
        CAPSULE_SIZE,
        capsuleModel(item)
      );
      ctx.restore();
    });
  }
  if (own.glass) {
    model.glass(ctx);
    ctx.fillStyle = own.glass + '55';
    ctx.fill();
  }
  ctx.restore();
  placeSymbol(
    cachedDrawing(`f${cacheKey}${item.name}`, unit, 124, 170, pen =>
      model.front(pen, main, item.name)
    ),
    124,
    170
  );
  if (model.crank) {
    const [x, y, radius, baseMetal = CHROME_STOPS] = model.crank;
    const metal = own.crank ? recolorTrim(baseMetal, own.crank) : baseMetal;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pop * Math.PI * 2 + 0.5);
    fillRoundRect(ctx, '#0004', -radius, -radius * 0.2, radius * 2, radius * 0.62, radius * 0.3);
    fillRoundRect(
      ctx,
      horizontalGradient(ctx, -radius, radius, ...metal),
      -radius,
      -radius * 0.3,
      radius * 2,
      radius * 0.6,
      radius * 0.3
    );
    ctx.fillStyle = metal[1];
    fillDot(ctx, 0, 0, radius * 0.36);
    ctx.strokeStyle = '#0004';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
