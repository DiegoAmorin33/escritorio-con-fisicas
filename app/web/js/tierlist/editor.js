/**
 * Tier list editor: sorts items and changes tiers, colors and odds.
 */
import { moveFile } from '../files/move.js';
import {
  applyPanelStyle,
  closeFolderView,
  openFolderView,
  showTileMenu
} from '../files/folder-window.js';
import { showToast } from '../core/toast.js';
import { textColorOn } from '../core/colors.js';
import { state } from '../core/state.js';
import { SCREEN_H, SCREEN_W } from '../core/constants.js';
import { byId, createElement } from '../core/page.js';
import { T, language } from '../core/i18n.js';
import { FOLDER_LOCKED_TEXT, requestFolder, setBoardMode } from '../boxes/boxes.js';
import { markUndoPoint } from '../undo.js';
import { drawIcon } from '../drawing/icons.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { addBackToDesktop, removeFromDesktop } from '../physics/bodies.js';
import { setPhysics } from '../physics/power.js';
import { gachaPool } from '../gacha/draw-prize.js';
import { closeMenu } from '../menus/menu.js';
import { PALETTES, addTier, moveToTier, removeTier, tiersOf, usePalette } from './tiers.js';
import { autoTagWidth } from './names.js';
import { layoutBoard } from './board.js';

/** The loose icons on the desktop. */
function looseIcons() {
  return state.items.filter(item => !item.kind && !item.hang && item !== state.pendingTrash);
}

/** Opens the editor of a tier list or a gacha machine. */
export function openTierEditor(box) {
  applyPanelStyle(box);
  requestFolder(box);
  closeMenu();
  closeFolderView();
  state.openTierBox = box;
  state.chosenTile = null;
  if (!box.gacha) {
    box.view = 'tier';
  }
  byId('tlname').value = box.name;
  byId('tlpaper').hidden = !box.gacha;
  byId('tlgrid').parentNode.hidden = !!box.gacha;
  byId('tlhang').hidden = box.gacha || box.board;
  setPaletteOpen(false, true);
  byId('tlhint').textContent = box.gacha
    ? T(
        'Arrastra cada cosa a su nivel. La barra cambia cada cuánto sale; toca la letra para editarla.'
      )
    : T('Arrastra cada icono a su nivel. Toca una letra para cambiar su nombre o su color.');
  byId('tl').style.display = 'block';
  renderTierEditor();
  byId('tlclose').focus({ preventScroll: true });
}

let paletteOpen = false;

/** Shows or hides the colors of the editor. */
export function setPaletteOpen(open, quiet) {
  paletteOpen = open;
  byId('tlpaint').setAttribute('aria-pressed', open);
  byId('tlcolors').hidden = !open;
  byId('tl').classList.toggle('painting', open);
  if (!quiet) {
    renderTierEditor();
  }
}

/** Closes the editor. */
export function closeTierEditor() {
  byId('tl').style.display = 'none';
  state.openTierBox = state.chosenTile = state.liftedTile = null;
  requestPaint();
}

/** Real percentage of each tier: empty ones do not count. */
function realOdds() {
  const filled = tiersOf(state.openTierBox).map((_, tier) =>
    gachaPool(state.openTierBox).some(entry => entry.rar === tier)
  );
  const filledOdds = filled.reduce(
    (total, hasItems, tier) => total + (hasItems ? state.openTierBox.odds[tier] : 0),
    0
  );
  return filled.map((hasItems, tier) =>
    !hasItems
      ? T('vacío')
      : filledOdds
        ? `${((state.openTierBox.odds[tier] / filledOdds) * 100).toLocaleString(language, { maximumFractionDigits: 1 })} %`
        : '0 %'
  );
}

/** Tile of an icon (or a paper) in the tier editor. */
function createTile(entry, zone) {
  const paper = !entry.glyph && !entry.img;
  const button = createElement('button', {
    className: 'ficha' + (paper ? ' paper' : ''),
    title: entry.name
  });
  const face = paper
    ? createElement('i', { textContent: entry.name })
    : createElement('canvas', { width: 112, height: 112 });
  if (!paper) {
    const pen = face.getContext('2d');
    pen.translate(56, 56);
    drawIcon(pen, entry, 104);
  }
  button.append(face);
  if (!paper) {
    button.append(createElement('span', { textContent: entry.name }));
  }
  button.setAttribute('aria-pressed', state.chosenTile?.e === entry);
  button.dataset.k = 1;
  button.entry = { e: entry, zone };
  button.onpointerdown = event => {
    if (!event.button) {
      state.liftedTile = {
        b: button,
        ...button.entry,
        x: event.clientX,
        y: event.clientY,
        id: event.pointerId
      };
    }
  };
  button.oncontextmenu = event => {
    event.preventDefault();
    state.liftedTile = null;
    if (!paper) {
      showTileMenu(entry, event);
    }
  };
  button.onclick = event => {
    event.stopPropagation();
    if (button.skip) {
      return;
    }
    if (state.chosenTile && state.chosenTile.e !== entry && zone !== 'desk') {
      return placeTile(state.chosenTile, zone, entry);
    }
    state.chosenTile = state.chosenTile?.e === entry ? null : { e: entry, zone };
    renderTierEditor();
  };
  return button;
}

