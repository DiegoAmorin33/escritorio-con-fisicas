/**
 * Slot machine: models, reels and drawing.
 */
import { luminance, recolor, shadeColor } from '../core/colors.js';
import { ctx } from '../core/page.js';
import { T } from '../core/i18n.js';
import {
  CHROME_STOPS,
  GOLD_STOPS,
  cachedDrawing,
  drawBaseShadow,
  drawBezel,
  drawCoin,
  drawGlowing,
  drawScrews,
  drawText,
  drawTray,
  drawWood,
  horizontalGradient,
  radialGradient,
  round5,
  starPath,
  strokeOutline,
  traceArch,
  verticalGradient
} from '../drawing/details.js';
import { drawIcon } from '../drawing/icons.js';
import { fillDot, fillRoundRect, tracePath } from '../drawing/strokes.js';
import { drawPrizeFace } from './prize-show.js';
import { gachaPool } from './draw-prize.js';

// Slot machine models: how each one is drawn and where the window of the reels is.
export const SLOT_MODELS = {
  slot: {
    name: T('Las Vegas'),
    main: '#c81e3a',
    win: [-34, -27, 68, 35],
    lever: ['#ff4a3a', 47, 2, 36],
    bulbs: Array.from({ length: 11 }, (_, i) => {
      const angle = Math.PI * (1.04 + i * 0.092);
      return [Math.cos(angle) * 40.5, -36 + Math.sin(angle) * 37.5];
    }),
    body(pen, main, name) {
      drawBaseShadow(pen);
      traceArch(pen, -45, -77, 90, 76);
      pen.fillStyle = horizontalGradient(pen, -45, 45, ...round5(main));
      pen.fill();
      strokeOutline(pen, horizontalGradient(pen, -45, 45, ...GOLD_STOPS), 2.6);
      pen.save();
      traceArch(pen, -36, -69, 72, -34);
      pen.fillStyle = shadeColor(main, -0.5);
      pen.fill();
      pen.clip();
      for (let i = 0; i < 13; i++) {
        const angle = Math.PI + (i * Math.PI) / 12;
        tracePath(pen, [
          [0, -34],
          [Math.cos(angle - 0.06) * 80, -34 + Math.sin(angle - 0.06) * 80],
          [Math.cos(angle + 0.06) * 80, -34 + Math.sin(angle + 0.06) * 80]
        ]);
        pen.fillStyle = '#ffc94a';
        pen.globalAlpha = 0.75;
        pen.fill();
      }
      pen.restore();
      starPath(pen, 0, -58, 8.5);
      pen.fillStyle = verticalGradient(pen, -67, -50, '#fff6cf', '#ffc43a');
      pen.fill();
      strokeOutline(pen, '#8f5c14', 1);
      fillRoundRect(pen, '#fff8e6', -38, -49, 76, 15, 7.5);
      strokeOutline(pen, horizontalGradient(pen, -38, 38, ...GOLD_STOPS), 2);
      drawText(pen, name, 0, -41, 10.5, shadeColor(main, -0.45), 68);
      drawBezel(pen, CHROME_STOPS, -39, -32, 78, 45);
      tracePath(pen, [
        [-45, 18],
        [45, 18],
        [47, 31],
        [-47, 31]
      ]);
      pen.fillStyle = verticalGradient(pen, 18, 31, '#f5f8fa', '#aab6c0', '#7e8a95');
      pen.fill();
      for (const [x, buttonColor] of [
        [-24, '#ffcf3f'],
        [0, '#ff4a3a'],
        [24, '#36c08e']
      ]) {
        pen.fillStyle = shadeColor(buttonColor, -0.45);
        pen.beginPath();
        pen.ellipse(x, 25.4, 8.4, 4, 0, 0, 7);
        pen.fill();
        pen.fillStyle = verticalGradient(pen, 19, 28, shadeColor(buttonColor, 0.45), buttonColor);
        pen.beginPath();
        pen.ellipse(x, 23.6, 8, 3.7, 0, 0, 7);
        pen.fill();
      }
      fillRoundRect(
        pen,
        verticalGradient(pen, 36, 58, shadeColor(main, -0.5), shadeColor(main, -0.3)),
        -35,
        36,
        70,
        22,
        5
      );
      strokeOutline(pen, horizontalGradient(pen, -35, 35, ...GOLD_STOPS), 1.8);
      drawText(
        pen,
        '7 7 7',
        0,
        47.8,
        19,
        verticalGradient(pen, 38, 57, '#fff3c0', '#ffbe32'),
        60,
        '700 {}px Fredoka,sans-serif'
      );
      drawTray(pen, CHROME_STOPS, 62);
    }
  },
  'slot-salon': {
    name: T('Antigua de salón'),
    main: '#7a4322',
    win: [-31, -24, 62, 34],
    lever: ['#1e1a1a', 47, 6, 40, GOLD_STOPS],
    paper: ['#a88e60', '#fdf1d2', '#fdf1d2', '#a88e60'],
    body(pen, main, name) {
      drawBaseShadow(pen);
      drawWood(pen, shadeColor(main, -0.3), -47, 66, 94, 10, [2, 2, 3, 3]);
      drawWood(pen, main, -43, -44, 86, 111, 3, true);
      pen.beginPath();
      pen.moveTo(-46, -42);
      pen.bezierCurveTo(-46, -60, -30, -54, -22, -64);
      pen.bezierCurveTo(-16, -72, -8, -76, 0, -76);
      pen.bezierCurveTo(8, -76, 16, -72, 22, -64);
      pen.bezierCurveTo(30, -54, 46, -60, 46, -42);
      pen.closePath();
      pen.fillStyle = verticalGradient(
        pen,
        -76,
        -42,
        shadeColor(main, 0.25),
        main,
        shadeColor(main, -0.3)
      );
      pen.fill();
      strokeOutline(pen, horizontalGradient(pen, -46, 46, ...GOLD_STOPS), 2);
      for (const side of [-1, 1]) {
        pen.beginPath();
        pen.arc(side * 35, -49, 4, 0, 7);
        strokeOutline(pen, '#e3aa35', 1.6);
        pen.beginPath();
        pen.moveTo(side * 30, -48);
        pen.quadraticCurveTo(side * 18, -46, side * 14, -56);
        strokeOutline(pen, '#e3aa35', 1.6);
      }
      pen.fillStyle = radialGradient(pen, 0, -65, 6.5, '#fff3c0', '#e3aa35', '#8f5c14');
      fillDot(pen, 0, -65, 6.5);
      starPath(pen, 0, -65, 4.4);
      pen.fillStyle = '#8f1d1d';
      pen.fill();
      fillRoundRect(pen, horizontalGradient(pen, -36, 36, ...GOLD_STOPS), -36, -47, 72, 15, 3);
      fillRoundRect(pen, '#2a160b', -34, -45, 68, 11, 2);
      drawText(pen, name, 0, -39, 9.5, '#ffdf8a', 62, '700 {}px Georgia,serif');
      drawBezel(pen, GOLD_STOPS, -36, -29, 72, 44, 5);
      drawScrews(pen, [-33.9, -27], [33.9, -27], [-33.9, 13], [33.9, 13]);
      fillRoundRect(pen, horizontalGradient(pen, -33, 33, ...GOLD_STOPS), -33, 21, 66, 29, 4);
      fillRoundRect(pen, '#efe0b8', -30.5, 23.5, 61, 24, 2);
      [
        [3, '#8f1d1d'],
        [4, '#8f1d1d'],
        [2, '#8f1d1d']
      ].forEach(([symbol], i) => {
        pen.save();
        pen.translate(-19 + i * 19, 35.5);
        drawSymbol(pen, symbol, 17);
        pen.restore();
      });
      fillRoundRect(
        pen,
        horizontalGradient(pen, -30, 30, ...GOLD_STOPS),
        -24,
        53,
        48,
        12,
        [3, 3, 8, 8]
      );
      fillRoundRect(pen, '#20110a', -20, 55, 40, 7, [2, 2, 5, 5]);
      for (const x of [-10, 1, 11]) {
        drawCoin(pen, x, 60, 4.6);
      }
      drawScrews(pen, [-39, -36], [39, -36], [-39, 61], [39, 61]);
    }
  },
  'slot-neon': {
    name: T('Neón'),
    main: '#ff2fb0',
    win: [-35, -29, 70, 38],
    paper: ['#0b0718', '#1c1236', '#1c1236', '#0b0718'],
    neon: true,
    lever: ['#25e6ff', 47, 2, 36, ['#2a2350', '#6b5cc0', '#2a2350']],
    body(pen, main, name) {
      drawBaseShadow(pen);
      tracePath(pen, [
        [-34, -76],
        [34, -76],
        [45, -62],
        [45, 76],
        [-45, 76],
        [-45, -62]
      ]);
      pen.fillStyle = horizontalGradient(
        pen,
        -45,
        45,
        ...trimHull('#0c0820', '#2a1f55', '#1a1238', '#0a0618')
      );
      pen.fill();
      const lamp = (color, lineWidth, draw) =>
        drawGlowing(pen, color, 7, () => {
          draw();
          pen.strokeStyle = color;
          pen.lineWidth = lineWidth;
          pen.lineJoin = pen.lineCap = 'round';
          pen.stroke();
        });
      const core = (lineWidth, draw) => {
        draw();
        pen.strokeStyle = '#ffffffd0';
        pen.lineWidth = lineWidth;
        pen.stroke();
      };
      for (const [color, drawPath] of [
        [
          main,
          () =>
            tracePath(pen, [
              [-32, -72],
              [32, -72],
              [41, -60],
              [41, 71],
              [-41, 71],
              [-41, -60]
            ])
        ],
        [
          '#25e6ff',
          () => {
            pen.beginPath();
            pen.roundRect(-38.5, -32.5, 77, 45, 5);
          }
        ],
        [
          '#ffe14a',
          () => {
            pen.beginPath();
            pen.moveTo(-26, 57);
            pen.lineTo(26, 57);
          }
        ]
      ]) {
        lamp(color, 2.4, drawPath);
        core(0.8, drawPath);
      }
      drawGlowing(pen, main, 8, () => drawText(pen, name, 0, -52, 15, '#ffe3f6', 66));
      fillRoundRect(pen, '#0b0718', -36, -30, 72, 40, 4);
      for (const [x, color] of [
        [-20, '#25e6ff'],
        [0, main],
        [20, '#ffe14a']
      ]) {
        drawGlowing(pen, color, 6, () => {
          pen.fillStyle = color;
          pen.beginPath();
          pen.roundRect(x - 7.5, 22, 15, 7, 3.5);
          pen.fill();
        });
      }
      const bolt = () =>
        tracePath(pen, [
          [5, 35],
          [-7, 47],
          [-1, 47],
          [-5, 55],
          [8, 43],
          [1.5, 43]
        ]);
      drawGlowing(pen, '#ffe14a', 6, () => {
        bolt();
        pen.fillStyle = '#fff3a8';
        pen.fill();
      });
      fillRoundRect(pen, '#05030c', -26, 60, 52, 8, 4);
    }
  },
  'slot-video': {
    name: T('Casino moderno'),
    main: '#1f6bff',
    win: [-37, -28, 74, 40],
    bulbs: Array.from({ length: 14 }, (_, i) => [
      i % 2 ? 43.5 : -43.5,
      -66 + Math.floor(i / 2) * 14.5
    ]),
    lamp: '#8fe3ff',
    body(pen, main, name) {
      drawBaseShadow(pen);
      fillRoundRect(
        pen,
        horizontalGradient(
          pen,
          -47,
          47,
          ...trimHull('#08090d', '#3a404c', '#171a21', '#2b303a', '#08090d')
        ),
        -47,
        -77,
        94,
        96,
        [14, 14, 4, 4]
      );
      fillRoundRect(
        pen,
        horizontalGradient(pen, -40, 40, ...trimHull('#08090d', '#2b303a', '#14171d', '#08090d')),
        -40,
        19,
        80,
        57,
        [0, 0, 5, 5]
      );
      pen.save();
      pen.beginPath();
      pen.roundRect(-39, -72, 78, 40, [10, 10, 3, 3]);
      pen.fillStyle = verticalGradient(
        pen,
        -72,
        -32,
        shadeColor(main, 0.35),
        main,
        shadeColor(main, -0.6)
      );
      pen.fill();
      pen.clip();
      pen.globalAlpha = 0.3;
      for (let i = 0; i < 9; i++) {
        tracePath(pen, [
          [0, -28],
          [-70 + i * 17, -90],
          [-62 + i * 17, -90]
        ]);
        pen.fillStyle = '#fff';
        pen.fill();
      }
      pen.restore();
      drawText(pen, name, 0.8, -50, 17, '#0007', 70);
      drawText(pen, name, 0, -51, 17, verticalGradient(pen, -60, -42, '#fff', '#ffe08a'), 70);
      fillRoundRect(pen, '#05070b', -39, -30, 78, 44, 3);
      tracePath(pen, [
        [-44, 19],
        [44, 19],
        [50, 33],
        [-50, 33]
      ]);
      pen.fillStyle = verticalGradient(pen, 19, 33, '#59616f', '#20242c');
      pen.fill();
      fillRoundRect(pen, '#0a0c10', -50, 33, 100, 4, 2);
      for (const x of [-36, -24, -12]) {
        fillRoundRect(
          pen,
          verticalGradient(pen, 23, 29, '#fff', '#b8c6da'),
          x - 4.5,
          23,
          9,
          5.5,
          2
        );
      }
      pen.fillStyle = '#0a0c10';
      pen.beginPath();
      pen.ellipse(24, 26.5, 14, 5.6, 0, 0, 7);
      pen.fill();
      pen.fillStyle = verticalGradient(pen, 20, 30, '#9dffc6', '#12b562');
      pen.beginPath();
      pen.ellipse(24, 25, 12.5, 4.7, 0, 0, 7);
      pen.fill();
      fillRoundRect(
        pen,
        verticalGradient(pen, 42, 66, shadeColor(main, -0.1), shadeColor(main, -0.65)),
        -31,
        42,
        62,
        24,
        5
      );
      pen.save();
      pen.translate(0, 54);
      drawSymbol(pen, 2, 21);
      pen.restore();
      fillRoundRect(pen, main, -34, 71, 68, 1.8, 1);
    }
  },
  'slot-cute': {
    name: T('Gatito pastel'),
    main: '#ffa3c4',
    win: [-33.5, -22.5, 67, 34],
    lever: ['#ff8fba', 47, 4, 36, ['#e8c4d3', '#ffffff', '#dcb3c5']],
    paper: ['#f0dbe4', '#ffffff', '#ffffff', '#f0dbe4'],
    shade: '#8a4a6780',
    body(pen, main, name) {
      // White. The chosen colour is for the details
      const white = trimColors || '#fffdfd';
      const soft = trimColors ? shadeColor(trimColors, -0.08) : '#f3e3ea';
      const deep = shadeColor(main, -0.12);
      const heart = (x, y, scale) => {
        pen.save();
        pen.translate(x, y);
        pen.scale(scale, scale);
        pen.beginPath();
        pen.moveTo(0, 9);
        pen.bezierCurveTo(-16, -2, -9, -12, 0, -4);
        pen.bezierCurveTo(9, -12, 16, -2, 0, 9);
        pen.restore();
      };
      drawBaseShadow(pen);
      for (const side of [-1, 1]) {
        pen.beginPath();
        pen.moveTo(side * 42, -42);
        pen.quadraticCurveTo(side * 44, -74, side * 35, -76.5);
        pen.quadraticCurveTo(side * 27, -76, side * 10, -60);
        pen.closePath();
        pen.fillStyle = white;
        pen.fill();
        strokeOutline(pen, shadeColor(main, 0.25), 1.2);
        pen.beginPath();
        pen.moveTo(side * 37, -54);
        pen.quadraticCurveTo(side * 38, -69, side * 34, -70.5);
        pen.quadraticCurveTo(side * 29, -69.5, side * 21, -60);
        pen.closePath();
        pen.fillStyle = main;
        pen.fill();
      }
      pen.beginPath();
      pen.roundRect(-44, -62, 88, 138, [28, 28, 15, 15]);
      pen.fillStyle = horizontalGradient(
        pen,
        -44,
        44,
        soft,
        white,
        white,
        white,
        trimColors ? shadeColor(trimColors, -0.12) : '#eedbe4'
      );
      pen.fill();
      strokeOutline(pen, shadeColor(main, 0.25), 1.2);
      fillRoundRect(pen, main, -33, -57, 66, 14, 7);
      drawText(pen, name, 0, -49.5, 10.5, '#fff', 58);
      for (const side of [-1, 1]) {
        pen.fillStyle = '#4b3340';
        pen.beginPath();
        pen.ellipse(side * 16, -34, 2.9, 3.7, 0, 0, 7);
        pen.fill();
        pen.fillStyle = '#fff';
        fillDot(pen, side * 16 + 1, -35.4, 1.1);
        pen.fillStyle = shadeColor(main, 0.3);
        pen.beginPath();
        pen.ellipse(side * 26, -30.5, 4.6, 2.5, 0, 0, 7);
        pen.fill();
        pen.lineCap = 'round';
        for (const y of [-34.5, -31.5]) {
          pen.beginPath();
          pen.moveTo(side * 34, y);
          pen.lineTo(side * 41, y - 1 + (y + 34.5) * 0.8);
          strokeOutline(pen, '#d9bfca', 1);
        }
      }
      pen.fillStyle = main;
      pen.beginPath();
      pen.ellipse(0, -34, 2.2, 1.6, 0, 0, 7);
      pen.fill();
      pen.beginPath();
      pen.arc(-2.7, -32, 2.7, 0, Math.PI);
      strokeOutline(pen, '#4b3340', 1.2);
      pen.beginPath();
      pen.arc(2.7, -32, 2.7, 0, Math.PI);
      strokeOutline(pen, '#4b3340', 1.2);
      pen.lineCap = 'butt';
      fillRoundRect(pen, main, -38, -27, 76, 43, 10);
      fillRoundRect(pen, shadeColor(main, 0.72), -35, -24, 70, 37, 7);
      for (const x of [-23, 23]) {
        pen.fillStyle = deep;
        fillDot(pen, x, 31.5, 6.5);
        pen.fillStyle = shadeColor(main, 0.42);
        fillDot(pen, x, 30, 6.5);
        heart(x, 30, 0.36);
        pen.fillStyle = '#fff';
        pen.fill();
      }
      heart(0, 33, 1.05);
      pen.fillStyle = shadeColor(main, -0.28);
      pen.fill();
      heart(0, 31, 1.05);
      pen.fillStyle = main;
      pen.fill();
      pen.fillStyle = '#ffffffb0';
      pen.beginPath();
      pen.ellipse(-5, 27.5, 2.6, 1.6, -0.6, 0, 7);
      pen.fill();
      fillRoundRect(pen, main, -27, 49, 54, 18, 9);
      fillRoundRect(pen, '#8a4a67', -22, 53, 44, 10.5, 5.2);
      for (const x of [-12, 0, 12]) {
        drawCoin(pen, x, 60, 5);
      }
    }
  }
};

