// Pixel art: palette, sprite helpers and all small sprites, drawn in code.

export const PAL = {
  ink: '#140f24',
  night0: '#0b1330', night: '#13204a', night2: '#1d2f6b', night3: '#2b4291',
  red: '#c8203a', red2: '#8c1428', red3: '#ff5d6c',
  green: '#1f7a44', green2: '#10472a', green3: '#41ad62',
  cream: '#f8eed6', cream2: '#d9c7a1', cream3: '#a89676',
  gold: '#f6c13b', gold2: '#c0841a', gold3: '#fff1a6',
  steel: '#aebbd0', steel2: '#6f809b', steel3: '#e3ebf6',
  cyan: '#7af4ff', cyan2: '#2bb2d4',
  pink: '#ff8fb5',
  brown: '#8a5631', brown2: '#5a341c',
  sky: '#4f8fe6',
};

const MAP = {
  K: PAL.ink, R: PAL.red, r: PAL.red2, Q: PAL.red3, G: PAL.green, g: PAL.green2, H: PAL.green3,
  W: PAL.cream, w: PAL.cream2, v: PAL.cream3, Y: PAL.gold, y: PAL.gold2, L: PAL.gold3,
  S: PAL.steel, s: PAL.steel2, T: PAL.steel3, C: PAL.cyan, c: PAL.cyan2, P: PAL.pink,
  B: PAL.brown, b: PAL.brown2, N: PAL.night, n: PAL.night2,
};

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Add a 1px outline around opaque pixels (4-neighbourhood). */
export function outline(c, color = PAL.ink) {
  const g = c.getContext('2d');
  const { width: w, height: h } = c;
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]);
  const pts = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (a(x, y) > 0) continue;
      if (a(x - 1, y) > 128 || a(x + 1, y) > 128 || a(x, y - 1) > 128 || a(x, y + 1) > 128) pts.push([x, y]);
    }
  }
  g.fillStyle = color;
  pts.forEach(([x, y]) => g.fillRect(x, y, 1, 1));
  return c;
}

/** Sprite from strings. Each char maps to a palette colour; '.' is transparent. */
export function sprite(rows, { line = PAL.ink, map = {} } = {}) {
  const pad = line ? 1 : 0;
  const w = Math.max(...rows.map((r) => r.length));
  const c = canvas(w + pad * 2, rows.length + pad * 2);
  const g = c.getContext('2d');
  const m = { ...MAP, ...map };
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const col = m[ch];
      if (!col) return;
      g.fillStyle = col;
      g.fillRect(x + pad, y + pad, 1, 1);
    });
  });
  if (line) outline(c, line);
  return c;
}

/** Procedural sprite: draw(g, rect) with integer rects, then outline. */
export function make(w, h, draw, line = PAL.ink, pad = 1) {
  const c = canvas(w + pad * 2, h + pad * 2);
  const g = c.getContext('2d');
  g.translate(pad, pad);
  const R = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
  draw(g, R);
  if (line) outline(c, line);
  return c;
}

export function disc(R, cx, cy, r, col) {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r + r * 0.6) R(cx + x, cy + y, 1, 1, col);
    }
  }
}

