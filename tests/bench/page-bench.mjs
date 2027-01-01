/**
 * Page-side benchmark: counts the animation frames that the desktop page requests while it is still,
 * moving and covered by another window, and times one physics step and one repaint.
 *
 * Usage: node tests/bench/page-bench.mjs [--icons 50] [--seconds 10]
 * It needs Playwright with Chromium, which is not a dependency of this project:
 *   npm install --global playwright && npx playwright install chromium
 *
 * The zeros do not depend on the machine: no frame is requested, however fast it is. While moving,
 * the limit is 60 per second. The times do depend on it, and they are not the figures of the program
 * on Windows: tools/measure.ps1 measures those.
 * Ends with code 1 if a frame is requested while nothing moves or while covered.
 */
import { execSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { cpus } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const WEB_FOLDER = fileURLToPath(new URL('../../app/web/', import.meta.url));
const ORIGIN = 'https://desktop.example';
const VIEWPORT = { width: 1920, height: 1032 };
const REST_TIMEOUT_MS = 60000;
const TIMED_FRAMES = 120;

const CONTENT_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2'
};

const { values: options } = parseArgs({
  options: {
    icons: { type: 'string', default: '50' },
    seconds: { type: 'string', default: '10' }
  }
});
const iconCount = Number(options.icons);
const seconds = Number(options.seconds);
if (!Number.isInteger(iconCount) || iconCount < 1 || !(seconds > 0)) {
  throw new Error('--icons and --seconds must be positive numbers');
}

/** Finds Playwright next to the project or among the global packages. */
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    const globalFolder = execSync('npm root --global').toString().trim();
    try {
      return require(join(globalFolder, 'playwright'));
    } catch {
      throw new Error('Playwright is missing: npm install --global playwright');
    }
  }
}

function toDataUrl(svg) {
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

function makeIcon(index) {
  const color = `hsl(${index * 47}, 70%, 55%)`;
  const shape =
    index % 2
      ? `<circle cx="64" cy="64" r="60" fill="${color}"/>`
      : `<path d="M20 8h60l28 28v84H20z" fill="${color}"/>`;
  return toDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">${shape}</svg>`
  );
}

const startMessage = {
  t: 'inicio',
  files: Array.from({ length: iconCount }, (_, index) => ({
    file: `C:\\Desktop\\${index}.lnk`,
    name: `Icon ${index}`,
    icon: makeIcon(index)
  })),
  wall: toDataUrl(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><rect width="1920" height="1080" fill="#246"/></svg>'
  ),
  back: '#224466',
  area: { x: 0, y: 0, w: 1, h: 1080 / VIEWPORT.height }
};

/** Runs in the page before its own code: plays the part of the Windows program and counts frames. */
function simulateHost(message) {
  const listeners = [];
  const bench = {
    frames: 0,
    drawCalls: 0,
    sent: [],
    send: data => listeners.forEach(listener => listener({ data: JSON.stringify(data) }))
  };
  self.bench = bench;
  self.chrome ||= {};
  self.chrome.webview = {
    addEventListener: (_, listener) => listeners.push(listener),
    postMessage(text) {
      const sent = JSON.parse(text);
      bench.sent.push(sent);
      if (sent.t === 'ready') {
        setTimeout(() => bench.send(message), 50);
      }
    }
  };

  const requestFrame = self.requestAnimationFrame;
  self.requestAnimationFrame = callback => {
    bench.frames++;
    return requestFrame.call(self, callback);
  };
  const { drawImage } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.drawImage = function (...args) {
    bench.drawCalls++;
    return drawImage.apply(this, args);
  };
}

async function serveFile(route) {
  const url = new URL(route.request().url());
  const path = normalize(join(WEB_FOLDER, url.pathname === '/' ? 'index.html' : url.pathname));
  if (url.origin !== ORIGIN || !path.startsWith(normalize(WEB_FOLDER + sep))) {
    return route.abort();
  }
  try {
    const body = await readFile(path);
    return await route.fulfill({
      body,
      contentType: CONTENT_TYPES[extname(path)] || 'application/octet-stream'
    });
  } catch {
    return route.fulfill({ status: 404, body: '' });
  }
}

/** Throws every icon in a repeatable direction. */
function throwIcons(round) {
  const { Body } = self.Matter;
  self.__demo.items().forEach((item, index) => {
    self.Matter.Sleeping.set(item.body, false);
    Body.setVelocity(item.body, {
      x: ((index * 7 + round * 5) % 21) - 10,
      y: -8 - ((index * 3 + round) % 10)
    });
  });
  return import('/js/physics/loop.js').then(loop => loop.wakeAll());
}

const allAsleep = () =>
  self.__demo.items().every(item => item.body.isSleeping || item.body.isStatic);