/**
 * Gives each tier name the largest font size at which it fits, without breaking words if possible.
 */
function fitTierNames() {
  for (const button of byId('tlrows').querySelectorAll('.lab>button')) {
    button.style.overflowWrap = 'normal';
    button.style.hyphens = 'manual';
    const range = document.createRange();
    range.selectNodeContents(button);
    const style = getComputedStyle(button);
    const maxWidth =
      button.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 1;
    let size = 32;
    for (; ; size -= 2) {
      button.style.fontSize = size + 'px';
      if (
        size <= 16 ||
        (range.getBoundingClientRect().width <= maxWidth &&
          range.getBoundingClientRect().height <= size * 3.7)
      ) {
        break;
      }
    }
    if (range.getBoundingClientRect().width > maxWidth) {
      button.style.overflowWrap = 'anywhere';
      button.style.hyphens = 'auto';
    }
  }
}

/** Redraws the tier editor. */
export function renderTierEditor() {
  byId('tl').classList.toggle(
    'long',
    tiersOf(state.openTierBox).some(tierData => tierData[0].length > 7)
  );
  const box = state.openTierBox;
  const body = byId('tlrows');
  const odds = box.gacha && realOdds();
  const entries = box.gacha ? [...box.inside, ...box.papers] : box.inside;
  body.textContent = '';
  byId('tl').classList.toggle('gacha', !!box.gacha);
  byId('tl').dataset.look = box.gacha ? 'wide' : '';
  byId('tl').classList.toggle('choosing', !!state.chosenTile);
  const zone = (tier, list, empty) => {
    const zoneEl = createElement(
      'div',
      { className: 'fichas' },
      ...list.map(entry => createTile(entry, tier))
    );
    zoneEl.dataset.t = tier;
    if (!list.length) {
      zoneEl.append(createElement('em', { textContent: empty }));
    }
    zoneEl.onclick = () => {
      if (state.chosenTile) {
        placeTile(state.chosenTile, tier);
      }
    };
    return zoneEl;
  };
  const tiers = tiersOf(box);
  const selectedLevel = byId('tllevel').value;
  byId('tllevel').replaceChildren(
    ...tiers
      .map(([name], tier) =>
        createElement('option', { value: tier, textContent: T('Nivel ') + name })
      )
      .reverse()
  );
  byId('tllevel').value = tiers[selectedLevel] ? selectedLevel : 0;
  for (let tier = tiers.length - 1; tier >= 0; tier--) {
    const [name, color] = tiers[tier];
    const label = createElement(
      'div',
      { className: 'lab' },
      createElement('button', {
        textContent: name,
        ariaLabel: T('Nivel {0}: cambiar nombre o color', name),
        onclick: event =>
          state.chosenTile
            ? placeTile(state.chosenTile, tier)
            : openTierNameEditor(box, tier, event.currentTarget.parentNode.getBoundingClientRect())
      })
    );
    const row = createElement('div', { className: 'tier' });
    if (box.gacha) {
      const percent = createElement('b', { className: 'pct', textContent: odds[tier] });
      const slider = createElement('input', {
        type: 'range',
        min: 0,
        max: 100,
        step: 1,
        value: box.odds[tier],
        ariaLabel: T('Probabilidad del nivel ') + name
      });
      slider.oninput = () => {
        box.odds[tier] = +slider.value;
        const newOdds = realOdds();
        body.querySelectorAll('.pct').forEach((node, index) => {
          node.textContent = newOdds[tiers.length - 1 - index];
        });
      };
      slider.onchange = requestPaint;
      label.append(createElement('div', { className: 'odd' }, percent, slider));
    }
    row.style.setProperty('--c', color);
    row.style.setProperty('--ink', textColorOn(color));
    row.append(
      label,
      zone(
        tier,
        entries.filter(
          entry => (box.gacha ? Math.min(tiers.length - 1, entry.rar || 0) : entry.rar) === tier
        ),
        T('Suelta aquí')
      )
    );
    body.append(row);
  }
  fitTierNames();
  document.fonts?.load('600 30px Fredoka').then(fitTierNames, () => {});
  body.append(
    createElement('button', {
      className: 'more',
      textContent: T('+ Nivel arriba'),
      onclick: () => {
        addTier(box, tiers.length);
        renderTierEditor();
        requestPaint();
      }
    }),
    createElement('button', {
      className: 'more',
      textContent: T('+ Nivel abajo'),
      onclick: () => {
        addTier(box, 0);
        renderTierEditor();
        requestPaint();
      }
    })
  );
  if (!box.gacha) {
    body.append(
      createElement('h4', { textContent: T('Sin colocar') }),
      zone(
        'none',
        entries.filter(entry => entry.rar == null),
        T('Todo está en su nivel')
      )
    );
  }
  if (!box.dir || box.gacha || state.movesFiles) {
    body.append(
      createElement('h4', {
        textContent:
          box.dir && state.movesFiles
            ? T('En el escritorio: arrastrar mueve el archivo de verdad')
            : box.dir
              ? T('Suelta aquí un papel para quitarlo')
              : box.gacha
                ? T(
                    'En el escritorio: arrástralo a un nivel para añadirlo, o suelta aquí un papel para quitarlo'
                  )
                : T('En el escritorio: arrástralo a un nivel para guardarlo aquí')
      }),
      zone(
        'desk',
        box.dir && !state.movesFiles ? [] : looseIcons().filter(item => !box.dir || item.file),
        box.dir && !state.movesFiles
          ? T('Tus archivos no se quitan desde aquí')
          : T('No queda ningún icono suelto')
      )
    );
  }
}

