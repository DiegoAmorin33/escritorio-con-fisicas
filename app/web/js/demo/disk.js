/**
 * The pretend disk of the browser demo: a small tree of files that lives in memory. It follows the
 * same rules as the real program: nothing is ever replaced, and names are never repeated.
 *
 * A node is {name, ext, icon, key?, children?}. The path always uses `name`, so it does not change
 * with the language; `key` is the Spanish text that is translated to show it.
 */
import { T } from '../core/i18n.js';

export const DESKTOP_PATH = 'C:\\Demo\\Desktop';

const FORBIDDEN_CHARACTERS = /[\\/:*?"<>|]/;

/** The name of a file inside its folder, with its extension. */
function fileNameOf(node) {
  return node.name + node.ext;
}

/**
 * The name as Windows would show it, without the extension. Only a ZIP keeps it, to tell it apart
 * from the folder that comes out of it.
 */
export function displayName(node) {
  return (node.key ? T(node.key) : node.name) + (node.ext === '.zip' ? node.ext : '');
}

/** The path of the folder that contains a path. */
function parentOf(path) {
  return path.slice(0, path.lastIndexOf('\\'));
}

/** Creates a disk with the given files on the desktop and in the recycle bin. */
export function createDisk({ desktop, recycled = [] }) {
  const root = { children: desktop };

  /** The node at a path, or undefined. */
  function find(path) {
    if (path === DESKTOP_PATH) {
      return root;
    }
    if (!path?.startsWith(DESKTOP_PATH + '\\')) {
      return undefined;
    }
    let node = root;
    for (const part of path.slice(DESKTOP_PATH.length + 1).split('\\')) {
      node = node?.children?.find(child => fileNameOf(child) === part);
    }
    return node;
  }

  /** What is inside a folder, as [path, node] pairs, or null if it is not a folder. */
  function list(folderPath) {
    const folder = find(folderPath);
    return folder?.children
      ? folder.children.map(node => [`${folderPath}\\${fileNameOf(node)}`, node])
      : null;
  }

  /** Is that name taken in the folder? Capitals do not count, as in Windows. */
  function isTaken(folder, fileName, except) {
    return folder.children.some(
      node => node !== except && fileNameOf(node).toLowerCase() === fileName.toLowerCase()
    );
  }

  /** Adds a node with the first free name, and returns its path. */
  function add(folderPath, node) {
    const folder = find(folderPath);
    const wanted = node.name;
    for (let i = 2; isTaken(folder, fileNameOf(node)); i++) {
      node.name = `${wanted} (${i})`;
      delete node.key;
    }
    folder.children.push(node);
    return `${folderPath}\\${fileNameOf(node)}`;
  }

  /** Takes a node out of its folder. */
  function detach(path) {
    const siblings = find(parentOf(path)).children;
    return siblings.splice(siblings.indexOf(find(path)), 1)[0];
  }

  /** Moves a file to another folder. Returns {path} or {error}. */
  function move(path, folderPath) {
    const node = find(path);
    const folder = find(folderPath);
    if (!node || node === root) {
      return { error: T('Ese archivo ya no está donde estaba') };
    }
    if (!folder?.children) {
      return { error: T('Esa carpeta ya no existe') };
    }
    if (folder.children.includes(node)) {
      return { error: T('“{0}” ya está ahí', displayName(node)) };
    }
    if (`${folderPath}\\`.startsWith(`${path}\\`)) {
      return { error: T('Una carpeta no se puede meter dentro de sí misma') };
    }
    if (isTaken(folder, fileNameOf(node))) {
      return {
        error: T('Ya hay algo llamado “{0}” en ese sitio, así que no se movió', displayName(node))
      };
    }
    folder.children.push(detach(path));
    return { path: `${folderPath}\\${fileNameOf(node)}` };
  }

  /** Changes the name of a file, which keeps its extension. Returns {path} or {error}. */
  function rename(path, requestedName) {
    const node = find(path);
    if (!node || node === root) {
      return { error: T('Ese archivo ya no está donde estaba') };
    }
    const typed = (requestedName || '').trim().replace(/[. ]+$/, '');
    const clean = node.ext && typed.endsWith(node.ext) ? typed.slice(0, -node.ext.length) : typed;
    if (!clean || FORBIDDEN_CHARACTERS.test(clean)) {
      return { error: T('Ese nombre no vale: no puede llevar {0}', '\\ / : * ? " < > |') };
    }
    if (isTaken(find(parentOf(path)), clean + node.ext, node)) {
      return { error: T('Ya hay algo llamado “{0}”', clean) };
    }
    node.name = clean;
    delete node.key;
    return { path: `${parentOf(path)}\\${fileNameOf(node)}` };
  }

  /** Puts a file of the desktop or of a folder in the recycle bin. */
  function recycle(path) {
    if (find(path) && find(path) !== root) {
      recycled.push(detach(path));
      return true;
    }
    return false;
  }

  /** Returns to the desktop everything in the recycle bin, and says how many things there were. */
  function emptyRecycleBinToDesktop() {
    const nodes = recycled.splice(0);
    nodes.forEach(node => add(DESKTOP_PATH, node));
    return nodes.length;
  }

  /** Finds what is inside the folders (not on the desktop itself) by the words of its name. */
  function search(words) {
    const results = [];
    const visit = folderPath => {
      for (const [path, node] of list(folderPath)) {
        const name = displayName(node).toLowerCase();
        if (folderPath !== DESKTOP_PATH && words.every(word => name.includes(word))) {
          results.push([path, node]);
        }
        if (node.children) {
          visit(path);
        }
      }
    };
    visit(DESKTOP_PATH);
    return results;
  }

  return {
    find,
    list,
    add,
    move,
    rename,
    recycle,
    emptyRecycleBinToDesktop,
    search,
    parentOf,
    toJSON: () => ({ desktop: root.children, recycled })
  };
}
