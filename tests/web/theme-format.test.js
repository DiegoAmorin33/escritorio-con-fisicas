/**
 * Theme files: what goes into them, what must never go, and what happens with hostile ones.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import {
  MAX_IMAGE_CHARS,
  MAX_THEME_CHARS,
  buildTheme,
  cleanTheme,
  placeTheme
} from '../../app/web/js/saving/theme-format.js';

const ALLOWED = {
  textures: ['Madera clara', 'Madera oscura', 'Metal', 'Piedra', 'Pino', 'Roble', 'Nogal'],
  materials: ['normal', 'rubber', 'heavy', 'light'],
  binSkins: ['steel', 'goal', 'hoop', 'plain']
};
const PICTURE = 'data:image/png;base64,iVBORw0KGgo=';
const SCREEN = { w: 2560, h: 1440 };
const SQUARE = [
  [
    [
      [1280, 720],
      [1536, 720],
      [1536, 1440],
      [1280, 1440]
    ]
  ]
];

/** A desktop where everything the user can name or link is called "secret". */
function createDesktop(changes = {}) {
  const secret = { name: 'secret name', file: 'C:\\Users\\secret\\a.lnk', id: 987654 };
  return {
    ...secret,
    name: 'My theme',
    screen: SCREEN,
    menu: 'dark',
    gravity: 1.2,
    bounciness: 0.3,
    background: { type: 'windows', source: 'secret wallpaper' },
    panel: { ...secret, color: '#17414f', op: 88, dim: 25, blur: 0 },
    bin: { ...secret, skin: 'steel', x: 2400, y: 1320, w: 160, h: 120, z: 5, win: secret },
    shelves: [
      { ...secret, x: 256, y: 144, w: 512, h: 144, z: 5, angle: 0, tex: 'img170secret' },
      { ...secret, x: 0, y: 720, w: 256, h: 18, z: 3, angle: 0, tex: 'Pino', tint: '#AA5500' }
    ],
    shapes: [
      {
        ...secret,
        pin: true,
        dens: 1,
        mat: 'normal',
        bits: [{ ...secret, z: 5, tint: '#ff9f43', hollow: true, w: 12, polys: SQUARE }]
      }
    ],
    waters: [{ ...secret, polys: SQUARE, tint: '#2f9fe0', op: 60, z: 5, move: 1 }],
    nails: [
      { ...secret, x: 1280, y: 144, len: 144, z: 5 },
      { ...secret, x: 763, y: 144, len: 144, z: 5, group: 7, slot: 1, gap: 63 },
      { ...secret, x: 700, y: 144, len: 144, z: 5, group: 7, slot: 0, gap: 63 }
    ],
    items: [{ ...secret, inside: [secret], tiers: [['secret tier', '#ffffff']] }],
    trash: [secret],
    imageOf: () => PICTURE,
    ...changes
  };
}

const read = theme => cleanTheme(JSON.stringify(theme), ALLOWED);

/** A valid theme with something changed. */
function changed(edit) {
  const theme = JSON.parse(JSON.stringify(buildTheme(createDesktop())));
  edit(theme);
  return theme;
}

test('a theme contains no names, paths, ids or anything of the icons', () => {
  const text = JSON.stringify(buildTheme(createDesktop()));
  assert.doesNotMatch(text, /secret|Users|lnk|987654|img170/i);
});

test('the Windows wallpaper is never included, but the image chosen by the user is', () => {
  assert.deepEqual(read(buildTheme(createDesktop())).background, { type: 'windows' });
  const background = { type: 'image', image: PICTURE };
  assert.deepEqual(read(buildTheme(createDesktop({ background }))).background, background);
});

test('what is saved can be opened, and it is the same', () => {
  const theme = buildTheme(createDesktop());
  assert.deepEqual(JSON.parse(JSON.stringify(read(theme))), JSON.parse(JSON.stringify(theme)));
});

test('a texture whose picture was lost is left out', () => {
  const theme = read(buildTheme(createDesktop({ imageOf: () => undefined })));
  assert.equal(theme.shelves[0].tex, undefined);
  assert.deepEqual(theme.textures, []);
});