const cache = new Map();
function once(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

// ---------- small sprites ----------

export const heart = (col = 'R') => once(`heart${col}`, () => sprite([
  '.RR.RR.',
  'RWRRRRR',
  'RRRRRRR',
  '.RRRRR.',
  '..RRR..',
  '...R...',
], { map: { R: MAP[col] } }));

export const tree = () => once('tree', () => sprite([
  '.....Y.....',
  '....YLY....',
  '.....Y.....',
  '....GGG....',
  '...GGRGG...',
  '..GGGGGHG..',
  '....GGG....',
  '...GGGGY...',
  '..GRGGGGH..',
  '.GGGGGGRGG.',
  '...GGGGG...',
  '..GGGYGGH..',
  '.GGRGGGGGG.',
  'GGGGGGGGYGH',
  '....BBB....',
  '....bbb....',
]));

export const star = () => once('star', () => sprite([
  '....Y....',
  '....Y....',
  '...YLY...',
  'YYYYLYYYY',
  '.YYYYYYY.',
  '..YYYYY..',
  '..YYyYY..',
  '.YY...YY.',
  '.Y.....Y.',
]));

export const snowflake = () => once('flake', () => sprite([
  '...W...',
  '.W.W.W.',
  '..WWW..',
  'WWWWWWW',
  '..WWW..',
  '.W.W.W.',
  '...W...',
], { line: null }));

export const present = (body = 'R', ribbon = 'Y') => once(`present${body}${ribbon}`, () => sprite([
  '...YY..YY...',
  '....YYYY....',
  'RRRRRYYRRRRR',
  'QRRRRYYRRRRr',
  'rrrrrYYrrrrr',
  '.RRRRYYRRRR.',
  '.RRRRYYRRRr.',
  '.RRRRYYRRRr.',
  '.RRRRYYRRRr.',
  '.rrrryyrrrr.',
], {
  map: body === 'G'
    ? { R: PAL.green, Q: PAL.green3, r: PAL.green2, Y: MAP[ribbon], y: PAL.gold2 }
    : { Y: MAP[ribbon] },
}));

export const bunny = (frame = 0) => once(`bunny${frame}`, () => sprite([
  ...(frame === 0 ? [
    '..WW....WW..',
    '.WPW....WPW.',
    '.WPW....WPW.',
    '.WPW....WPW.',
    '..WW....WW..',
  ] : [
    '..WW........',
    '.WPW........',
    '.WPW.....WWW',
    '.WPW....WPPW',
    '..WW....WWW.',
  ]),
  '..WWWWWWWW..',
  '.WWWWWWWWWW.',
  '.WKWWWWWWKW.',
  '.WWWWPPWWWW.',
  '..WWWWWWWW..',
  '..wWWWWWWw..',
  '.WWWWWWWWWW.',
  '.wWWWWWWWWw.',
  '..ww....ww..',
]));

export const egg = () => once('egg', () => sprite([
  '..YY..',
  '.YYYY.',
  '.RRRR.',
  'YYYYYY',
  'GGGGGG',
  'YYYYYY',
  '.RRRR.',
  '..YY..',
]));

export const bulb = (on = true) => once(`bulb${on}`, () => sprite([
  '..YYYYY..',
  '.YLLYYYY.',
  'YLLYYYYYY',
  'YLYYYYYYY',
  'YYYYYYYYY',
  'YYYYYYYYy',
  '.YYYYYYy.',
  '..YYYYy..',
  '...YYy...',
  '..SSSSS..',
  '..sssss..',
  '..SSSSS..',
  '...sss...',
], { map: on ? {} : { Y: PAL.steel3, L: '#ffffff', y: PAL.steel } }));

export const steamPuff = () => once('puff', () => sprite([
  '..WWW..',
  '.WWWWW.',
  'WWWWWWw',
  'WWWWWww',
  '.wWwww.',
]));

export const sweat = () => once('sweat', () => sprite([
  '.C.',
  '.C.',
  'CTC',
  'CCC',
  '.c.',
]));

export const question = () => once('q', () => sprite([
  '.YYY.',
  'YY.YY',
  '...YY',
  '..YY.',
  '..Y..',
  '.....',
  '..Y..',
]));

export const exclaim = () => once('ex', () => sprite([
  'RR',
  'RR',
  'RR',
  'RR',
  '..',
  'RR',
]));

export const zzz = () => once('z', () => sprite([
  'WWWW',
  '..W.',
  '.W..',
  'WWWW',
]));

export const moon = (r = 5) => once(`moon${r}`, () => make(r * 2 + 1, r * 2 + 1, (g, R) => {
  for (let y = 0; y <= 2 * r; y++) {
    for (let x = 0; x <= 2 * r; x++) {
      const dx = x - r, dy = y - r;
      const ox = x - r * 1.55, oy = y - r * 0.75;
      if (dx * dx + dy * dy <= r * r + 0.5 && ox * ox + oy * oy > r * r * 0.72) {
        R(x, y, 1, 1, x < r * 0.6 && y < r ? PAL.gold3 : PAL.gold);
      }
    }
  }
}));

export const nightIcon = () => once('nighticon', () => sprite([
  '...YYYYY',
  '.YYYYY..',
  '.LYYY...',
  'LYYY....',
  'LYYY....',
  'LYYY....',
  'LYYY....',
  'YYYY....',
  '.YYYY...',
  '.YYYYY..',
  '...YYYYY',
]));

export const bigMoon = () => once('bigmoon', () => make(31, 31, (g, R) => {
  disc(R, 15, 15, 15, PAL.cream);
  disc(R, 18, 17, 13, PAL.cream);
  [[9, 9, 3], [20, 20, 4], [21, 8, 2], [10, 21, 2], [16, 14, 1]].forEach(([x, y, r]) => disc(R, x, y, r, PAL.cream2));
  for (let i = 0; i < 6; i++) R(5 + i, 5 - Math.floor(i / 3), 1, 1, '#fffbe9');
}, null, 0));

export const weatherIcon = (kind) => once(`w${kind}`, () => make(18, 16, (g, R) => {
  if (kind === 'sun') {
    disc(R, 9, 8, 4, PAL.gold);
    disc(R, 8, 7, 2, PAL.gold3);
    [[9, 0, 1, 2], [9, 14, 1, 2], [0, 8, 2, 1], [16, 8, 2, 1]].forEach(([x, y, w, h]) => R(x, y, w, h, PAL.gold));
    [[3, 2], [14, 2], [3, 13], [14, 13]].forEach(([x, y]) => R(x, y, 1, 1, PAL.gold));
    return;
  }
  if (kind === 'cloud') disc(R, 13, 5, 3, PAL.gold); // sun peeking out
  const cy = kind === 'rain' ? 6 : 8;
  disc(R, 6, cy + 1, 3, PAL.cream);
  disc(R, 10, cy - 1, 4, PAL.cream);
  disc(R, 13, cy + 2, 2, PAL.cream);
  R(3, cy + 2, 12, 3, PAL.cream);
  R(3, cy + 4, 12, 1, PAL.cream2);
  if (kind === 'rain') {
    [[4, 13], [8, 12], [12, 13], [6, 15], [10, 15]].forEach(([x, y]) => R(x, y, 1, 1, PAL.cyan));
    [[4, 14], [12, 14], [8, 13]].forEach(([x, y]) => R(x, y, 1, 1, PAL.cyan2));
  }
}));

export const speaker = (on) => once(`spk${on}`, () => make(16, 13, (g, R) => {
  const c = PAL.cream;
  R(0, 4, 4, 5, c);
  R(4, 3, 1, 7, c);
  R(5, 2, 1, 9, c);
  R(6, 1, 1, 11, c);
  R(7, 0, 1, 13, c);
  if (on) {
    const w = PAL.gold;
    [[9, 4], [10, 5], [10, 6], [10, 7], [9, 8]].forEach(([x, y]) => R(x, y, 1, 1, w));
    [[11, 2], [12, 3], [13, 4], [13, 5], [13, 6], [13, 7], [13, 8], [12, 9], [11, 10]].forEach(([x, y]) => R(x, y, 1, 1, w));
    [[14, 0], [15, 2], [15, 3], [15, 4], [15, 5], [15, 6], [15, 7], [15, 8], [15, 9], [15, 10], [14, 12], [14, 1], [14, 11]].forEach(([x, y]) => R(x, y, 1, 1, w));
  } else {
    for (let i = 0; i < 5; i++) { R(10 + i, 4 + i, 1, 1, PAL.red3); R(14 - i, 4 + i, 1, 1, PAL.red3); }
  }
}, null, 0));

export const todo = () => once('todo', () => make(26, 32, (g, R) => {
  R(1, 3, 24, 29, PAL.brown);
  R(24, 3, 1, 29, PAL.brown2);
  R(1, 31, 24, 1, PAL.brown2);
  R(3, 6, 20, 24, PAL.cream);
  R(22, 6, 1, 24, PAL.cream2);
  R(3, 29, 20, 1, PAL.cream2);
  R(8, 0, 10, 6, PAL.steel);
  R(10, 1, 6, 2, PAL.steel2);
  R(8, 5, 10, 1, PAL.steel2);
  R(5, 8, 16, 2, PAL.red);
  const lens = [10, 8, 9];
  [12, 16, 20].forEach((y, i) => {
    R(5, y, 4, 4, PAL.cream3);
    R(6, y + 1, 2, 2, PAL.cream);
    R(11, y + 1, lens[i], 2, PAL.cream3);
    // check mark
    [[5, 1], [6, 2], [7, 1], [8, 0], [9, -1]].forEach(([x, dy]) => R(x, y + dy + 1, 1, 1, PAL.green));
  });
  const y = 24;
  R(5, y, 4, 4, PAL.red);
  R(6, y + 1, 2, 2, PAL.cream);
  disc(R, 13, y + 2, 2, PAL.gold);
  R(13, y + 1, 1, 3, PAL.gold2);
  R(17, y + 1, 4, 2, PAL.red);
}));

export const bench = () => once('bench', () => make(42, 18, (g, R) => {
  R(4, 0, 2, 12, PAL.brown2);
  R(36, 0, 2, 12, PAL.brown2);
  R(1, 1, 40, 3, PAL.brown);
  R(1, 3, 40, 1, PAL.brown2);
  R(1, 5, 40, 3, PAL.brown);
  R(1, 7, 40, 1, PAL.brown2);
  R(0, 9, 42, 3, PAL.brown);
  R(0, 11, 42, 1, PAL.brown2);
  R(3, 12, 3, 6, PAL.steel2);
  R(36, 12, 3, 6, PAL.steel2);
  R(2, 0, 10, 1, PAL.cream);
  R(26, 0, 13, 1, PAL.cream);
  R(0, 8, 6, 1, PAL.cream);
  R(33, 8, 9, 1, PAL.cream);
}));

export const lamp = () => once('lamp', () => make(9, 48, (g, R) => {
  R(1, 0, 7, 2, PAL.ink);
  R(1, 0, 7, 1, PAL.cream);
  R(2, 2, 5, 5, PAL.gold3);
  R(2, 2, 1, 5, PAL.ink); R(6, 2, 1, 5, PAL.ink);
  R(1, 7, 7, 1, PAL.ink);
  R(4, 8, 1, 36, PAL.steel2);
  R(2, 43, 5, 4, PAL.steel2);
}));

export const eiffel = () => once('eiffel', () => make(11, 21, (g, R) => {
  const c = PAL.brown2, c2 = PAL.brown;
  R(5, 0, 1, 3, c);
  R(4, 3, 3, 3, c2);
  R(4, 6, 3, 3, c2);
  R(5, 5, 1, 3, c);
  R(3, 9, 5, 1, c);
  R(2, 10, 7, 1, c);
  R(3, 11, 2, 4, c2); R(6, 11, 2, 4, c2);
  R(1, 15, 9, 1, c);
  R(1, 16, 2, 5, c2); R(8, 16, 2, 5, c2);
  R(0, 19, 2, 2, c2); R(9, 19, 2, 2, c2);
  R(3, 16, 5, 1, c);
}));

export const windmill = (frame = 0) => once(`mill${frame}`, () => make(15, 17, (g, R) => {
  R(5, 7, 5, 10, PAL.cream2);
  R(6, 7, 3, 10, PAL.cream);
  R(4, 5, 7, 2, PAL.red);
  R(7, 13, 1, 4, PAL.brown2);
  const b = PAL.cream;
  if (frame === 0) {
    R(7, 0, 1, 12, b); R(1, 6, 13, 1, b);
    R(8, 1, 1, 4, PAL.cream3); R(2, 7, 4, 1, PAL.cream3);
  } else {
    for (let i = 0; i < 6; i++) { R(2 + i, 1 + i, 1, 1, b); R(13 - i, 1 + i, 1, 1, b); R(2 + i, 11 - i, 1, 1, b); R(13 - i, 11 - i, 1, 1, b); }
  }
  R(7, 6, 1, 1, PAL.ink);
}));

export const nyhavn = () => once('nyhavn', () => make(16, 12, (g, R) => {
  const cols = [PAL.red, PAL.gold, PAL.cream, PAL.green3];
  cols.forEach((c, i) => {
    const x = i * 4;
    R(x, 4, 4, 8, c);
    R(x + 1, 2, 2, 2, c);
    R(x + 1, 6, 1, 1, PAL.ink); R(x + 2, 9, 1, 1, PAL.ink);
  });
  R(0, 11, 16, 1, PAL.night3);
}));

export const palace = () => once('palace', () => make(17, 11, (g, R) => {
  R(0, 4, 17, 7, PAL.cream);
  R(0, 10, 17, 1, PAL.cream2);
  R(6, 1, 5, 3, PAL.cream);
  R(7, 0, 3, 1, PAL.gold);
  for (let x = 1; x < 17; x += 3) R(x, 6, 1, 3, PAL.night3);
  R(0, 3, 17, 1, PAL.gold2);
}));

export const homeHeart = () => once('homeheart', () => sprite([
  '.QQ.QQ.',
  'QWQQQQQ',
  'QQQQQQQ',
  '.QQQQQ.',
  '..QQQ..',
  '...Q...',
]));

export const confettiColors = [PAL.red, PAL.red3, PAL.gold, PAL.gold3, PAL.green3, PAL.cream, PAL.pink, PAL.cyan];

// ---------- city scenes, Madrid, street extras ----------

export const mushroom = () => once('mushroom', () => sprite([
  '..RRRRR..',
  '.RWRRRWR.',
  'RRRRWRRRR',
  'RWRRRRRWR',
  'RRRRRRRRR',
  '...WWW...',
  '...WWW...',
  '..wWWWw..',
]));

export const tulip = (c = 'R') => once(`tulip${c}`, () => sprite([
  'R.R',
  'RRR',
  'RRR',
  '.G.',
  'GG.',
  '.G.',
  '.G.',
], { map: { R: MAP[c] } }));

/** Bolle med ost: Danish bun with butter and a slice of cheese. */
export const bolle = () => once('bolle', () => make(20, 14, (g, R) => {
  R(5, 0, 10, 1, '#f3c27a'); R(3, 1, 14, 1, '#efb767'); R(2, 2, 16, 2, '#e3a24f'); R(1, 4, 18, 2, '#cf8a3c');
  R(5, 1, 5, 1, '#ffe0a8'); R(4, 2, 3, 1, '#ffe0a8');
  [[6, 2], [10, 1], [13, 2], [9, 3], [15, 3], [5, 4], [12, 4]].forEach(([x, y]) => R(x, y, 1, 1, '#5a3a22'));
  R(1, 6, 18, 1, '#fff6dc'); // butter
  R(0, 7, 20, 2, '#ffd23f'); R(0, 7, 20, 1, '#ffe680'); R(3, 9, 4, 1, '#ffd23f'); R(4, 10, 2, 1, '#f0b91f'); R(13, 9, 5, 1, '#ffd23f');
  R(7, 8, 2, 1, '#e0a81c'); R(14, 8, 1, 1, '#e0a81c');
  R(1, 9, 2, 1, '#f6dfb4'); R(7, 9, 6, 1, '#f6dfb4'); R(18, 9, 1, 1, '#f6dfb4');
  R(1, 10, 3, 2, '#d9964a'); R(6, 10, 13, 2, '#d9964a'); R(4, 11, 2, 1, '#d9964a'); R(2, 12, 16, 1, '#c07c34'); R(4, 13, 12, 1, '#a5672a');
}));

export const alcala = () => once('alcala', () => make(33, 20, (g, R) => {
  const c = '#f3e3c3', d = '#d8bf93', k = '#7a5b3c';
  R(0, 8, 33, 12, c); R(9, 4, 15, 16, c); R(12, 1, 9, 3, c); R(14, 0, 5, 1, d);
  R(0, 7, 33, 1, d); R(9, 3, 15, 1, d); R(0, 19, 33, 1, d);
  [[2, 12, 3, 8], [8, 11, 4, 9], [14, 9, 5, 11], [21, 11, 4, 9], [28, 12, 3, 8]].forEach(([x, y, w, h]) => { R(x, y, w, h, k); R(x + 1, y - 1, w - 2, 1, k); });
  [6, 12, 19, 25].forEach((x) => R(x, 9, 1, 10, d));
}));

export const churros = () => once('churros', () => make(17, 17, (g, R) => {
  [[4, 0], [8, 1], [11, 0]].forEach(([x, y], i) => { R(x, y, 2, 9, '#e0963f'); R(x, y, 1, 9, '#f6c06a'); R(x + (i % 2), y + 3, 1, 1, '#fff1c9'); });
  R(1, 8, 13, 2, '#4a2413'); R(3, 8, 5, 1, '#7a4122');
  R(1, 9, 13, 6, '#fbf4e4'); R(1, 9, 2, 6, '#ffffff'); R(12, 10, 2, 5, '#d9ccb0'); R(14, 10, 2, 1, '#fbf4e4'); R(16, 10, 1, 3, '#fbf4e4'); R(14, 13, 2, 1, '#fbf4e4');
  R(0, 15, 16, 2, '#e8dcc2'); R(2, 12, 10, 1, PAL.red);
}));

/** El Oso y el Madroño: the bear and the strawberry tree. */
export const oso = () => once('oso', () => make(23, 25, (g, R) => {
  R(15, 8, 2, 14, PAL.brown2);
  disc(R, 16, 5, 5, PAL.green); disc(R, 14, 3, 2, PAL.green3);
  [[13, 6], [17, 3], [19, 7], [15, 8], [20, 4]].forEach(([x, y]) => R(x, y, 1, 1, PAL.red3));
  const f = '#7a5a44', l = '#9a775d';
  R(4, 10, 7, 10, f); R(4, 10, 2, 9, l); R(5, 5, 6, 6, f); R(5, 4, 2, 2, f); R(9, 4, 2, 2, f); R(10, 8, 3, 2, l); R(12, 8, 1, 1, PAL.ink); R(8, 7, 1, 1, PAL.ink);
  R(10, 11, 5, 2, f); R(3, 18, 4, 4, f); R(8, 18, 3, 4, f);
  R(0, 22, 23, 3, '#b9b2a6'); R(0, 22, 23, 1, '#d8d2c6');
}));

export const abanico = () => once('abanico', () => make(21, 12, (g, R) => {
  for (let y = 0; y <= 10; y++) for (let x = 0; x <= 20; x++) {
    const dx = x - 10, dy = 10 - y, r = Math.hypot(dx, dy); if (r > 10.4 || dy < 0.2 && Math.abs(dx) > 1) continue;
    const a = Math.floor((Math.atan2(dy, dx) / Math.PI) * 11);
    R(x, y, 1, 1, r > 8.6 ? PAL.gold : a % 2 ? PAL.red : PAL.red3);
  }
  R(9, 10, 3, 2, PAL.gold2);
}));

export const bus = (frame = 0) => once(`bus${frame}`, () => make(36, 17, (g, R) => {
  R(1, 0, 34, 14, '#2f6fd0'); R(0, 2, 1, 11, '#2f6fd0'); R(1, 0, 34, 2, '#f4f7fb'); R(1, 9, 34, 2, '#f4f7fb');
  for (let x = 3; x < 30; x += 6) { R(x, 3, 5, 5, '#17346e'); R(x, 3, 2, 1, '#a9d2ff'); }
  R(32, 3, 3, 6, '#a9d2ff'); R(34, 11, 1, 1, PAL.gold3);
  [7, 27].forEach((x) => { R(x - 2, 12, 5, 5, PAL.ink); R(x - 1 + (frame ? 1 : 0), 14, 1, 1, PAL.steel); });
}));

export const coffee = () => once('coffee', () => sprite([
  'WWWWWWW...',
  'WbbbbbW...',
  'WWWWWWWWW.',
  'WWWWWWW.W.',
  'WWWWWWWWW.',
  '.WWWWW....',
  'wwwwwwwww.',
  '.vvvvvvv..',
]));

export const croissant = () => once('croissant', () => sprite([
  '...yYYYYy...',
  '.yYYyYYyYYy.',
  'yYYyYYYYyYYy',
  'YYy......yYY',
  'Yy........yY',
]));

export const nata = () => once('nata', () => sprite([
  '.bYYyYYYb.',
  'bYyYYYbYYb',
  'bYYYbYYyYb',
  'wvvwvvwvvw',
  '.wvvwvvwv.',
]));

export const sardine = () => once('sardine', () => sprite([
  '..SSSSSSS..S',
  '.SKSSTSSSSSS',
  'SSSSSSSSSSs.',
  '.sssssssss.s',
]));

export const gull = (frame = 0) => once(`gull${frame}`, () => sprite(frame ? [
  '.......',
  'WWW.WWW',
  '...W...',
] : [
  'W.....W',
  '.W...W.',
  '..WWW..',
]));

export const suitcase = () => once('suitcase', () => sprite([
  '...bbbb...',
  '...b..b...',
  'BBBBBBBBBB',
  'BYBBBBBBYB',
  'BYBBBBBBYB',
  'BYBBBBBBYB',
  'BYBBBBBBYB',
  'bbbbbbbbbb',
]));

export const palm = () => once('palm', () => make(17, 22, (g, R) => {
  const lf = PAL.green3, lf2 = PAL.green;
  [[0, 3], [1, 2], [2, 2], [3, 1], [4, 1], [5, 1], [6, 2]].forEach(([x, y]) => R(x, y, 2, 1, lf));
  [[9, 2], [10, 1], [11, 1], [12, 1], [13, 2], [14, 2], [15, 3]].forEach(([x, y]) => R(x, y, 2, 1, lf));
  [[2, 5], [3, 4], [4, 4], [5, 3], [6, 3]].forEach(([x, y]) => R(x, y, 2, 1, lf2));
  [[10, 3], [11, 4], [12, 4], [13, 5], [14, 6]].forEach(([x, y]) => R(x, y, 2, 1, lf2));
  R(6, 0, 5, 2, lf); R(7, 2, 3, 2, lf);
  R(7, 3, 3, 2, PAL.brown2);
  for (let y = 5; y < 22; y++) R(8 + (y > 14 ? 1 : 0), y, 2, 1, y % 3 ? PAL.brown : PAL.brown2);
}));

export const tram = (frame = 0) => once(`tram${frame}`, () => make(32, 20, (g, R) => {
  const Y = PAL.gold, Y2 = PAL.gold2;
  R(15, 0, 1, 3, PAL.ink); R(12, 0, 8, 1, PAL.ink);
  R(2, 3, 28, 2, PAL.cream);
  R(1, 5, 30, 9, Y);
  R(1, 12, 30, 2, Y2);
  R(1, 14, 30, 2, PAL.red2);
  for (let x = 3; x < 29; x += 5) { R(x, 6, 4, 4, PAL.night2); R(x, 6, 1, 1, '#9fc8ff'); }
  R(1, 6, 1, 6, PAL.cream);
  R(30, 6, 1, 6, PAL.cream);
  R(13, 11, 6, 1, PAL.ink);
  [6, 24].forEach((x) => {
    R(x - 2, 16, 5, 4, PAL.ink);
    R(x - 1 + (frame ? 1 : 0), 17, 1, 1, PAL.steel);
  });
}));

export const reindeer = (frame = 0) => once(`reindeer${frame}`, () => make(46, 12, (g, R) => {
  const c = '#0b1330';
  // sleigh
  R(0, 5, 12, 4, c); R(0, 3, 3, 3, c); R(1, 9, 13, 1, c); R(12, 8, 2, 1, c);
  R(2, 3, 4, 2, PAL.red);
  // reins
  R(12, 5, 8, 1, c); R(28, 5, 4, 1, c);
  // two reindeer
  [20, 34].forEach((x, i) => {
    R(x, 4, 8, 3, c);
    R(x + 7, 1, 3, 3, c);
    R(x + 7, 0, 1, 1, c); R(x + 9, 0, 1, 1, c);
    const up = (frame + i) % 2;
    R(x, 7, 1, up ? 2 : 3, c); R(x + 2, 7, 1, up ? 3 : 2, c);
    R(x + 5, 7, 1, up ? 2 : 3, c); R(x + 7, 7, 1, up ? 3 : 2, c);
    if (i === 1) R(x + 10, 2, 1, 1, PAL.red3);
  });
}, null, 0));

export const snowman = () => once('snowman', () => sprite([
  '...KKK...',
  '...KKK...',
  '..KKKKK..',
  '..WWWWW..',
  '..WKWKW..',
  '..WWYWW..',
  '...WWW...',
  '.RRRRRRR.',
  '.WWWRRWW.',
  'WWWWKWWWW',
  'WWWWWWWWw',
  'WWWWKWWWw',
  '.WWWWWWw.',
  'WWWWWWWWW',
  'wWWWWWWWw',
  '.wwwwwww.',
]));

export function canalHouse(variant = 0) {
  return once(`canal${variant}`, () => make(10, 26, (g, R) => {
    const body = ['#8c4a2f', PAL.red2, '#2c5a4a', PAL.night3, '#a8742a'][variant % 5];
    R(4, 0, 2, 2, body); R(3, 2, 4, 2, body); R(2, 4, 6, 2, body); R(1, 6, 8, 20, body);
    R(4, 1, 2, 1, PAL.ink);
    R(3, 4, 4, 1, PAL.cream);
    [9, 14, 19].forEach((y) => { [2, 6].forEach((x) => { R(x, y, 2, 3, PAL.cream); R(x, y + 1, 2, 1, variant % 2 ? PAL.gold3 : PAL.night2); }); });
    R(4, 22, 2, 4, PAL.ink);
    R(1, 25, 8, 1, PAL.cream2);
  }));
}

export function bigSun() {
  return once('bigsun', () => make(29, 29, (g, R) => {
    disc(R, 14, 14, 9, PAL.gold);
    disc(R, 12, 12, 6, PAL.gold3);
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      for (let r = 11; r < 14; r++) R(Math.round(14 + Math.cos(ang) * r), Math.round(14 + Math.sin(ang) * r), 1, 1, a % 2 ? PAL.gold2 : PAL.gold);
    }
  }, null, 0));
}

