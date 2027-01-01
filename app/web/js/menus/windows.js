/**
 * Windows options for files: copy, rename, delete, properties and new files.
 */
import { refreshOpenViews } from '../files/folders.js';
import { iconCache } from '../files/icons.js';
import { showToast } from '../core/toast.js';
import { state } from '../core/state.js';
import { T } from '../core/i18n.js';
import { app, sendToHost } from '../core/host.js';
import { requestFolder } from '../boxes/boxes.js';
import { requestPaint, wakeAll } from '../physics/loop.js';
import { closeMenu, showMenu } from './menu.js';

/**
 * Returns an action that runs a Windows command on a file. Without a command, it opens the real
 * Windows menu at the pointer.
 */
function windowsAction(item, verb) {
  return () => sendToHost({ t: 'windows', file: item?.file || '', verbo: verb });
}

/** Returns an action that opens a page of the Windows Settings. */
function windowsSettings(page) {
  return () => sendToHost({ t: 'ajuste', q: page });
}

/** Asks for the new name of a file. */
export function askFileName(file, name, point = state.nameInputPoint) {
  const input = document.createElement('input');
  const confirm = () => {
    const value = input.value.trim();
    closeMenu();
    if (value && value !== name) {
      sendToHost({ t: 'renombrar', file, name: value });
    }
  };
  input.className = 'name';
  input.value = name;
  input.maxLength = 200;
  input.spellcheck = false;
  input.setAttribute('aria-label', T('Nombre nuevo'));
  input.onkeydown = event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      confirm();
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      closeMenu();
    }
  };
  showMenu(point, T('Cambiar nombre'), [
    { node: input },
    {
      row: [
        [T('Cancelar'), () => {}],
        [T('Guardar'), confirm]
      ]
    }
  ]);
  input.focus();
  input.select();
}

/** The file was renamed on disk: here it keeps its place, size and order. */
export function onFileRenamed(message) {
  if (!message.ok) {
    return showToast(message.error);
  }
  const oldPrefix = message.old + '\\';
  for (const item of [
    ...state.items,
    ...state.trash,
    ...state.items.flatMap(box => [...(box.inside || []), ...(box.peek || [])])
  ]) {
    if (!item.file) {
      continue;
    }
    const own = item.file === message.old;
    if (!own && !item.file.startsWith(oldPrefix)) {
      continue;
    }
    const newPath = own ? message.file : message.file + item.file.slice(message.old.length);
    const cached = iconCache.get(item.file);
    if (cached) {
      iconCache.set(newPath, cached);
    }
    item.file = newPath;
    if (own && !item.named) {
      item.name = message.name;
    }
    if (item.dir) {
      item.dir = newPath;
      item.full = false;
      requestFolder(item, item.inside.length > 0);
    }
  }
  // In case something arrives before the desktop is read again
  for (const file of app.files) {
    if (file.file === message.old) {
      file.file = message.file;
      file.name = message.name;
    }
  }
  refreshOpenViews();
  wakeAll();
  requestPaint();
}

/** Submenu with the Windows actions for a file. */
function windowsMenu(item, point) {
  return {
    sub: T('Opciones de Windows'),
    icon: 'win',
    look: 'win',
    close: true,
    rows: () => [
      [T('Copiar'), windowsAction(item, 'copiar')],
      [T('Cortar'), windowsAction(item, 'cortar')],
      [T('Copiar como ruta'), windowsAction(item, 'ruta')],
      '-',
      [
        T('Cambiar nombre'),
        () =>
          askFileName(
            item.file,
            app.files.find(file => file.file === item.file)?.name || item.name,
            point
          )
      ],
      [
        T('Eliminar (a la Papelera)'),
        () => {
          item.bye = true;
          windowsAction(item, 'delete')();
        }
      ],
      [T('Propiedades'), windowsAction(item, 'properties')],
      '-',
      [T('Todas las opciones…'), windowsAction(item)]
    ]
  };
}

/** Adds the Windows options if the item is a file. */
export function windowsRows(item, point) {
  state.nameInputPoint = point;
  return item.file ? ['-', windowsMenu(item, point)] : [];
}

/** Windows options for the desktop background. */
export function desktopWindowsRows(point) {
  state.nameInputPoint = point;
  return [
    '-',
    {
      sub: T('Opciones de Windows'),
      icon: 'win',
      look: 'win',
      close: true,
      rows: () => [
        [T('Pegar'), windowsAction(null, 'paste')],
        newFileMenu(point),
        '-',
        [T('Personalizar'), windowsSettings('personalizar')],
        [T('Configuración de pantalla'), windowsSettings('pantalla')],
        '-',
        [T('Todas las opciones…'), windowsAction(null)]
      ]
    }
  ];
}

/** Rows of the "New" menu: they create a real file or folder, on the desktop or inside a folder. */
export function newFileRows(point, dir) {
  return [
    [T('Nueva carpeta'), () => createFile('', point, dir)],
    ...state.newFileTypes.map(kind => [kind.nombre, () => createFile(kind.ext, point, dir)])
  ];
}

/** Asks Windows to create a file or a folder. */
function createFile(ext, point, dir) {
  state.nameInputPoint = point;
  state.newItemPoint = dir ? null : point;
  sendToHost({ t: 'nueva', ext, ...(dir ? { dir } : {}) });
}

/** "New" submenu. */
export function newFileMenu(point, dir) {
  return {
    sub: dir ? T('Nuevo aquí dentro') : T('Nuevo'),
    icon: 'plus',
    close: true,
    rows: () => newFileRows(point, dir)
  };
}
