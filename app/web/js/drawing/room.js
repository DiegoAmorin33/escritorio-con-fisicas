/**
 * The drawn room, used when the desktop wallpaper is not shown.
 */
import { state } from '../core/state.js';
import { FLOOR_Y, MID_DEPTH, SCREEN_H, SCREEN_W } from '../core/constants.js';
import { tracePath } from './strokes.js';

/** Marks the drawn table: its surface and what it covers. */
export function markRoomTable() {
  const { x: tableX, y: tableY, w: tableW } = state.tableTop;
  const top = [
    { x: tableX + tableW * 0.14, y: tableY },
    { x: tableX + tableW * 0.86, y: tableY },
    { x: tableX + tableW, y: tableY + state.tableTop.d },
    { x: tableX, y: tableY + state.tableTop.d }
  ];
  const frontY = tableY + state.tableTop.d;
  const makeLeg = (left, width, y, bottom) => [
    { x: tableX + tableW * left, y },
    { x: tableX + tableW * (left + width), y },
    { x: tableX + tableW * (left + width), y: bottom },
    { x: tableX + tableW * left, y: bottom }
  ];
  state.bases = [{ pts: top, z: MID_DEPTH }];
  state.covers = [
    {
      z: MID_DEPTH,
      polys: [
        top,
        makeLeg(0, 1, frontY - 1, frontY + 15),
        makeLeg(0.03, 0.94, frontY + 10, frontY + 30),
        makeLeg(0.03, 0.055, frontY, FLOOR_Y - 6),
        makeLeg(0.915, 0.055, frontY, FLOOR_Y - 6),
        makeLeg(0.17, 0.04, frontY, frontY + (FLOOR_Y - frontY) * 0.82),
        makeLeg(0.79, 0.04, frontY, frontY + (FLOOR_Y - frontY) * 0.82)
      ]
    }
  ];
}