/** Puts a tile in the chosen tier, and moves the real file if that mode is on. */
function placeTile({ e: entry, zone }, to, before) {
  markUndoPoint();
  const box = state.openTierBox;
  const paper = !entry.glyph && !entry.img;
  state.chosenTile = null;
  if (box.dir && state.movesFiles && !paper && (zone === 'desk') !== (to === 'desk')) {
    if (zone === 'desk') {
      if (
        box.board &&
        to !== 'none' &&
        !layoutBoard(box, undefined, undefined, { it: entry, t: to, before }).fits
      ) {
        showToast(T('No entra: agranda la tier list'));
      } else {
        moveFile(entry, box, { rar: to === 'none' ? undefined : to, before });
      }
    } else {
      const index = box.inside.indexOf(entry);
      box.inside.splice(index, 1);
      addBackToDesktop(entry, SCREEN_W * (0.35 + Math.random() * 0.3), SCREEN_H * 0.12);
      if (!state.physicsOn) {
        setPhysics(false);
      }
      moveFile(entry, null, { from: { box, i: index } });
    }
  } else if (box.dir && to === 'desk' && !paper) {
    showToast(FOLDER_LOCKED_TEXT);
  } else if (
    box.board &&
    to !== 'desk' &&
    to !== 'none' &&
    to !== zone &&
    !layoutBoard(box, undefined, undefined, { it: entry, t: to, before }).fits
  ) {
    showToast(T('No entra: agranda la tier list o los iconos no caben'));
  } else if (zone === 'desk') {
    if (to !== 'desk') {
      removeFromDesktop(entry);
      entry.thrown = false;
      box.inside.push(entry);
      moveToTier(box, entry, to === 'none' ? undefined : to, before);
      box.pop = 1;
    }
  } else if (to === 'trash' || (to === 'desk' && paper)) {
    box.papers.splice(box.papers.indexOf(entry), 1);
    showToast(T('Papel quitado: {0}', entry.name));
  } else if (to === 'desk') {
    box.inside.splice(box.inside.indexOf(entry), 1);
    addBackToDesktop(entry, SCREEN_W * (0.35 + Math.random() * 0.3), SCREEN_H * 0.12);
    if (!state.physicsOn) {
      setPhysics(false);
    }
  } else {
    moveToTier(box, entry, to === 'none' ? undefined : to, before);
  }
  renderTierEditor();
  wakeAll();
}

/** Tier and tile under the pointer, to know where it would be dropped. */
function dropZoneAt(x, y) {
  const element = document.elementFromPoint(x, y);
  return { zone: element?.closest('.tier,.fichas'), k: element?.closest('.ficha') };
}