const positions = () =>
  JSON.stringify(self.__demo.items().map(({ body }) => [body.position, body.angle]));

/** Counts what the page does during the sample. `during` keeps running meanwhile, if given. */
async function sample(page, during) {
  const read = () =>
    page.evaluate(() => ({
      frames: self.bench.frames,
      drawCalls: self.bench.drawCalls,
      time: performance.now()
    }));
  const before = await read();
  const positionsBefore = await page.evaluate(positions);
  const end = Date.now() + seconds * 1000;
  for (let round = 0; Date.now() < end; round++) {
    await during?.(round);
    await page.waitForTimeout(Math.min(1000, Math.max(0, end - Date.now())));
  }
  const after = await read();
  const frames = after.frames - before.frames;
  return {
    frames,
    drawCalls: after.drawCalls - before.drawCalls,
    framesPerSecond: frames / ((after.time - before.time) / 1000),
    hasMoved: positionsBefore !== (await page.evaluate(positions))
  };
}

async function waitForRest(page) {
  await page.waitForFunction(allAsleep, null, { timeout: REST_TIMEOUT_MS });
  await page.waitForTimeout(3000); // Lets the last animations and the delayed save finish
}

/** Sends the message that Windows sends when other windows cover the desktop. */
async function setCoverage(page, level) {
  await page.evaluate(n => self.bench.send({ t: 'encima', n }), level);
  await page.waitForTimeout(500);
}

/**
 * Times one physics step and one repaint with every icon in motion, once per frame, as in the real
 * loop. The page's own loop is paused meanwhile. It only sees the JavaScript side: turning the
 * canvas into pixels happens afterwards, in the browser.
 */
async function timeWork(frameCount) {
  const { stepPhysics } = await import('/js/physics/loop.js');
  const { drawAll } = await import('/js/drawing/scene.js');
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const times = { stepPhysics: [], drawAll: [] };
  const time = (list, work) => {
    const start = performance.now();
    work();
    list.push(performance.now() - start);
  };
  for (let i = 0; i < frameCount; i++) {
    await nextFrame();
    time(times.stepPhysics, stepPhysics);
    time(times.drawAll, drawAll);
  }
  const summarize = list => ({
    average: list.reduce((sum, ms) => sum + ms, 0) / list.length,
    slowest: Math.max(...list)
  });
  return { stepPhysics: summarize(times.stepPhysics), drawAll: summarize(times.drawAll) };
}

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: 'en-US' });
  await context.addInitScript(simulateHost, startMessage);
  await context.route('**/*', serveFile);
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(ORIGIN + '/');
  await page.waitForFunction(n => self.__demo?.items().length === n, iconCount);

  const results = {};
  await waitForRest(page);
  results['Still'] = await sample(page);
  results['Moving (thrown every second)'] = await sample(page, round =>
    page.evaluate(throwIcons, round)
  );
  for (const [name, level] of [
    ['Partly covered, icons in mid-air', 1],
    ['Fully covered, icons in mid-air', 2]
  ]) {
    await page.evaluate(throwIcons, level);
    await page.waitForTimeout(150);
    await setCoverage(page, level);
    if (await page.evaluate(allAsleep)) {
      throw new Error('The icons were already at rest: the pause was not tested');
    }
    results[name] = await sample(page);
    await setCoverage(page, 0);
  }
  results['Uncovered again'] = await sample(page);

  await page.evaluate(throwIcons, 3);
  await setCoverage(page, 2);
  const times = await page.evaluate(timeWork, TIMED_FRAMES);

  console.log(`${iconCount} icons, ${seconds} s per scenario, Chromium ${browser.version()}\n`);
  console.log('| Scenario | Frames requested | Frames per second | Images drawn | Icons moved |');
  console.log('| --- | ---: | ---: | ---: | --- |');
  for (const [name, result] of Object.entries(results)) {
    console.log(
      `| ${name} | ${result.frames} | ${result.framesPerSecond.toFixed(1)} | ${result.drawCalls} | ${result.hasMoved ? 'yes' : 'no'} |`
    );
  }
  console.log(
    `\nTimes on this machine (${process.platform}, ${cpus().length} logical processors). Not the figures of the program on Windows.`
  );
  for (const [name, { average, slowest }] of Object.entries(times)) {
    console.log(`- ${name}: ${average.toFixed(2)} ms on average, ${slowest.toFixed(2)} ms at most`);
  }

  const shouldBeIdle = Object.entries(results).filter(([name]) => /^Still|covered,/.test(name));
  const busy = shouldBeIdle.filter(([, r]) => r.frames || r.drawCalls || r.hasMoved);
  if (busy.length || pageErrors.length) {
    console.error('\nFAILED:', ...busy.map(([name]) => name), ...pageErrors);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
