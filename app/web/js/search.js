/**
 * Search: finds icons by name, even inside a folder, and shows where they are.
 */
import { createEntry } from './files/folders.js';
import { setIcon } from './files/icons.js';
import { closeFolderView, openFolderView } from './files/folder-window.js';
import { state } from './core/state.js';
import { ICON_SIZE } from './core/constants.js';
import { byId, canvas, ctx, menuEl } from './core/page.js';
import { T } from './core/i18n.js';
import { openItem, sendToHost } from './core/host.js';
import { openBoxItem } from './boxes/boxes.js';
import { playOpenBurst, selectItem, setGroup, tilePositions } from './boxes/selection.js';
import { folderImage } from './drawing/boxes.js';
import { drawIcon } from './drawing/icons.js';
import { fillRoundRect } from './drawing/strokes.js';
import { requestPaint } from './physics/loop.js';
import { bin } from './physics/bin.js';
import { creating } from './shapes/editor.js';
import { closeMenu } from './menus/menu.js';
import { closeTierEditor, editingTier } from './tierlist/editor.js';
import { tiersOf } from './tierlist/tiers.js';
import { setFolded } from './tierlist/folding.js';

/** Text without accents or capitals, for comparing. */
function normalizeText(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export let searchResults = [];

let activeResult = 0;

let folderResults = [];

export let locatePing = null;

let lastQuery = '';

/** Searches by words. What starts with the text and what is on the desktop come first. */
function searchItems(query) {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  const matches = [];
  if (!words.length) {
    return matches;
  }
  const add = (item, where, box) => {
    const name = normalizeText(item.name);
    if (words.every(word => name.includes(word))) {
      matches.push({
        it: item,
        where,
        box,
        k:
          (name.startsWith(words[0])
            ? 0
            : name.split(/[^a-z0-9ñ]+/).some(part => part.startsWith(words[0]))
              ? 1
              : 2) + (box === bin ? 0.6 : box ? 0.3 : 0)
      });
    }
  };
  for (const item of state.items) {
    add(
      item,
      item.board
        ? T('Tier list')
        : item.gacha
          ? T('Gacha')
          : item.kind
            ? T('Caja')
            : T('En el escritorio')
    );
    for (const entry of item.inside || []) {
      add(entry, T('Dentro de ') + item.name, item);
    }
  }
  for (const item of state.trash) {
    add(item, T('En el cubo'), bin);
  }
  const knownFiles = new Set(matches.map(result => result.it.file).filter(Boolean));
  for (const result of folderResults) {
    if (!knownFiles.has(result.it.file)) {
      matches.push({ ...result, k: 2.5 });
    }
  }
  return matches
    .sort((first, second) => first.k - second.k || first.it.name.localeCompare(second.it.name))
    .slice(0, 40);
}

/** Opens the search box, with some text already written if given. */
export function openSearch(text = '') {
  if (state.prizeShow || state.pendingTrash || state.press) {
    return;
  }
  closeMenu();
  closeFolderView();
  closeTierEditor();
  setGroup([]);
  byId('find').style.display = 'block';
  byId('findq').value = text;
  folderResults = [];
  lastQuery = '';
  renderResults();
  byId('findq').focus({ preventScroll: true });
}

/** Closes the search box. */
export function closeSearch() {
  if (byId('find').style.display !== 'block') {
    return;
  }
  byId('find').style.display = 'none';
  byId('findq').blur();
}

/** Thumbnail of a search result. */
function createPreview(item) {
  const buffer = document.createElement('canvas');
  const pen = buffer.getContext('2d');
  buffer.width = buffer.height = 72;
  pen.translate(36, 36);
  if (!item.kind) {
    drawIcon(pen, item, 66);
  } else {
    const image = folderImage(item);
    if (image) {
      const ratio = 66 / Math.max(image.width, image.height);
      pen.drawImage(
        image,
        (-image.width * ratio) / 2,
        (-image.height * ratio) / 2,
        image.width * ratio,
        image.height * ratio
      );
    } else {
      fillRoundRect(pen, item.board ? '#1c2329' : '#a86a35', -30, -30, 60, 60, 8);
      if (item.board) {
        tiersOf(item)
          .slice(0, 4)
          .forEach((tier, index) => fillRoundRect(pen, tier[1], -24, 14 - index * 13, 16, 10, 2));
      } else {
        fillRoundRect(pen, '#f6f1e7', -21, 2, 42, 16, 3);
      }
    }
  }
  return buffer;
}

/** Searches again and shows the list of results. */
function renderResults() {
  const query = byId('findq').value.trim();
  const listEl = byId('findl');
  if (query !== lastQuery) {
    lastQuery = query;
    folderResults = [];
    activeResult = 0;
    if (query.length > 1) {
      findInFolders(query);
    }
  }
  searchResults = searchItems(query);
  activeResult = Math.max(0, Math.min(searchResults.length - 1, activeResult));
  listEl.textContent = '';
  searchResults.forEach((result, i) => {
    const rowEl = document.createElement('div');
    const openButton = document.createElement('button');
    const locateButton = document.createElement('button');
    const nameEl = document.createElement('b');
    const whereEl = document.createElement('span');
    rowEl.className = 'fr';
    rowEl.setAttribute('aria-current', i === activeResult);
    nameEl.textContent = result.it.name;
    whereEl.textContent = result.where;
    openButton.append(createPreview(result.it), nameEl, whereEl);
    openButton.className = 'go';
    openButton.onclick = () => openResult(result);
    locateButton.textContent = T('Ver dónde está');
    locateButton.onclick = () => locateResult(result);
    rowEl.onpointermove = () => {
      if (activeResult !== i) {
        activeResult = i;
        [...listEl.children].forEach((otherRow, index) =>
          otherRow.setAttribute('aria-current', index === i)
        );
      }
    };
    rowEl.append(openButton, locateButton);
    listEl.append(rowEl);
  });
  byId('findn').textContent = !query
    ? T('Busca en el escritorio, en tus cajas y en tus carpetas')
    : searchResults.length
      ? T('Intro abre · Ctrl + Intro enseña dónde está · Esc cierra')
      : T('No encuentro nada con “{0}”', query);
}

/** Opens the chosen result. */
function openResult(result) {
  closeSearch();
  const item = result.it;
  if (item.gacha) {
    return locateResult(result);
  }
  if (item.kind === 'box') {
    selectItem(item);
    return openBoxItem(item);
  }
  if (state.items.includes(item)) {
    playOpenBurst(item, item.body.position.x, item.body.position.y);
  }
  openItem(item);
}

/** Shows where the result is, without opening it. */
function locateResult(result) {
  closeSearch();
  const { it: item, box } = result;
  if (result.deep) {
    return revealInExplorer(item);
  }
  if (box && !box.board && !box.gacha) {
    openFolderView(box);
    const button = byId('grid').children[(box === bin ? state.trash : box.inside).indexOf(item)];
    if (button) {
      button.classList.add('sel');
      button.scrollIntoView({ block: 'nearest' });
    }
    return;
  }
  const target = box?.gacha ? box : item;
  const board = box?.board ? box : item.board ? item : null;
  if (board) {
    if (board.shut) {
      setFolded(board, false);
    }
    board.demo = performance.now() + 2500;
  } else {
    selectItem(target);
  }
  if (box?.board) {
    selectItem(item);
  }
  locatePing = { it: target, box: board, t: performance.now() };
  requestPaint();
}

/** Draws the rings that show where it is. */
export function drawLocatePing(now) {
  const progress = (now - locatePing.t) / 1900;
  const { it: item } = locatePing;
  const center =
    state.items.includes(item) && !item.board
      ? item.body.position
      : item.board
        ? { x: item.rect.x + item.rect.w / 2, y: item.rect.y + item.rect.h / 2 }
        : tilePositions.get(item);
  if (progress >= 1 || !center) {
    locatePing = null;
    return;
  }
  for (const delay of [0, 0.33, 0.66]) {
    const phase = (((progress * 2.2 - delay) % 1) + 1) % 1;
    if (progress * 2.2 < delay) {
      continue;
    }
    ctx.save();
    ctx.globalAlpha = (1 - phase) * (1 - progress * progress);
    ctx.strokeStyle = '#ffc145';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(
      center.x,
      center.y,
      (item.board ? ICON_SIZE : item.size || ICON_SIZE) * (0.6 + phase * 1.3),
      0,
      7
    );
    ctx.stroke();
    ctx.restore();
  }
}

let searchId = 0;

let searchTimer;

/** Asks Windows to search inside folders too, after a short pause in the typing. */
function findInFolders(query) {
  clearTimeout(searchTimer);
  const id = ++searchId;
  searchTimer = setTimeout(() => sendToHost({ t: 'buscar', id, q: query }), 160);
}

/** Shows the file in Windows Explorer. */
function revealInExplorer(item) {
  sendToHost({ t: 'mostrar', file: item.file });
}

let repaintTimer;

/** Arrives from Windows: files found inside folders, or their icons. */
export function onSearchResults(message) {
  if (message.id !== searchId || byId('find').style.display !== 'block') {
    return;
  }
  if (message.icons) {
    for (const result of folderResults) {
      if (message.icons[result.it.file]) {
        setIcon(result.it, {
          file: result.it.file,
          name: result.it.name,
          icon: message.icons[result.it.file]
        });
      }
    }
    clearTimeout(repaintTimer);
    repaintTimer = setTimeout(renderResults, 80);
    return;
  }
  folderResults = message.files.map(file => ({
    it: createEntry(file),
    where: T('En ') + file.en,
    deep: true
  }));
  renderResults();
}

/** Search keys: arrows to move, Enter to open and Escape to close. */
function onSearchKeyDown(event) {
  if (event.key === 'Escape') {
    event.stopPropagation();
    closeSearch();
  } else if (event.key === 'Enter' && searchResults[activeResult]) {
    event.preventDefault();
    event.stopPropagation();
    (event.ctrlKey ? locateResult : openResult)(searchResults[activeResult]);
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    activeResult =
      (activeResult + (event.key === 'ArrowDown' ? 1 : searchResults.length - 1)) %
      (searchResults.length || 1);
    [...byId('findl').children].forEach((row, i) => {
      row.setAttribute('aria-current', i === activeResult);
      if (i === activeResult) {
        row.scrollIntoView({ block: 'nearest' });
      }
    });
  }
}

/** Typing while the desktop is in view opens the search box. */
function onTypeToSearch(event) {
  if (
    event.key.length !== 1 ||
    event.key === ' ' ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.isComposing ||
    state.openBox ||
    state.openTierBox ||
    editingTier ||
    state.baseTool ||
    creating ||
    menuEl.style.display === 'block' ||
    (event.target !== document.body && event.target !== canvas)
  ) {
    return;
  }
  event.preventDefault();
  openSearch(event.key);
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpSearch() {
  byId('findq').oninput = renderResults;
  byId('findq').onkeydown = onSearchKeyDown;
  addEventListener(
    'pointerdown',
    event => {
      if (!byId('find').contains(event.target)) {
        closeSearch();
      }
    },
    true
  );
  addEventListener('keydown', onTypeToSearch);
}
