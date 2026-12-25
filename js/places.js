// The places along the gift street: Chris & Sophie's Copenhagen, Hamburg and Berlin in pixels.
// Units: 1 = one game pixel. `u` = height above the pavement. Signs use the arcade font: size 4 or 8 is pixel-perfect.

import { PAL, canvas } from './sprites.js';
import { avatarBust } from './avatars.js';

const SS = 2; // street background resolution

/** Text drawn in the pixel font, hardened to crisp pixels. Returns a canvas at SS resolution. */
const textCache = new Map();
export function signText(text, size, color, font = 'Press Start 2P') {
  const key = `${text}|${size}|${color}|${font}`;
  if (textCache.has(key)) return textCache.get(key);
  const px = size * SS;
  const m = canvas(4, 4).getContext('2d');
  const f = `${font === 'Pixelify Sans' ? 700 : 400} ${px}px "${font}", monospace`;
  m.font = f;
  const c = canvas(Math.ceil(m.measureText(text).width) + 4, Math.ceil(px * 1.5));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = f;
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.fillText(text, 2, c.height / 2 + 1);
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] < 105 ? 0 : 255;
  g.putImageData(d, 0, 0);
  textCache.set(key, c);
  return c;
}
export function clearSigns() { textCache.clear(); }

const INK = PAL.ink, SNOW = PAL.cream, LIT = PAL.gold3, LIT2 = PAL.gold;

/** Drawing helpers for one building that starts at x and is w wide. */
function kit(g, x, w, gy, rand, out) {
  const R = (dx, u, ww, hh, c) => { g.fillStyle = c; g.fillRect(x + dx, gy - u, ww, hh); };
  const k = {
    R, w, g, x, gy, rand,
    body(c, h, shade = 'rgba(0,0,0,0.22)') { R(0, h, w, h, c); R(w - 2, h, 2, h, shade); R(0, h, 1, h, 'rgba(255,255,255,0.12)'); },
    brick(c, u, h, dx = 0, ww = w) { for (let y = 0; y < h; y += 3) for (let i = (y / 3) % 2 ? 2 : 0; i < ww - 2; i += 5) R(dx + i, u - y, 3, 0.5, c); },
    snow(u, dx = -1, ww = w + 2) { R(dx, u + 3, ww, 3, SNOW); R(dx, u, ww, 1, PAL.cream2); for (let i = dx + 3; i < dx + ww - 3; i += 9) R(i, u, 2, 1 + (i % 2), SNOW); },
    lights(u, dx = 0, ww = w) { for (let i = 0; i < ww; i += 3) out.lights.push([x + dx + i, gy - u]); },
    chimney(dx, u) { R(dx, u + 12, 5, 12, '#5a2a2a'); R(dx - 1, u + 13, 7, 2, SNOW); out.chimneys.push([x + dx + 2, gy - u - 14]); },
    win(dx, u, ww = 7, hh = 9, lit = rand() < 0.75, frame = INK) {
      R(dx - 1, u + 1, ww + 2, hh + 2, frame); R(dx, u, ww, hh, lit ? LIT : PAL.night0); if (lit) R(dx, u - hh + 1, ww, 1, LIT2);
      R(dx + Math.floor(ww / 2), u, 1, hh, frame); R(dx, u - Math.floor(hh / 2), ww, 1, frame); R(dx - 1, u - hh - 1, ww + 2, 1, SNOW);
    },
    shop(dx, u, ww, hh, c = LIT, frame = INK) { R(dx - 1, u + 1, ww + 2, hh + 1, frame); R(dx, u, ww, hh, c); R(dx, u, ww, 1, '#ffffff'); },
    door(dx, c, ww = 9, hh = 17, glass = true) { R(dx - 1, hh + 1, ww + 2, hh + 1, INK); R(dx, hh, ww, hh, c); if (glass) { R(dx + 1.5, hh - 2, ww - 3, hh - 8, LIT); } R(dx + ww - 2, 8, 1, 2, PAL.gold); },
    awning(dx, u, ww, a, b, hh = 5) { for (let i = 0; i < ww; i += 3) { R(dx + i, u, Math.min(3, ww - i), hh, (i / 3) % 2 ? b : a); R(dx + i, u - hh, Math.min(3, ww - i), 1.5, (i / 3) % 2 ? b : a); } R(dx, u + 1, ww, 1, SNOW); },
    sign(text, u, { size = 8, color = '#ffffff', bg = null, pad = 3, dx = null, edge = null, font } = {}) {
      const t = signText(text, size, color, font), tw = t.width / SS, th = t.height / SS;
      const left = dx == null ? (w - tw) / 2 : dx;
      if (bg) { if (edge) R(left - pad - 1, u + 1, tw + pad * 2 + 2, size + 4, edge); R(left - pad, u, tw + pad * 2, size + 2, bg); }
      g.drawImage(t, Math.round((x + left) * SS) / SS, Math.round((gy - u + (size + 2) / 2 - th / 2) * SS) / SS, tw, th);
      return tw;
    },
    disc(cx, cu, r, c) { g.fillStyle = c; for (let yy = -r; yy <= r; yy += 0.5) { const ww = Math.sqrt(r * r - yy * yy); g.fillRect(x + cx - ww, gy - cu + yy, ww * 2, 0.5); } },
    gable(h, ph, c) { for (let i = 0; i < ph; i++) { R(-1 + i * (w / 2 / ph), h + i + 1, w + 2 - i * (w / ph), 1, c); } for (let i = 0; i < ph; i++) { const o = i * (w / 2 / ph); R(-2 + o, h + i + 2, 3, 1, SNOW); R(w - 1 - o, h + i + 2, 3, 1, SNOW); } R(-2, h + 1, w + 4, 1.5, SNOW); },
    person(dx, hair, top, u0 = 0) { R(dx, u0 + 12, 4, 4, '#f0bf9a'); R(dx, u0 + 13.5, 4, 2, hair); R(dx - 0.5, u0 + 8, 5, 5, top); R(dx, u0 + 3, 1.5, 3, '#2b2b34'); R(dx + 2.5, u0 + 3, 1.5, 3, '#2b2b34'); },
    croissant(dx, u) { R(dx, u, 5, 2, '#d08a3c'); R(dx + 1, u + 1, 3, 1, '#f0b762'); R(dx - 1, u - 1, 1, 1, '#d08a3c'); R(dx + 5, u - 1, 1, 1, '#d08a3c'); },
    loaf(dx, u) { R(dx, u, 6, 3, '#a9662c'); R(dx + 1, u + 1, 4, 1, '#d08a3c'); R(dx + 1, u, 1, 1, '#f6dcae'); R(dx + 3, u, 1, 1, '#f6dcae'); },
    cup(dx, u) { R(dx, u, 4, 4, '#ffffff'); R(dx + 4, u - 1, 1, 2, '#ffffff'); R(dx + 0.5, u, 3, 1, '#6b4128'); },
    table(dx) { R(dx, 7, 9, 1, '#e8dcc2'); R(dx + 4, 6, 1, 6, '#6e5a44'); R(dx - 3, 6, 2, 1, '#b98752'); R(dx - 3, 9, 1, 9, '#b98752'); R(dx + 10, 6, 2, 1, '#b98752'); R(dx + 11, 9, 1, 9, '#b98752'); },
  };
  return k;
}

const rows = (k, u0, n, xs, o = {}) => { for (let r = 0; r < n; r++) xs.forEach((dx) => k.win(dx, u0 - r * 17, o.w || 7, o.h || 10, undefined, o.frame)); };

