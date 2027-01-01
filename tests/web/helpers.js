/**
 * What the modules of the page expect to find in a browser: the two libraries it loads as plain
 * scripts, the size of the window and a page where nothing is really drawn. Import this file
 * before any module that uses them.
 */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/** Runs one of the scripts in app/web, which leave their library in a global variable. */
function loadScript(name) {
  const file = new URL(`../../app/web/${name}`, import.meta.url);
  vm.runInThisContext(readFileSync(file, 'utf8'), { filename: name });
}

/** An element, or a canvas brush, that accepts anything and does nothing. */
function createFakeElement() {
  return {
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    getContext: createFakeElement,
    append() {},
    setAttribute() {},
    addEventListener() {}
  };
}

Object.assign(globalThis, {
  self: globalThis,
  innerWidth: 1000,
  innerHeight: 800,
  APP: { port: { postMessage() {} }, files: [] },
  requestAnimationFrame() {},
  matchMedia: () => ({ matches: false }),
  document: { getElementById: createFakeElement, createElement: createFakeElement }
});

loadScript('matter.min.js');
loadScript('formas.min.js');
