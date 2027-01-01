/**
 * What only the browser demo shows: the bar with the link to the real program and the first hint.
 */
import { T } from '../core/i18n.js';
import { readValue, writeValue } from './demo-storage.js';

const DOWNLOAD_URL = 'https://github.com/DiegoAmorin33/escritorio-con-fisicas/releases';

const root = document.documentElement;

/** Adds the styles of the demo and waits for them, so that nothing is seen half made. */
export function loadDemoStyles() {
  return new Promise(resolve => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('demo.css', import.meta.url);
    link.onload = link.onerror = resolve;
    document.head.append(link);
    root.classList.add('demo');
  });
}

/** Shows the bar that says this is a demo, unless it was closed before. */
export function showDemoBar() {
  if (readValue('barClosed')) {
    return;
  }
  const bar = document.createElement('aside');
  const label = document.createElement('span');
  const link = document.createElement('a');
  const close = document.createElement('button');
  bar.id = 'demobar';
  label.textContent = T('Demo en el navegador');
  link.href = DOWNLOAD_URL;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = T('Descargar para Windows');
  close.textContent = '×';
  close.setAttribute('aria-label', T('Cerrar'));
  close.onclick = () => {
    writeValue('barClosed', true);
    bar.remove();
    root.classList.remove('demo-bar');
  };
  bar.append(label, link, close);
  document.body.append(bar);
  root.classList.add('demo-bar');
}

/** Shows how to start. It goes away the first time that something is touched. */
export function showFirstHint() {
  const hint = document.createElement('p');
  hint.id = 'demohint';
  hint.textContent = T('Agarra un icono y lánzalo');
  document.body.append(hint);
  root.classList.add('demo-hint');
  const hide = () => {
    hint.remove();
    root.classList.remove('demo-hint');
  };
  for (const eventName of ['pointerdown', 'keydown']) {
    addEventListener(eventName, hide, { capture: true, once: true });
  }
}
