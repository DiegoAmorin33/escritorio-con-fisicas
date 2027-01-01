/**
 * What the browser demo remembers: its pretend disk, the chosen language and the backups.
 */

// Not the prefix of the program's own keys: "Start over" and the backups only touch those.
const PREFIX = 'physics-desktop-demo:';

const MOST_BACKUPS = 6;

/** A stand-in for localStorage and sessionStorage that forgets everything on leaving the page. */
function createMemoryStorage() {
  const memory = {};
  const methods = {
    getItem: key => (Object.hasOwn(memory, key) ? memory[key] : null),
    setItem: (key, value) => {
      memory[key] = String(value);
    },
    removeItem: key => {
      delete memory[key];
    }
  };
  // Not enumerable, because Object.keys() must only list what was stored
  for (const [name, value] of Object.entries(methods)) {
    Object.defineProperty(memory, name, { value });
  }
  return memory;
}

/** If the browser blocks its storage, replaces it so that the program works anyway. */
export function ensureStorage() {
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      self[name].setItem(PREFIX + 'test', '1');
      self[name].removeItem(PREFIX + 'test');
    } catch {
      Object.defineProperty(self, name, { value: createMemoryStorage(), configurable: true });
    }
  }
}

/** Reads a stored value, or null if it is missing or broken. */
export function readValue(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

/** Stores a value and says whether it fitted. */
export function writeValue(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Is there anything saved by the program from an earlier visit? */
export function hasSavedDesktop() {
  return localStorage.getItem('escritorio-fisico') !== null;
}

/** The stored backups, newest first: [{id, content, isBeforeChange}]. The id is its date. */
export function readBackups() {
  const backups = readValue('backups');
  return Array.isArray(backups) ? backups.filter(backup => backup?.id && backup.content) : [];
}

/** Stores a backup. If it does not fit, the oldest ones make room for it. */
export function addBackup(content, isBeforeChange) {
  const backups = readBackups();
  if (backups[0]?.content === content) {
    return;
  }
  backups.unshift({ id: String(Date.now()), content, isBeforeChange });
  backups.length = Math.min(backups.length, MOST_BACKUPS);
  while (backups.length && !writeValue('backups', backups)) {
    backups.pop();
  }
}

/** Is the backup of today missing? */
export function isBackupDue() {
  const latest = readBackups().find(backup => !backup.isBeforeChange);
  return !latest || new Date(+latest.id).toDateString() !== new Date().toDateString();
}