test('everything keeps its proportions on a smaller screen', () => {
  const placed = placeTheme(read(buildTheme(createDesktop())), { w: 1280, h: 720 });
  const { x, y, w, h } = placed.shelves[0];
  assert.deepEqual([x, y, w, h], [128, 72, 256, 72]);
  assert.deepEqual(placed.waters[0].polys[0][0][2], [768, 720]);
  assert.equal(placed.nails[0].x, 640);
  assert.deepEqual([Math.round(placed.cradles[0].x), placed.cradles[0].count], [350, 2]);
});

test('a bin in a corner stays in the corner', () => {
  const { x, y } = read(buildTheme(createDesktop())).bin;
  assert.deepEqual([x, y], [1, 1]);
});

test('things outside the screen do not make a theme that cannot be opened', () => {
  const shelves = [{ x: -99999, y: 99999, w: 99999, h: 18, z: 5, angle: 40, tex: 'Metal' }];
  assert.ok(read(buildTheme(createDesktop({ shelves }))));
});

test('unknown fields are dropped', () => {
  const theme = changed(data => {
    data.script = 'x';
    data.shelves[0].file = 'x';
    data.shapes[0].bits[0].name = 'x';
  });
  const clean = read(theme);
  assert.ok(!('script' in clean));
  assert.ok(!('file' in clean.shelves[0]));
  assert.ok(!('name' in clean.shapes[0].bits[0]));
});

test('a theme cannot touch the prototype of the objects', () => {
  const text = JSON.stringify(buildTheme(createDesktop()));
  const clean = cleanTheme(
    text.replace('{', '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},'),
    ALLOWED
  );
  assert.ok(clean);
  assert.equal(clean.polluted, undefined);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.getPrototypeOf(clean), Object.prototype);
});

const HOSTILE = {
  'another type': data => (data.type = 'other'),
  'another version': data => (data.version = 2),
  'a missing bin': data => delete data.bin,
  'a list that is an object': data => (data.shelves = { length: 1 }),
  'an unknown texture': data => (data.shelves[0].tex = '__proto__'),
  'a texture that is not in the file': data => (data.shelves[0].tex = 5),
  'an unknown bin': data => (data.bin.skin = 'constructor'),
  'a colour with CSS': data => (data.window.color = '#17414f;background:url(//x)'),
  'a number out of range': data => (data.gravity = 1000),
  'a number as text': data => (data.gravity = '1'),
  'no number at all': data => (data.shelves[0].x = null),
  'a depth with decimals': data => (data.shelves[0].z = 1.5),
  'a very long name': data => (data.name = 'x'.repeat(61)),
  'a name that is not text': data => (data.name = { toString: 'x' }),
  'too many shelves': data => (data.shelves = Array(201).fill(data.shelves[0])),
  'too many points': data => (data.waters[0].polys[0][0] = Array(4001).fill([0, 0])),
  'a polygon with two points': data => data.waters[0].polys[0][0].splice(2),
  'an image from the internet': data => (data.textures[0] = 'https://example.com/a.png'),
  'an SVG image': data => (data.textures[0] = 'data:image/svg+xml;base64,PHN2Zz4='),
  'an image with quotes': data => (data.textures[0] = PICTURE + '" onerror="alert(1)'),
  'a huge image': data =>
    (data.background = {
      type: 'image',
      image: 'data:image/png;base64,' + 'A'.repeat(MAX_IMAGE_CHARS)
    })
};

for (const [name, edit] of Object.entries(HOSTILE)) {
  test('refused: ' + name, () => assert.equal(read(changed(edit)), null));
}

test('refused: what is not a theme at all', () => {
  const others = [
    undefined,
    null,
    5,
    '',
    '{',
    'null',
    '[]',
    '"x"',
    ' '.repeat(MAX_THEME_CHARS + 1)
  ];
  for (const text of others) {
    assert.equal(cleanTheme(text, ALLOWED), null);
  }
});

test('names lose control characters and direction marks', () => {
  assert.equal(read(changed(data => (data.name = ' a\u202E\u0000b\n '))).name, 'ab');
});

test('the example themes are valid', () => {
  const folder = new URL('../../themes/', import.meta.url);
  const files = readdirSync(folder).filter(file => file.endsWith('.theme.json'));
  assert.ok(files.length >= 2);
  for (const file of files) {
    assert.ok(cleanTheme(readFileSync(new URL(file, folder), 'utf8'), ALLOWED), file);
  }
});
