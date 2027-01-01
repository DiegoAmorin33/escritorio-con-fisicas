/**
 * Startup: the first thing that runs. It tells Windows (C#) that the page is ready, waits for the
 * 'inicio' message with the files and the wallpaper, and then loads the program (main.js).
 *
 * In an ordinary browser there is no Windows program to talk to. Only then, the online demo
 * (demo/demo-host.js) takes its place.
 */
import { loadLanguage } from './core/i18n.js';

const MAX_REPORTED_ERRORS = 5;
const windowsPort =
  window.chrome?.webview ?? (await import('./demo/demo-host.js')).createDemoHost();
let reportedErrors = 0;

function send(message) {
  windowsPort.postMessage(JSON.stringify(message));
}

/** Sends an error to Windows so that it is written to the log. */
function reportError(text) {
  if (reportedErrors < MAX_REPORTED_ERRORS) {
    reportedErrors++;
    send({ t: 'error', text: String(text).slice(0, 600) });
  }
}

addEventListener('error', event => {
  if (event.message && !/ResizeObserver/.test(event.message)) {
    const file = (event.filename || '').split('/').pop();
    reportError(`${event.message} (${file}:${event.lineno}:${event.colno})`);
  }
});

addEventListener('unhandledrejection', event => {
  reportError(event.reason?.message || event.reason);
});

/** Runs when the data from Windows arrives: first the language and then the program. */
async function start(message) {
  self.APP = { port: windowsPort, ...message };
  await loadLanguage(message.idioma);
  await import('./main.js');
}

windowsPort.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (self.APP) {
    self.APP.on?.(message); // already running: core/messages.js handles it
  } else if (message.t === 'inicio') {
    start(message);
  }
});

send({ t: 'ready' });