// Colour chosen for the metal while a machine is being drawn, if any.
let trimColors = null;

/** Shades of the metal of a machine, in the chosen colour if there is one. */
export function trimHull(...light) {
  return trimColors ? recolorTrim(light, trimColors) : light;
}

/** Changes the colour of a list of shades without losing their lights and shadows. */
export function recolorTrim(colors, color) {
  const mid = [...colors].sort((first, second) => luminance(first) - luminance(second))[
    colors.length >> 1
  ];
  return colors.map(tone => recolor(color, mid, tone));
}

/** Draws something with the metal shades changed for a moment, and then restores them. */
export function withTrim(color, paintShape) {
  if (!color) {
    return paintShape();
  }
  const chrome = [...CHROME_STOPS];
  const gold = [...GOLD_STOPS];
  trimColors = color;
  CHROME_STOPS.splice(0, 5, ...recolorTrim(chrome, color));
  GOLD_STOPS.splice(0, 5, ...recolorTrim(gold, color));
  try {
    return paintShape();
  } finally {
    trimColors = null;
    CHROME_STOPS.splice(0, 5, ...chrome);
    GOLD_STOPS.splice(0, 5, ...gold);
  }
}

/** Is it a gacha with the shape of a slot machine? */
export function isSlotMachine(item) {
  return item.skin in SLOT_MODELS;
}