/** Drops the tile in its new tier. */
function dropLiftedTile(event) {
  if (!state.liftedTile || event.pointerId !== state.liftedTile.id) {
    return;
  }
  const lifted = state.liftedTile;
  state.liftedTile = null;
  if (!lifted.on) {
    return;
  }
  const { zone } = dropZoneAt(event.clientX, event.clientY);
  const zoneEl = zone?.matches('.tier') ? zone.lastChild : zone;
  if (!zoneEl || event.type === 'pointercancel') {
    return renderTierEditor();
  }
  const tier = zoneEl.dataset.t;
  placeTile(lifted, isNaN(tier) ? tier : +tier, lifted.before);
}

// Tier being edited. Enter or a click outside saves it, and Esc leaves it as it was.
export let editingTier = null;

/**
 * Opens the editor of a tier's name and color. Without a tier, it edits the name of the tier list.
 */
export function openTierNameEditor(box, tier, anchor) {
  closeTierNameEditor();
  const isTitle = tier === undefined;
  const previous = isTitle ? [box.name] : [...tiersOf(box)[tier]];
  const panel = byId('tagedit');
  const nameInput = byId('tagname');
  const colorInput = byId('tagcolor');
  editingTier = { box, t: tier, old: previous };
  nameInput.maxLength = isTitle ? 24 : 60;
  nameInput.setAttribute(
    'aria-label',
    isTitle ? T('Nombre de la tier list') : T('Nombre del nivel')
  );
  nameInput.value = previous[0];
  if (!isTitle) {
    colorInput.value = previous[1];
  }
  colorInput.hidden = isTitle;
  byId('tagup').parentNode.style.display = isTitle ? 'none' : '';
  panel.style.display = 'grid';
  panel.style.left =
    Math.max(
      8,
      Math.min(
        innerWidth - panel.offsetWidth - 8,
        anchor.left > innerWidth / 2 ? anchor.left - panel.offsetWidth - 8 : anchor.right + 8
      )
    ) + 'px';
  panel.style.top = Math.max(8, Math.min(innerHeight - panel.offsetHeight - 8, anchor.top)) + 'px';
  nameInput.focus({ preventScroll: true });
  nameInput.select();
  requestPaint();
}

/** Closes the name editor. With `undo`, the changes are not saved. */
export function closeTierNameEditor(undo) {
  if (!editingTier) {
    return;
  }
  const { box, t: tier, old } = editingTier;
  if (tier === undefined) {
    editingTier = null;
    byId('tagedit').style.display = 'none';
    if (undo || !box.name.trim()) {
      box.name = old[0];
    }
    requestPaint();
    return;
  }
  const current = tiersOf(box)[tier];
  editingTier = null;
  byId('tagedit').style.display = 'none';
  if (undo && current) {
    [current[0], current[1]] = old;
  } else if (current && !current[0].trim()) {
    current[0] = old[0];
  }
  if (state.openTierBox) {
    renderTierEditor();
  }
  autoTagWidth(box);
  requestPaint();
}

