/**
 * Languages. The interface is written in Spanish, and each Spanish text is the key of its
 * translation: T('Abrir') returns 'Open' if the chosen language is English.
 */

// From translated text to its Spanish key (menus choose their icon by the key).
const keyByTranslation = new Map();

/** The current language: es, en, pt, fr, de or it. */
export let language = 'es';

/** Translates a text. The gaps {0}, {1}… are filled with the values passed after it. */
export function T(key, ...values) {
  const translated = self.TEXTOS?.[key] ?? key;
  if (values.length) {
    return translated.replace(/\{(\d)\}/g, (_, index) => values[index]);
  }
  if (translated !== key && !keyByTranslation.has(translated)) {
    keyByTranslation.set(translated, key);
  }
  return translated;
}

/** The Spanish key of a text that is already translated. */
export function originalText(translated) {
  return keyByTranslation.get(translated) ?? translated;
}

/** Loads the dictionary of a language, unless it is already there. Spanish does not need one. */
export async function loadDictionary(code) {
  if (code !== 'es' && !self.TEXTOS) {
    await loadScript(`idioma-${code}.js`);
  }
}

/** Loads the dictionary of a language and translates what is already written on the page. */
export async function loadLanguage(code) {
  if (!code || code === 'es') {
    return;
  }
  await loadDictionary(code);
  if (!self.TEXTOS) {
    return; // without a dictionary it stays in Spanish
  }
  language = code;
  document.documentElement.lang = code;
  document.title = T(document.title);
  translatePage();
}

/** Adds a JavaScript file to the page and waits for it to finish (also if it does not exist). */
function loadScript(source) {
  return new Promise(resolve => {
    const script = document.createElement('script');
    script.src = source;
    script.onload = resolve;
    script.onerror = resolve;
    document.body.append(script);
  });
}

/** Translates the texts and the labels in the page's HTML. */
function translatePage() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.data.trim();
    if (text && node.parentNode.tagName !== 'SCRIPT') {
      node.data = node.data.replace(text, () => T(text));
    }
  }
  const attributes = ['aria-label', 'title', 'placeholder'];
  for (const element of document.body.querySelectorAll('[aria-label],[title],[placeholder]')) {
    for (const attribute of attributes) {
      if (element.hasAttribute(attribute)) {
        element.setAttribute(attribute, T(element.getAttribute(attribute)));
      }
    }
  }
}
