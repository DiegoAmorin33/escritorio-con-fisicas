/**
 * A small pretend Windows, so that the same page also works in an ordinary browser as a demo. It
 * offers the port that WebView2 would give (addEventListener and postMessage) and answers the same
 * messages as the C# program. Only boot.js loads it, and only when the real port is missing.
 */
import { loadDictionary, T } from '../core/i18n.js';
import { createDisk, DESKTOP_PATH, displayName } from './disk.js';
import { sampleDesktop, zipContents } from './sample-files.js';
import { iconUrl, wallpaperUrl } from './sample-icons.js';
import { loadDemoStyles, showDemoBar, showFirstHint } from './demo-notices.js';
import {
  addBackup,
  ensureStorage,
  hasSavedDesktop,
  isBackupDue,
  readBackups,
  readValue,
  writeValue
} from './demo-storage.js';

const LANGUAGES = ['es', 'en', 'pt', 'fr', 'de', 'it'];

// The first time, the files fall in groups and pile up.
const FILES_PER_WAVE = 4;
const WAVE_MS = 380;

const MOST_SEARCH_RESULTS = 40;
const UNZIP_STEPS = 12;
const UNZIP_STEP_MS = 110;

// Fonts that many computers have. Only the ones found on this one are offered.
const COMMON_FONTS = [
  'Arial',
  'Comic Sans MS',
  'Courier New',
  'Georgia',
  'Impact',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana'
];

const listeners = [];
let disk;
let filesShown = Infinity;
let lastSentFiles = '';
let linkedFolders = [];

// Folders that the page has opened: it wants to know when they change.
const openedFolders = new Set();

// Moves done since the page loaded, to be able to undo them: [{from, to}].
const movesDone = [];

const beingExtracted = new Set();

const tossedFiles = new Set();

/** Sends the page a message, as Windows would: as text and a moment later. */
function reply(message, delay = 0) {
  const data = JSON.stringify(message);
  setTimeout(() => listeners.forEach(listener => listener({ data })), delay);
}

/** Shows a short notice on the page. */
function notify(text) {
  reply({ t: 'toast', text });
}

/** Answers what only the real program can do. */
function notifyWindowsOnly() {
  notify(T('Esto solo funciona en el programa para Windows'));
}

/** The chosen language or, if it is automatic, the first one of the browser that is translated. */
function currentLanguage() {
  const chosen = readValue('language');
  const preferred = navigator.languages.map(code => code.slice(0, 2).toLowerCase());
  return [chosen, ...preferred].find(code => LANGUAGES.includes(code)) || 'en';
}

/** Recovers the disk of the last visit, or creates the sample one. */
function openDisk() {
  const saved = readValue('disk');
  const isValid = Array.isArray(saved?.desktop) && Array.isArray(saved.recycled);
  return createDisk(isValid ? saved : { desktop: sampleDesktop() });
}

/** Describes a file for the list of the desktop. */
function describeFile([path, node], isLinked) {
  return {
    file: path,
    name: displayName(node),
    icon: iconUrl(node.icon),
    dir: !!node.children,
    own: false,
    ...(isLinked && { enlace: true })
  };
}

/** The files on the desktop and the linked folders that are not really on it. */
function desktopFiles() {
  const files = disk.list(DESKTOP_PATH).slice(0, filesShown);
  const linked = linkedFolders
    .filter(path => disk.find(path)?.children && !files.some(([file]) => file === path))
    .map(path => [path, disk.find(path)]);
  return [
    ...files.map(entry => describeFile(entry)),
    ...linked.map(entry => describeFile(entry, true))
  ];
}

/** Sends the files on the desktop, only if something changed. */
function sendFiles() {
  const files = desktopFiles();
  const text = JSON.stringify(files);
  if (text !== lastSentFiles) {
    lastSentFiles = text;
    reply({ t: 'files', files });
  }
}

/** Saves the disk and tells the page about the changes, as Windows does by watching folders. */
function onDiskChanged(...folders) {
  writeValue('disk', disk);
  sendFiles();
  for (const folder of folders) {
    if (openedFolders.has(folder)) {
      reply({ t: 'cambio', dir: folder }, 200);
    }
  }
}

/** Sends everything that the page needs to start. */
async function sendStart() {
  const language = currentLanguage();
  await Promise.all([loadDemoStyles(), loadDictionary(language)]);
  disk = openDisk();
  if (!hasSavedDesktop()) {
    filesShown = FILES_PER_WAVE;
  }
  const files = desktopFiles();
  lastSentFiles = JSON.stringify(files);
  reply({
    t: 'inicio',
    files,
    wall: wallpaperUrl(),
    back: '#26465c',
    area: { x: 0, y: 0, w: 1, h: 1 },
    vivo: false,
    copiar: isBackupDue(),
    idioma: language,
    elegido: readValue('language') || 'auto'
  });
}

