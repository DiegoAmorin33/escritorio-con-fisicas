/**
 * Translations: every text of the page and of the Windows program is in the five dictionaries.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const APP = new URL('../../app/', import.meta.url);
const LANGUAGES = ['en', 'pt', 'fr', 'de', 'it'];

// Languages are called by their own name, and "fps" is the same everywhere.
const SAME_IN_ALL = /^(\d+ fps|Español|English|Português|Français|Deutsch|Italiano)$/;

const read = path => readFileSync(new URL(path, APP), 'utf8');
const placeholders = text => (text.match(/\{\d\}/g) ?? []).sort().join();

/** The entries as they are written, because an object would hide the repeated ones. */
function readEntries(language) {
  const script = read(`web/idioma-${language}.js`);
  const json = script.slice(script.indexOf('{')).trim().replace(/;$/, '');
  JSON.parse(json); // the Windows program reads it as JSON
  return [...json.matchAll(/("(?:[^"\\]|\\.)*")\s*:\s*("(?:[^"\\]|\\.)*")/g)].map(match => [
    JSON.parse(match[1]),
    JSON.parse(match[2])
  ]);
}

/** All the source code, C# and JavaScript, except for the dictionaries. */
function readSources() {
  return readdirSync(APP, { recursive: true })
    .map(path => path.replaceAll('\\', '/'))
    .filter(path => /^(?!bin\/|obj\/|out\/).+\.cs$|^web\/js\/.+\.js$/.test(path))
    .map(read)
    .join('\n');
}

/** The keys written directly inside T('…') or T("…"), also when the line is broken after the parenthesis. */
function findKeys(source) {
  const calls = source.matchAll(/(?<![\w$.])T\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g);
  return [...calls].map(([, single, double]) => unescape(single ?? double));
}

function unescape(text) {
  return text.replace(/\\(.)/g, (_, character) => (character === 'n' ? '\n' : character));
}

/** The texts and labels of index.html that i18n.js translates. */
function findPageTexts() {
  const html = read('web/index.html');
  const body = html.slice(html.indexOf('<body')).replace(/<script.*?<\/script>/gs, '');
  const texts = [...body.matchAll(/>([^<]+)</g), ...html.matchAll(/<title>([^<]+)</g)];
  const labels = body.matchAll(/\s(?:aria-label|title|placeholder)="([^"]*)"/g);
  return [...texts, ...labels]
    .map(match => match[1].trim())
    .filter(text => /\p{L}{2}/u.test(text) && !SAME_IN_ALL.test(text));
}

const source = readSources();
const page = findPageTexts();
const used = new Set([...findKeys(source), ...page]);

test('the search finds the texts of both parts of the program', () => {
  assert.ok(page.length > 30);
  assert.ok(used.has('Abriendo {0}…'), 'JavaScript');
  assert.ok(used.has('Buscar actualizaciones'), 'C#');
});

for (const language of LANGUAGES) {
  const entries = readEntries(language);
  const dictionary = new Map(entries);

  test(`${language}: nothing is missing or repeated`, () => {
    assert.deepEqual(
      [...used].filter(key => !dictionary.has(key)),
      []
    );
    assert.equal(dictionary.size, entries.length);
  });

  test(`${language}: translations keep the placeholders`, () => {
    const wrong = entries.filter(
      ([key, text]) => !text.trim() || placeholders(key) !== placeholders(text)
    );
    assert.deepEqual(wrong, []);
  });

  test(`${language}: nothing is left over`, () => {
    // Some keys are kept in lists and translated later, so it is enough that they are written somewhere
    const isWritten = key => source.includes(JSON.stringify(key).slice(1, -1).replace(/\\"/g, '"'));
    assert.deepEqual(
      [...dictionary.keys()].filter(key => !used.has(key) && !isWritten(key)),
      []
    );
  });
}