/** Symbol of a reel, already drawn and stored. */
function symbolArt(symbol, size, neon) {
  return cachedDrawing(`y${symbol}${neon ? 'n' : ''}`, size, 130, 130, pen =>
    drawSymbol(pen, symbol, 100, neon)
  );
}

const NEON_COLORS = ['#ff4d6d', '#ffd84a', '#b57bff', '#ff9b2f', '#25e6ff'];

/** Symbols: cherries, bell, diamond, seven and star. */
export function drawSymbol(pen, symbol, size, neon) {
  pen.save();
  pen.scale(size / 100, size / 100);
  pen.lineJoin = pen.lineCap = 'round';
  const shapes = [
    () => {
      pen.beginPath();
      pen.arc(-20, 21, 19, 0, 7);
      pen.moveTo(43, 15);
      pen.arc(24, 15, 19, 0, 7);
    },
    () => {
      pen.beginPath();
      pen.moveTo(-37, 24);
      pen.quadraticCurveTo(-24, 12, -23, -8);
      pen.bezierCurveTo(-22, -42, 22, -42, 23, -8);
      pen.quadraticCurveTo(24, 12, 37, 24);
      pen.closePath();
    },
    () =>
      tracePath(pen, [
        [-24, -31],
        [24, -31],
        [43, -8],
        [0, 41],
        [-43, -8]
      ]),
    () => {
      pen.beginPath();
      pen.moveTo(-31, -37);
      pen.lineTo(33, -37);
      pen.lineTo(33, -21);
      pen.quadraticCurveTo(8, 6, 6, 39);
      pen.lineTo(-17, 39);
      pen.quadraticCurveTo(-14, 8, 6, -16);
      pen.lineTo(-17, -16);
      pen.lineTo(-17, -8);
      pen.lineTo(-31, -8);
      pen.closePath();
    },
    () => starPath(pen, 0, 3, 45, 0.47)
  ];
  if (neon) {
    const draw = width => {
      pen.lineWidth = width;
      shapes[symbol]();
      pen.stroke();
      if (!symbol) {
        pen.beginPath();
        pen.moveTo(-18, 2);
        pen.quadraticCurveTo(-10, -24, 12, -36);
        pen.quadraticCurveTo(16, -20, 23, -4);
        pen.stroke();
      }
      if (symbol === 1) {
        pen.beginPath();
        pen.arc(0, 29, 6, 0, Math.PI);
        pen.stroke();
      }
    };
    drawGlowing(pen, NEON_COLORS[symbol], 12, () => {
      pen.strokeStyle = NEON_COLORS[symbol];
      draw(8);
    });
    pen.strokeStyle = '#fff';
    draw(2.5);
    pen.restore();
    return;
  }
  const tone = [
    ['#ff6b7a', '#d8142f', '#7d0a1c'],
    ['#fff0a8', '#ffb81f', '#8f5406'],
    ['#c9f3ff', '#2fa4f5', '#0c4f8f'],
    ['#ff7a6a', '#dd1420', '#7a0710'],
    ['#fff3a6', '#ffa91f', '#94500a']
  ][symbol];
  if (symbol === 0) {
    pen.beginPath();
    pen.moveTo(-18, 4);
    pen.quadraticCurveTo(-10, -24, 12, -36);
    pen.quadraticCurveTo(16, -20, 23, -2);
    strokeOutline(pen, '#2f6b34', 5.5);
    pen.beginPath();
    pen.moveTo(12, -36);
    pen.quadraticCurveTo(28, -50, 44, -34);
    pen.quadraticCurveTo(28, -22, 12, -36);
    pen.fillStyle = '#46a34c';
    pen.fill();
  }
  if (symbol === 1) {
    pen.fillStyle = '#8f5406';
    fillDot(pen, 0, 29, 9);
    fillDot(pen, 0, -36, 6);
  }
  shapes[symbol]();
  strokeOutline(pen, tone[2], 7);
  pen.fillStyle = verticalGradient(pen, -40, 40, tone[0], tone[1]);
  pen.fill();
  pen.save();
  shapes[symbol]();
  pen.clip();
  if (symbol === 2) {
    tracePath(pen, [
      [-24, -31],
      [24, -31],
      [14, -8],
      [-14, -8]
    ]);
    pen.fillStyle = '#ffffffb0';
    pen.fill();
    tracePath(pen, [
      [-14, -8],
      [14, -8],
      [0, 41]
    ]);
    pen.fillStyle = '#ffffff4a';
    pen.fill();
    tracePath(pen, [
      [14, -8],
      [43, -8],
      [0, 41]
    ]);
    pen.fillStyle = '#06357a55';
    pen.fill();
  } else if (symbol === 0) {
    pen.fillStyle = '#ffffffd0';
    for (const [x, y] of [
      [-27, 14],
      [17, 8]
    ]) {
      pen.beginPath();
      pen.ellipse(x, y, 6, 4, -0.7, 0, 7);
      pen.fill();
    }
  } else if (symbol === 4) {
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 0.4 - Math.PI / 2;
      const half = angle + Math.PI / 5;
      tracePath(pen, [
        [0, 3],
        [Math.cos(angle) * 45, 3 + Math.sin(angle) * 45],
        [Math.cos(half) * 21, 3 + Math.sin(half) * 21]
      ]);
      pen.fillStyle = '#a14e0040';
      pen.fill();
    }
  } else {
    pen.fillStyle = '#ffffff70';
    pen.beginPath();
    if (symbol === 1) {
      pen.ellipse(-11, -8, 4.5, 17, 0.16, 0, 7);
    } else {
      pen.rect(-27, -33, 56, 5);
    }
    pen.fill();
  }
  pen.restore();
  pen.restore();
}