/** Draws the room. */
export function paintRoom(pen, screen) {
  const wall = pen.createLinearGradient(0, 0, SCREEN_W, SCREEN_H);
  wall.addColorStop(0, screen ? '#35758b' : '#3f8aa3');
  wall.addColorStop(1, screen ? '#245468' : '#2a6279');
  pen.fillStyle = wall;
  pen.fillRect(0, 0, SCREEN_W, SCREEN_H);
  const windowX = screen ? SCREEN_W * 0.3 : SCREEN_W * 0.38;
  const windowY = SCREEN_H * 0.08;
  const windowW = screen ? SCREEN_W * 0.4 : SCREEN_W * 0.15;
  const windowH = SCREEN_H * 0.32; // Window
  const sky = pen.createLinearGradient(0, windowY, 0, windowY + windowH);
  sky.addColorStop(0, '#ffd9a0');
  sky.addColorStop(1, '#ff9d7a');
  pen.fillStyle = '#1f4d60';
  pen.fillRect(windowX - 6, windowY + 2, windowW + 22, windowH + 16);
  pen.fillStyle = '#f3e7d2';
  pen.fillRect(windowX - 10, windowY - 10, windowW + 20, windowH + 20);
  pen.fillStyle = sky;
  pen.fillRect(windowX, windowY, windowW, windowH);
  pen.save();
  pen.beginPath();
  pen.rect(windowX, windowY, windowW, windowH);
  pen.clip();
  pen.fillStyle = '#fff3d0';
  pen.beginPath();
  pen.arc(windowX + windowW * 0.66, windowY + windowH * 0.42, windowH * 0.13, 0, 7);
  pen.fill();
  pen.fillStyle = '#d9705f';
  pen.beginPath();
  pen.ellipse(
    windowX + windowW * 0.2,
    windowY + windowH * 1.05,
    windowW * 0.6,
    windowH * 0.36,
    0,
    0,
    7
  );
  pen.fill();
  pen.fillStyle = '#b4525a';
  pen.beginPath();
  pen.ellipse(
    windowX + windowW * 0.9,
    windowY + windowH * 1.1,
    windowW * 0.6,
    windowH * 0.32,
    0,
    0,
    7
  );
  pen.fill();
  pen.restore();
  pen.fillStyle = '#f3e7d2';
  pen.fillRect(windowX + windowW / 2 - 4, windowY, 8, windowH);
  pen.fillRect(windowX, windowY + windowH * 0.55, windowW, 8);
  pen.fillStyle = '#ffd9a01c';
  pen.beginPath();
  pen.moveTo(windowX, windowY + windowH);
  pen.lineTo(windowX + windowW, windowY + windowH);
  pen.lineTo(windowX + windowW - SCREEN_W * 0.12, FLOOR_Y);
  pen.lineTo(windowX - SCREEN_W * 0.22, FLOOR_Y);
  pen.fill();
  const floorTop = FLOOR_Y - SCREEN_H * 0.1; // Wooden floor
  pen.fillStyle = '#e9dcc4';
  pen.fillRect(0, floorTop - 16, SCREEN_W, 16);
  pen.fillStyle = '#c9b896';
  pen.fillRect(0, floorTop - 4, SCREEN_W, 4);
  const floorGradient = pen.createLinearGradient(0, floorTop, 0, FLOOR_Y);
  floorGradient.addColorStop(0, '#94573a');
  floorGradient.addColorStop(1, '#b36c45');
  pen.fillStyle = floorGradient;
  pen.fillRect(0, floorTop, SCREEN_W, FLOOR_Y - floorTop);
  pen.strokeStyle = '#7b4329';
  pen.lineWidth = 1.5;
  pen.beginPath();
  for (let i = -8; i <= 18; i++) {
    pen.moveTo(SCREEN_W / 2 + (i - 5) * SCREEN_W * 0.09, floorTop);
    pen.lineTo(SCREEN_W / 2 + (i - 5) * SCREEN_W * 0.15, FLOOR_Y);
  }
  pen.stroke();
  if (screen) {
    return;
  }
  const table = state.tableTop;
  const frontY = table.y + table.d; // Table in perspective
  pen.fillStyle = '#5a2f1c66';
  pen.beginPath();
  pen.ellipse(table.x + table.w / 2, FLOOR_Y - 14, table.w * 0.56, 13, 0, 0, 7);
  pen.fill();
  pen.fillStyle = '#7d4526';
  for (const [legX, legLength] of [
    [0.17, 0.82],
    [0.79, 0.82]
  ]) {
    pen.fillRect(table.x + table.w * legX, frontY, table.w * 0.04, (FLOOR_Y - frontY) * legLength);
  }
  pen.fillStyle = '#a4602f';
  pen.fillRect(table.x + table.w * 0.03, frontY, table.w * 0.055, FLOOR_Y - frontY - 6);
  pen.fillRect(table.x + table.w * 0.915, frontY, table.w * 0.055, FLOOR_Y - frontY - 6);
  pen.fillStyle = '#8f5128';
  pen.fillRect(table.x + table.w * 0.03, frontY + 10, table.w * 0.94, 20);
  pen.fillStyle = '#d28a4b';
  tracePath(pen, [
    [table.x + table.w * 0.14, table.y],
    [table.x + table.w * 0.86, table.y],
    [table.x + table.w, frontY],
    [table.x, frontY]
  ]);
  pen.fill();
  pen.strokeStyle = '#b87338';
  pen.beginPath();
  for (const along of [0.3, 0.62]) {
    const inset = 0.14 * (1 - along);
    pen.moveTo(table.x + table.w * inset, table.y + table.d * along);
    pen.lineTo(table.x + table.w * (1 - inset), table.y + table.d * along);
  }
  pen.stroke();
  pen.fillStyle = '#eab37a';
  pen.fillRect(table.x, frontY, table.w, 4);
  pen.fillStyle = '#b06a34';
  pen.fillRect(table.x, frontY + 4, table.w, 11);
}