/** Throws the icons that have just appeared towards the middle, so that they do not fall in a column. */
function tossNewIcons() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
    return;
  }
  for (const { file, body } of self.__demo.items()) {
    if (!tossedFiles.has(file)) {
      tossedFiles.add(file);
      Matter.Body.setVelocity(body, {
        x: (0.1 + Math.random() * 0.9) * Math.min(20, innerWidth / 90),
        y: -Math.random() * 5
      });
      Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.2);
    }
  }
}

/** The page is already showing the desktop: the rest of the files fall, and the notices appear. */
function onPageReady() {
  reply({
    t: 'tipos',
    lista: [
      { ext: '.txt', nombre: T('Nuevo documento de texto') },
      { ext: '.bmp', nombre: T('Nueva imagen') }
    ]
  });
  showDemoBar();
  if (filesShown === Infinity) {
    return;
  }
  showFirstHint();
  tossNewIcons();
  const timer = setInterval(() => {
    filesShown += FILES_PER_WAVE;
    if (filesShown >= disk.list(DESKTOP_PATH).length) {
      filesShown = Infinity;
      clearInterval(timer);
    }
    sendFiles();
    setTimeout(tossNewIcons, 20); // once the page has placed them
  }, WAVE_MS);
}

/** Icons of some files, by path. */
function iconsOf(entries) {
  return Object.fromEntries(entries.map(([path, node]) => [path, iconUrl(node.icon)]));
}

/** Sends what is inside a folder: first the names and then the icons. */
function sendFolder({ dir, max }) {
  const all = disk.list(dir);
  if (!all) {
    return reply({ t: 'perdida', dir });
  }
  if (max > 2) {
    openedFolders.add(dir);
  }
  const entries = all.slice(0, max);
  const files = entries.map(([path, node]) => ({
    file: path,
    name: displayName(node),
    dir: !!node.children
  }));
  reply({ t: 'dir', dir, max, total: all.length, files });
  reply({ t: 'iconos', dir, icons: iconsOf(entries) });
}

/** Moves a file to a folder, or to the desktop if there is none. */
function moveFile({ id, file, a: folder }) {
  const target = folder || DESKTOP_PATH;
  const { path, error } = disk.move(file, target);
  if (!error) {
    movesDone.push({ from: file, to: path });
  }
  reply({ t: 'movido', id, ok: !error, file: path, error });
  if (!error) {
    onDiskChanged(disk.parentOf(file), target);
  }
}

/** Undoes the last move. */
function undoMove() {
  const last = movesDone.pop();
  if (!last) {
    return reply({ t: 'deshecho', ok: false, error: T('no queda nada por deshacer') });
  }
  const { path, error } = disk.move(last.to, disk.parentOf(last.from));
  reply({ t: 'deshecho', ok: !error, file: path, old: last.to, error });
  onDiskChanged(disk.parentOf(last.from), disk.parentOf(last.to));
}

/** Changes the name of a file. */
function renameFile({ file, name }) {
  const { path, error } = disk.rename(file, name);
  const newName = error ? null : displayName(disk.find(path));
  reply({ t: 'renombrado', ok: !error, old: file, file: path, name: newName, error });
  if (!error) {
    onDiskChanged(disk.parentOf(path));
  }
}

/** Creates an empty file or folder, on the desktop or inside a folder. */
function createFile({ dir, ext }) {
  const node = ext
    ? {
        name: ext === '.bmp' ? T('Nueva imagen') : T('Nuevo documento de texto'),
        icon: ext === '.bmp' ? 'image' : 'text',
        ext
      }
    : { name: T('Nueva carpeta'), icon: 'folder', ext: '', children: [] };
  const path = disk.add(dir || DESKTOP_PATH, node);
  reply({ t: 'creada', dir: path, en: dir, name: displayName(node) });
  onDiskChanged(dir || DESKTOP_PATH);
}

/** Pretends to extract a compressed file, with its progress. */
function extractFile({ file }) {
  const zip = disk.find(file);
  if (!zip || beingExtracted.has(file)) {
    return;
  }
  beingExtracted.add(file);
  for (let step = 1; step <= UNZIP_STEPS; step++) {
    reply({ t: 'avance', file, p: step / UNZIP_STEPS }, step * UNZIP_STEP_MS);
  }
  setTimeout(
    () => {
      const children = zipContents();
      const folder = { name: zip.name, key: zip.key, icon: 'folder', ext: '', children };
      const path = disk.add(DESKTOP_PATH, folder);
      beingExtracted.delete(file);
      reply({ t: 'descomprimido', file, ok: true, dir: path, n: children.length });
      onDiskChanged();
    },
    (UNZIP_STEPS + 1) * UNZIP_STEP_MS
  );
}

/** Finds files inside the folders by their name. */
function searchFiles({ id, q: query }) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const entries = disk.search(words).slice(0, MOST_SEARCH_RESULTS);
  const files = entries.map(([path, node]) => ({
    file: path,
    name: displayName(node),
    dir: !!node.children,
    en: displayName(disk.find(disk.parentOf(path)))
  }));
  reply({ t: 'buscado', id, files });
  reply({ t: 'buscado', id, icons: iconsOf(entries) });
}

