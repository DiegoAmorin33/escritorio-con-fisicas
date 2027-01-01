/**
 * Keyboard: Enter opens the selected item and Escape closes what is open, starting with the most
 * recent.
 */
import { closeFolderView } from '../files/folder-window.js';
import { state } from '../core/state.js';
import { canvas, menuEl } from '../core/page.js';
import { openItem } from '../core/host.js';
import {
  playOpenBurst,
  selectItem,
  selected,
  selectedGroup,
  setGroup
} from '../boxes/selection.js';
import { requestPaint } from '../physics/loop.js';
import { setTool } from '../physics/tools.js';
import { creating, setCreateMode } from '../shapes/editor.js';
import { isForm } from '../shapes/geometry.js';
import { endPrizeShow } from '../gacha/prize-show.js';
import { closeMenu } from '../menus/menu.js';
import { answerThrowAway } from './drop-in-bin.js';
import { closeTierEditor, editingTier, renderTierEditor } from '../tierlist/editor.js';

/** Enter opens the selected item. Escape closes what is open. */
function onKeyDown(event) {
  if (
    event.key === 'Enter' &&
    selected &&
    !isForm(selected) &&
    event.target === canvas &&
    !state.prizeShow &&
    !state.pendingTrash
  ) {
    const position = selected.body?.position;
    if (state.items.includes(selected)) {
      playOpenBurst(selected, position.x, position.y);
    }
    openItem(selected);
    return;
  }
  if (event.key !== 'Escape' || editingTier) {
    return;
  }
  if ((state.openBox || state.openTierBox) && menuEl.style.display === 'block') {
    return closeMenu();
  }
  if (state.pendingTrash) {
    answerThrowAway(false);
  } else if (state.prizeShow) {
    endPrizeShow();
  } else if (state.openTierBox) {
    if (state.chosenTile) {
      state.chosenTile = null;
      renderTierEditor();
    } else {
      closeTierEditor();
    }
  } else if (state.openBox) {
    closeFolderView();
  } else if (state.baseTool) {
    setTool(null);
  } else if (creating) {
    if (menuEl.style.display === 'block') {
      closeMenu();
    } else if (state.editedShape || selectedGroup.size) {
      state.editedShape = null;
      setGroup([]);
      requestPaint();
    } else {
      setCreateMode(false);
    }
  } else {
    closeMenu();
    selectItem(null);
    setGroup([]);
  }
}

/** Connects this part's controls and events. Called once, from main.js. */
export function setUpKeyboard() {
  addEventListener('keydown', onKeyDown);
}
