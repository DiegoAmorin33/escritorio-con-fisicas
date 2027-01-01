/**
 * Windows folders: which ones keep their order if they go missing, and how they are searched for.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import './helpers.js';

const sent = [];
globalThis.APP.port.postMessage = text => sent.push(JSON.parse(text));

const { hasOrder, onFolderFound, onFolderLost } = await import('../../app/web/js/files/folders.js');
const { isZip } = await import('../../app/web/js/files/unzip.js');
const { state } = await import('../../app/web/js/core/state.js');

const DIR = 'C:\\Games';

beforeEach(() => {
  sent.length = 0;
  state.items = [];
});

test('only a sorted Windows folder has an order to keep', () => {
  assert.equal(hasOrder({ dir: DIR, inside: [{ name: 'a' }] }), false);
  assert.equal(hasOrder({ dir: DIR, inside: [{ name: 'a', rar: 0 }] }), true);
  assert.equal(hasOrder({ dir: DIR, inside: [], view: 'tier' }), true);
  assert.equal(hasOrder({ dir: DIR, inside: [], gacha: true }), true);
  assert.equal(hasOrder({ inside: [{ rar: 0 }] }), false, 'a box is not a Windows folder');
});

test('a lost folder is searched for by the names of its files, without their paths', () => {
  const box = {
    dir: DIR,
    full: true,
    inside: [{ file: `${DIR}\\Chess.lnk` }, { file: `${DIR}\\Old games\\Ludo 2.0.exe` }]
  };
  const emptyCopy = { dir: DIR, full: true, inside: [] };
  state.items = [emptyCopy, box];
  onFolderLost(DIR);
  assert.deepEqual(sent, [{ t: 'hallar', dir: DIR, nombres: ['Chess.lnk', 'Ludo 2.0.exe'] }]);
  assert.deepEqual(
    state.items.map(({ lost, full }) => [lost, full]),
    [
      [1, false],
      [1, false]
    ]
  );
});

test('if the folder was still there, its content is asked for again', () => {
  const box = { dir: DIR, lost: 2, inside: [] };
  state.items = [box];
  onFolderFound({ dir: DIR, ok: true, a: DIR });
  assert.equal(box.lost, 0);
  assert.deepEqual(sent, [{ t: 'dir', dir: DIR, max: 300 }]);
});

test('compressed files are recognised by their extension', () => {
  assert.equal(isZip({ file: 'C:\\a.ZIP', name: 'a' }), true);
  assert.equal(isZip({ file: 'C:\\a.7z', name: 'a' }), true);
  assert.equal(isZip({ file: 'C:\\zip.txt', name: 'zip' }), false);
  assert.equal(isZip({ file: 'C:\\a.zip', name: 'a', kind: 'box' }), false);
});