/** Runs one of the Windows options of a file. The ones that need Windows only show a notice. */
async function runWindowsOption({ file, verbo: verb }) {
  if (verb === 'delete' && disk.recycle(file)) {
    notify(T('A la Papelera. Clic derecho en el cubo para recuperarlo'));
    onDiskChanged(disk.parentOf(file));
  } else if (verb === 'ruta' && file) {
    try {
      await navigator.clipboard.writeText(`"${file}"`);
      notify(T('Ruta copiada'));
    } catch {
      notifyWindowsOnly();
    }
  } else {
    notifyWindowsOnly();
  }
}

/** The recycle bin of the demo returns what was deleted. */
function openRecycleBin() {
  const count = disk.emptyRecycleBinToDesktop();
  notify(count ? T('Ha vuelto lo que había en la Papelera') : T('La Papelera está vacía'));
  onDiskChanged();
}

/** Opening a file only says what would happen, because there is nothing to open it with. */
function openFile({ file }) {
  const node = disk.find(file);
  if (node) {
    notify(T('En el programa de verdad se abriría “{0}”', displayName(node)));
  }
}

/** Sends the list of backups, with their dates in the current language. */
function sendBackupList(message) {
  const format = new Intl.DateTimeFormat(currentLanguage(), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
  const list = readBackups().map(({ id, isBeforeChange }) => ({
    id,
    texto: format.format(+id) + (isBeforeChange ? T(' (antes de un cambio)') : '')
  }));
  reply({ t: 'copias', lista: list, roto: 'roto' in message });
}

/** Sends the page one of its backups. */
function sendBackupContent({ id }) {
  const backup = readBackups().find(entry => entry.id === id);
  if (backup) {
    reply({ t: 'copia', d: backup.content });
  } else {
    notify(T('No se pudo leer esa copia'));
  }
}

/** Saves a text as a file, through the downloads of the browser. */
function downloadFile(name, content) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

/** Lets the user save a backup as a file. */
function exportBackup({ d: content }) {
  const date = new Date().toLocaleDateString('sv'); // 2026-01-31
  downloadFile(`${T('Mi escritorio')} ${date}.json`, content);
  notify(T('Copia guardada'));
}

/** Lets the user save a theme as a file. */
function exportTheme({ d: content }) {
  downloadFile(`${T('Mi tema')}.theme.json`, content);
  notify(T('Tema guardado. Tus imágenes de fondo y texturas van dentro'));
}

/** Lets the user choose a file, and passes its text to done(). */
function pickFile(done) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    if (input.files[0]) {
      done(await input.files[0].text());
    }
  };
  input.click();
}

/** Is that font on this computer? If not, the text comes out as wide as in the default one. */
function isFontInstalled(name, pen) {
  return ['monospace', 'serif'].some(fallback => {
    pen.font = `40px ${fallback}`;
    const width = pen.measureText('mWi1l').width;
    pen.font = `40px "${name}",${fallback}`;
    return pen.measureText('mWi1l').width !== width;
  });
}

/** Sends the fonts that were found on this computer. */
function sendFonts() {
  const pen = document.createElement('canvas').getContext('2d');
  reply({ t: 'letras', lista: COMMON_FONTS.filter(name => isFontInstalled(name, pen)) });
}

/** Remembers the language and asks the page to load again with it. */
function changeLanguage({ v: language }) {
  writeValue('language', language === 'auto' ? null : language);
  reply({ t: 'idioma' });
}

/** Remembers the subfolders that were put on the desktop. */
function setLinkedFolders({ dirs }) {
  linkedFolders = dirs;
  sendFiles();
}

const ignore = () => {};

const HANDLERS = {
  ready: sendStart,
  listo: onPageReady,
  idioma: changeLanguage,
  enlaces: setLinkedFolders,
  dir: sendFolder,
  hallar: ({ dir }) => reply({ t: 'hallada', ok: false, dir }),
  mover: moveFile,
  deshacer: undoMove,
  renombrar: renameFile,
  nueva: createFile,
  descomprimir: extractFile,
  buscar: searchFiles,
  open: openFile,
  windows: runWindowsOption,
  recycle: openRecycleBin,
  copia: ({ d: content, antes }) => addBackup(content, antes),
  copias: sendBackupList,
  volver: sendBackupContent,
  exportar: exportBackup,
  importar: () => pickFile(content => reply({ t: 'copia', d: content })),
  'exportar-tema': exportTheme,
  'importar-tema': () => pickFile(content => reply({ t: 'tema', d: content })),
  letras: sendFonts,
  // The browser already shows the errors, pauses hidden pages and has no Icon Changer
  error: ignore,
  quieta: ignore,
  elegido: ignore
};

/** Creates the port that replaces the one of WebView2. */
export function createDemoHost() {
  ensureStorage();
  return {
    addEventListener: (_, listener) => listeners.push(listener),
    postMessage: text => {
      const message = JSON.parse(text);
      (HANDLERS[message.t] || notifyWindowsOnly)(message);
    }
  };
}