export function vinyl() {
  return once('vinyl', () => make(33, 33, (g, R) => {
    disc(R, 16, 16, 16, '#18141f');
    for (let r = 6; r < 16; r += 3) {
      for (let a = 0; a < 64; a++) {
        const ang = (a / 64) * Math.PI * 2;
        R(Math.round(16 + Math.cos(ang) * r), Math.round(16 + Math.sin(ang) * r), 1, 1, '#2c2638');
      }
    }
    disc(R, 16, 16, 5, PAL.red);
    disc(R, 16, 16, 1, PAL.ink);
    R(20, 12, 2, 1, PAL.cream); R(10, 6, 3, 1, '#4a4258'); R(7, 9, 2, 1, '#4a4258');
  }, null, 0));
}

// ---------- more personal Madrid bits ----------

/** Templo de Debod at sunset, with its reflection. */
export const debod = () => once('debod', () => make(34, 24, (g, R) => {
  const c = '#f0c27a', d = '#c98f4c', k = '#5a3524';
  R(0, 0, 34, 24, 'rgba(0,0,0,0)');
  [[1, 5, 10, 11], [13, 2, 18, 14]].forEach(([x, y, w, h]) => { R(x, y, w, h, c); R(x - 1, y, w + 2, 2, d); R(x, y + 2, 1, h - 2, '#ffe0a0'); R(x + w - 1, y + 2, 1, h - 2, d); });
  R(4, 9, 4, 7, k); R(19, 7, 6, 9, k); R(15, 7, 1, 9, d); R(28, 7, 1, 9, d);
  R(0, 16, 33, 2, d);
  R(0, 18, 33, 6, '#3d6fb0'); R(3, 19, 7, 2, '#c9945a'); R(15, 19, 14, 2, '#c9945a'); R(1, 21, 8, 1, '#79a7dd'); R(18, 22, 12, 1, '#79a7dd');
}));

