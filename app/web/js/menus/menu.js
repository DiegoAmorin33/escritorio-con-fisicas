/**
 * Context menu: builds it, places it and runs the chosen option.
 */
import { state } from '../core/state.js';
import { loadImage } from '../core/images.js';
import { menuEl, stageEl } from '../core/page.js';
import { T, originalText } from '../core/i18n.js';
import { markUndoPoint, pushUndo, snapshotKey, takeSnapshot } from '../undo.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { ICON_BY_TEXT, createIcon } from './icons.js';

let menuActions = [];

export let repaintMenu = null;

/** Closes the menu. */
export function closeMenu() {
  if (menuEl.style.display !== 'block') {
    return;
  }
  menuEl.style.display = 'none';
  if (state.draftRect && !state.press) {
    state.draftRect = null;
    requestPaint();
  }
}

/**
 * Shows a menu at a point. Each row is one of these:
 * - '-': separator.
 * - [text, action, pressed]: button.
 * - {quick}: top row of small buttons with icons.
 * - {sub, icon, val, rows()}: opens another page, or calls run() if it has one.
 * - {sw, on, run}: switch.
 * - {cap}: caption, alone or above the rest of the row.
 * - {row}: buttons side by side.
 * - {tiles}: grid of buttons with icons.
 * - {pics}: grid of buttons with thumbnails.
 * - {range}: slider.
 * - {file}: image picker.
 * - {node}: any element.
 *
 * Options: `home` repaints the first page (which has no title), `again` repaints a subpage, `back`
 * opens the previous page and `stay` keeps the menu open after choosing.
 */
