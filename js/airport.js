// Copenhagen Airport on a winter night, as a pixel backdrop for the boarding scene.

import { PAL, canvas } from './sprites.js';

const FONT = { C: '111100100100111', P: '111101111100100', H: '101101111101101' };

/** w × h in game pixels; the apron starts at the bottom edge. */
export function airport(w, h) {
  const c = canvas(w, h), g = c.getContext('2d');
  const R = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(hh)); };
  let s = 5;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const base = h;

  // far away: Øresund bridge and the lights of the coast
  R(0, base - 16, w, 16, '#101b45');
  for (let x = 0; x < w; x += 3) if (rnd() < 0.5) R(x, base - 15 + Math.floor(rnd() * 5), 1, 1, rnd() < 0.6 ? PAL.gold2 : '#7f9fe0');
  const by = base - 30;
  [w * 0.66, w * 0.86].forEach((px) => {
    R(px, by - 22, 2, 32, '#2c3f7c');
    for (let i = 1; i < 5; i++) for (let k = 0; k < i * 5; k++) { const yy = by - 22 + (k * (22 / (i * 5))) + 2; R(px - k - 1, yy, 1, 1, '#253568'); R(px + 2 + k, yy, 1, 1, '#253568'); }
    R(px, by - 24, 2, 1, PAL.red3);
  });
  R(w * 0.42, by, w, 2, '#2c3f7c');
  for (let x = w * 0.45; x < w; x += 5) R(x, by - 1, 1, 1, PAL.gold3);

  // control tower: slim white shaft, round glass cab
  const tx = Math.round(w * 0.1), th = Math.min(h - 8, 112), ty = base - th;
  R(tx + 5, ty + 20, 8, th - 20, '#e8ecf6'); R(tx + 11, ty + 20, 2, th - 20, '#a9b4cf'); R(tx + 5, ty + 20, 1, th - 20, '#ffffff');
  for (let y = ty + 28; y < base - 34; y += 9) R(tx + 8, y, 2, 3, PAL.gold3);
  R(tx + 1, ty + 18, 16, 3, '#c9d2e6'); R(tx - 1, ty + 8, 20, 10, '#18244f');
  for (let x = tx; x < tx + 18; x += 3) R(x, ty + 9, 2, 7, x % 2 ? '#8fe6ff' : '#5fc4ee');
  R(tx - 2, ty + 5, 22, 3, '#f3f6fd'); R(tx - 1, ty + 4, 20, 1, '#ffffff'); R(tx + 3, ty + 1, 12, 3, '#c9d2e6'); R(tx + 9, ty - 8, 1, 9, '#a9b4cf');

  // terminal: long glass hall under a wing-shaped roof with snow on it
  const t0 = Math.round(w * 0.2), tw = w - t0 + 4, top = base - 44;
  R(t0, top, tw, 44, '#26376f');
  for (let x = t0 + 2; x < w; x += 7) {
    const lit = rnd() < 0.8;
    R(x, top + 4, 6, 15, lit ? '#ffe9a6' : '#3a4f92'); R(x, top + 21, 6, 13, lit ? '#f9cf6a' : '#33478a');
    if (lit && rnd() < 0.45) { R(x + 2, top + 28, 2, 6, '#3b2a55'); R(x + 2, top + 26, 2, 2, '#e7b490'); } // travellers
    if (lit && rnd() < 0.3) { R(x + 3, top + 12, 1, 7, '#1d6b42'); R(x + 2, top + 14, 3, 5, '#2c8d57'); R(x + 3, top + 11, 1, 1, PAL.red); }
  }
  R(t0, top + 19, tw, 2, '#17234f'); R(t0, top + 34, tw, 10, '#1b2957');
  for (let x = 0; x < tw; x++) { const y = top - 3 - Math.round(Math.sin((x / tw) * Math.PI * 1.15 + 0.25) * 9); R(t0 - 5 + x, y, 1, top - y + 2, '#8fa0c8'); R(t0 - 5 + x, y - 2, 1, 2, '#ffffff'); }
  for (let x = t0; x < w; x += 4) R(x, top + 2, 1, 1, [PAL.red3, PAL.gold, PAL.green3][(x >> 2) % 3]);

  // sign on the roof
  const sx = t0 + 12, sy = top - 33;
  R(sx - 4, sy - 4, 49, 23, '#0b1330'); R(sx - 4, sy - 4, 49, 1, PAL.gold); R(sx - 4, sy + 18, 49, 1, PAL.gold);
  R(sx + 2, sy + 19, 2, 8, '#5a6680'); R(sx + 36, sy + 19, 2, 8, '#5a6680');
  [...'CPH'].forEach((ch, i) => [...FONT[ch]].forEach((b, k) => { if (b === '1') R(sx + i * 12 + (k % 3) * 3, sy + Math.floor(k / 3) * 3, 3, 3, '#ffd84a'); }));
  R(sx + 36, sy + 1, 7, 5, PAL.red); R(sx + 38, sy + 1, 1, 5, '#fff'); R(sx + 36, sy + 3, 7, 1, '#fff'); // Dannebrog

  // parked tails behind the hall
  [[w * 0.62, '#0c2c96'], [w * 0.8, PAL.red2]].forEach(([x, col]) => { for (let k = 0; k < 16; k++) R(x + k * 0.5, top - 12 - 16 + k, 6, 1, col); R(x + 1, top - 25, 3, 3, '#ffffff'); });

  // luggage train with presents
  const lx = t0 - 2;
  for (let i = 0; i < 3; i++) { const x = lx - 4 + i * 15; R(x, base - 6, 12, 2, '#8a93a6'); R(x + 1, base - 4, 3, 3, '#14142a'); R(x + 8, base - 4, 3, 3, '#14142a'); const col = [PAL.red, PAL.green2, '#2f58cf'][i]; R(x + 2, base - 13, 8, 7, col); R(x + 5, base - 13, 2, 7, PAL.gold); R(x + 2, base - 10, 8, 1, PAL.gold); }
  R(0, base - 1, w, 1, '#ffffff');
  return { cv: c, beacon: { x: tx + 9, y: ty - 8 } };
}