/** La Cabra: paper cup with a little goat, and a cardamom bun. */
export const laCabra = () => once('lacabra', () => make(26, 22, (g, R) => {
  R(2, 0, 11, 2, '#f7f3ea'); R(1, 2, 13, 2, '#e7dfcf'); R(2, 4, 11, 16, '#c9a274'); R(2, 4, 2, 16, '#ddbb90'); R(11, 4, 2, 16, '#a67f54'); R(3, 20, 9, 1, '#a67f54');
  const k = '#2a1d16';
  R(5, 11, 5, 3, k); R(8, 9, 2, 2, k); R(9, 10, 2, 1, k); R(7, 8, 1, 1, k); R(8, 7, 1, 2, k); R(5, 14, 1, 3, k); R(9, 14, 1, 3, k); R(4, 10, 1, 2, k); R(10, 11, 1, 1, k);
  disc(R, 19, 16, 5, '#c98440'); disc(R, 18, 15, 3, '#e6a95f'); R(16, 15, 6, 1, '#8a5224'); R(18, 13, 3, 1, '#8a5224'); R(17, 17, 5, 1, '#8a5224'); R(20, 14, 1, 1, '#fff3d6'); R(16, 17, 1, 1, '#fff3d6'); R(18, 16, 1, 1, '#fff3d6');
}));