/** Draws what appears on a reel: an icon or a name. */
function drawReelFace(entry, size) {
  return entry.ref
    ? drawIcon(ctx, entry.ref, size)
    : drawPrizeFace({ name: entry.name, color: '#ff7a59' }, size);
}

/** Draws an image centred on the origin. */
export function placeSymbol(image, w, h) {
  return ctx.drawImage(image, -w / 2, -h / 2, w, h);
}

/** Draws a slot machine and its reels. */
export function drawSlot(item) {
  const unit = item.size;
  const scale = unit / 100;
  const model = SLOT_MODELS[item.skin];
  const own = item.dyes || {};
  const reelShades = own.reel && [
    shadeColor(own.reel, -0.35),
    own.reel,
    own.reel,
    shadeColor(own.reel, -0.35)
  ];
  const main = item.tint || model.main;
  const now = performance.now();
  const spin = item.spin;
  ctx.save();
  ctx.scale(scale, scale);
  if (model.lever) {
    // Lever: it goes down and comes back
    const [defaultBall, x, y, len, defaultMetal] = model.lever;
    const ball = own.lever || defaultBall;
    const metal =
      defaultMetal === GOLD_STOPS || !defaultMetal
        ? defaultMetal || CHROME_STOPS
        : trimHull(...defaultMetal);
    const pull = spin ? Math.max(0, 1 - Math.abs(now - spin.t0 - 190) / 190) : 0;
    const top = y - len * Math.cos(pull * 2.2);
    const leverX = x + 5.5;
    fillRoundRect(ctx, horizontalGradient(ctx, x - 6, x + 8, ...metal), x - 6, y - 6, 13, 12, 4);
    ctx.strokeStyle = shadeColor(metal[0], -0.3);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leverX, y);
    ctx.lineTo(leverX, top);
    ctx.stroke();
    ctx.strokeStyle = metal[1];
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = radialGradient(ctx, leverX, top, 6.6, '#fff', ball, shadeColor(ball, -0.5));
    fillDot(ctx, leverX, top, 6.6);
  }
  placeSymbol(
    cachedDrawing(`m${item.skin}${main}${own.trim || ''}${item.name}`, unit, 124, 170, pen =>
      model.body(pen, main, item.name)
    ),
    124,
    170
  );
  const [x, y, width, height] = model.win;
  const gap = 1.8;
  const reelWidth = (width - gap * 2) / 3;
  const step = height * 0.64;
  const list = gachaPool(item);
  const reel =
    item.reel?.every(strip =>
      strip
        .slice(0, 3)
        .every(entry =>
          list.some(
            candidate => candidate === entry || (candidate.ref && candidate.ref === entry.ref)
          )
        )
    ) || spin
      ? item.reel
      : null;
  const winZoom = spin
    ? Math.max(0, Math.sin(((now - spin.t0 - 1720) / 430) * Math.PI)) *
      (now - spin.t0 > 1720 ? 0.14 : 0)
    : 0;
  const [p0, p1, p2, p3] = reelShades ||
    model.paper || ['#9d9aa6', '#ffffff', '#ffffff', '#9d9aa6'];
  for (let i = 0; i < 3; i++) {
    const reelX = x + i * (reelWidth + gap);
    const remaining = spin ? Math.max(0, spin.t0 + 900 + i * 380 - now) / 1000 : 0;
    const position = remaining * remaining * 9;
    const index = Math.floor(position);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(reelX, y, reelWidth, height, 2.5);
    ctx.clip();
    ctx.fillStyle = verticalGradient(ctx, y, y + height, p0, p1, p2, p3);
    ctx.fillRect(reelX, y, reelWidth, height);
    ctx.translate(reelX + reelWidth / 2, y + height / 2);
    for (const row of [-1, 0, 1, 2]) {
      const offset = (position - index - row) * step;
      const flat = Math.max(0.25, Math.cos((offset / height) * 1.7));
      const size = Math.min(reelWidth * 0.92, step);
      ctx.save();
      ctx.translate(0, offset * (0.86 + 0.14 * flat));
      ctx.scale(1, flat);
      const shown = reel
        ? reel[i][(index + row + 1) % 32]
        : list.length
          ? list[(i + row + 1 + list.length) % list.length]
          : null;
      const drawSize = size * (shown ? 0.9 : 1.3) * (row === 0 && !index ? 1 + winZoom : 1);
      if (shown) {
        drawReelFace(shown, drawSize);
      } else {
        ctx.drawImage(
          symbolArt((i + row + 3) % 5, size * scale, model.neon),
          -drawSize / 2,
          -drawSize / 2,
          drawSize,
          drawSize
        );
      }
      ctx.restore();
    }
    const darkShade = model.shade || '#000000aa';
    const clearShade = darkShade.slice(0, 7) + '00';
    ctx.fillStyle = verticalGradient(
      ctx,
      -height / 2,
      height / 2,
      [0, darkShade],
      [0.24, clearShade],
      [0.76, clearShade],
      [1, darkShade]
    );
    ctx.fillRect(-reelWidth / 2, -height / 2, reelWidth, height);
    ctx.restore();
  }
  ctx.fillStyle = model.neon ? '#ffe14a' : '#ff3b30';
  // Prize line
  for (const side of [-1, 1]) {
    const edgeX = side < 0 ? x : x + width;
    tracePath(ctx, [
      [edgeX, y + height / 2 - 3],
      [edgeX - side * 5, y + height / 2],
      [edgeX, y + height / 2 + 3]
    ]);
    ctx.fill();
  }
  // Shine of the glass
  tracePath(ctx, [
    [x, y],
    [x + width * 0.34, y],
    [x + width * 0.12, y + height],
    [x, y + height]
  ]);
  ctx.fillStyle = '#ffffff17';
  ctx.fill();
  model.bulbs?.forEach(([bulbX, bulbY], i) => {
    const on = spin ? (Math.floor(now / 110) + i) % 3 === 0 : i % 2;
    ctx.fillStyle = '#0005';
    fillDot(ctx, bulbX, bulbY, 2.5);
    ctx.fillStyle = on ? '#fff' : own.lamp || model.lamp || '#ffd977';
    fillDot(ctx, bulbX, bulbY, 1.9);
  });
  ctx.restore();
}