/** Drags a tile and highlights the tier it is over. */
function onLiftedTileMove(event) {
  if (!state.liftedTile || event.pointerId !== state.liftedTile.id) {
    return;
  }
  const dx = event.clientX - state.liftedTile.x;
  const dy = event.clientY - state.liftedTile.y;
  if (!state.liftedTile.on && Math.hypot(dx, dy) < 6) {
    return;
  }
  state.liftedTile.on = state.liftedTile.b.skip = true;
  state.liftedTile.b.classList.add('lift');
  state.liftedTile.b.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`;
  const { zone, k: tile } = dropZoneAt(event.clientX, event.clientY);
  const target = tile && tile !== state.liftedTile.b ? tile : null;
  state.liftedTile.mark?.remove();
  state.liftedTile.before = undefined;
  if (zone) {
    const box = zone.matches('.tier') ? zone.lastChild : zone;
    const tileBounds = target?.getBoundingClientRect();
    const next = target
      ? event.clientX < tileBounds.left + tileBounds.width / 2
        ? target
        : target.nextElementSibling
      : null;
    // The gap pushes the other tiles aside
    state.liftedTile.mark = createElement('div', { className: 'mark' });
    if (box.dataset.t !== 'desk') {
      box.insertBefore(state.liftedTile.mark, next);
    }
    let following = next;
    while (following && (following === state.liftedTile.b || !following.entry)) {
      following = following.nextElementSibling;
    }
    state.liftedTile.before = following?.entry.e;
  }
  byId('tl')
    .querySelectorAll('.over')
    .forEach(element => element !== zone && element.classList.remove('over'));
  zone?.classList.add('over');
}

/** Changes the name of the tier list or of the tier while typing. */
function onNameInput() {
  if (editingTier.t === undefined) {
    editingTier.box.name = byId('tagname').value;
    editingTier.box.named = true;
    requestPaint();
    return;
  }
  tiersOf(editingTier.box)[editingTier.t][0] = byId('tagname').value;
  autoTagWidth(editingTier.box);
  requestPaint();
}

/** Changes the color of the tier. */
function onTierColorInput() {
  tiersOf(editingTier.box)[editingTier.t][1] = byId('tagcolor').value;
  requestPaint();
  if (state.openTierBox) {
    renderTierEditor();
  }
}

/** Enter accepts the change and Escape discards it. */
function onNameEditorKeyDown(event) {
  if (event.key === 'Enter' && event.target === byId('tagname')) {
    event.preventDefault();
    closeTierNameEditor();
  } else if (event.key === 'Escape') {
    event.stopPropagation();
    closeTierNameEditor(true);
  }
}

/** Adds a tier above the one being edited. */
function onAddTierAbove() {
  const { box, t: tier } = editingTier;
  closeTierNameEditor();
  addTier(box, tier + 1);
  if (state.openTierBox) {
    renderTierEditor();
  }
  requestPaint();
}

/** Adds a tier below the one being edited. */
function onAddTierBelow() {
  const { box, t: tier } = editingTier;
  closeTierNameEditor();
  addTier(box, tier);
  if (state.openTierBox) {
    renderTierEditor();
  }
  requestPaint();
}

/** Deletes the tier being edited. */
function onDeleteTier() {
  const { box, t: tier } = editingTier;
  closeTierNameEditor();
  removeTier(box, tier);
  if (state.openTierBox) {
    renderTierEditor();
  }
  requestPaint();
}

/** Adds typed prizes to the gacha machine, one per line, without files. */
function onAddPaper(event) {
  event.preventDefault();
  const tier = +byId('tllevel').value;
  const names = byId('tlnew')
    .value.split('\n')
    .map(line => line.trim().slice(0, 60))
    .filter(Boolean);
  state.openTierBox.papers.push(...names.map(name => ({ name, rar: tier })));
  byId('tlnew').value = '';
  renderTierEditor();
  requestPaint();
}

/** Connects the controls and events of the editor. Called once, from main.js. */
export function setUpEditor() {
  addEventListener('pointermove', onLiftedTileMove);
  addEventListener('pointerup', dropLiftedTile);
  addEventListener('pointercancel', dropLiftedTile);
  byId('tagname').oninput = onNameInput;
  byId('tagcolor').oninput = onTierColorInput;
  byId('tagedit').onkeydown = onNameEditorKeyDown;
  byId('tagok').onclick = () => closeTierNameEditor();
  byId('tagup').onclick = onAddTierAbove;
  byId('tagdown').onclick = onAddTierBelow;
  byId('tagdel').onclick = onDeleteTier;
  addEventListener(
    'pointerdown',
    event => {
      if (editingTier && !byId('tagedit').contains(event.target)) {
        closeTierNameEditor();
      }
    },
    true
  );
  byId('tlname').oninput = () => {
    state.openTierBox.name = byId('tlname').value;
    state.openTierBox.named = true;
    requestPaint();
  };
  byId('tlclose').onclick = closeTierEditor;
  byId('tl').addEventListener('click', event => {
    if (event.target === byId('tl')) {
      closeTierEditor();
    }
  });
  byId('tlpaint').onclick = () => setPaletteOpen(!paletteOpen);
  byId('tlcolors').append(
    ...Object.entries(PALETTES).map(([name, colors]) => {
      const button = createElement(
        'button',
        {
          title: T(name),
          ariaLabel: T('Colores: ') + T(name),
          onclick: () => {
            usePalette(state.openTierBox, colors);
            renderTierEditor();
            requestPaint();
          }
        },
        ...[...colors].reverse().map(color => {
          const swatch = createElement('i');
          swatch.style.background = color;
          return swatch;
        })
      );
      return button;
    })
  );
  byId('tlgrid').onclick = () => {
    const box = state.openTierBox;
    box.view = '';
    closeTierEditor();
    openFolderView(box);
  };
  byId('tlhang').onclick = () => {
    const box = state.openTierBox;
    closeTierEditor();
    setBoardMode(box, true);
    showToast(T('Muévela donde quieras y agrándala desde los bordes'));
  };
  byId('tlpaper').onsubmit = onAddPaper;
}
