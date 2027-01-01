import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.self ??= globalThis; // the translations are read from there
const { createDisk, DESKTOP_PATH, displayName } = await import('../../app/web/js/demo/disk.js');

const at = (...parts) => [DESKTOP_PATH, ...parts].join('\\');

function sampleDisk() {
  return createDisk({
    desktop: [
      { name: 'Notes', ext: '.txt', icon: 'text' },
      { name: 'Photos', ext: '', icon: 'folder', children: [{ name: 'Sea', ext: '.jpg' }] }
    ]
  });
}

test('moves a file into a folder and back', () => {
  const disk = sampleDisk();
  assert.equal(disk.move(at('Notes.txt'), at('Photos')).path, at('Photos', 'Notes.txt'));
  assert.equal(disk.find(at('Notes.txt')), undefined);
  assert.equal(disk.move(at('Photos', 'Notes.txt'), DESKTOP_PATH).path, at('Notes.txt'));
});

test('never puts a folder inside itself nor repeats a name', () => {
  const disk = sampleDisk();
  assert.ok(disk.move(at('Photos'), at('Photos')).error);
  disk.add(at('Photos'), { name: 'Notes', ext: '.txt' });
  assert.ok(disk.move(at('Notes.txt'), at('Photos')).error);
  assert.equal(disk.list(DESKTOP_PATH).length, 2);
  assert.equal(disk.add(DESKTOP_PATH, { name: 'notes', ext: '.txt' }), at('notes (2).txt'));
});

test('renames keeping the extension, and refuses bad names', () => {
  const disk = sampleDisk();
  const { path } = disk.rename(at('Notes.txt'), ' Ideas. ');
  assert.equal(path, at('Ideas.txt'));
  assert.equal(displayName(disk.find(path)), 'Ideas');
  for (const name of ['', 'a/b', 'what?']) {
    assert.ok(disk.rename(path, name).error);
  }
});

test('the recycle bin gives back what was deleted', () => {
  const disk = sampleDisk();
  assert.ok(disk.recycle(at('Photos', 'Sea.jpg')));
  assert.equal(disk.recycle(at('Photos', 'Sea.jpg')), false);
  assert.equal(disk.emptyRecycleBinToDesktop(), 1);
  assert.ok(disk.find(at('Sea.jpg')));
});

test('searches inside folders only, and survives being saved', () => {
  const disk = createDisk(JSON.parse(JSON.stringify(sampleDisk())));
  assert.deepEqual(
    disk.search(['se']).map(([path]) => path),
    [at('Photos', 'Sea.jpg')]
  );
  assert.deepEqual(disk.search(['notes']), []);
});