/** id, width, draw(k), optional anim(g, x, gy, t): runs every frame in front of the house. */
export const PLACES = [
  { id: 'lacabra', w: 66, draw(k) { // red brick of Nordhavn inside and out
    k.body('#a8492f', 72); k.brick('#c8684a', 70, 70); k.snow(72); k.lights(70);
    rows(k, 64, 1, [6, 20, 38, 52], { frame: '#e9e2d2' });
    k.sign('LA CABRA', 49, { size: 6, color: '#f6efe0', bg: '#23201d' });
    k.shop(4, 33, 38, 24); k.R(4, 14, 38, 5, '#b5573b'); k.brick('#d27a5b', 13, 4, 4, 38);
    k.cup(8, 18); k.croissant(16, 17); k.croissant(24, 17); k.loaf(32, 17);
    k.R(19, 27, 7, 4, '#2a1d16'); k.R(25, 30, 3, 3, '#2a1d16'); k.R(26, 32, 1, 2, '#2a1d16'); k.R(19, 23, 1, 4, '#2a1d16'); k.R(25, 23, 1, 4, '#2a1d16'); // goat in the window
    k.door(49, '#23201d', 10, 24);
  } },
  { id: 'heartstring', w: 104, draw(k) { // open-air stage, hearts and trance
    k.R(0, 86, 104, 86, '#130d2a'); k.R(0, 88, 104, 3, '#5a6680'); [0, 100].forEach((dx) => { k.R(dx, 88, 4, 88, '#5a6680'); for (let u = 84; u > 4; u -= 6) k.R(dx, u, 4, 1, '#2c3550'); }); k.R(0, 91, 104, 3, SNOW);
    k.sign('DJ HEARTSTRING', 82, { size: 6, color: '#ff9fd0' });
    k.R(22, 34, 60, 12, '#2a1f55'); k.R(22, 35, 60, 1, '#ff5fa8'); k.R(34, 38, 14, 3, '#c9d2e6'); k.R(56, 38, 14, 3, '#c9d2e6');
    [['#2a1d16', 40], ['#d9b25e', 61]].forEach(([hair, dx]) => { k.R(dx, 50, 5, 5, '#f0bf9a'); k.R(dx - 0.5, 52, 6, 3, hair); k.R(dx - 1, 45, 7, 7, '#f4f1ea'); });
    [6, 86].forEach((dx) => { k.R(dx, 40, 12, 28, '#0c0c14'); k.disc(dx + 6, 33, 4, '#2f3648'); k.disc(dx + 6, 21, 4, '#2f3648'); });
    k.R(0, 22, 104, 22, '#1d1440');
  }, anim(g, x, gy, t) {
    const beat = (t * 2.3) % 1, cols = ['#ff5fa8', '#7af4ff', '#b48cff', '#ffe27a'];
    for (let i = 0; i < 6; i++) { // lasers
      const a = Math.sin(t * 1.3 + i * 1.1) * 0.75; g.fillStyle = cols[i % 4]; g.globalAlpha = 0.75;
      for (let d = 0; d < 30; d += 1.2) g.fillRect(x + 22 + i * 12 + Math.sin(a) * d, gy - 70 + Math.cos(a) * d, 0.8, 0.8);
    }
    g.globalAlpha = 1;
    const s = 1.1 + (1 - beat) * 0.5, H = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000']; g.fillStyle = '#ff3f7e';
    H.forEach((r, j) => [...r].forEach((b, i) => { if (b === '1') g.fillRect(x + 52 + (i - 3.5) * 1.8 * s, gy - 61 + (j - 3) * 1.8 * s, 1.8 * s + 0.3, 1.8 * s + 0.3); }));
    for (let i = 0; i < 17; i++) { // crowd
      const up = Math.abs(Math.sin(t * 7.2 + i * 1.7)) * 3, cx = x + 2 + i * 6; g.fillStyle = ['#2a1f55', '#3d2a6e', '#1d1440'][i % 3];
      g.fillRect(cx, gy - 13 - up, 5, 13 + up); g.fillStyle = ['#6b4128', '#e6cf90', '#2a1d16', '#b5573b'][i % 4]; g.fillRect(cx + 0.5, gy - 17 - up, 4, 4.5);
      if (i % 3 === 0) { g.fillStyle = '#f0bf9a'; g.fillRect(cx - 0.5, gy - 21 - up, 1.2, 6); g.fillRect(cx + 4.5, gy - 21 - up, 1.2, 6); }
    }
  } },
  { id: 'andersen', w: 64, draw(k) { // Antwerpengade, Nordhavn: new red-brick block, big bakery windows
    k.body('#b4553d', 82); k.brick('#cc7258', 80, 36); k.snow(82); rows(k, 76, 2, [6, 27, 48], { frame: '#d9d2c2', h: 11 }); k.R(0, 46, 64, 46, '#3b3a38');
    k.sign('ANDERSEN', 44, { size: 6, color: '#ffffff' }); k.sign('& MAILLARD', 37, { size: 4, color: '#d6c3a4' });
    k.shop(3, 30, 44, 28, '#ffe4b0', '#2a2a2a'); for (let i = 3; i < 47; i += 11) k.R(i, 30, 1, 28, '#2a2a2a'); k.R(3, 12, 44, 1, '#8a5a34'); [6, 13, 20].forEach((dx) => k.croissant(dx, 14)); [27, 34].forEach((dx) => k.loaf(dx, 15)); k.R(40, 18, 5, 5, '#c9ccd2'); k.R(41, 21, 3, 1, '#6b4128');
    k.door(51, '#2a2a2a', 9, 27); k.table(22);
  } },
  { id: 'september', w: 66, draw(k) { // red-brick house, whitewashed inside, marble, flowers
    k.body('#8f3d2c', 78); k.brick('#ad5a44', 76, 40); k.gable(78, 14, '#4a2226'); k.lights(76);
    rows(k, 70, 1, [8, 29, 50], { frame: '#f3ead8' });
    k.R(0, 50, 66, 50, '#f4efe4'); k.R(0, 50, 66, 1, '#cfc5b2');
    k.sign('ATELIER', 49, { size: 6, color: '#2a2a2a' }); k.sign('SEPTEMBER', 42, { size: 6, color: '#2a2a2a' });
    k.shop(4, 34, 34, 26, '#fff7dd', '#b9ad96'); k.R(4, 14, 34, 2, '#ffffff'); k.R(4, 12, 34, 4, '#cfd2d6');
    k.R(8, 17, 8, 2, '#c98440'); k.R(8, 18.5, 8, 1.5, '#8cc152'); k.R(10, 18.5, 1, 0.5, '#e2334d'); // avocado bread
    k.R(26, 20, 4, 6, '#5b8fc0'); [[24, 26], [28, 28], [31, 25]].forEach(([dx, u], i) => { k.R(dx + 1, u - 2, 0.5, 5, '#3f8f4f'); k.R(dx, u, 3, 3, ['#ff8fb5', '#ffd25a', '#ffffff'][i]); });
    k.door(47, '#5e7f6a', 11, 26); k.R(40, 6, 5, 6, '#b5573b'); k.R(39, 12, 7, 6, '#3f8f4f');
  } },
  { id: 'raw', w: 92, draw(k) { // Tunnelfabrikken: huge concrete hall, red steel frames, green courts
    k.body('#8d9097', 88); for (let i = 0; i < 92; i += 15) k.R(i, 88, 1, 88, '#6f727a'); for (let u = 80; u > 50; u -= 10) k.R(0, u, 92, 0.5, '#a3a6ad'); k.snow(88);
    for (let i = 4; i < 86; i += 8) k.R(i, 82, 6, 5, i % 3 ? '#cfe4f2' : LIT);
    k.sign('RACKET CLUB', 72, { size: 6, color: '#ff7fb0', bg: '#17171c' }); k.sign('RAW', 61, { size: 12, color: '#ffffff', bg: '#17171c' });
    k.R(5, 42, 82, 42, '#20242b'); k.R(6, 41, 80, 41, '#39424c');
    for (let i = 8; i < 86; i += 13) { k.R(i, 41, 1.5, 41, '#a4453a'); k.R(i, 34, 13, 0.5, '#a4453a'); }
    k.R(6, 13, 80, 13, '#4f9a3d'); k.R(6, 7, 80, 0.5, '#e9ffe0'); k.R(45, 13, 0.5, 13, '#e9ffe0'); k.R(45, 18, 1, 8, '#ffffff');
    for (let i = 8; i < 86; i += 4) k.R(i, 28, 0.5, 15, 'rgba(200,230,255,0.35)');
    k.person(20, '#3a2a20', '#ffffff', 2); k.person(68, '#e6cf90', '#ff7fb0', 2); k.R(25, 13, 3, 4, '#17171c'); k.R(64, 14, 3, 4, '#17171c');
  }, anim(g, x, gy, t) { const u = (t * 0.8) % 2, k = u < 1 ? u : 2 - u; g.fillStyle = '#e8ff4a'; g.fillRect(x + 28 + k * 36, gy - 13 - Math.sin(k * Math.PI) * 14, 1.5, 1.5); } },
  { id: 'skipper', w: 58, draw(k) { // corner bakery on Østerbrogade
    k.body('#d9b98a', 82); k.R(0, 82, 58, 2, '#b58f5d'); k.snow(82); k.chimney(44, 84);
    rows(k, 76, 2, [6, 25, 44], { frame: '#ffffff', h: 11 });
    k.R(0, 44, 58, 44, '#24446e'); k.sign('SKIPPER', 43, { size: 6, color: '#ffffff' }); k.sign('BAGERI', 36.5, { size: 4, color: '#cfe0f2' }); k.awning(3, 30, 38, '#ffffff', '#3b6ea5');
    k.shop(4, 25, 35, 18); k.R(4, 8, 35, 2, '#b98752'); k.croissant(7, 11); k.R(8, 12.5, 2, 1, '#8cc152'); k.croissant(15, 11); k.R(16, 12.5, 2, 1, '#8cc152'); k.loaf(23, 12); k.loaf(31, 12);
    k.door(45, '#ffffff', 9, 25);
  } },
  { id: 'halloween', w: 70, draw(k) { // Østerbro on Halloween: an ordinary apartment building, and on one floor a house party with a DJ
    k.body('#d9c3a0', 100); k.R(0, 102, 70, 3, '#efe0c4'); k.snow(102); k.chimney(10, 104); k.chimney(52, 104);
    [96, 79, 27].forEach((u) => [6, 29, 52].forEach((dx) => k.win(dx, u, 11, 12, undefined, '#5a4a38')));
    k.R(0, 63, 70, 1.5, '#c4ad88'); k.R(0, 43, 70, 1.5, '#c4ad88');
    // the party floor: one long lit window band
    k.R(3, 61, 64, 18, '#2a1830'); k.R(4, 60, 62, 16, '#3b1a4a'); k.R(4, 60, 62, 1, '#ff8a2a');
    for (let i = 0; i < 6; i++) { k.R(7 + i * 10, 58.5 - (i % 2), 1.2, 1.2, '#ff8a2a'); k.R(12 + i * 10, 57.5 + (i % 2), 1.2, 1.2, '#8a4ad0'); }
    for (let i = 0; i < 4; i++) { k.R(4, 60 - i * 1.4, 6 - i * 1.4, 0.4, '#e9e4f4'); k.R(4 + i * 1.4, 60, 0.4, 6 - i * 1.4, '#e9e4f4'); }
    k.R(3, 44.5, 64, 1.5, '#5a4038'); k.R(3, 45, 64, 0.7, SNOW);
    // a pumpkin on every window sill of the party, bats on the door
    k.R(27, 20, 16, 20, '#3a2a20'); k.door(30, '#3a1a4a', 10, 18, false); k.R(32, 15, 6, 1, '#1a1a21'); k.R(31, 14, 2, 1, '#1a1a21'); k.R(37, 14, 2, 1, '#1a1a21');
    [[8, 4, 2.6], [62, 4, 2.4], [22, 3.6, 2]].forEach(([dx, u, r]) => { k.disc(dx, u, r, '#ff8a2a'); k.R(dx - 0.4, u + r + 1, 0.8, 1.2, '#3f8f4f'); k.R(dx - r * 0.5, u - 0.2, 0.8, 0.8, '#ffd25a'); k.R(dx + r * 0.2, u - 0.2, 0.8, 0.8, '#ffd25a'); k.R(dx - r * 0.4, u - 1.4, r * 0.9, 0.6, '#ffd25a'); });
  }, anim(g, x, gy, t) {
    const R = (dx, u, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, gy - u, w, h); };
    const beat = (t * 2.1) % 1, flash = beat < 0.12;
    g.globalAlpha = flash ? 0.3 : 0.15; R(4, 60, 62, 16, ['#ff8a2a', '#8a4ad0', '#55d06a', '#ff3f7e'][Math.floor(t * 2.1) % 4]); g.globalAlpha = 1;
    // the dancers (small: they are one floor up)
    const who = [{ dx: 8, ghost: true }, { dx: 15, body: '#1a1a21', hat: '#2a1d16', face: '#9ad06a' }, { dx: 22, body: '#2b2b34', bones: true, face: '#f4f4f4' }, { dx: 29, body: '#1a1a21', cape: '#c8202f', face: '#f0d6c8' }, { dx: 36, body: '#ff8a2a', face: '#f0bf9a', ears: true }];
    who.forEach((p, i) => {
      const b = 45 + Math.max(0, Math.sin(t * 8.4 + i * 1.3)) * 1.8;
      if (p.ghost) { R(p.dx, b + 10, 5, 10, '#f4f4f4'); R(p.dx + 1, b + 7.5, 0.9, 1.2, '#1a1a21'); R(p.dx + 3, b + 7.5, 0.9, 1.2, '#1a1a21'); return; }
      if (p.cape) R(p.dx - 1, b + 8, 7, 8, p.cape);
      R(p.dx, b + 6, 5, 6, p.body); R(p.dx + 0.8, b + 9.5, 3.4, 3.5, p.face);
      if (p.bones) { R(p.dx + 0.5, b + 5, 4, 0.6, '#f4f4f4'); R(p.dx + 0.5, b + 3.4, 4, 0.6, '#f4f4f4'); }
      if (p.hat) { R(p.dx - 1, b + 10, 7, 0.8, p.hat); R(p.dx + 1, b + 12.5, 3, 2.5, p.hat); }
      if (p.ears) { R(p.dx + 0.6, b + 11, 1.2, 1.4, '#1a1a21'); R(p.dx + 3.2, b + 11, 1.2, 1.4, '#1a1a21'); }
      if (i % 2) R(p.dx + 4.6, b + 6 + Math.round(Math.sin(t * 8 + i)), 1, 4.5, p.face);
    });
    // the DJ behind the decks, nodding, one hand up
    const nod = beat < 0.5 ? 0 : 0.8;
    R(52, 55 - nod, 4.6, 4.6, '#f0bf9a'); R(51.6, 56 - nod, 5.4, 1.6, '#2a1d16'); R(51.2, 54 - nod, 1.2, 3, '#1a1a21'); R(56, 54 - nod, 1.2, 3, '#1a1a21');
    R(51, 50.5, 6.6, 5, '#1f1f27'); R(57.4, 57 + Math.round(Math.sin(t * 8)), 1.1, 5.5, '#f0bf9a');
    R(47, 47, 15, 2, '#1a1a21'); R(48, 47.6, 4, 0.8, flash ? '#7af4ff' : '#3a3a48'); R(56, 47.6, 4, 0.8, flash ? '#3a3a48' : '#ff3f7e'); R(48.5, 45, 1, 2, '#1a1a21'); R(59.5, 45, 1, 2, '#1a1a21');
  } },
  { id: 'cctri', w: 80, draw(k) { // the corner house on Trianglen: brown brick, white bays, black domed gables
    k.body('#8a5636', 92); k.brick('#a66f4b', 90, 50); k.R(0, 96, 80, 5, '#2a2a33');
    [14, 54].forEach((dx) => { k.disc(dx + 6, 97, 9, '#2a2a33'); k.disc(dx + 6, 97, 7, '#8a5636'); k.R(dx + 4, 102, 4, 5, '#cfe4f2'); k.R(dx - 3, 97, 18, 2, '#e9e4da'); }); k.R(0, 98, 8, 2, SNOW); k.R(26, 98, 22, 2, SNOW); k.R(70, 98, 10, 2, SNOW);
    [8, 48].forEach((dx) => { k.R(dx, 92, 24, 46, '#ece7dc'); k.R(dx + 22, 92, 2, 46, '#c9c2b3'); [0, 1].forEach((r) => { k.win(dx + 2, 88 - r * 21, 5, 13, undefined, '#8f99a3'); k.win(dx + 10, 88 - r * 21, 5, 13, undefined, '#8f99a3'); k.win(dx + 17, 88 - r * 21, 4, 13, undefined, '#8f99a3'); k.R(dx - 1, 72 - r * 21, 26, 2, '#ffffff'); }); });
    [36, 1, 74].forEach((dx) => { k.win(dx, 86, 5, 11, undefined, '#ece7dc'); k.win(dx, 65, 5, 11, undefined, '#ece7dc'); });
    k.R(0, 46, 80, 46, '#e6e1d6'); for (let u = 44; u > 2; u -= 7) k.R(0, u, 80, 0.5, '#c4bdae');
    k.R(6, 45, 68, 15, '#c9dde0'); k.sign('COFFEE', 45, { size: 6, color: '#2a2a33' }); k.sign('COLLECTIVE', 38, { size: 6, color: '#2a2a33' }); k.sign('TRIANGLEN', 28.5, { size: 4, color: '#7a2f2f', dx: 42.5 });
    k.shop(4, 28, 36, 21); k.cup(9, 13); k.cup(17, 13); k.R(26, 15, 10, 8, '#8f99a3'); k.R(27, 16, 8, 2, '#c9d2e6'); k.door(58, '#2f4f52', 11, 21);
  } },
  { id: 'otto', stop: true, w: 56, draw(k) { // Neapolitan pizza, the oven glows
    k.body('#c9b79c', 80); k.snow(80); k.lights(78); rows(k, 74, 2, [5, 24, 43], { frame: '#f6efe0', h: 11 });
    k.R(0, 42, 56, 42, '#1f5a3f'); k.sign('OTTO', 40, { size: 10, color: '#fff3d6', bg: '#c9283c' });
    k.shop(4, 25, 34, 20, '#ffdf9a'); k.disc(13, 13, 7, '#8a3a24'); k.disc(13, 12, 4.5, '#2a1410');
    k.disc(29, 15, 6, '#d08a3c'); k.disc(29, 15, 4.8, '#e2402f'); [[27, 17], [31, 16], [28, 13], [31, 13]].forEach(([a, b]) => k.R(a, b, 1.5, 1.5, '#fff3d6')); k.R(29, 15, 1, 1, '#3f8f4f');
    k.door(44, '#c9283c', 9, 23);
  }, anim(g, x, gy, t) { g.fillStyle = Math.sin(t * 11) > 0 ? '#ff9a2e' : '#ffcf4a'; g.fillRect(x + 10.5, gy - 12 - Math.abs(Math.sin(t * 7)) * 2, 2, 4); g.fillRect(x + 13.5, gy - 11 - Math.abs(Math.cos(t * 9)) * 2, 2, 3); } },
  { id: 'home', w: 168, draw(k) { // Svendborggade 28: cooking ramen together; across the street the power station, the pitches and the S-train
    // Svanemoellevaerket: red brick, three white chimneys
    [[86, 0], [100, 1], [114, 2]].forEach(([dx]) => { k.R(dx, 150, 5, 150 - 70, '#f1f1ec'); k.R(dx + 3.5, 150, 1.5, 80, '#c9ccd2'); k.R(dx, 150, 5, 1, '#ffffff'); k.R(dx + 1.6, 120, 1.8, 1, '#ff4a5e'); });
    k.R(70, 74, 66, 74, '#8e3d2c'); k.brick('#a5503b', 72, 40, 70, 66); k.R(116, 82, 10, 8, '#8e3d2c'); k.R(70, 76, 66, 2, SNOW); for (let i = 74; i < 134; i += 6) for (let u = 64; u > 40; u -= 8) k.R(i, u, 3, 5, k.rand() < 0.3 ? LIT : '#4a1f18');
    k.sign('SVANEMØLLEVÆRKET', 37, { size: 4, color: '#f3ead8', dx: 70 }); k.R(136, 46, 32, 46, '#55606e'); for (let i = 138; i < 166; i += 5) k.R(i, 42, 3, 4, LIT);
    // pitches with floodlights and goals
    k.R(62, 22, 106, 22, '#1f5a35'); for (let i = 62; i < 168; i += 4) k.R(i, 22, 0.4, 20, '#7a8a90'); k.R(62, 22, 106, 0.6, '#9aa6ac');
    [[74, 11], [128, 11]].forEach(([dx, u]) => { k.R(dx, u, 12, 0.8, '#ffffff'); k.R(dx, u, 0.8, 6, '#ffffff'); k.R(dx + 11.2, u, 0.8, 6, '#ffffff'); });
    [66, 104, 160].forEach((dx) => { k.R(dx, 70, 1, 70, '#9aa6ac'); k.R(dx - 3, 72, 7, 3, '#cfd6da'); k.R(dx - 2.5, 71.5, 6, 2, '#fffbe0'); });
    // Chris's building
    k.R(0, 104, 62, 104, '#e9e2d4'); k.R(60, 104, 2, 104, '#c9c0ae'); k.R(-1, 106, 64, 3, '#d9d2c2'); k.snow(106, -1, 64);
    [[4, 98], [32, 98], [4, 78], [32, 78], [4, 36], [32, 36]].forEach(([dx, u]) => { k.R(dx, u, 24, 16, '#b8c2c8'); k.R(dx + 1, u - 1, 22, 14, k.rand() < 0.6 ? LIT : '#2b3448'); k.R(dx + 12, u - 1, 0.8, 14, '#b8c2c8'); });
    // the kitchen window, one floor up: warm wall, tiles, a shelf, the hood and a lamp (people and food move: see anim)
    k.R(2, 62, 58, 25, '#b8c2c8'); k.R(3, 61, 56, 23, '#ffd59a');
    for (let i = 3; i < 59; i += 3) k.R(i, 52, 0.4, 6, '#f2c486'); k.R(3, 52, 56, 0.4, '#f2c486'); k.R(3, 49, 56, 0.4, '#f2c486');
    k.R(28, 57.5, 13, 1, '#8a5a34'); [[29, '#e8f1f4', 3], [31.6, '#c9e3c0', 3.6], [34.2, '#f6d36a', 2.6], [37, '#e8f1f4', 3.2]].forEach(([dx, c, hh]) => { k.R(dx, 57.5 + hh, 2, hh, c); k.R(dx, 57.5 + hh + 0.6, 2, 0.6, '#8a93a6'); });
    k.R(52, 61, 3, 2, '#c77b4a'); [[51, 5], [52.6, 7], [54.2, 4.5], [55.4, 6]].forEach(([dx, l]) => { k.R(dx, 59, 0.9, l, '#3f9a5a'); k.R(dx - 0.4, 59 - l + 1, 1.6, 1, '#5fbf78'); });
    k.R(11, 61, 15, 3, '#9aa3ad'); k.R(13, 58, 11, 2, '#b8c0c8'); k.R(13, 56, 11, 0.5, '#6e7680');
    k.R(45.6, 61, 0.5, 4, '#3a3f4a'); k.R(43, 57, 5.5, 2, '#2c4a6e'); k.R(44, 55, 3.5, 1, '#fff3b0');
    k.R(2, 38, 58, 1.5, '#d9d2c2');
    k.door(24, '#3a3f4a', 12, 28); k.R(26, 30, 8, 1, '#ffffff'); k.sign('28', 33, { size: 4, color: '#3a3f4a', dx: 27 });
  }, anim(g, x, gy, t) {
    const R = (dx, u, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, gy - u, w, h); };
    const L = (x0, u0, x1, u1, c, w = 1) => { const n = Math.ceil(Math.hypot(x1 - x0, u1 - u0) * 2); for (let i = 0; i <= n; i++) R(x0 + ((x1 - x0) * i) / n - w / 2, u0 + ((u1 - u0) * i) / n + w / 2, w, w, c); };
    // Chris at the stove, stirring
    const st = t * 4.5, hx = 17.5 + Math.cos(st) * 1.6, hu = 51.5 + Math.sin(st) * 0.4;
    R(6, 52, 7, 8, '#1f1f27'); R(7, 57, 5, 5, '#f0bf9a'); R(7, 57.6, 5, 1.8, '#efe0b0'); R(6.6, 56.4, 1, 1.6, '#efe0b0'); R(10.6, 54.6, 0.8, 0.8, '#2a1d16'); R(10.4, 52.8, 1.2, 0.5, '#b5573b');
    L(12, 51, hx, hu, '#1f1f27', 1.6); R(hx - 0.6, hu + 0.6, 1.4, 1.4, '#f0bf9a'); L(hx, hu, hx + 0.4, hu - 3.6, '#c9ccd2', 0.7); // ladle into the pot
    // Sophie at the counter, lifting noodles into the bowls
    const lift = (t * 0.9) % 1, cu = 51 + Math.sin(lift * Math.PI) * 2.4, cx = 41 + lift * 4;
    R(29.2, 58, 6.6, 9, '#6d4732'); R(29.6, 52, 6.4, 8, '#2c2936'); R(30.4, 52.4, 1.6, 1.4, '#f4f1ea'); R(30, 57, 4.6, 4.6, '#f0bf9a'); R(30, 57.6, 4.6, 1.4, '#6d4732'); R(33.4, 54.8, 0.8, 0.8, '#2a1d16'); R(33, 53, 1.2, 0.5, '#c24a5a'); R(29.2, 54.5, 0.9, 0.9, '#f6c64a');
    L(35.5, 51, cx, cu, '#2c2936', 1.6); R(cx - 0.6, cu + 0.6, 1.4, 1.4, '#f0bf9a');
    L(cx, cu, cx + 3.4, cu - 0.6, '#c78b4a', 0.5); L(cx, cu + 0.6, cx + 3.4, cu - 0.2, '#c78b4a', 0.5); // chopsticks
    for (let i = 0; i < 3; i++) L(cx + 2.2 + i * 0.5, cu - 0.4, cx + 2 + i * 0.6 + Math.sin(t * 6 + i) * 0.3, cu - 2.4 - i * 0.3, '#f6d36a', 0.4); // noodles
    // counter, stove and cupboards in front of them
    R(3, 47, 56, 1.4, '#eae3d6'); R(3, 45.6, 56, 6.6, '#b98752'); [8, 30, 40, 50].forEach((dx) => R(dx, 43.5, 2.4, 0.6, '#f3ead8')); R(3, 45.6, 56, 0.4, '#8a5a34');
    R(12, 45.6, 12, 6.6, '#4a4f5a'); R(14, 44, 8, 3, '#1c1f26'); R(14.5, 43.4, 7, 1, (t * 3) % 1 < 0.5 ? '#ff8a3c' : '#e86a2c');
    for (let i = 0; i < 5; i++) R(13.6 + i * 2, 47.6, 1, 0.8, (Math.floor(t * 9) + i) % 3 ? '#5fb7ff' : '#ffb347'); // flames
    R(13.4, 52.4, 10.2, 4.8, '#3a3f4a'); R(13, 52.8, 11, 1, '#6e7680'); R(11.6, 51.6, 1.6, 1, '#3a3f4a'); R(23.8, 51.6, 1.6, 1, '#3a3f4a'); R(14.4, 50.4, 8.2, 0.6, '#5a606c');
    for (let i = 0; i < 4; i++) R(14.6 + ((t * 5 + i * 2.3) % 7.6), 52.9 + ((t * 3 + i) % 1 < 0.5 ? 0.5 : 0), 0.8, 0.8, '#fff3d6'); // bubbling
    for (let i = 0; i < 6; i++) { const q = (t * 0.45 + i / 6) % 1; g.globalAlpha = 0.75 * (1 - q); R(16 + Math.sin(q * 6 + i) * 2 + i * 0.6, 54 + q * 8, 2.4 - q, 2.4 - q, '#ffffff'); } g.globalAlpha = 1; // steam
    [40, 48].forEach((dx, b) => { // the two bowls
      R(dx, 50, 7, 2.6, '#ffffff'); R(dx + 0.6, 47.6, 5.8, 1, '#ffffff'); R(dx, 48.8, 7, 0.6, '#c8202f'); R(dx + 0.4, 50.4, 6.2, 0.8, '#e0a25a');
      R(dx + 1, 51.2, 1.8, 1.3, '#ffffff'); R(dx + 1.5, 50.8, 0.9, 0.7, '#f6b93b'); R(dx + 4.8, 52.2, 1.3, 2.2, '#1f3a2a'); R(dx + 3, 50.9, 0.6, 0.5, '#7ac74f'); R(dx + 3.8, 51.1, 0.6, 0.5, '#7ac74f');
      if (b === 1 && lift > 0.55) { const f = (lift - 0.55) / 0.45; R(dx + 2 + f, 52 - f * 1.2, 0.5, 0.5, '#7ac74f'); } // spring onion falling in
    });
    const hq = (t % 5) / 5; if (hq < 0.35) { const u = 58 + hq * 14, a = 1 - hq / 0.35; g.globalAlpha = a; [[0, 0], [2, 0], [-0.5, -1], [1, -1], [2.5, -1], [0.5, -2], [1.5, -2], [1, -3]].forEach(([ox, ou]) => R(23 + ox, u + ou, 1, 1, '#ff5c8a')); g.globalAlpha = 1; } // a little heart between them
    const s = 62 + ((t * 26) % 220) - 60; // S-train behind the pitches
    if (s > 62 && s < 168) { R(Math.max(62, s), 31, Math.min(46, 168 - s, s + 46 - 62), 6, '#c8202f'); for (let i = 2; i < 44; i += 5) if (s + i > 62 && s + i < 166) R(s + i, 29.5, 3, 2.4, '#ffe9a6'); }
  } },
  { id: 'hart', w: 60, draw(k) { // rustic brick, window full of loaves
    k.body('#b9643f', 74); k.brick('#d5865f', 72, 72); k.gable(74, 12, '#3a2a30'); rows(k, 66, 1, [8, 26, 44], { frame: '#f3ead8' });
    k.R(8, 50, 44, 14.5, '#f4e7cf'); k.sign('HART', 50, { size: 8, color: '#2a1d16' }); k.sign('BAGERI', 41.5, { size: 4, color: '#8a5a34' }); k.shop(4, 34, 37, 27); [26, 17, 8].forEach((u, r) => { k.R(4, u - 3, 37, 1, '#8a5a34'); [7, 16, 25, 34].forEach((dx, i) => ((i + r) % 3 ? k.loaf(dx - 1, u) : k.croissant(dx, u - 1))); });
    k.door(47, '#33513f', 10, 25);
  } },
  { id: 'donnie', w: 54, draw(k) { // wine, cocktails and sardines on Willemoesgade
    k.body('#4b5d6e', 78); k.snow(78); k.lights(76); rows(k, 72, 2, [6, 23, 40], { frame: '#dfe6ee', h: 11 });
    k.R(0, 41, 54, 41, '#2c1620'); k.sign('Donnie', 40, { size: 12, color: '#ff6a5e', font: 'Pixelify Sans' }); k.shop(4, 25, 30, 18, '#f7b25a'); k.R(4, 9, 30, 2, '#5a2a1c');
    [8, 16, 25].forEach((dx, i) => { k.R(dx, 15, 3, 3, i % 2 ? '#8e1730' : '#ffe27a'); k.R(dx + 1, 12, 1, 3, '#ffffff'); }); k.R(19, 22, 4, 5, '#ffd7b0');
    k.door(40, '#7a2438', 10, 24);
  }, anim(g, x, gy, t) { if (Math.sin(t * 3.1) > -0.2) { g.fillStyle = 'rgba(255,106,94,0.28)'; g.fillRect(x + 4, gy - 41, 46, 14); } } },
  { id: 'cbs', w: 82, draw(k) { // Solbjerg Plads: earth tones, long bands of glass, the stair tower
    k.body('#cbb694', 76); for (let u = 74; u > 44; u -= 5) k.R(0, u, 82, 0.5, '#b39d7a'); k.R(0, 79, 82, 3, '#7d8a8c'); k.snow(77);
    k.R(6, 91, 14, 91, '#a9957a'); k.R(6, 93, 14, 2, SNOW); for (let u = 86; u > 46; u -= 8) k.R(9, u, 8, 5, LIT);
    [70, 57].forEach((u) => { k.R(23, u, 56, 8, '#5c7682'); for (let i = 24; i < 78; i += 6) k.R(i, u - 1, 5, 6, k.rand() < 0.6 ? LIT : '#a9cfe0'); });
    k.sign('CBS', 45, { size: 10, color: '#ffffff', bg: '#1d3f7a', dx: 37 }); k.R(0, 32, 82, 32, '#8d7c62'); k.R(3, 31, 76, 29, '#dcefff'); for (let i = 3; i < 79; i += 9) k.R(i, 31, 1, 29, '#7d8a8c'); k.R(3, 18, 76, 1, '#7d8a8c');
    k.sign('COPENHAGEN', 30, { size: 4, color: '#1d3f7a' }); k.sign('BUSINESS SCHOOL', 25.5, { size: 4, color: '#1d3f7a' });
    k.person(13, '#d9b25e', '#7a2f2f'); k.person(60, '#2a1d16', '#1d3f7a'); k.person(67, '#8a3a24', '#f4f1ea'); // bikes outside
    [26, 42].forEach((dx) => { [0, 9].forEach((o) => { k.disc(dx + o, 3, 3, '#2b2b34'); k.disc(dx + o, 3, 2, '#dcefff'); }); k.R(dx + 1, 7, 7, 1, '#c9283c'); k.R(dx + 7, 9, 1, 3, '#c9283c'); k.R(dx, 8, 3, 1, '#2b2b34'); });
  } },
  { id: 'bopa', w: 84, draw(k) { // the square: trees with lights, parasols, pétanque
    k.body('#d8a24f', 70); k.snow(70); k.lights(68); rows(k, 64, 1, [6, 22, 54, 70], { frame: '#ffffff', h: 11 });
    k.sign('CAFE BOPA', 46, { size: 6, color: '#ffffff', bg: '#8e2433' }); k.shop(6, 32, 30, 20); k.shop(48, 32, 30, 20); k.door(38, '#1f5a3f', 8, 30);
    [10, 62].forEach((dx) => { k.R(dx + 6, 27, 1, 27, '#8a5a34'); for (let i = 0; i < 6; i++) k.R(dx + 6 - i * 1.8, 30 - i, 1 + i * 3.6, 1, i % 2 ? '#f4efe4' : '#e6dcc6'); k.table(dx + 2); });
    k.disc(30, 2, 1.5, '#b9c2d0'); k.disc(35, 2, 1.5, '#8a93a6'); k.disc(40, 1.6, 1, '#e2334d');
  }, anim(g, x, gy, t) { for (let i = 0; i < 14; i++) { g.fillStyle = (i + Math.floor(t * 2.5)) % 3 ? '#ffe9a6' : '#ffb84a'; g.fillRect(x + 2 + i * 6, gy - 37 + Math.sin(i * 0.9) * 2, 1.2, 1.2); } } },
  { id: 'musling', w: 60, draw(k) { // oysters and mussels on Hørsholmsgade
    k.body('#c7cdd0', 76); k.snow(76); rows(k, 70, 2, [6, 26, 46], { frame: '#ffffff', h: 10 });
    k.R(0, 42, 60, 42, '#1d4a5c'); k.sign('LILLE', 42, { size: 4, color: '#f6b8a6' }); k.sign('MUSLING', 37, { size: 6, color: '#fbe9d2' }); k.awning(4, 29, 36, '#fbe9d2', '#e98a74', 4);
    k.shop(5, 24, 34, 17, '#ffe7b8'); [[11, 14], [22, 13], [32, 14]].forEach(([dx, u]) => { k.disc(dx, u, 3.2, '#22304f'); k.disc(dx + 0.6, u - 0.2, 2.2, '#8fa6d8'); k.disc(dx + 1, u - 0.4, 1.1, '#f6a15e'); });
    k.door(46, '#e98a74', 9, 23); k.table(18);
  } },
  { id: 'ccnor', w: 74, draw(k) { // Jægersborggade: light banded facade, balustrades, striped awning
    k.body('#d9d2c2', 90); for (let u = 88; u > 2; u -= 4) k.R(0, u, 74, 0.5, '#b7ae9b'); k.R(-1, 92, 76, 3, '#efe9db'); k.snow(92);
    [8, 32, 56].forEach((dx) => { k.win(dx, 85, 9, 14, undefined, '#f7f3ea'); k.win(dx, 62, 9, 14, undefined, '#f7f3ea'); [69, 46].forEach((u) => { k.R(dx - 2, u, 13, 4, '#8f8774'); for (let i = 0; i < 12; i += 2) k.R(dx - 1 + i, u, 1, 4, '#efe9db'); }); });
    k.R(4, 45, 66, 15, '#23272b'); k.sign('COFFEE', 45, { size: 6, color: '#ffffff' }); k.sign('COLLECTIVE', 38, { size: 6, color: '#ffffff' }); k.awning(4, 29, 46, '#ffffff', '#23272b', 5); k.shop(5, 23, 44, 16); k.cup(10, 12); k.cup(20, 12); k.R(30, 14, 11, 7, '#8f99a3'); k.R(31, 15, 9, 2, '#c9d2e6'); k.door(57, '#2f4f52', 11, 24);
  } },
  { id: 'rannor', stop: true, w: 58, draw(k) { // dark corner bar, gold letters, warm lamp
    k.body('#4a3b36', 80); k.brick('#63504a', 78, 34); k.snow(80); k.chimney(8, 82); rows(k, 73, 2, [7, 25, 43], { frame: '#b9a88e', h: 10 });
    k.R(0, 43, 58, 43, '#12120f'); k.sign('rannør', 42, { size: 12, color: '#ffffff', font: 'Pixelify Sans' }); k.sign('BAR & COFFEE', 27.5, { size: 4, color: '#d19a3c' });
    k.shop(4, 19, 34, 14, '#e8964a', '#2e2a24'); k.R(4, 9, 34, 4, '#7a3a20'); k.R(9, 13, 10, 5, '#8a7a4e'); k.R(26, 14, 1, 5, '#2a1d16'); k.disc(26.5, 15, 2.5, '#ffe08a'); k.door(45, '#3a2b24', 9, 20);
  } },
  { id: 'vital', w: 58, draw(k) { // Kompagnistraede: plant-based, light and Scandi
    k.body('#e7e9e4', 80); k.snow(80); rows(k, 74, 2, [5, 25, 45], { frame: '#ffffff', h: 11 }); k.R(0, 44, 58, 44, '#d9dccf');
    k.sign('VITAL FOODS', 42, { size: 4, color: '#2f6b3a' }); k.shop(4, 34, 34, 26, '#fff8e8', '#b8bcae'); [[8, 30], [18, 29], [28, 30]].forEach(([dx, u]) => { k.R(dx, u, 1, 8, '#6b4128'); k.disc(dx + 0.5, u + 2, 3, '#5aa64a'); });
    k.R(4, 14, 34, 1, '#b9a48a'); k.R(8, 17, 9, 3, '#e8c27a'); k.R(9, 18, 7, 1, '#6aa84f'); k.R(21, 16, 8, 4, '#f4f4ee'); k.R(22, 18, 6, 1.5, '#c8572e'); k.R(23, 17.5, 1, 1, '#8cc152'); k.door(43, '#2f6b3a', 10, 26);
  } },
  { id: 'jolene', w: 60, draw(k) { // Kødbyen: white tiles, blue trim, pink neon and disco balls
    k.body('#f1f3f2', 62); for (let u = 60; u > 44; u -= 4) k.R(0, u, 60, 0.5, '#d4d9d9'); for (let i = 0; i < 60; i += 6) k.R(i, 62, 0.5, 20, '#d4d9d9'); k.R(0, 64, 60, 3, '#2f6fb5'); k.snow(65);
    k.R(3, 43, 40, 43, '#2f6fb5'); k.R(5, 41, 36, 41, '#3a1038'); k.R(5, 12, 36, 12, '#5c1c54'); [10, 33].forEach((dx) => { k.R(dx + 3, 41, 0.5, 5, '#c9d2e6'); k.disc(dx + 3, 33, 3.6, '#c9d2e6'); k.R(dx + 1, 35, 1, 1, '#ffffff'); k.R(dx + 4, 33, 1, 1, '#ff8fd0'); k.R(dx + 2, 31, 1, 1, '#7af4ff'); });
    k.sign('JOLENE', 58, { size: 8, color: '#ff4fa3' }); [10, 18, 26, 34].forEach((dx, i) => k.person(dx, ['#2a1d16', '#e6cf90', '#8a3a24', '#6b4128'][i], ['#ff4fa3', '#1f1f27', '#7af4ff', '#f4f1ea'][i], 2)); k.door(47, '#2f6fb5', 9, 26);
  }, anim(g, x, gy, t) { // spots from the disco balls
    for (let i = 0; i < 10; i++) { const a = t * 1.1 + i * 2.1; g.fillStyle = ['#ff8fd0', '#ffffff', '#7af4ff'][i % 3]; g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5 + i); g.fillRect(x + 22 + Math.cos(a) * 15, gy - 24 + Math.sin(a * 1.4) * 10, 1.3, 1.3); }
  } },
  { id: 'danza', w: 56, draw(k) { // Bodega Danza, Kødbyen: steep stairs down into a basement bar, records and dancing
    k.body('#eef0ee', 60); for (let u = 58; u > 20; u -= 4) k.R(0, u, 56, 0.5, '#d4d9d9'); k.R(0, 62, 56, 3, '#2f6fb5'); k.snow(63); k.lights(60);
    k.sign('BODEGA', 52, { size: 6, color: '#c0284a' }); k.sign('DANZA', 44, { size: 6, color: '#c0284a' }); k.R(10, 30, 36, 30, '#1c0f18');
    for (let i = 0; i < 6; i++) k.R(12 + i * 1.5, 28 - i * 4.2, 32 - i * 3, 3, i % 2 ? '#6a1530' : '#8a1f3c'); k.R(8, 31, 1, 31, '#c3ccd8'); k.R(47, 31, 1, 31, '#c3ccd8');
    [[3, 22], [50, 22]].forEach(([dx, u]) => { k.disc(dx + 2, u, 2.6, '#14121f'); k.disc(dx + 2, u, 0.8, '#e2334d'); });
  }, anim(g, x, gy, t) { const c = ['#ff3f7e', '#ffd25a', '#7af4ff'][Math.floor(t * 2.3) % 3]; g.globalAlpha = 0.35; g.fillStyle = c; g.fillRect(x + 12, gy - 14, 32, 14); g.globalAlpha = 1; } },
  { id: 'aaben', w: 82, draw(k) { // Slagtehusgade: white functionalist slaughterhouse, blue trim, hanging steel tanks
    k.body('#eef0ee', 70); for (let u = 68; u > 46; u -= 4) k.R(0, u, 82, 0.5, '#d4d9d9'); for (let i = 0; i < 82; i += 6) k.R(i, 70, 0.5, 24, '#d4d9d9'); k.R(0, 72, 82, 3, '#2f6fb5'); k.snow(73);
    k.sign('ABEN', 60, { size: 11, color: '#2f6fb5' }); k.disc(24, 61.4, 2.4, '#2f6fb5'); k.disc(24, 61.4, 1, '#eef0ee'); k.R(3, 46, 60, 46, '#2f6fb5'); k.shop(5, 44, 56, 44, '#fff0c4', '#2f6fb5');
    for (let i = 5; i < 60; i += 4) k.R(i, 44, 0.5, 44, '#eadcae'); k.R(5, 42, 56, 1, '#8f99a3');
    [9, 23, 37, 51].forEach((dx) => { k.R(dx + 3, 43, 1, 3, '#6f7a88'); k.R(dx, 40, 8, 12, '#c3ccd8'); k.R(dx, 40, 2, 12, '#f2f6fb'); k.R(dx + 7, 40, 1, 12, '#8592a5'); for (let i = 0; i < 4; i++) k.R(dx + 1 + i, 28 - i * 1.5, 6 - i * 2 > 0 ? 6 - i * 1.6 : 1, 1.5, '#a9b5c5'); });
    k.R(5, 12, 56, 12, '#f7f7f2'); k.R(5, 13, 56, 1.5, '#b98752'); [12, 28, 44].forEach((dx) => { k.R(dx, 18, 4, 5, '#f2b32e'); k.R(dx, 19, 4, 1.5, '#ffffff'); }); k.door(68, '#2f6fb5', 10, 28);
  } },
  { id: 'lidkoeb', w: 70, draw(k) { // Vesterbrogade 72B: through the gate into the courtyard of the old pharmacy
    k.body('#d8c7a4', 90); k.R(0, 92, 70, 3, '#ecdfc2'); k.snow(92); rows(k, 84, 2, [6, 30, 54], { frame: '#f3ead8', h: 12 }); k.R(0, 61, 70, 1.5, '#b9a684');
    k.R(18, 48, 34, 48, '#a8957a'); k.disc(35, 48, 17, '#a8957a'); k.R(21, 45, 28, 45, '#1d1a16'); k.disc(35, 45, 14, '#1d1a16'); k.R(23, 38, 24, 38, '#2a2218');
    k.R(28, 30, 14, 30, '#3a2a1c'); k.R(29, 29, 12, 13, '#ffd08a'); k.R(29, 14, 12, 1, '#3a2a1c'); k.R(35, 29, 0.6, 13, '#3a2a1c'); k.R(31, 10, 8, 1.5, '#ffd08a');
    k.R(21, 52, 28, 7.5, '#2a2218'); k.sign('LIDKOEB', 51.5, { size: 4, color: '#f3e3b8', dx: 21 }); [[26, 18], [44, 18]].forEach(([dx, u]) => { k.R(dx, u, 1, u, '#2a2a2a'); k.disc(dx + 0.5, u + 1.5, 1.6, '#ffe08a'); });
    k.R(5, 40, 10, 34, '#efe3c6'); k.R(55, 40, 10, 34, '#efe3c6'); k.R(7, 34, 6, 6, '#2c8d57'); k.R(9.5, 36, 1, 3, '#ffffff'); k.R(8.5, 37, 3, 1, '#ffffff');
  } },
  { id: 'orsa', w: 56, draw(k) { // Vesterbrogade 46: specialty coffee, lo-fi beats, banana bread, matcha
    k.body('#c4b7a4', 84); k.snow(84); rows(k, 78, 2, [5, 24, 43], { frame: '#ffffff', h: 11 }); k.R(0, 44, 56, 44, '#f4efe6');
    k.sign('ORSA', 42, { size: 8, color: '#1c1c1c' }); k.shop(4, 30, 32, 24, '#fff4dc', '#d8cfc0'); k.R(4, 12, 32, 1, '#b9a48a');
    k.R(7, 16, 8, 3, '#c98f3f'); k.R(8, 17.5, 6, 1, '#7a4a20'); k.cup(19, 17); k.R(26, 17, 4, 4, '#ffffff'); k.R(26.5, 17, 3, 1.3, '#8cc152'); k.R(29, 26, 4, 4, '#2a2a2a'); k.disc(31, 24, 1.2, '#8a93a6'); k.door(41, '#1c1c1c', 10, 26);
  }, anim(g, x, gy, t) { g.fillStyle = '#2a2a2a'; ['♪', '♫'].forEach((n, i) => { const u = (t * 0.6 + i * 0.5) % 1; g.globalAlpha = 1 - u; g.fillRect(x + 32 + i * 3 + Math.sin(u * 6) * 1.5, gy - 30 - u * 10, 1.4, 2.4); g.fillRect(x + 33.4 + i * 3 + Math.sin(u * 6) * 1.5, gy - 33 - u * 10, 0.6, 3); }); g.globalAlpha = 1; } },
  { id: 'market', w: 96, draw(k) { // Værnedamsvej in December: market stalls, lights across the street
    k.R(0, 74, 34, 74, '#c9a88a'); k.R(60, 80, 36, 80, '#d6c49c'); k.R(34, 70, 26, 70, '#a8b0a0'); k.snow(80, 59, 38); k.snow(76, -1, 36); k.snow(72, 33, 28); rows(k, 66, 2, [4, 20, 38, 48, 64, 80], { frame: '#f3ead8', h: 10 });
    for (let i = 0; i < 96; i += 2) { const u = 52 - Math.sin((i / 96) * Math.PI) * 6; k.R(i, u, 0.6, 0.6, '#3a3a3a'); }
    k.R(21, 46, 54, 8, '#1f5a3f'); k.sign('VÆRNEDAMSVEJ', 45.5, { size: 4, color: '#ffe27a' });
    [[2, '#c8202f'], [34, '#2c8d57'], [66, '#c8202f']].forEach(([dx, c]) => { k.R(dx, 26, 28, 3, c); for (let i = 0; i < 28; i += 4) k.R(dx + i, 23, 2, 2, '#ffffff'); k.R(dx + 1, 23, 1, 23, '#6e4520'); k.R(dx + 26, 23, 1, 23, '#6e4520'); k.R(dx, 9, 28, 9, '#8a5a34'); k.R(dx, 10, 28, 1.5, '#b98752'); });
    k.R(6, 14, 5, 4, '#e2334d'); k.R(13, 13, 4, 3, '#3a6ea5'); k.R(19, 14, 6, 3, '#d9b25e'); k.R(38, 15, 3, 5, '#d8cfc0'); k.R(43, 15, 3, 5, '#7a4a3a'); k.R(48, 14, 6, 4, '#f4efe6'); k.R(70, 15, 4, 4, '#c98f3f'); k.R(76, 14, 2, 6, '#8e1730'); k.R(80, 13, 6, 5, '#2f8f57');
    [[44, 8], [86, 9]].forEach(([dx]) => { k.R(dx, 36, 1, 8, '#6e4520'); for (let i = 0; i < 6; i++) k.R(dx - i * 1.4 + 0.5, 35 - i * 3.6, i * 2.8 + 1, 3, i % 2 ? '#2c8d57' : '#1d6b42'); k.R(dx - 0.5, 38, 2, 2, '#ffd25a'); });
  }, anim(g, x, gy, t) { for (let i = 1; i < 96; i += 4) { const u = 52 - Math.sin((i / 96) * Math.PI) * 6; g.fillStyle = (i + Math.floor(t * 3)) % 3 ? '#ffe9a6' : '#ffb84a'; g.fillRect(x + i, gy - u + 0.6, 1.2, 1.2); } } },
  { id: 'vlo', w: 98, draw(k) { // v.Lo, Istedgade 61: the lit wall of bottles, the glowing plywood bar, seats you climb up to
    const { R } = k, TAUPE = '#b1a597', TRIM = '#e6dccb', DARK = '#242321', PLY = '#b07c48', PLY2 = '#8a5c34', PLY3 = '#d3a066';
    // the house from 1877: painted front, stucco around the windows, cornice on little brackets
    k.body(TAUPE, 94); for (let u = 91; u > 56; u -= 3) R(0, u, 98, 0.5, '#a39787');
    R(-1, 96, 100, 3, TRIM); for (let i = 1; i < 97; i += 4) R(i, 93, 2, 1.5, TRIM); k.snow(96);
    [5, 24, 43, 62, 81].forEach((dx, i) => {
      R(dx - 2, 90, 15, 1.5, TRIM); R(dx - 1.5, 88.5, 14, 0.5, '#8d8172'); k.win(dx, 87, 11, 11, i !== 3, '#f3ead8'); R(dx - 2, 75.5, 15, 1, TRIM);
      R(dx - 1, 74.5, 13, 0.5, '#8d8172'); k.win(dx, 72.5, 11, 9, i !== 1, '#f3ead8'); R(dx - 2, 63, 15, 1, TRIM);
    });
    R(29, 87, 0.5, 2, '#8d8172'); [[29, 85.5, 0.5], [28.5, 85, 1.5], [26.5, 84.5, 5.5], [27.5, 84, 3.5], [28, 83.5, 2.5], [27.5, 83, 1.5], [29.5, 83, 1.5], [27, 82.5, 1], [30.5, 82.5, 1]].forEach(([dx, u, ww]) => R(dx, u, ww, 0.5, '#c8202f')); // a paper star in one window
    [[64, 77.5], [69, 77.5], [84, 65], [88.5, 65]].forEach(([dx, u], i) => { R(dx, u, 2.5, 1.5, '#b9643f'); R(dx + 0.5, u + 1.5 + (i % 2), 1.5, 1.5 + (i % 2), '#4f8a4a'); R(dx - 0.5, u + 2, 1.5, 1, '#6aa84f'); }); // plants on the sills
    // the dark shop front with the logo: small v, a dot, the tall L that drops below the line, a round o
    R(0, 57, 98, 57, DARK); R(-1, 58, 100, 1.5, TRIM); k.snow(58); k.lights(55.5); R(0, 44, 98, 0.5, '#3a3834');
    const LOGO = '#efe3cf', lx = 17, b = 46.5; // b = base line
    [[0, 5, 1.5], [0.5, 4, 1.5], [1, 3, 1.5], [1.5, 2, 1.5]].forEach(([o, u, ww]) => { R(lx + o, b + u, ww, 1, LOGO); R(lx + 6 - o - ww, b + u, ww, 1, LOGO); }); R(lx + 2, b + 1, 2, 1, LOGO);
    R(lx + 7, b + 1.5, 1.5, 1.5, LOGO);
    R(lx + 10.5, b + 7, 1.5, 8, LOGO); R(lx + 10.5, b - 0.5, 5.5, 1.5, LOGO);
    R(lx + 18.5, b + 5, 4, 1.5, LOGO); R(lx + 18.5, b + 1.5, 4, 1.5, LOGO); R(lx + 17.5, b + 4, 1.5, 3, LOGO); R(lx + 22, b + 4, 1.5, 3, LOGO);
    k.sign('VINBAR', b + 4.6, { size: 4, color: '#b1a597', dx: 46 });
    // the big window: everything inside is warm and low
    R(3, 43, 74, 37, '#0f0e0d'); R(4, 42, 72, 35, '#3b2b21'); R(4, 42, 72, 1.5, '#1b1512'); R(4, 9, 72, 2, '#54402f');
    // black-and-white prints on the wall
    [[25, 38], [25, 29.5]].forEach(([dx, u], i) => { R(dx - 0.5, u + 0.5, 6, 7.5, '#17120f'); R(dx, u, 5, 6.5, '#ece7dc'); R(dx + 1 + i, u - 1, 2, 2, '#1c1a18'); R(dx + 2, u - 3, 1, 2.5, '#1c1a18'); R(dx + 0.5 + i * 2, u - 4.5, 2, 1, '#1c1a18'); });
    // the wooden seats in three tiers, open boxes underneath, a finger hole in the lids
    [[4, 13, 27], [4, 20, 19], [4, 27, 11]].forEach(([dx, u, ww]) => {
      R(dx, u, ww, 7, PLY); R(dx, u, ww, 1, PLY3); R(dx, u - 6.5, ww, 0.5, PLY2); R(dx + ww - 0.5, u, 0.5, 7, PLY2);
      for (let i = 1.5; i + 5 < ww; i += 6.5) { const hole = (i + u) % 2 > 0.8; R(dx + i, u - 1.5, 5, 4.5, hole ? '#3a2417' : '#bd8850'); if (hole) R(dx + i, u - 1.5, 5, 1, '#24160e'); else R(dx + i + 2, u - 4, 1, 1, '#3a2417'); }
    });
    [[11.5, 28.5, '#e9dcc0'], [18.5, 21.5, '#35343a'], [24, 14.5, '#e9dcc0'], [4, 14.5, '#35343a']].forEach(([dx, u, c]) => { R(dx, u, 4, 1.5, c); R(dx + 0.5, u + 0.5, 3, 0.5, c); });
    // the bottle wall: a white wire grid lit from below, red and pale caps looking out
    R(33, 41, 36, 18.5, '#17110f'); R(34, 40, 34, 16, '#191813');
    for (let r = 0; r < 8; r++) for (let c = 0; c < 17; c++) {
      const v = k.rand(); R(34.5 + c * 2, 39.5 - r * 2, 1.5, 1.5, r > 4 ? '#3a3624' : '#25231b');
      if (v < 0.9) R(35 + c * 2, 39.5 - r * 2, 1, 1, v < 0.3 ? '#d8323a' : v < 0.42 ? '#efe3cf' : v < 0.6 ? '#55703f' : '#0c0f0b');
    }
    for (let c = 0; c <= 17; c++) R(34 + c * 2, 40, 0.5, 16.5, c % 5 === 4 ? '#8d8468' : '#cfc39a'); for (let r = 0; r <= 8; r++) R(34, 40 - r * 2, 34.5, 0.5, r > 5 ? '#fff3c4' : r > 2 ? '#dccf9f' : '#a89d78');
    // spirits on the ledge, open bottles with neck tags in the cabinet below
    R(33, 23.5, 36, 1.5, '#352a44'); [['#3f8a55', 3], ['#e0a040', 2.5], ['#dfe8ea', 3.5], ['#a8622a', 3], ['#dfe8ea', 2.5], ['#e8b04a', 3.5], ['#6f3a1e', 3], ['#cfd8c8', 2.5]].forEach(([c, hh], i) => { R(41 + i * 2.5, 23.5 + hh, 1.5, hh, c); R(41.5 + i * 2.5, 24.5 + hh, 0.5, 1, c); R(41 + i * 2.5, 24.5, 1.5, 0.5, '#fff6dc'); });
    R(33, 22, 36, 4.5, '#5a4a2c'); for (let i = 0; i < 17; i++) { const dx = 34 + i * 2; R(dx, 20.5, 1.5, 3, '#131a12'); R(dx + 0.5, 21.5, 0.5, 1.5, ['#d8323a', '#efe3cf', '#131a12'][i % 3]); R(dx, 19.5, 1.5, 1, i % 4 ? '#e6dcc4' : '#9fb4c8'); }
    // the sleeping-cabin seat at the end, another one underneath
    R(69, 41, 7, 18, PLY2); R(70, 40, 6, 7.5, '#d9c39a'); R(70, 32, 6, 8, '#a98d63'); R(70, 26.5, 6, 2.5, '#5f646c'); R(70.5, 27, 5, 0.5, '#8a9098'); R(70, 32.5, 6, 0.5, '#3f2a1b'); R(69, 23, 7, 14, PLY2); R(70, 22, 6, 6, '#3a2417'); R(70, 18, 6, 2, '#e9dcc0'); R(70.5, 18.5, 5, 0.5, '#fff6dc'); R(70, 15, 6, 5.5, '#bd8850'); R(72.5, 13, 1, 1, '#3a2417');
    // two black pendant lamps
    [40, 59].forEach((dx) => { R(dx + 1, 42, 0.5, 2, '#0c0b0a'); R(dx, 40, 3, 4.5, '#0c0b0a'); R(dx + 0.5, 35.5, 2, 0.5, '#fff8dc'); k.g.globalAlpha = 0.13; for (let i = 0; i < 7; i++) R(dx - i * 0.5, 35 - i * 2, 3 + i, 2, '#ffe9a6'); k.g.globalAlpha = 1; });
    // window bar, sill, stone base
    R(31.5, 42, 1, 35, '#171614'); R(2, 6.5, 76, 1.5, '#4a4741'); R(0, 5, 98, 5, '#34322e'); for (let i = 8; i < 98; i += 14) R(i, 5, 0.5, 5, '#242321');
    // glass door, house number, brass handle, opening hours
    R(81, 43, 13, 43, '#0f0e0d'); R(82, 42, 11, 6, '#3b2b21'); k.sign('61', 41.3, { size: 4, color: '#efe3cf', dx: 82.4 }); R(82, 35, 11, 35, '#1c1b19'); R(83.5, 33, 8, 26, '#d99b52'); R(83.5, 33, 8, 7, '#f2c57c'); R(83.5, 16, 8, 9, '#8a5c34'); R(86, 24, 3, 8, '#5a3a24');
    R(84.5, 29, 3, 4, '#efe3cf'); [28, 27, 26].forEach((u) => R(85, u, 2, 0.5, '#6b6257')); R(91.7, 19, 0.8, 5, PAL.gold); R(80, 1.5, 15, 1.5, '#6f6a62');
    R(78.5, 38, 1.5, 3, '#0c0b0a'); R(78.5, 35, 1.5, 0.5, '#fff8dc');
  }, anim(g, x, gy, t) {
    const R = (dx, u, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, gy - u, w, h); };
    const glass = (dx, u, wine) => { R(dx, u, 2, 2, '#f4efe6'); R(dx, u - 0.8, 2, 1.2, wine); R(dx + 0.75, u - 2, 0.5, 1.2, '#f4efe6'); R(dx + 0.25, u - 3, 1.5, 0.5, '#f4efe6'); };
    // up on the tiers with a glass, a sip now and then
    [[5.5, 28, '#7a2f3f', '#2a1d16', '#8e1730', 0], [13, 21, '#2f4a5c', '#d9b25e', '#e8913a', 1.7], [20.5, 14, '#d8cdb8', '#8a3a24', '#f0d98a', 3.1]].forEach(([dx, s, top, hair, wine, ph], i) => {
      const nod = Math.round(Math.sin(t * 2.4 + ph)) * 0.5, sip = (t * 0.4 + ph) % 2.4 < 0.4;
      R(dx, s + 5, 4.5, 5, top); R(dx + 3.5, s + 1.5, 3, 1.5, '#23222a'); R(dx + 5.5, s + 1.5, 1.5, 4, '#23222a');
      R(dx + 0.5, s + 9 + nod, 4, 4, '#f0bf9a'); R(dx + 0.5, s + 9.8 + nod, 4, 1.5, hair); R(dx, s + 9.3 + nod, 1.2, i === 1 ? 2 : 4.5, hair); R(dx + 3.4, s + 7.4 + nod, 0.5, 0.5, INK);
      R(dx + 3, s + (sip ? 5.5 : 4), 3, 1, top); R(dx + (sip ? 4.5 : 5.5), s + (sip ? 6 : 4), 1.5, 1, '#f0bf9a'); glass(dx + (sip ? 4.5 : 5.5), s + (sip ? 9 : 7), wine);
    });
    // caps in the bottle wall catching the light
    for (let i = 0; i < 6; i++) { const q = Math.floor(t * 1.5 + i * 0.6), c = (q * 7 + i * 5) % 17, r = (q * 3 + i * 2) % 8; g.globalAlpha = Math.abs(Math.sin((t * 1.5 + i * 0.6) * Math.PI)) * 0.85; R(35 + c * 2, 39.5 - r * 2, 0.5, 0.5, '#ffffff'); } g.globalAlpha = 1;
    // the bartender walks the bar and pours
    const w = Math.sin(t * 0.5), bx = 50 + w * 8, pour = Math.abs(w) > 0.8, side = w > 0 ? 1 : -1;
    R(bx, 24.5, 5, 7, '#17161a'); R(bx + 1, 22.5, 3, 5, '#6b5a48'); R(bx + 0.5, 28.5, 4, 4, '#f0bf9a'); R(bx + 0.5, 29.3, 4, 1.4, '#3a2418'); R(bx + 0.5, 25.8, 4, 1.2, '#3a2418');
    if (pour) { const hx = side > 0 ? bx + 5 : bx - 3; R(hx, 25, 3, 1.5, '#1f3a26'); R(side > 0 ? hx + 3 : hx - 1, 24.6, 1, 0.7, '#d8323a'); R(side > 0 ? hx + 3.5 : hx - 1, 24, 0.5, 3.5, '#8e1730'); } else R(bx + (side > 0 ? 5 : -1), 23.5, 1, 3, '#f0bf9a');
    // the bar in front: dark top, light strip underneath, plywood glowing from the top down, small round hooks
    R(35.5, 19, 36, 1.5, '#5c3632'); R(35.5, 19, 36, 0.5, '#8a5650');
    [['#fff4c8', 1.5], ['#fbdc96', 1.5], ['#edbd72', 2], ['#d6a05a', 2], ['#b98348', 2]].reduce((u, [c, hh]) => { R(37, u, 33, hh, c); return u - hh; }, 17.5);
    R(70, 17.5, 1, 9, '#8a5c34'); for (let i = 0; i < 4; i++) R(41 + i * 8.5, 14.5, 1, 1, '#7a4f2c');
    glass(38.5, 22, '#8e1730'); glass(66, 22, '#e8913a'); if (pour) glass(side > 0 ? 62 : 38.5, 22, '#8e1730');
    // black woven stools on metal frames, two of them taken
    [40, 48.5, 57, 65].forEach((dx, i) => {
      R(dx, 13, 5, 1, '#15130f'); for (let j = 0; j < 5; j += 1) R(dx + j, 13, 0.5, 0.5, '#4a4640'); R(dx, 12, 0.5, 4.5, '#6d675e'); R(dx + 4.5, 12, 0.5, 4.5, '#6d675e'); R(dx, 9.5, 5, 0.5, '#6d675e');
      if (i === 0 || i === 1) { const lean = Math.sin(t * 1.8 + i * 2.5) * 0.5; R(dx + lean, 18, 5, 5.5, i ? '#3f6b52' : '#c9a24a'); R(dx + 0.5 + lean, 22, 4, 4, i ? '#e6cf90' : '#2a1d16'); if (i) R(dx + lean, 21, 5, 4.5, '#e6cf90'); }
      else { R(dx, 16.5, 5, 2, '#15130f'); R(dx, 16.5, 0.5, 3.5, '#6d675e'); R(dx + 4.5, 16.5, 0.5, 3.5, '#6d675e'); }
    });
    // the terrace: bistro tables with a candle, red wine and a late negroni, blankets over the chairs
    [[9, '#a8453a'], [46, '#5f7a6a']].forEach(([dx, rug], i) => {
      R(dx, 8, 10, 1, '#1a1917'); R(dx + 4.5, 7, 1, 6.5, '#1a1917'); R(dx + 2.5, 0.8, 5, 0.8, '#1a1917');
      [[dx - 5, 0], [dx + 11, 3]].forEach(([cx, back]) => { R(cx, 5.5, 4, 1, '#3a2a1c'); R(cx + back, 10, 1, 10, '#1a1917'); R(cx + 3 - back, 5, 1, 5, '#1a1917'); }); R(dx - 5.5, 10.5, 2, 6, rug); R(dx - 5.5, 7.5, 2, 0.5, '#efe3cf'); R(dx - 5.5, 6, 2, 0.5, '#efe3cf');
      const f = Math.sin(t * 9 + i * 2) > 0 ? 0.5 : 0; R(dx + 4.5, 9.5, 1, 1.5, '#efe3cf'); R(dx + 4.5, 10.5 + f, 1, 1 + f, '#ffb84a');
      if (i) { R(dx + 1, 10.5, 2.5, 2.5, '#f4efe6'); R(dx + 1, 10, 2.5, 1.8, '#d8402a'); R(dx + 1.5, 10, 1, 1, '#ffd9b0'); R(dx + 3, 11.5, 1, 1, '#ff9a3c'); } else glass(dx + 1, 11, '#8e1730'); glass(dx + 7, 11, i ? '#f0d98a' : '#8e1730');
    });
    // the playlist drifting out of the door
    [0, 1, 2].forEach((i) => { const u = (t * 0.35 + i / 3) % 1, nx = 85 + i * 2 + Math.sin(u * 6 + i) * 2, nu = 44 + u * 14; g.globalAlpha = Math.sin(u * Math.PI); R(nx, nu, 1.5, 1.2, '#ffe9a6'); R(nx + 1.2, nu + 2.8, 0.5, 3, '#ffe9a6'); if (i % 2) R(nx + 1.2, nu + 2.8, 1.5, 0.6, '#ffe9a6'); });
    g.globalAlpha = 1;
  } },
  { id: 'julebryg', w: 86, draw(k) { // a random dodgy bar next to Kødbyen (the Meatpacking District), all blue for J-Dag
    const BLUE = '#0b3fa8', BLUE2 = '#2a62d8';
    // Kødbyen: white tiles, the red sign, roller doors
    k.R(0, 44, 30, 44, '#eceae4'); for (let u = 44; u > 0; u -= 3) k.R(0, u, 30, 0.4, '#d3cec3'); for (let i = 0; i < 30; i += 5) k.R(i, 44, 0.4, 44, '#d3cec3');
    k.R(-1, 46, 32, 2.5, SNOW); k.R(0, 41, 30, 7, '#ffffff'); k.R(0, 34.6, 30, 0.6, '#c8202f'); k.sign('KØDBYEN', 40.5, { size: 4, color: '#c8202f', dx: 1 });
    [2, 16].forEach((dx) => { k.R(dx, 24, 12, 24, '#8f99a3'); for (let u = 23; u > 0; u -= 2) k.R(dx, u, 12, 0.5, '#76808a'); });
    // the bar: dingy, low, one floor of flats on top
    k.R(30, 66, 56, 66, '#3a3630'); k.R(84, 66, 2, 66, 'rgba(0,0,0,0.25)'); k.snow(66, 29, 58);
    [[34, 62], [50, 62], [66, 62]].forEach(([dx, u], i) => { k.R(dx, u, 11, 10, '#25221d'); k.R(dx + 1, u - 1, 9, 8, i === 1 ? '#2b3448' : LIT); k.R(dx + 5, u - 1, 0.6, 8, '#25221d'); k.R(dx - 0.5, u - 10, 12, 1, SNOW); });
    // the giant J-Dag can on the roof
    k.R(48, 88, 18, 22, BLUE); k.R(48, 88, 18, 2, '#c9d2e6'); k.R(49, 89.5, 16, 1, '#e8eef8'); k.R(64, 86, 2, 20, '#082f80'); k.R(48.6, 86, 1.4, 20, BLUE2);
    k.sign('JULE', 83, { size: 4, color: '#ffffff', dx: 49 }); k.sign('BRYG', 77, { size: 4, color: '#ffffff', dx: 49 });
    k.R(53, 71.5, 8, 3, '#1f8a4a'); k.R(54, 71, 6, 2, '#2fb35f'); k.R(56.4, 72.4, 1.2, 1.2, '#ffe27a'); // the green Tuborg badge
    [[50, 86.5], [61, 84], [52, 74], [62, 70.5]].forEach(([dx, u]) => { k.R(dx, u, 1.6, 0.5, '#ffffff'); k.R(dx + 0.55, u + 0.55, 0.5, 1.6, '#ffffff'); });
    k.R(47, 67, 20, 1.5, '#5f616f');
    // the J-DAG banner
    k.R(30, 50, 56, 13, BLUE); k.R(30, 50, 56, 1, '#ffffff'); k.R(30, 38, 56, 1, '#ffffff');
    k.sign('J-DAG', 48.5, { size: 8, color: '#ffffff', dx: 37 }); [[33, 46], [78.5, 46], [80, 42.5]].forEach(([dx, u]) => { k.R(dx, u, 3, 0.8, '#ffffff'); k.R(dx + 1.1, u + 1.1, 0.8, 3, '#ffffff'); });
    for (let i = 0; i < 9; i++) { const dx = 32 + i * 6, u = 39.6 + (i % 2) * 0.8; k.R(dx, u, 1.4, 0.4, '#bcd3ff'); k.R(dx + 0.5, u + 0.5, 0.4, 1.4, '#bcd3ff'); }
    // window with the crowd (they move: see anim), door, chalkboard
    k.shop(33, 35, 31, 25, '#f0a347', '#17120d'); k.R(33, 13, 31, 3, '#6b4128'); k.R(33, 13, 31, 0.6, '#9a6a3c');
    k.door(70, '#2a2620', 10, 26); k.R(69.5, 32, 11, 4, '#c8202f'); k.sign('ÅBEN', 31.4, { size: 4, color: '#ffe2ec', dx: 70.3, font: 'Pixelify Sans' });
    k.R(25, 11, 7, 11, '#2a2a2a'); k.R(25.6, 10.4, 5.8, 9.6, '#3d4a3d'); k.R(26.2, 9, 4.6, 1.4, BLUE); k.R(27, 7, 3, 3.5, '#f2b531'); k.R(27, 7, 3, 0.8, '#fff6d8'); k.R(26.6, 2.8, 3.8, 0.5, '#ffffff'); k.R(24.6, 0.4, 0.8, 1.6, '#2a2a2a'); k.R(31.6, 0.4, 0.8, 1.6, '#2a2a2a');
  }, anim(g, x, gy, t) {
    const R = (dx, u, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, gy - u, w, h); };
    const hat = (dx, u, lean) => { R(dx - 0.4, u, 5.2, 1.2, '#ffffff'); R(dx + 0.4, u + 2, 3.6, 2, '#0b3fa8'); R(dx + 1.2 + lean, u + 3.6, 2.2, 1.8, '#0b3fa8'); R(dx + 2.4 + lean * 2, u + 4.4, 1.6, 1.6, '#ffffff'); };
    // the crowd inside, hats on, glasses up now and then
    [[36, 0], [42, 1.3], [49, 2.1], [56, 0.7]].forEach(([dx, ph], i) => {
      const up = Math.sin(t * 2.2 + ph * 2) > 0.55, bob = Math.round(Math.sin(t * 3 + ph * 3)) * 0.4;
      R(dx, 22 + bob, 5, 8, ['#1f1f27', '#7a2f9a', '#2c4a6e', '#3a3a48'][i]); R(dx + 0.5, 26 + bob, 4, 4, '#f0bf9a'); hat(dx, 27.2 + bob, i % 2 ? 0.6 : -0.6);
      R(dx + (i % 2 ? 4.4 : -1.4), (up ? 28 : 22) + bob, 2, 3.2, '#f2b531'); R(dx + (i % 2 ? 4.4 : -1.4), (up ? 28 : 22) + bob, 2, 0.8, '#fff6d8');
    });
    // blue and white lights along the banner
    for (let i = 0; i < 14; i++) R(31 + i * 4, 37.4 + (i % 2) * 0.6, 1, 1, (Math.floor(t * 3) + i) % 2 ? '#7fb0ff' : '#ffffff');
    // the neon BAR sign, with one letter that keeps dropping out
    R(80.5, 64, 5.5, 17, '#17121f');
    ['B', 'A', 'R'].forEach((c, i) => { const on = !(i === 1 && Math.sin(t * 13) > 0.6 && Math.sin(t * 1.7) > 0); g.fillStyle = on ? '#ff4fa3' : '#4a2038'; g.font = '4px "Press Start 2P"'; g.textBaseline = 'top'; g.fillText(c, x + 81.3, gy - 62.5 + i * 5.5); });
    // two guys outside in blue nisse hats with their Julebryg, one smoking
    [[64, '#1f1f27', '#e6cf90'], [81, '#5b2a6e', '#2a1d16']].forEach(([dx, top, hair], i) => {
      const sip = (t * 0.5 + i * 0.5) % 2 < 0.35;
      R(dx, 12, 5, 9, top); R(dx + 0.5, 16, 4, 4, '#f0bf9a'); R(dx + 0.5, 16.6, 4, 1, hair); hat(dx, 17.2, i ? 0.6 : -0.6);
      R(dx + 0.8, 3, 1.5, 3, '#2b2b34'); R(dx + 2.8, 3, 1.5, 3, '#2b2b34');
      R(dx + (i ? -1.6 : 5), sip ? 15.6 : 9, 2, 3, '#f2b531'); R(dx + (i ? -1.6 : 5), sip ? 15.6 : 9, 2, 0.7, '#fff6d8');
    });
    g.fillStyle = 'rgba(200,200,210,0.35)'; for (let i = 0; i < 4; i++) { const u = (t * 0.25 + i * 0.25) % 1; g.fillRect(x + 80 + Math.sin(u * 5 + i) * 3, gy - 15 - u * 12, 3 + u * 4, 1.5); }
  } },
  { id: 'anden', w: 84, draw(k) { // the club under the candy-coloured Palads cinema
    const C = ['#f7a8c4', '#9fd3ee', '#fbe08a', '#b9a3e0', '#a8dcb5', '#f7b98a'];
    k.body('#f7a8c4', 92); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) k.R(i * 14, 92 - r * 12, 14, 12, C[(i + r * 2) % 6]);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { k.R(i * 14 + 4, 88 - r * 12, 6, 7, '#ffffff'); k.R(i * 14 + 5, 87 - r * 12, 4, 5, (i + r) % 3 ? LIT : '#5d4a8c'); }
    k.snow(92); k.sign('PALADS', 56, { size: 8, color: '#ffffff', bg: '#d8457f' });
    k.R(0, 43, 84, 43, '#17121f'); k.sign('DEN ANDEN SIDE', 38, { size: 5, color: '#e9defc' });
    k.R(26, 26, 32, 26, '#3a0f3f'); for (let i = 0; i < 6; i++) k.R(28 + i * 1.5, 22 - i * 3.6, 28 - i * 3, 3, i % 2 ? '#8a1f7a' : '#b62f8f');
    k.person(9, '#2a1d16', '#3a3a48'); k.person(17, '#e6cf90', '#1f1f27'); k.person(66, '#8a3a24', '#5b2a6e'); k.person(73, '#2a1d16', '#1f1f27');
  }, anim(g, x, gy, t) { const b = (t * 2.2) % 1; g.fillStyle = `rgba(255,60,190,${0.5 * (1 - b)})`; g.fillRect(x + 26, gy - 26, 32, 26); } },
  { id: 'dolores', w: 62, draw(k) { // Carlsberg Byen, Mission District mood
    k.body('#a65a3c', 84); k.brick('#c27a5a', 82, 36); k.snow(84); k.lights(82); rows(k, 77, 2, [7, 27, 47], { frame: '#e6d3b8', h: 10 });
    k.R(0, 46, 62, 46, '#18403f'); k.sign('DOLORES', 43, { size: 7, color: '#ffb347', bg: '#c22a63' }); k.shop(4, 29, 38, 22, '#ffd08a');
    for (let i = 0; i < 6; i++) k.R(5 + i * 6.3, 29, 4.5, 4, ['#ff5fa8', '#ffe27a', '#4fc3c7', '#8cc152', '#ff8a3c', '#b48cff'][i]); // papel picado
    k.R(9, 17, 8, 3, '#bfe8a8'); k.R(12, 14, 2, 5, '#e8ffe0'); k.R(10, 9, 6, 1, '#e8ffe0'); k.R(24, 13, 12, 4, '#f2c14e'); k.R(25, 15, 10, 2, '#7a3a20'); k.R(26, 16, 8, 1, '#8cc152'); k.door(48, '#c22a63', 10, 27);
  } },
  { id: 'padelyard', stop: true, w: 104, draw(k) { // old DSB workshops with the converted red S-train
    for (let b = 0; b < 4; b++) { for (let i = 0; i < 12; i++) k.R(b * 26, 64 + 12 - i, 2 + i * 2.1, 1, '#7a3b2c'); k.R(b * 26, 77, 4, 2, SNOW); k.R(b * 26 + 2, 74, 3, 10, '#cfe4f2'); }
    k.R(0, 64, 104, 64, '#9a4c38'); k.brick('#b7664f', 62, 30, 0, 104); k.sign('PADEL YARD', 58, { size: 8, color: '#ffffff', bg: '#1c2b4a' });
    k.R(3, 43, 98, 18, '#20303a'); for (let i = 6; i < 100; i += 12) k.R(i, 42, 10, 15, i % 24 === 6 ? '#7fc4e8' : '#5aa7d0'); k.R(3, 30, 98, 2, '#2f7fb5');
    k.R(4, 27, 96, 22, '#c8202f'); k.R(4, 28, 96, 1, SNOW); k.R(4, 24, 96, 10, '#f4f1ea'); for (let i = 9; i < 94; i += 13) k.R(i, 23, 9, 8, LIT); k.R(4, 9, 96, 1.5, '#8a1420');
    [30, 69].forEach((dx) => { k.R(dx - 1, 25, 8, 19, '#8a1420'); k.R(dx, 23, 2.5, 9, LIT); k.R(dx + 3.5, 23, 2.5, 9, LIT); }); k.disc(90, 12, 3.6, '#ffffff'); k.sign('S', 15.5, { size: 4, color: '#c8202f', dx: 87.2 });
    [14, 24, 80, 90].forEach((dx) => k.disc(dx, 3, 2.6, '#2b2b34')); k.R(0, 1, 104, 1, '#6f7a88');
  } },
  { id: 'berlin', w: 30, draw(k) { // on to Berlin: the TV tower
    k.R(14, 80, 3, 80, '#c3c9d3'); k.R(16, 80, 1, 80, '#8f98a6'); k.R(13, 20, 5, 20, '#c3c9d3'); k.R(12, 10, 7, 10, '#c3c9d3'); k.disc(15.5, 84, 6.5, '#aeb6c2'); k.disc(14, 86, 3, '#e9edf3'); k.R(9.5, 84.5, 12, 2, '#5a6680'); k.R(10, 84, 11, 1, LIT);
    for (let i = 0; i < 4; i++) k.R(15, 104 - i * 4, 1, 4, i % 2 ? '#ffffff' : '#e2334d');
    k.R(4, 20, 1, 20, '#5a6680'); k.R(25, 20, 1, 20, '#5a6680'); k.R(0, 32, 30, 13, INK); k.R(0.5, 31.5, 29, 12, '#ffd23a'); k.sign('BERLIN', 28.5, { size: 4, color: '#14121f' });
  }, anim(g, x, gy, t) { if (t % 1.6 < 0.8) { g.fillStyle = '#ff4a5e'; g.fillRect(x + 14.5, gy - 106, 2, 2); } } },
  { id: 'cinemaxx', w: 92, draw(k) { // Potsdamer Platz: steel, glass and big letters
    k.body('#5d6b7c', 86); k.snow(86); for (let u = 82; u > 60; u -= 8) for (let i = 3; i < 88; i += 8) k.R(i, u, 7, 7, k.rand() < 0.35 ? '#bfe3f7' : '#3c4f66');
    k.R(0, 60, 92, 18, '#17121f'); k.sign('CINEMAXX', 57, { size: 10, color: '#ff3fa0' }); k.R(0, 41, 92, 1.5, '#ff3fa0');
    k.R(0, 39, 92, 39, '#26303d'); k.R(3, 37, 86, 37, '#ffe2ad'); for (let i = 3; i < 89; i += 11) k.R(i, 37, 1, 37, '#8f99a3'); k.R(3, 20, 86, 1, '#8f99a3');
    [[6, '#e2334d', '#ffd25a'], [78, '#7a2f9a', '#ff8fd0']].forEach(([dx, a, b]) => { k.R(dx, 34, 9, 13, INK); k.R(dx + 0.5, 33.5, 8, 12, a); k.disc(dx + 4.5, 28, 2.4, b); k.R(dx + 1.5, 24, 6, 1, b); });
    // the big poster: her podcast "She's Talking", live on tour, the three hosts at their microphones
    // (the queue covers its lower part, so everything sits in the top 20 pixels)
    k.R(17, 39, 58, 29, INK); k.R(18, 38, 56, 27, '#ff3fa0'); for (let i = 0; i < 56; i += 4) k.R(18 + i, 38, 2, 1, '#ffd0ea');
    k.sign("SHE'S TALKING", 36.2, { size: 4, color: '#ffffff', dx: 20 });
    const host = (cx, hair, top, long) => { // a simple pixel host: hair, face, top
      k.R(cx - 3.5, 30, 7, long ? 10 : 6, hair); k.R(cx - 2.5, 28.5, 5, 5, '#f0bf9a'); k.R(cx - 1.6, 26.4, 0.9, 0.9, '#2a1d16'); k.R(cx + 0.8, 26.4, 0.9, 0.9, '#2a1d16'); k.R(cx - 1, 24.6, 2, 0.6, '#c24a5a');
      k.R(cx - 3.5, 23.5, 7, 6, top);
    };
    host(29, '#d9b25e', '#1f1f27', true); host(63, '#3a2418', '#f4f1ea', false); // Hanna and Emma
    const so = avatarBust('sophie', 'happy', false, 40), sk = 3.1;
    k.g.drawImage(so, k.x + 46 - so.width / sk / 2, k.gy - 31, so.width / sk, so.height / sk); // Sophie in the middle
    [29, 46, 63].forEach((mx) => { k.R(mx - 0.4, 20.5, 0.8, 4, '#8a93a6'); k.disc(mx, 21.6, 1.3, '#2a2a33'); }); // microphones
    // a LIVE badge stuck on the top corner
    k.R(57.5, 44, 20, 6.5, INK); k.R(58, 43.5, 19, 5.5, '#ffe27a'); k.sign('LIVE', 43.6, { size: 4, color: '#c8202f', dx: 59.6 });
  }, anim(g, x, gy, t) { // a little queue of girls waiting to get in
    const hair = ['#6d4732', '#e6cf90', '#2a1d16', '#b5573b', '#d9b25e', '#3a2418'], top = ['#ff8fd0', '#1f1f27', '#f4f1ea', '#7a2f9a', '#2c4a6e', '#c8202f'];
    for (let i = 0; i < 6; i++) {
      const dx = 18 + i * 8.5, b = Math.round(Math.sin(t * 2 + i * 1.7) * 0.4 + 0.4), R = (xx, u, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx + xx, gy - u - b, w, h); };
      R(0, 16, 5, 9, hair[i]); R(0.5, 15.5, 4, 4, '#f0bf9a'); R(1.2, 13.8, 0.8, 0.8, '#2a1d16'); R(3, 13.8, 0.8, 0.8, '#2a1d16'); R(-0.4, 11, 5.8, 6, top[i]); R(0.5, 5, 1.6, 5, '#2b2b34'); R(2.9, 5, 1.6, 5, '#2b2b34'); R(0.3, 1.2, 2, 1.2, '#f4f1ea'); R(2.7, 1.2, 2, 1.2, '#f4f1ea');
      if (i % 2) { R(4.6, 10, 1.2, 3.2, '#f0bf9a'); R(4.2, 12.6, 1.8, 2.6, '#14121f'); if ((t + i) % 2 < 0.25) R(4.4, 12.4, 1.4, 2.2, '#bfe3f7'); } // phones out
      if (i === 2) R(-1, 16.5, 7, 1, '#ff3fa0'); // hair clip
    }
    if (t % 1.2 < 0.6) { g.fillStyle = '#fff3b0'; [[25, 15], [39, 15], [53, 15]].forEach(([dx, u]) => g.fillRect(x + dx, gy - u, 3, 3)); }
  } },
  { id: 'rso', w: 84, draw(k) { // old Bärenquell brewery in Schöneweide: brick, arches, chimney
    k.R(62, 104, 8, 104, '#8a4a30'); k.R(61, 106, 10, 3, '#6e3824'); k.R(61, 107, 10, 1.5, SNOW); k.body('#a9603c', 76); k.brick('#c47a52', 74, 74); k.snow(76); for (let i = 2; i < 82; i += 6) k.R(i, 72, 3, 3, '#8a4a30');
    [6, 24, 42].forEach((dx) => { k.disc(dx + 6, 62, 6, '#5a2c1c'); k.R(dx, 62, 12, 18, '#5a2c1c'); k.disc(dx + 6, 61.5, 4.6, '#2b2440'); k.R(dx + 1.4, 61, 9.2, 16, '#2b2440'); k.R(dx + 5.5, 65, 1, 20, '#5a2c1c'); });
    k.sign('RSO.BERLIN', 42, { size: 6, color: '#ffffff', bg: '#17121f' });
    k.disc(42, 20, 12, '#5a2c1c'); k.R(30, 20, 24, 20, '#5a2c1c'); k.disc(42, 19, 10, '#4a0f1e'); k.R(32, 19, 20, 19, '#4a0f1e'); [5, 11, 17, 62, 68, 74].forEach((dx, i) => k.person(dx, ['#2a1d16', '#e6cf90', '#2a1d16', '#8a3a24', '#2a1d16', '#d9b25e'][i], '#1a1a21'));
  }, anim(g, x, gy, t) { const b = (t * 2.35) % 1; g.fillStyle = `rgba(255,40,70,${0.75 * (1 - b)})`; g.fillRect(x + 33, gy - 20, 18, 20); g.fillStyle = `rgba(255,60,90,${0.5 * (1 - b)})`; [6, 24, 42].forEach((dx) => g.fillRect(x + dx + 2, gy - 60, 8, 14)); } },
  { id: 'chay', w: 66, draw(k) { // Eisenacher Strasse, Schoeneberg: murals, Buddha, steaming soup
    k.body('#e8d3b0', 88); k.R(0, 90, 66, 3, '#f5e8cf'); k.snow(90); rows(k, 82, 2, [7, 29, 51], { frame: '#f7efdc', h: 11 }); k.R(0, 65, 66, 1, '#cdb48c');
    k.R(0, 46, 66, 46, '#2f5d46'); k.sign('CHAY VILLAGE', 44, { size: 5, color: '#ffe27a' }); for (let i = 0; i < 44; i += 2) k.R(3 + i, 36, 1.4, 4, i % 4 ? '#b98f4e' : '#d6b06a'); k.R(3, 36.5, 44, 0.8, '#7a5a2c');
    k.shop(4, 31, 42, 23, '#ffe3a8', '#7a5a2c'); for (let i = 0; i < 5; i++) { k.disc(8 + i * 8, 20 + (i % 2) * 2, 3.4, ['#e98aa8', '#f2b85a', '#8cc152', '#e98aa8', '#f2b85a'][i]); k.disc(8 + i * 8, 20 + (i % 2) * 2, 1.5, '#fff3d6'); } // lotus mural
    k.disc(13, 18.5, 2.2, '#d9a520'); k.R(10, 16.5, 6, 4, '#d9a520'); k.R(8.5, 12.5, 9, 2.5, '#d9a520'); k.R(12.2, 21.5, 1.6, 1.2, '#b8860b'); k.R(4, 10, 42, 1.5, '#8a5a34');
    k.R(25, 15, 11, 1, '#ffffff'); k.R(26, 14, 9, 3, '#ffffff'); k.R(27.5, 11, 6, 1, '#ffffff'); k.R(27, 15.5, 7, 1, '#8cc152'); k.R(33, 20, 0.7, 5, '#8a5a34'); k.R(35, 20, 0.7, 5, '#8a5a34');
    [41, 49].forEach((dx) => { k.R(dx + 1.5, 36, 0.5, 4, '#2a1d16'); k.disc(dx + 2, 29.5, 2.8, '#e2402f'); k.R(dx + 0.5, 33, 3, 1, PAL.gold); k.R(dx + 1.5, 26.5, 1, 2, PAL.gold); }); k.door(53, '#8a3a24', 9, 26); k.R(47.5, 6, 4, 6, '#b5573b'); k.R(46.5, 14, 6, 8, '#3f8f4f');
  }, anim(g, x, gy, t) { g.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i * 0.33) % 1; g.fillRect(x + 28 + i * 2 + Math.sin(u * 6 + i) * 0.8, gy - 16 - u * 9, 1, 1.6); } } },
  { id: 'shiso', w: 62, draw(k) { // Kantstrasse: tiny and simple, red neon, burgers with a shiso leaf
    k.body('#a9a294', 84); k.snow(84); k.lights(82); rows(k, 78, 2, [6, 27, 48], { frame: '#e9e4d8', h: 11 }); k.R(0, 45, 62, 45, '#16151a');
    k.sign('SHISO', 44, { size: 8, color: '#ff3b3b' }); k.sign('BURGER', 34.5, { size: 4, color: '#ffffff' }); k.shop(4, 28, 36, 21, '#ffd9a0'); k.R(4, 9, 36, 2, '#2a2420');
    k.R(5, 27, 34, 5, '#8e1a1a'); for (let i = 0; i < 5; i++) { k.R(7 + i * 6.5, 25.5, 4.5, 0.7, '#ffe9d0'); k.R(7 + i * 6.5, 24, 3, 0.7, '#ffe9d0'); }
    [8, 24].forEach((dx) => { k.disc(dx + 6, 16.5, 5, '#d9903f'); k.R(dx, 16, 12, 1, '#d9903f'); k.R(dx + 2, 20, 1, 0.8, '#fff3d6'); k.R(dx + 5, 20.7, 1, 0.8, '#fff3d6'); k.R(dx + 8, 19.8, 1, 0.8, '#fff3d6'); k.R(dx - 1, 15.2, 14, 1.6, '#58a83c'); k.R(dx - 2, 14.8, 2, 1.6, '#7fca55'); k.R(dx + 12, 14.6, 2.4, 1.8, '#7fca55'); k.R(dx, 13.6, 12, 2.2, '#5a2c1c'); k.R(dx, 11.6, 12, 2.4, '#c07a2e'); });
    k.door(46, '#b3242c', 10, 25); k.R(44, 30, 2, 2, '#58a83c');
  }, anim(g, x, gy, t) { g.fillStyle = `rgba(255,59,59,${0.16 + 0.1 * Math.sin(t * 5)})`; g.fillRect(x + 8, gy - 46, 46, 12); } },
  { id: 'gardine', w: 66, draw(k) { // Knaackstraße, Berlin: steps, red door, crocheted curtains
    k.body('#e3cfa4', 92); k.R(0, 94, 66, 3, '#f3e6c8'); k.snow(94); rows(k, 86, 2, [7, 29, 51], { frame: '#f7efdc', h: 12 }); [66, 49].forEach((u) => k.R(0, u + 1, 66, 1.5, '#f3e6c8'));
    k.sign('GARDINE', 45, { size: 6, color: '#7a2f2f', dx: 2 }); k.shop(4, 33, 33, 22, '#ffdc98', '#8a6a44');
    for (let i = 0; i < 33; i += 1.5) for (let u = 33; u > 22; u -= 1.5) if ((i / 1.5 + u / 1.5) % 2 < 1) k.R(4 + i, u, 0.8, 0.8, '#ffffff'); for (let i = 0; i < 33; i += 5) k.R(4 + i, 21.5, 3, 1.5, '#ffffff');
    k.R(10, 17, 3, 4, '#c9445a'); k.R(11, 13, 1, 2, '#ffffff'); k.R(22, 15, 8, 3, '#b98752'); k.R(0, 8, 42, 8, '#cdb88c');
    k.door(48, '#b23a26', 11, 30, false); k.R(50, 28, 3, 9, '#8a2416'); k.R(54.5, 28, 3, 9, '#8a2416'); k.R(49, 37, 9, 4, LIT); for (let i = 0; i < 3; i++) k.R(45 - i * 1.5, 6 - i * 2, 17 + i * 3, 2, i % 2 ? '#9aa0a8' : '#b6bcc4');
  } },
  { id: 'hamburg', w: 38, draw(k) { // moin: town sign and a lighthouse-striped bollard
    k.R(5, 22, 1, 22, '#5a6680'); k.R(32, 22, 1, 22, '#5a6680'); k.R(0, 36, 38, 15, INK); k.R(0.5, 35.5, 37, 14, '#ffd23a'); k.sign('HAMBURG', 32, { size: 4, color: '#14121f' });
    k.R(16, 62, 6, 26, '#ffffff'); [58, 48, 40].forEach((u) => k.R(16, u, 6, 4, '#e2334d')); k.R(15, 66, 8, 3, '#1f4fd0'); k.R(16.5, 69, 5, 3, LIT); k.disc(19, 69.5, 2.5, '#e2334d');
  } },
  { id: 'cicchetteria', w: 68, draw(k) { // Schulterblatt: little plates, wine, Italian colours
    k.body('#efe3cc', 84); k.R(0, 87, 68, 3, '#d8c7a6'); k.snow(86); k.lights(82); rows(k, 78, 2, [7, 30, 53], { frame: '#c9b48c', h: 11 }); [60, 43.5].forEach((u) => k.R(0, u, 68, 1, '#d8c7a6'));
    k.R(0, 43, 68, 43, '#5c1f22'); k.sign('LA', 43, { size: 4, color: '#f2c14e' }); k.sign('CICCHETTERIA', 38.3, { size: 5, color: '#fff3d6' });
    for (let i = 0; i < 45; i += 3) { const c = ['#2f8f57', '#ffffff', '#d6213a'][Math.floor(i / 15) % 3]; k.R(3 + i, 30, 3, 4, c); k.R(3 + i, 26, 3, 1.5, c); } k.R(3, 31, 45, 1, SNOW);
    k.shop(4, 24, 42, 18, '#ffdb9c'); [7, 11, 15].forEach((dx, i) => { k.R(dx, 21, 2.5, 7, ['#2f5f3a', '#5c1f22', '#2f5f3a'][i]); k.R(dx + 0.75, 24, 1, 3, '#2a1d16'); });
    k.R(4, 11, 42, 1, '#8a5a34'); [20, 28.5, 37].forEach((dx, i) => { k.R(dx, 12, 7, 1, '#ffffff'); k.R(dx + 1, 14, 5, 2, '#d9a860'); k.R(dx + 1.5, 15.5, 4, 1.5, ['#e2402f', '#f6a15e', '#8cc152'][i]); });
    k.door(53, '#2f5f3a', 10, 25);
  } },
  { id: 'lilli', w: 66, draw(k) { // Max-Brauer-Allee: billiards, drinks and DJs; tiles in the spirit of the other Escher
    k.body('#6b4a66', 80); k.snow(80); k.chimney(50, 82); rows(k, 74, 2, [7, 29, 51], { frame: '#e5d7e8', h: 10 });
    k.R(0, 44, 66, 44, '#17131f'); for (let i = 0; i < 66; i += 4) { k.R(i, 44, 2, 2, '#f4e9d2'); k.R(i + 2, 42, 2, 2, '#f4e9d2'); }
    k.sign('LILLI ESCHER', 39, { size: 5, color: '#7af4ff' }); k.shop(4, 30, 42, 24, '#4a1f52'); k.R(4, 8, 42, 2, '#2a1030');
    k.R(22, 29, 1, 5, '#8a93a6'); k.R(15, 24, 15, 3, '#2c8d57'); k.R(16, 21, 13, 1, LIT); k.R(10, 14, 25, 3, '#2f9a57'); k.R(9, 14.5, 27, 1, '#8a5a34'); k.R(9, 11, 27, 1.5, '#8a5a34'); k.R(11, 10, 2, 4, '#6e4520'); k.R(32, 10, 2, 4, '#6e4520');
    [[14, '#ffffff'], [19, '#e2334d'], [22, '#ffd25a'], [27, '#1f4fd0']].forEach(([dx, c]) => k.R(dx, 15.5, 1.5, 1.5, c)); k.person(38, '#e6cf90', '#ff4fa3', 6); k.door(52, '#7a2f9a', 10, 26);
  }, anim(g, x, gy, t) { g.fillStyle = `hsla(${(t * 90) % 360},90%,65%,0.22)`; g.fillRect(x + 4, gy - 30, 42, 16); } },
  { id: 'omen', w: 64, draw(k) { // upstairs in the Hulbehaus on Moenckebergstrasse: brick, stepped gable, a little golden ship
    k.body('#7c3b2c', 70); k.brick('#995241', 68, 40);
    [[4, 56, 8], [11, 42, 8], [18, 28, 8], [25, 14, 7]].forEach(([dx, ww, hh], i) => { const u = 78 + i * 8; k.R(dx, u, ww, hh, '#7c3b2c'); k.R(dx - 1, u + 1.5, 6, 1.5, SNOW); k.R(dx + ww - 5, u + 1.5, 6, 1.5, SNOW); });
    k.R(31.5, 110, 1, 8, PAL.gold2); k.R(27, 112, 10, 2, PAL.gold); k.R(28, 110, 8, 1, PAL.gold2); k.R(28.5, 117, 3, 5, PAL.gold3); k.R(32.5, 116, 3, 4, PAL.gold3); k.R(32, 119, 0.7, 7, PAL.gold2); k.win(29, 92, 6, 9, true, '#f3ead8'); [17, 29, 41].forEach((dx) => k.win(dx, 79, 6, 9, undefined, '#f3ead8'));
    k.R(5, 67, 54, 25, '#f3ead8'); k.shop(7, 65, 50, 21, '#ffe9b8', '#f3ead8'); [19, 32, 45].forEach((dx) => k.R(dx, 65, 1, 21, '#f3ead8')); [11, 24, 37, 50].forEach((dx, i) => (i % 2 ? k.person(dx - 1, '#2a1d16', '#1f1f27', 43) : k.cup(dx - 1, 49))); k.R(7, 45, 50, 1.5, '#8a5a34');
    k.sign('OMEN CAFE', 40, { size: 6, color: '#ffffff', bg: '#14121f' }); k.shop(5, 28, 36, 22, '#fff4da', '#e2d6bf'); [9, 17, 25, 33].forEach((dx, i) => { k.R(dx, 24, 5, 8, ['#1f1f27', '#b8433a', '#2c4a6e', '#d9cdb4'][i]); k.R(dx + 2, 26, 1, 2, '#8f99a3'); k.R(dx + 0.5, 16, 1.5, 6, '#2b2b34'); k.R(dx + 3, 16, 1.5, 6, '#2b2b34'); }); k.door(48, '#33513f', 10, 26);
  } },
  { id: 'elbe', ride: true, w: 420, draw(k) { // along the water by car: Landungsbruecken, the harbour, Airbus across the Elbe, then Blankenese
    const W = 420;
    const T = '#b9ad96', T2 = '#94876f', G = '#5fa890', G2 = '#3f7f6c';
    // far bank, harbour cranes
    k.R(0, 25, W, 4, '#1c2a56'); for (let i = 0; i < W; i += 7) if (k.rand() < 0.7) k.R(i, 24, 1.5, 1.5, k.rand() < 0.7 ? LIT2 : '#e2334d');
    [128, 150, 172].forEach((dx) => { const c = '#41578f'; k.R(dx, 62, 2, 38, c); k.R(dx + 10, 62, 2, 38, c); k.R(dx - 16, 60, 34, 2, c); k.R(dx + 4, 74, 2, 14, c); for (let i = 0; i < 14; i++) { k.R(dx + 4 - i * 1.3, 74 - i, 1, 1, c); k.R(dx + 6 + i * 0.8, 74 - i, 1, 1, c); } k.R(dx - 12, 58, 1, 14, '#2f4276'); k.R(dx - 15, 44, 7, 4, ['#c9283c', '#2f8f57', '#e0a020'][dx % 3]); k.R(dx + 4, 75, 2, 1, '#ff4a5e'); });
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) if (k.rand() < 0.8) k.R(120 + i * 8, 29 + j * 3.5, 7, 3, ['#c9283c', '#2f5fb5', '#e0a020', '#2f8f57', '#8a93a6'][Math.floor(k.rand() * 5)]);
    // Airbus in Finkenwerder: halls, tails waiting in a row
    [[212, 44, 40], [258, 64, 46]].forEach(([dx, ww, hh]) => { for (let i = 0; i < ww; i++) { const b = Math.sin((i / ww) * Math.PI) * 7; k.R(dx + i, hh + b, 1, hh + b - 22, i % 9 ? '#dfe5ee' : '#c3ccd8'); k.R(dx + i, hh + b + 1.5, 1, 1.5, SNOW); } });
    k.R(216, 35, 36, 12, '#8fa3c0'); for (let i = 218; i < 251; i += 4) k.R(i, 34, 3, 10, '#b7d6ee'); k.sign('AIRBUS', 47, { size: 8, color: '#0c2c7a', dx: 265 }); for (let i = 262; i < 318; i += 5) k.R(i, 33, 4, 9, '#b7d6ee');
    [[196, '#123a9e'], [205, '#d6213a'], [323, '#1f7a48']].forEach(([dx, c]) => { for (let i = 0; i < 13; i++) k.R(dx + i * 0.35, 41 - i, 4, 1, c); k.R(dx - 2, 28, 12, 3, '#f4f6fa'); });
    // the Elbe
    k.R(0, 21, W, 21, '#22408a'); for (let i = 0; i < W; i += 5) { const u = 19 - Math.floor(k.rand() * 14); k.R(i, u, 3 + k.rand() * 5, 0.7, k.rand() < 0.5 ? '#3b62b8' : '#6f97de'); } k.R(0, 21, W, 0.7, '#6f97de');
    // St. Pauli Landungsbruecken: tuff stone, green domes, the water level tower with its clock
    k.R(6, 33, 100, 33, T); k.R(6, 35, 100, 2, '#d3c8b2'); k.R(6, 36.5, 100, 1.5, SNOW); for (let i = 11; i < 102; i += 8) { k.disc(i + 2.5, 17, 2.5, '#2b2440'); k.R(i, 17, 5, 12, '#2b2440'); k.disc(i + 2.5, 16.5, 1.8, LIT); k.R(i + 0.7, 16.5, 3.6, 11, LIT); }
    [[10, 24], [60, 24]].forEach(([dx, ww]) => { k.R(dx, 44, ww, 44, T); k.R(dx + ww - 2, 44, 2, 44, T2); k.R(dx - 1, 46, ww + 2, 2, '#d3c8b2'); k.disc(dx + ww / 2, 46, 11, G); k.R(dx, 46, ww, 12, T); k.disc(dx + ww / 2 - 3, 50, 4, '#86c8b2'); k.R(dx + ww / 2 - 2, 60, 4, 5, '#d3c8b2'); k.disc(dx + ww / 2, 60.5, 2.6, G2); k.R(dx + ww / 2 - 0.5, 66, 1, 4, PAL.gold); k.disc(dx + ww / 2, 24, 6, '#2b2440'); k.R(dx + ww / 2 - 6, 24, 12, 24, '#2b2440'); k.disc(dx + ww / 2, 23, 4.8, LIT); k.R(dx + ww / 2 - 4.8, 23, 9.6, 23, LIT); });
    k.R(94, 74, 13, 74, T); k.R(105, 74, 2, 74, T2); k.R(93, 76, 15, 2, '#d3c8b2'); for (let i = 0; i < 8; i++) k.R(93.5 + i * 0.9, 77 + i * 1.6, 14 - i * 1.8, 1.8, i % 2 ? G : G2); k.R(100, 93, 1, 4, PAL.gold); k.disc(100.5, 64, 4.5, '#f7f3ea'); k.R(100, 67, 1, 3.5, INK); k.R(100, 64.5, 3, 1, INK); k.R(98, 52, 5, 14, '#14142a'); k.R(99, 45, 3, 1, '#ffffff'); k.R(99, 48, 3, 1, '#ffffff');
    k.R(21, 33, 66, 7.5, '#f7f3ea'); k.sign('LANDUNGSBRUCKEN', 32, { size: 4, color: '#14121f', dx: 23 }); k.R(64.5, 32.3, 0.8, 0.8, '#14121f'); k.R(66, 32.3, 0.8, 0.8, '#14121f');
    // quay wall and railing
        // Blankenese: the hillside with the white villas of the Treppenviertel, the Oberfeuer up top, the Unterfeuer in the water
    for (let i = 0; i < 78; i++) { const u = 25 + Math.min(1, i / 40) * 30 + Math.sin(i * 0.21) * 2.5; k.R(338 + i, u, 1, u - 24, i % 5 ? '#24493a' : '#2d5a46'); k.R(338 + i, u + 0.5, 1, 1, SNOW); }
    [[342, 30], [350, 36], [359, 41], [368, 47], [377, 51], [386, 54], [395, 55], [404, 54], [355, 31], [372, 39], [390, 44], [407, 46]].forEach(([dx, u], i) => {
      k.R(dx, u, 6, 4.5, '#f3efe6'); k.R(dx - 0.5, u + 1.8, 7, 1.8, i % 3 ? '#b4492f' : '#3a3f4a'); k.R(dx + 1, u - 1.5, 1.6, 1.6, k.rand() < 0.75 ? LIT : '#2b3448'); k.R(dx + 3.6, u - 1.5, 1.6, 1.6, k.rand() < 0.6 ? LIT : '#2b3448');
    });
    const tower = (dx, base, hh, wid) => { for (let i = 0; i < hh; i += 3) k.R(dx, base + hh - i, wid, 3, (i / 3) % 2 ? '#ffffff' : '#d6213a'); };
    tower(396, 57, 12, 3); k.R(395, 71, 5, 1, INK); k.R(396.2, 73, 2.6, 2, '#fff3b0'); k.R(395.6, 74, 3.8, 1.2, '#d6213a'); // Oberfeuer
    k.R(346, 22, 12, 2.5, '#3a3f4a'); k.R(347, 24, 10, 2, '#5f6672'); // the Unterfeuer's platform in the river
    tower(349.5, 24, 24, 5); k.R(347.5, 49, 9, 1.4, INK); for (let i = 0; i < 9; i += 2) k.R(347.5 + i, 51, 0.6, 2, INK);
    k.R(349.5, 53.5, 5, 4, '#fff3b0'); k.R(349.5, 53.5, 5, 0.6, INK); k.R(349, 55, 6, 1.6, '#d6213a'); k.R(351.5, 57, 1, 2, INK);
    // quay wall and railing
    k.R(0, 4, W, 4, '#6f7a88'); k.R(0, 4.5, W, 1, SNOW); for (let i = 108; i < W; i += 8) k.R(i, 11, 0.8, 7, '#c3ccd8'); k.R(108, 11.5, W - 108, 0.8, '#c3ccd8'); k.R(108, 8, W - 108, 0.5, '#8f99a3');
  }, anim(g, x, gy, t) {
    const R = (dx, u, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, gy - u, w, h); };
    // the Unterfeuer's beam sweeping over the Elbe
    const sw = Math.sin(t * 1.4), lx = 352, lu = 51.5;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 + 0.15 * Math.abs(sw);
    g.fillStyle = '#8a7a30';
    g.beginPath(); g.moveTo(x + lx, gy - lu); g.lineTo(x + lx + sw * 70, gy - lu - 9); g.lineTo(x + lx + sw * 70, gy - lu + 7); g.closePath(); g.fill();
    g.restore();
    if (Math.floor(t * 2) % 2) R(lx - 2.5, 54, 5, 4, '#ffffff');
    const f = 118 + ((t * 9) % 150), b = Math.sin(t * 2) * 0.6; // harbour ferry
    R(f, 15 + b, 34, 5, '#f4f6fa'); R(f + 2, 10 + b, 31, 2, '#1f4fd0'); R(f + 4, 21 + b, 24, 6, '#ffffff'); for (let i = 0; i < 6; i++) R(f + 6 + i * 3.6, 20 + b, 2.6, 3, '#ffe9a6'); R(f + 20, 25 + b, 8, 4, '#ffffff'); R(f + 22, 24.5 + b, 5, 2, '#8fd0f2'); R(f + 8, 24 + b, 4, 3, '#e2334d'); R(f - 3, 11 + b, 3, 1, '#b7d0f5');
    const k = (t * 0.16) % 1, px = 190 + k * 150, pu = 52 + k * k * 60; // a jet taking off from the works
    R(px, pu, 22, 4, '#f4f6fa'); R(px + 22, pu - 0.8, 2, 2.4, '#f4f6fa'); R(px - 1, pu + 5, 4, 6, '#123a9e'); R(px + 8, pu - 2.5, 9, 1.4, '#aab1bd'); for (let i = 0; i < 5; i++) R(px + 5 + i * 3, pu - 1, 1, 1, '#46546e'); if (t % 1 < 0.5) R(px + 11, pu + 1, 1, 1, '#ff4a5e');
    [128, 150, 172].forEach((dx, i) => { if ((t + i * 0.4) % 1.4 < 0.7) R(dx + 4, 75, 2, 1.5, '#ff4a5e'); });
  } },
];

/** Lay the places out: little plazas (gaps) where a gift waits, and the bench at the end. */
export function layout(start = 64, gap = 5, plaza = 46) {
  const at = [], gifts = [];
  let ride = null;
  let x = start;
  PLACES.forEach((p, i) => {
    at.push(x);
    if (p.ride) ride = { from: x + 2, to: x + p.w - 66 }; // the stretch they drive by car
    x += p.w + gap;
    if (p.stop) { gifts.push(x + 12); x += plaza; } else if (i === PLACES.length - 1) x += 4;
  });
  return { at, gifts, ride, bench: x + 14, width: x + 84 };
}

export function drawPlace(g, p, x, gy, rand, out) { p.draw(kit(g, x, p.w, gy, rand, out)); }
