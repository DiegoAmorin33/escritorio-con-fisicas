/**
 * Data stored in the browser (localStorage), with safe access.
 */

// Prefix of all our keys in localStorage.
const STORAGE_KEY = 'escritorio-fisico';

// The browser may refuse to read or write. The program then carries on without saving.
export const storage = {
  get(key) {
    try {
      return localStorage.getItem(STORAGE_KEY + key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(STORAGE_KEY + key, value);
      return true;
    } catch {
      return false;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(STORAGE_KEY + key);
    } catch {
      // not allowed
    }
  },
  keys() {
    try {
      return Object.keys(localStorage)
        .filter(key => key.startsWith(STORAGE_KEY))
        .map(key => key.slice(STORAGE_KEY.length));
    } catch {
      return [];
    }
  },
  all() {
    try {
      return JSON.stringify(
        Object.fromEntries(
          Object.keys(localStorage)
            .filter(key => key.startsWith(STORAGE_KEY))
            .map(key => [key.slice(STORAGE_KEY.length), localStorage.getItem(key)])
        )
      );
    } catch {
      return '';
    }
  },
  clear() {
    try {
      Object.keys(localStorage)
        .filter(key => key.startsWith(STORAGE_KEY))
        .forEach(key => localStorage.removeItem(key));
    } catch {
      // not allowed
    }
  }
};