export function showMenu(point, title, rows, options = {}) {
  menuActions = [];
  repaintMenu = options.again || options.home || null;
  menuEl.textContent = '';
  menuEl.setAttribute('aria-label', title);
  const addButton = (className, action, pressed, stay) => {
    const button = document.createElement('button');
    button.className = className;
    button.dataset.i = menuActions.push({ run: action, stay }) - 1;
    if (pressed !== undefined) {
      button.setAttribute('aria-pressed', !!pressed);
    }
    return button;
  };
  const text = (label, tag = 'span') => {
    const node = document.createElement(tag);
    node.textContent = label;
    return node;
  };
  const openPage = row => () =>
    showMenu(point, row.sub, row.rows(), {
      again: openPage(row),
      back: options.home || (() => showMenu(point, title, rows, options)),
      stay: !row.close
    });
  const actionOf = row => row.run || openPage(row);
  if (options.back) {
    const button = addButton('r back', options.back);
    button.append(createIcon('back'), text(title));
    button.setAttribute('aria-label', T('Volver. ') + title);
    menuEl.append(button, document.createElement('hr'));
  } else if (!options.home) {
    menuEl.append(text(title, 'p'));
  }
  let last = '-';
  for (const row of rows) {
    if (row === '-') {
      if (last !== '-') {
        menuEl.append(document.createElement('hr'));
      }
      last = row;
      continue;
    }
    last = row;
    if (row.cap) {
      menuEl.append(text(row.cap, 'small'));
    }
    if (row.cap && Object.keys(row).length === 1) {
      continue;
    }
    if (row.node) {
      menuEl.append(row.node);
    } else if (row.quick) {
      const group = document.createElement('div');
      group.className = 'q';
      for (const [label, action, pressed, iconName, full] of row.quick) {
        const button = addButton('', action, pressed);
        button.append(createIcon(iconName), text(label));
        button.title = full || label;
        group.append(button);
      }
      menuEl.append(group);
    } else if (row.sub) {
      const button = addButton('r' + (row.look ? ' ' + row.look : ''), actionOf(row));
      button.append(createIcon(row.icon), text(row.sub));
      if (row.val !== undefined) {
        button.append(text(row.val, 'em'));
      }
      const arrow = createIcon('more');
      arrow.classList.add('more');
      button.append(arrow);
      menuEl.append(button);
    } else if (row.sw) {
      const button = addButton('r', row.run, undefined, row.stay);
      button.setAttribute('role', 'switch');
      button.setAttribute('aria-checked', !!row.on);
      const knob = document.createElement('i');
      knob.className = 'sw';
      button.append(createIcon(row.icon), text(row.sw), knob);
      menuEl.append(button);
    } else if (row.pics) {
      const group = document.createElement('div');
      group.className = 'pics';
      if (row.pics[0]?.[4] > 100) {
        group.style.gridTemplateColumns = row.pics[0][4] > 200 ? '1fr' : '1fr 1fr';
      }
      for (const [label, action, pressed, paintIt, width = 62, height = 62] of row.pics) {
        const button = addButton('', action, pressed, true);
        const buffer = document.createElement('canvas');
        const pen = buffer.getContext('2d');
        buffer.width = width * 2;
        buffer.height = height * 2;
        buffer.style.width = width + 'px';
        buffer.style.height = height + 'px';
        pen.scale(2, 2);
        paintIt(pen, width, height);
        button.append(buffer, text(label));
        group.append(button);
      }
      menuEl.append(group);
    } else if (row.tiles) {
      const group = document.createElement('div');
      group.className = 'tiles';
      for (const [label, action, pressed, iconName] of row.tiles) {
        const button = addButton('', action, pressed, options.stay);
        button.append(createIcon(iconName), text(label));
        group.append(button);
      }
      menuEl.append(group);
    } else if (row.range) {
      const group = document.createElement('label');
      const input = document.createElement('input');
      const output = text(Math.round(row.get()) + ' %', 'em');
      group.className = 'bar';
      input.type = 'range';
      input.min = row.min;
      input.max = row.max;
      input.step = 1;
      input.value = row.get();
      input.setAttribute('aria-label', row.range);
      input.onpointerdown = () => markUndoPoint();
      input.oninput = () => {
        row.set(+input.value);
        output.textContent = input.value + ' %';
        wakeAll();
        requestPaint();
      };
      group.append(text(row.range), output, input);
      menuEl.append(group);
    } else if (row.file) {
      const wrapper = document.createElement('span');
      const input = document.createElement('input');
      wrapper.className = 'file r';
      wrapper.append(createIcon('img'), text(row.file));
      input.type = 'file';
      input.accept = 'image/*';
      input.setAttribute('aria-label', row.file);
      input.onchange = () => {
        loadImage(input.files[0], img => {
          row.run(img);
          wakeAll();
        });
        closeMenu();
      };
      wrapper.append(input);
      menuEl.append(wrapper);
    } else if (row.row) {
      const group = document.createElement('div');
      group.className = 'row';
      for (const [label, action, pressed] of row.row) {
        const button = addButton('', action, pressed, options.stay);
        button.textContent = label;
        group.append(button);
      }
      menuEl.append(group);
    } else {
      const [label, action, pressed] = row;
      const button = addButton('r', action, pressed, options.stay);
      const match = ICON_BY_TEXT.find(entry => originalText(label).startsWith(entry[0]));
      if (pressed !== undefined) {
        button.append(createIcon(pressed ? 'check' : ''));
      } else if (match) {
        button.append(createIcon(match[1]));
      }
      button.append(text(label));
      menuEl.append(button);
    }
  }
  if (menuEl.lastChild.tagName === 'HR') {
    menuEl.lastChild.remove();
  }
  menuEl.style.display = 'block';
  menuEl.scrollTop = 0;
  menuEl.style.left =
    Math.max(6, Math.min(stageEl.clientWidth - menuEl.offsetWidth - 6, point.x * state.viewScale)) +
    'px';
  menuEl.style.top =
    Math.max(
      6,
      Math.min(stageEl.clientHeight - menuEl.offsetHeight - 6, point.y * state.viewScale)
    ) + 'px';
}

/** Runs the clicked row and, if something changed, saves an undo point. */
function onMenuClick(event) {
  const button = event.target.closest('button');
  if (!button) {
    return;
  }
  const rect = state.draftRect;
  const { run, stay } = menuActions[button.dataset.i];
  const repaint = repaintMenu;
  state.draftRect = null;
  const scroll = menuEl.scrollTop;
  const before = takeSnapshot();
  const keyBefore = snapshotKey(before);
  const stampBefore = state.undoStamp;
  if (!stay) {
    menuEl.style.display = 'none';
  }
  run(rect);
  if (stampBefore === state.undoStamp && snapshotKey(takeSnapshot()) !== keyBefore) {
    pushUndo(before);
    before.open = false;
  }
  if (stay && repaint) {
    repaint();
    menuEl.scrollTop = scroll;
  }
  wakeAll();
}

/** A click outside closes the menu when there is a window open under it. */
function closeMenuOutside(event) {
  if (
    (state.openBox || state.openTierBox) &&
    menuEl.style.display === 'block' &&
    !menuEl.contains(event.target)
  ) {
    closeMenu();
  }
}

/** Connects the controls and events of the menu. Called once, from main.js. */
export function setUpMenu() {
  menuEl.addEventListener('click', onMenuClick);
  menuEl.addEventListener('contextmenu', event => event.preventDefault());
  addEventListener('pointerdown', closeMenuOutside, true);
}