export const disco = (frame = 0) => once(`disco${frame}`, () => make(17, 22, (g, R) => {
  R(8, 0, 1, 6, PAL.steel);
  const cs = ['#ffffff', '#c9d6ee', '#8ea3cc', '#ff8fd0', '#7af4ff', '#ffe27a', '#6f80ac'];
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (x * x + y * y <= 66) R(8 + x, 13 + y, 1, 1, (x + 8) % 3 === 2 || (y + 8) % 3 === 2 ? '#5a6890' : cs[(Math.floor((x + 8) / 3) * 3 + Math.floor((y + 8) / 3) * 5 + frame * 2) % cs.length]);
}));

/** Rowing boat from the Retiro lake, flying a heart. */
export const rowboat = (frame = 0) => once(`rowboat${frame}`, () => make(40, 24, (g, R) => {
  R(19, 2, 1, 13, PAL.brown2); R(20, 2, 7, 5, PAL.cream); R(22, 3, 1, 1, PAL.red); R(24, 3, 1, 1, PAL.red); R(22, 4, 3, 1, PAL.red); R(23, 5, 1, 1, PAL.red);
  R(4, 13, 32, 2, '#f7f2e4'); R(5, 15, 30, 3, '#1f9ad6'); R(7, 18, 26, 2, '#1679ad'); R(9, 14, 6, 1, PAL.brown); R(26, 14, 6, 1, PAL.brown);
  const o = frame ? 1 : 0;
  for (let i = 0; i < 9; i++) { R(12 - i, 13 + Math.floor(i * 0.9) + o, 1, 1, PAL.brown); R(28 + i, 13 + Math.floor(i * 0.9) + o, 1, 1, PAL.brown); }
  R(0, 20, 40, 4, '#4d8fd0'); R(3 + o * 2, 21, 9, 1, '#a9d3f7'); R(22 - o * 2, 22, 11, 1, '#a9d3f7');
}));
