/**
 * The drawings of the browser demo: its icons and its wallpaper. All of them are simple shapes made
 * for this demo, as SVG text turned into image addresses.
 */

/** Turns the inside of an SVG into an image address. */
function toDataUrl(body, width = 128, height = 128) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

/** A vertical gradient called "g", to paint the main shape of an icon. */
function gradient(top, bottom) {
  return `<linearGradient id="g" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
}

/** An icon on a rounded square. */
function tile(top, bottom, drawing) {
  return `${gradient(top, bottom)}<rect x="6" y="6" width="116" height="116" rx="28" fill="url(#g)"/>${drawing}`;
}

/** An icon on a circle. */
function disc(top, bottom, drawing) {
  return `${gradient(top, bottom)}<circle cx="64" cy="64" r="59" fill="url(#g)"/>${drawing}`;
}

/** A photo with a white frame. The drawing fills a 104 x 84 area. */
function framedPhoto(sky, drawing) {
  return `<rect x="4" y="14" width="120" height="100" rx="8" fill="#fbf8f1"/><svg x="12" y="22" width="104" height="84"><rect width="104" height="84" fill="${sky}"/>${drawing}</svg>`;
}

const PHOTOS = {
  mountain: framedPhoto(
    '#a9d6e8',
    '<path d="M0 84 38 22 64 62 78 42l26 42z" fill="#4d6a83"/><path d="M38 22 26 42l9-3 6 6 9-4z" fill="#fff"/>'
  ),
  forest: framedPhoto(
    '#cfe7c4',
    '<path d="M22 18 42 66H2zM56 8l22 58H34zM88 24l18 42H70z" fill="#2f7a4f"/><path d="M0 64h104v20H0z" fill="#1f5638"/>'
  ),
  city: framedPhoto(
    '#f5b48a',
    '<path d="M6 84V38h20v46zM32 84V18h22v66zM60 84V44h16v40zM80 84V28h18v56z" fill="#3b3f63"/><path d="M38 26h4v6h-4zM46 38h4v6h-4zM12 46h4v6h-4zM86 38h4v6h-4zM86 54h4v6h-4zM38 52h4v6h-4z" fill="#ffd77a"/>'
  ),
  desert: framedPhoto(
    '#fbd9a0',
    '<circle cx="80" cy="22" r="11" fill="#fff3d2"/><path d="M0 60q30-24 58-6t46-8v38H0z" fill="#dd8f4b"/><path d="M0 74q40-18 104-2v12H0z" fill="#b96c34"/>'
  ),
  night: framedPhoto(
    '#1c2550',
    '<path d="M70 14a16 16 0 1 0 14 24 14 14 0 0 1-14-24z" fill="#ffe9a8"/><path d="M16 16h3v3h-3zM36 34h3v3h-3zM52 12h3v3h-3zM24 48h3v3h-3z" fill="#fff"/><path d="M0 70q26-16 52-4t52-6v24H0z" fill="#0e1430"/>'
  ),
  beach: framedPhoto(
    '#9fdcec',
    '<path d="M0 44h104v22H0z" fill="#2f9fc0"/><path d="M0 66q50-14 104 0v18H0z" fill="#f3d9a0"/><path d="M58 40h36a18 18 0 0 0-36 0z" fill="#ef6a5a"/><path d="M75 38h3v34h-3z" fill="#7a4a2a"/>'
  ),
  island: framedPhoto(
    '#b9e6ee',
    '<path d="M0 56h104v28H0z" fill="#2a8fb0"/><path d="M20 62q32-20 64 0z" fill="#efd196"/><path d="M50 56q6-18 2-32h5q3 16 0 32z" fill="#7a4a2a"/><path d="M54 26q-16-10-24 4 14-4 24-4 12 0 24 6-6-16-24-6z" fill="#2f8a55"/>'
  ),
  sunset: framedPhoto(
    '#f39a6b',
    '<circle cx="52" cy="48" r="20" fill="#ffe08a"/><path d="M0 50h104v34H0z" fill="#6a4a80"/><path d="M36 58h32v3H36zM42 66h20v3H42z" fill="#ffc98a"/>'
  )
};

const ICONS = {
  folder:
    '<path d="M8 32q0-10 10-10h28l12 12h52q10 0 10 10v56q0 10-10 10H18q-10 0-10-10z" fill="#e0a03a"/><path d="M8 50h112v50q0 10-10 10H18q-10 0-10-10z" fill="#ffd166"/>',
  globe: disc(
    '#5cc3f0',
    '#1f6fb8',
    '<g fill="none" stroke="#fff" stroke-width="6"><circle cx="64" cy="64" r="38"/><ellipse cx="64" cy="64" rx="17" ry="38"/><path d="M26 64h76"/></g>'
  ),
  music: disc(
    '#ff8a80',
    '#d63864',
    '<path d="M50 36 92 28v50h-8V46l-26 5v37h-8z" fill="#fff"/><ellipse cx="46" cy="88" rx="13" ry="10" fill="#fff"/><ellipse cx="80" cy="79" rx="13" ry="10" fill="#fff"/>'
  ),
  text: '<path d="M22 6h58l28 28v82q0 6-6 6H26q-6 0-6-6V12q0-6 6-6z" fill="#fbf8f1"/><path d="M80 6v22q0 6 6 6h22z" fill="#d8cfba"/><path d="M36 50h56M36 66h56M36 82h56M36 98h34" stroke="#6b7f88" stroke-width="6" stroke-linecap="round"/>',
  gamepad: `${gradient('#9a7bff', '#5a3fd0')}<path d="M38 34h52q26 0 32 40 4 28-14 28-8 0-18-16H38q-10 16-18 16Q2 102 6 74q6-40 32-40z" fill="url(#g)"/><path d="M42 50v24M30 62h24" stroke="#fff" stroke-width="8" stroke-linecap="round"/><circle cx="82" cy="70" r="6" fill="#ffd166"/><circle cx="96" cy="56" r="6" fill="#ff8a80"/>`,
  mail: `${gradient('#fff7e6', '#f0d9a8')}<rect x="6" y="24" width="116" height="82" rx="12" fill="url(#g)"/><path d="m10 32 54 42 54-42" fill="none" stroke="#d9783c" stroke-width="8" stroke-linejoin="round"/>`,
  zip: '<path d="M22 6h84q6 0 6 6v104q0 6-6 6H22q-6 0-6-6V12q0-6 6-6z" fill="#3fa796"/><path d="M54 6h20v62H54z" fill="#2a7568"/><path d="M56 10h8v7h-8zM64 19h8v7h-8zM56 28h8v7h-8zM64 37h8v7h-8zM56 46h8v7h-8z" fill="#e8f5ec"/><rect x="50" y="58" width="28" height="36" rx="7" fill="#ffd166"/><rect x="59" y="72" width="10" height="14" rx="3" fill="#2a7568"/>',
  camera: `${gradient('#5d6b7a', '#333d49')}<path d="M44 22h40l8 14h20q10 0 10 10v52q0 10-10 10H16q-10 0-10-10V46q0-10 10-10h20z" fill="url(#g)"/><circle cx="64" cy="70" r="27" fill="#e9eef2"/><circle cx="64" cy="70" r="19" fill="#2f86b5"/><circle cx="57" cy="63" r="6" fill="#fff"/><circle cx="106" cy="50" r="5" fill="#ff8a80"/>`,
  calendar:
    '<rect x="8" y="16" width="112" height="106" rx="14" fill="#fbf8f1"/><path d="M8 48V30q0-14 14-14h84q14 0 14 14v18z" fill="#e4574c"/><path d="M36 6v22M92 6v22" stroke="#39424c" stroke-width="8" stroke-linecap="round"/><path d="M28 62h16v14H28zM56 62h16v14H56zM84 62h16v14H84zM28 90h16v14H28zM84 90h16v14H84z" fill="#c9d2d6"/><path d="M56 90h16v14H56z" fill="#e4574c"/>',
  chat: `${gradient('#6fd08c', '#2a9a63')}<path d="M64 10c34 0 58 20 58 47s-24 47-58 47q-8 0-16-2l-26 18 4-28C13 84 6 72 6 57c0-27 24-47 58-47z" fill="url(#g)"/><g fill="#fff"><circle cx="40" cy="58" r="8"/><circle cx="64" cy="58" r="8"/><circle cx="88" cy="58" r="8"/></g>`,
  palette:
    '<path d="M64 8c34 0 58 22 58 50 0 20-16 28-32 26-12-2-18 6-12 16 5 9 0 20-14 20C30 120 6 96 6 64S30 8 64 8z" fill="#e9c38f"/><circle cx="38" cy="50" r="10" fill="#e4574c"/><circle cx="64" cy="34" r="10" fill="#ffd166"/><circle cx="92" cy="48" r="10" fill="#3fa796"/><circle cx="36" cy="80" r="10" fill="#2f86b5"/>',
  map: tile(
    '#bfe3a6',
    '#7cc07c',
    '<path d="M6 84q40-30 116-22" fill="none" stroke="#fff" stroke-width="12"/><path d="M40 6v116" stroke="#fff" stroke-width="8"/><path d="M80 100C62 76 54 66 54 52a26 26 0 0 1 52 0c0 14-8 24-26 48z" fill="#e4574c"/><circle cx="80" cy="52" r="10" fill="#fff"/>'
  ),
  calculator:
    '<rect x="18" y="6" width="92" height="116" rx="16" fill="#39424c"/><rect x="30" y="18" width="68" height="24" rx="5" fill="#bfe3c8"/><g fill="#e9eef2"><rect x="30" y="52" width="18" height="16" rx="4"/><rect x="55" y="52" width="18" height="16" rx="4"/><rect x="30" y="74" width="18" height="16" rx="4"/><rect x="55" y="74" width="18" height="16" rx="4"/><rect x="30" y="96" width="43" height="16" rx="4"/></g><rect x="80" y="52" width="18" height="38" rx="4" fill="#8b98a3"/><rect x="80" y="96" width="18" height="16" rx="4" fill="#ff9f43"/>',
  video: tile('#ff9d5c', '#e0533c', '<path d="M48 38v52l44-26z" fill="#fff"/>'),
  clock:
    '<circle cx="64" cy="64" r="58" fill="#2b5d73"/><circle cx="64" cy="64" r="46" fill="#fbf8f1"/><path d="M64 36v28l20 12" fill="none" stroke="#2b5d73" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="64" r="6" fill="#e4574c"/>',
  chess: tile(
    '#f3e3c3',
    '#cfa974',
    '<circle cx="64" cy="38" r="15" fill="#39424c"/><path d="M50 54h28l-6 10q2 18 12 28H44q10-10 12-28zM38 94h52v12H38z" fill="#39424c"/>'
  ),
  dice: tile(
    '#ff7f7f',
    '#c93a4a',
    '<g fill="#fff"><circle cx="38" cy="38" r="10"/><circle cx="90" cy="38" r="10"/><circle cx="64" cy="64" r="10"/><circle cx="38" cy="90" r="10"/><circle cx="90" cy="90" r="10"/></g>'
  ),
  cards:
    '<rect x="14" y="16" width="66" height="94" rx="9" fill="#2f86b5" transform="rotate(-12 47 63)"/><rect x="44" y="18" width="68" height="96" rx="9" fill="#fbf8f1"/><path d="M78 90C58 74 56 66 56 58a11 11 0 0 1 22-4 11 11 0 0 1 22 4c0 8-2 16-22 32z" fill="#e4574c"/>',
  rocket: disc(
    '#34406e',
    '#171d3a',
    '<path d="M64 20q22 20 18 54H46q-4-34 18-54z" fill="#e9eef2"/><circle cx="64" cy="50" r="9" fill="#2f86b5"/><path d="M46 60 32 82l16-4zM82 60l14 22-16-4z" fill="#e4574c"/><path d="M54 78h20l-10 26z" fill="#ffd166"/>'
  ),
  puzzle:
    '<path d="M14 36h30a16 16 0 1 1 28 0h26v28a16 16 0 1 1 0 28v28H14V92a16 16 0 1 0 0-28z" fill="#3fa796"/>',
  flag: tile(
    '#ffe08a',
    '#f2a93b',
    '<path d="M36 26v80" stroke="#39424c" stroke-width="8" stroke-linecap="round"/><path d="M40 28h56v40H40z" fill="#fff"/><path d="M40 28h14v13H40zM68 28h14v13H68zM54 41h14v14H54zM82 41h14v14H82zM40 55h14v13H40zM68 55h14v13H68z" fill="#39424c"/>'
  ),
  gem: '<path d="M34 18h60l28 34-58 62L6 52z" fill="#5fd0e0"/><path d="M34 18 46 52H6zM94 18l28 34H82z" fill="#3aa9c4"/><path d="M46 52h36L64 114z" fill="#a5ecf3"/><path d="m46 52 18-34 18 34z" fill="#d6f8fb"/>',
  target:
    '<circle cx="64" cy="64" r="58" fill="#e4574c"/><circle cx="64" cy="64" r="43" fill="#fbf8f1"/><circle cx="64" cy="64" r="28" fill="#e4574c"/><circle cx="64" cy="64" r="13" fill="#fbf8f1"/>',
  image: PHOTOS.mountain
};

const urlByIcon = new Map();

/** The image address of an icon. Unknown ones look like a sheet of paper. */
export function iconUrl(name) {
  if (!urlByIcon.has(name)) {
    const photo = PHOTOS[name.replace('photo-', '')];
    urlByIcon.set(name, toDataUrl(ICONS[name] || photo || ICONS.text));
  }
  return urlByIcon.get(name);
}

/** The wallpaper of the demo: hills at dusk, dark at the bottom so that the icons stand out. */
export function wallpaperUrl() {
  const stars = [
    [180, 120],
    [420, 210],
    [640, 90],
    [820, 260],
    [1010, 150],
    [1240, 80],
    [1690, 130],
    [1820, 280],
    [90, 330],
    [1120, 300]
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#fff" opacity=".6"/>`)
    .join('');
  return toDataUrl(
    `<linearGradient id="s" x2="0" y2="1"><stop stop-color="#16324f"/><stop offset=".45" stop-color="#3b6b86"/><stop offset=".72" stop-color="#e9a27a"/><stop offset="1" stop-color="#f7d09a"/></linearGradient>
    <rect width="1920" height="1080" fill="url(#s)"/>${stars}
    <circle cx="1330" cy="640" r="92" fill="#ffe6b0"/><circle cx="1330" cy="640" r="150" fill="#ffe6b0" opacity=".18"/>
    <path d="M0 700 260 540l210 120 260-190 300 210 240-110 270 120 200-90 180 80v400H0z" fill="#6d7f96"/>
    <path d="M0 800q240-140 520-60t560-30 460 20 380-50v400H0z" fill="#3f5f78"/>
    <path d="M0 890q300-110 700-30t700-40 520 20v240H0z" fill="#26465c"/>
    <path d="M0 985q420-80 960-20t960-30v145H0z" fill="#17313f"/>`,
    1920,
    1080
  );
}
