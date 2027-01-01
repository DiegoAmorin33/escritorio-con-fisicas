/**
 * Page elements: the canvas where everything is drawn and shortcuts to find things in the HTML.
 */

/** Shortcut to find a page element by its id. */
export function byId(id) {
  return document.getElementById(id);
}

export const stageEl = byId('stage');

// The canvas where the whole desktop is drawn.
export const canvas = byId('c');

// The canvas "brush": all the drawing functions use it.
export const ctx = canvas.getContext('2d');

export const menuEl = byId('menu');

export const veilEl = byId('veil');

export const askEl = byId('ask');

// Windows can ask for fewer animations: if so, changes are instant.
export const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;

/** Creates an HTML element with its properties and content. */
export function createElement(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
