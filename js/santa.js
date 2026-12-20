// The cute robot Santa, drawn pixel by pixel in code.
// Poses: stand, walk, sit, celebrate, wave, think, stomp
// Moods: normal, happy, mad, tired, think, surprised

import { PAL, canvas } from './sprites.js';
import { pixelate } from './avatars.js';
import { onFrame } from './loop.js';

export const SW = 35; // canvas size incl. 1px outline
export const SH = 45;
const BOOT = '#2e2547';
const BOOT2 = '#51457a';
const WHITE = '#ffffff';

const cache = new Map();

export const SQ = 2; // Santa is drawn with SQ pixels per unit, so he is as fine as the avatars

/** Santa as a soft, shaded robot (Memoji style). Units are SW × SH; the image is SQ times larger unless `grid` is given. */
export function santaFrame({ pose = 'stand', mood = 'normal', frame = 0, blink = false, look = 0, bulb = true, bag = true } = {}, grid = 33 * SQ + 2) {
  const key = `${pose}|${mood}|${frame}|${blink}|${look}|${bulb}|${bag}|${grid}`;
  if (cache.has(key)) return cache.get(key);
  const c = pixelate((g) => drawSanta(g, { pose, mood, frame, blink, look, bulb, bag }), 33, 43, grid, Math.round((grid * 43) / 33));
  cache.set(key, c);
  return c;
}

/** Head, hat and shoulders only, for the cockpit. */
export function santaBust(mood, bulb, blink, grid) {
  const key = `sbust|${mood}|${bulb}|${blink}|${grid}`;
  if (cache.has(key)) return cache.get(key);
  const src = santaFrame({ mood, bulb, blink, bag: false }, grid);
  const c = canvas(src.width, Math.round(src.height * 0.66));
  c.getContext('2d').drawImage(src, 0, 0);
  cache.set(key, c);
  return c;
}

function drawSanta(g, o) {
  const { pose } = o;
  const f = o.frame % 4;
  let U = 0;
  if (pose === 'walk' && (f === 0 || f === 2)) U = -1;
  if (pose === 'sit') U = 5;
  if (pose === 'stomp' && f !== 1 && f !== 3) U = -1;
  if (pose === 'celebrate' && f % 2 === 0) U = -1;
  const el = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const path = (d, c) => { g.fillStyle = c; g.fill(new Path2D(d)); };
  const line = (d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
  const lin = (x0, y0, x1, y1, ...cs) => { const q = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, i) => q.addColorStop(i / (cs.length - 1), c)); return q; };
  const rr = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const shell = lin(6, 8, 28, 22, '#ffffff', '#f6f0e4', '#d6cbb8');
  const red = lin(8, 0, 27, 0, '#ef4a58', '#d22f41', '#a01d30');
  const fur = (x, y, w, h) => {
    rr(x, y, w, h, h / 2, lin(0, y, 0, y + h, '#ffffff', '#efe4cf'));
    for (let i = x + 1.2; i < x + w - 0.6; i += 2.2) el(i, y + h - 0.5, 0.8, 0.45, '#d9ccb1');
  };
  const DARK = '#3d3d48', GREY = lin(0, 24, 0, 43, '#8d8f9e', '#5f616f');

  // gift sack over his back
  if (o.bag !== false && pose !== 'sit') {
    g.save();
    g.translate(0, U * 0.6);
    rr(1.6, 21.2, 4.6, 4.6, 0.5, '#2f9a57'); rr(3.5, 21.2, 1, 4.6, 0, '#ffd25a'); rr(1.6, 22.9, 4.6, 0.9, 0, '#ffd25a');
    el(7.6, 22.4, 2.2, 2.1, '#b9794a'); el(6, 20.7, 0.9, 0.9, '#b9794a'); el(9, 20.7, 0.9, 0.9, '#b9794a');
    el(7.2, 23, 1, 0.8, '#e9c39b'); el(6.7, 22, 0.35, 0.4, '#2a1a14'); el(8.2, 22, 0.35, 0.4, '#2a1a14');
    path('M1.4 25 Q5.6 23.6 11 25 Q13.4 30 12 36 Q6 38.4 1.2 35.6 Q-1 30 1.4 25 Z', lin(0, 24, 12, 37, '#b98752', '#94622f', '#6e4520'));
    line('M2.4 25.8 Q6 24.8 10.6 25.8', '#e1b57d', 0.9);
    line('M4 28 Q3 31 4 34 M7.4 28 Q6.8 31 7.6 34.6', '#6e4520', 0.6);
    g.restore();
  }

  // legs: red segments, fur cuffs, grey boots
  const boot = (x, y) => {
    path(`M${x - 3} ${y + 3} L${x - 3} ${y + 0.8} Q${x - 2.8} ${y - 1.2} ${x} ${y - 1.2} Q${x + 3.2} ${y - 1} ${x + 3.5} ${y + 1.4} L${x + 3.5} ${y + 3} Z`, GREY);
    line(`M${x - 2.6} ${y + 2.5} L${x + 3.1} ${y + 2.5}`, DARK, 0.8);
    fur(x - 3.2, y - 2.5, 6.4, 2.1);
  };
  if (pose === 'sit') { boot(11.4, 40); boot(22.2, 40); } else {
    const mv = pose === 'walk' || pose === 'stomp';
    [[12.8, mv && f === 0 ? 2 : 0], [21.2, mv && f === 2 ? 2 : 0]].forEach(([x, up]) => {
      rr(x - 2.3, 33.5, 4.6, 5 - up, 0.6, red);
      line(`M${x - 1.9} 35.9 L${x + 1.9} 35.9`, '#6b1524', 0.6);
      boot(x, 40 - up);
    });
  }

  g.save();
  g.translate(0, U);
  // arms: red with a dark joint, fur cuff, grey mitten
  const arm = (s, hx, hy, bend = 0) => {
    const sx = 17 + s * 8.3;
    const mx = (sx + hx) / 2 + s * bend, my = (27.4 + hy) / 2;
    line(`M${sx} 27.4 Q${mx} ${my} ${hx} ${hy}`, s < 0 ? '#e23f50' : '#b0243a', 4.6);
    const ma = Math.atan2(hy - 27.4, hx - sx), qx = (sx + 2 * mx + hx) / 4, qy = (27.4 + 2 * my + hy) / 4;
    line(`M${qx - Math.sin(ma) * 1.8} ${qy + Math.cos(ma) * 1.8} L${qx + Math.sin(ma) * 1.8} ${qy - Math.cos(ma) * 1.8}`, DARK, 0.8);
    const a = Math.atan2(hy - my, hx - mx);
    el(hx + Math.cos(a) * 1.9, hy + Math.sin(a) * 1.9, 2.1, 2.1, GREY);
    el(hx + Math.cos(a) * 1.4 + Math.sin(a) * 1.9 * -s, hy + Math.sin(a) * 1.4 - Math.cos(a) * 1.9 * -s, 0.9, 0.9, '#70727f');
    line(`M${hx - Math.cos(a) * 0.4 - Math.sin(a) * 1.7} ${hy - Math.sin(a) * 0.4 + Math.cos(a) * 1.7} L${hx - Math.cos(a) * 0.4 + Math.sin(a) * 1.7} ${hy - Math.sin(a) * 0.4 - Math.cos(a) * 1.7}`, '#fff8ea', 2.1);
  };
  const w = f % 2;
  const arms = [];
  if (pose === 'celebrate') { arms.push([-1, 3.4, 14 + w, 1.5], [1, 30.2, 15 - w, 1.5]); }
  else if (pose === 'wave') { arms.push([-1, 6.2, 33, 0.6], [1, 30 + w * 0.8, 15, 1.5]); }
  else if (pose === 'think') { arms.push([-1, 6.2, 33, 0.6]); }
  else if (pose === 'stomp') { arms.push([-1, 4.8, 32 - (f === 0 ? 1 : 0), 1.4], [1, 29, 32 - (f === 2 ? 1 : 0), 1.4]); }
  else if (pose === 'walk') { arms.push([-1, 6, 33 - (f === 0 ? 2 : 0), 0.6], [1, 28, 33 - (f === 2 ? 2 : 0), 0.6]); }
  else { arms.push([-1, 6.2, 33, 0.6], [1, 27.8, 33, 0.6]); }
  arms.forEach((q) => arm(...q));

  // boxy body with a little control panel
  rr(9, 24, 16, 8.2, 1.2, red);
  rr(9.6, 31.4, 14.8, 2.2, 0.4, '#62646f'); line('M13 31.6 L13 33.3 M21 31.6 L21 33.3', DARK, 0.5);
  path('M9 33 L25 33 L24.4 35.4 L19.6 35.4 L18.6 36.4 L15.4 36.4 L14.4 35.4 L9.6 35.4 Z', red);
  rr(12.2, 26.6, 9.8, 4.2, 0.7, '#fbf4e6');
  rr(15, 27.3, 4.2, 2.8, 0.3, '#4a4c58'); line('M15.4 28.2 L18.8 28.2 M15.4 29.3 L18.8 29.3', '#9a9caa', 0.4);
  el(13.6, 27.8, 0.6, 0.6, '#e2334d'); el(13.6, 29.6, 0.6, 0.6, '#e2334d'); el(20.6, 27.8, 0.6, 0.6, '#5b8fc0'); el(20.6, 29.6, 0.6, 0.6, '#5b8fc0');

  // scarf
  path('M9.4 23.6 L13 23.8 L12.6 30.6 L9.2 30.2 Z', '#1f7a48'); line('M9.5 29.2 L12.4 29.6 M9.6 27.2 L12.5 27.5', '#eafbe9', 0.7);
  rr(8.8, 21.8, 16.4, 3.2, 1.6, lin(0, 21.8, 0, 25, '#3fae6c', '#1c7042'));
  line('M12.6 22.4 L12.2 24.5 M17 22.6 L17 24.7 M21.4 22.4 L21.8 24.5', '#eafbe9', 0.7);

  // golden ear pads
  [[5.9, '#e2b04a'], [28.1, '#b9842e']].forEach(([x, c]) => { el(x, 16, 1.9, 3.2, c); el(x, 16, 1, 1.8, '#fff0b8'); });
  // big rounded head with a dark screen
  rr(6.4, 8, 21.2, 14.8, 5.2, shell);
  el(11.6, 10.8, 3.4, 1, 'rgba(255,255,255,0.9)');
  rr(8.5, 11.2, 17, 10, 4, lin(9, 11, 25, 21, '#2b2c45', '#14142a', '#0b0b1a'));
  face(g, o, el, line);
  path('M10.4 13 Q13 11.8 16.6 12 L13.6 14.2 Q11.4 14.2 9.8 15.6 Z', 'rgba(255,255,255,0.18)');

  // floppy hat with a thick fur band
  path('M7.8 8.4 Q8.6 2.6 16 1 Q24.4 -0.6 28.6 3.4 Q30.6 5.6 30.2 8.6 L27.6 8.8 Q27 6.6 25.6 6.4 L26 8.4 Z', red);
  path('M10.2 6.4 Q12 3.4 17 2.2 Q13.6 4.4 12.8 7 Z', 'rgba(255,255,255,0.3)');
  line('M24 3.4 Q25.6 4.4 26.2 6.2 M20.6 2.6 Q21.6 4 21.4 6', '#8e142c', 0.6);
  fur(5.6, 6.2, 22.8, 4.4);
  const pom = g.createRadialGradient(28.6, 9, 0.2, 29.4, 9.8, 2.8);
  pom.addColorStop(0, '#ffffff'); pom.addColorStop(1, o.bulb ? '#ffd978' : '#d9cba9');
  g.fillStyle = pom; g.beginPath(); g.arc(29.6, 9.8, 2.4, 0, 7); g.fill();
  if (pose === 'think') { line('M25.2 27.5 Q29 27 25.8 23.4', '#b0243a', 4.4); el(24.6, 21.8, 2.1, 2.1, GREY); }
  g.restore();
}

function face(g, o, el, line) {
  const lx = (o.look || 0) * 0.9;
  const m = o.mood;
  const CY = '#7af4ff';
  g.save();
  g.shadowColor = m === 'mad' ? '#ff3b50' : '#39c9ff';
  g.shadowBlur = 8;
  const eye = (x, y, rx, ry, c = CY) => el(x + lx, y, rx, ry, c);
  if (m === 'mad') {
    eye(13.2, 17, 1.4, 1.3, '#ff5d6c'); eye(20.8, 17, 1.4, 1.3, '#ff5d6c');
    line('M11 14.4 L15.2 16 M23 14.4 L18.8 16', '#ff5d6c', 1);
    line('M15.2 20 Q17 18.6 18.8 20', '#ff5d6c', 0.8);
  } else if (m === 'happy') {
    line('M11.6 17.2 Q13.2 14.4 14.8 17.2 M19.2 17.2 Q20.8 14.4 22.4 17.2', CY, 1.1);
    g.fillStyle = CY; g.beginPath(); g.moveTo(14.6, 18.3); g.quadraticCurveTo(17, 18.9, 19.4, 18.3); g.quadraticCurveTo(17, 21.6, 14.6, 18.3); g.fill();
  } else if (m === 'tired') {
    line('M11.6 16.6 L14.8 17.2 M22.4 16.6 L19.2 17.2', '#2bb2d4', 1);
    line('M15.4 19.6 Q16.2 18.9 17 19.6 Q17.8 20.2 18.6 19.4', '#2bb2d4', 0.7);
  } else if (m === 'cool') {
    g.shadowBlur = 0;
    [12.6, 21.4].forEach((x) => { el(x, 16, 3.7, 2.9, '#0a0812'); el(x - 1.2, 15, 1, 0.6, '#ffffff'); });
    line('M16 15.4 L18 15.4 M8.4 15 L9.4 15.4 M25.6 15 L24.6 15.4', '#0a0812', 1);
    line('M14.6 19.6 Q17 21 19.6 19.2', CY, 0.9);
  } else if (m === 'surprised') {
    eye(13, 16, 1.9, 2.3); eye(21, 16, 1.9, 2.3); el(17, 19.4, 1.1, 1.2, CY);
  } else {
    if (m === 'think') { eye(13.4, 15.2, 1.3, 1.6); line('M19.4 16 L22.4 15.6', CY, 1); line('M16 19.4 L18.8 19', CY, 0.8); }
    else {
      if (o.blink) line('M11.8 16.4 L14.6 16.4 M19.4 16.4 L22.2 16.4', CY, 1);
      else { eye(13, 15.8, 1.9, 2.2); eye(21, 15.8, 1.9, 2.2); }
      line('M15.6 18.4 Q17 19.8 18.4 18.4', CY, 0.9);
    }
  }
  g.restore();
  if (m !== 'mad' && m !== 'cool') {
    if (!o.blink && (m === 'normal' || m === 'surprised')) { eye(12.4, 14.9, 0.65, 0.7, '#ffffff'); eye(20.4, 14.9, 0.65, 0.7, '#ffffff'); }
    el(11.2, 18.6, 1.1, 0.7, 'rgba(255,143,181,0.85)'); el(22.8, 18.6, 1.1, 0.7, 'rgba(255,143,181,0.85)');
  }
}

/** Head-and-shoulders crop for dialog portraits. */
export function portraitFrame(opts) {
  const key = `portrait|${JSON.stringify(opts)}`;
  if (cache.has(key)) return cache.get(key);
  const src = santaFrame({ pose: 'stand', bag: false, ...opts });
  const c = canvas(32 * SQ, 31 * SQ);
  c.getContext('2d').drawImage(src, -SQ, 0);
  cache.set(key, c);
  return c;
}

export const SEATS = 18; // extra fuselage length of the three-seater

/**
 * SAS Airbus A350 (open top, people are drawn separately), facing right: light fuselage, blue tail
 * running into the body, silver SAS letters, black cockpit mask, curved wingtip, grey engine with a
 * blue ring. extra = SEATS adds two back seats. Two image pixels per plane unit: use drawJet().
 */
export function planeFrame(frame = 0, extra = 0, mirror = false) {
  const key = `plane|${frame}|${extra}|${mirror}`;
  if (cache.has(key)) return cache.get(key);
  const L = 31 + extra, xr = extra ? 14 : 4;
  const c = pixelate((g) => {
    const path = (d, col) => { g.fillStyle = col; g.fill(new Path2D(d)); };
    const lin = (x0, y0, x1, y1, ...cs) => { const q = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((k, i) => q.addColorStop(i / (cs.length - 1), k)); return q; };
    const rr = (x, y, w, h, r, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    const el = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    // landing gear
    rr(L - 9.6, 18, 0.9, 2.6, 0, '#7b8494'); el(L - 9.2, 20.8, 1.1, 1.1, '#15161c');
    rr(xr + 2.4, 18, 1, 2.2, 0, '#7b8494'); el(xr + 1.8, 20.7, 1.2, 1.2, '#15161c'); el(xr + 4.2, 20.7, 1.2, 1.2, '#15161c');
    // fin
    const blue = lin(0, 0, 12, 12, '#2c5fe0', '#123a9e', '#0a2470');
    path('M12 11.6 L5.4 0.9 Q4.9 0 3.8 0 L0.8 0 L3 11.6 Z', blue);
    // fuselage
    const body = `M3 10.9 L${L - 11} 10.9 Q${L - 4} 10.9 ${L - 0.9} 14.4 Q${L} 16 ${L - 2.6} 17.1 Q${L - 6} 18.6 ${L - 12} 18.6 L13 18.6 Q6.5 18.2 0.9 12.9 Q0.2 11.2 3 10.9 Z`;
    path(body, lin(0, 10.9, 0, 18.6, '#ffffff', '#f4f5f6', '#dfe2e6', '#aab1bd'));
    g.save(); g.clip(new Path2D(body));
    path('M-1 10 L14.5 10 Q12 14.6 6.4 19 L-1 19 Z', blue);
    g.restore();
    path('M1.4 12.9 L8 12.6 L4.4 14.1 L0.4 14.1 Z', '#c3c9d3'); // tailplane
    // cabin windows, door
    g.fillStyle = '#46546e';
    for (let x = 15.5; x < L - 9; x += 1.5) g.fillRect(x, 12.5, 0.6, 0.8);
    g.fillStyle = '#b9c0cb'; g.fillRect(L - 8.8, 12.2, 0.4, 3.6); g.fillRect(L - 7.2, 12.2, 0.4, 3.6);
    // the A350's black mask with its windows
    path(`M${L - 6.6} 11.4 Q${L - 4} 11.9 ${L - 2.1} 13.4 L${L - 3.4} 14.3 L${L - 6.4} 13.9 Z`, '#14161d');
    path(`M${L - 5.9} 12.1 L${L - 4.5} 12.5 L${L - 4.7} 13.3 L${L - 5.9} 13.1 Z`, '#8fd0f2'); path(`M${L - 4} 12.7 L${L - 2.9} 13.4 L${L - 3.7} 13.8 L${L - 4.2} 13.5 Z`, '#8fd0f2');
    // seats and windscreen
    g.fillStyle = '#0a2470';
    if (extra) { rr(6.5, 10.4, 9, 0.9, 0.4, '#0a2470'); rr(16.8, 10.4, 9, 0.9, 0.4, '#0a2470'); }
    rr(L - 20.5, 10.4, 7.4, 0.9, 0.4, '#0a2470');
    path(`M${L - 11.8} 10.9 L${L - 11.8} 7.6 Q${L - 9.4} 8.4 ${L - 8.6} 10.9 Z`, '#8fe3ff');
    // engine: silver grey with a blue crown, and its flame
    const fl = frame % 2 ? 4.6 : 3;
    path(`M${xr + 4} 18.4 L${xr + 4 - fl} 19.5 L${xr + 4} 20.6 Z`, '#ffb52e'); path(`M${xr + 4} 18.9 L${xr + 4 - fl * 0.55} 19.5 L${xr + 4} 20.1 Z`, '#fff3b0');
    rr(xr + 4, 17.5, 8.4, 4.2, 1.6, lin(0, 17.5, 0, 21.7, '#eef0f3', '#b9c0cb', '#7d8696'));
    rr(xr + 10.6, 17.3, 1.8, 4.6, 0.8, '#1f4fd0'); el(xr + 12.2, 19.6, 0.55, 1.7, '#10131c');
    // wing, swept back with the upturned tip
    path(`M${xr + 14.5} 16.6 L${xr + 1} 18.9 Q${xr - 3.4} 19.2 ${xr - 5.4} 15.4 L${xr - 6.3} 15.6 Q${xr - 5} 20.2 ${xr} 20.3 L${xr + 11} 18.2 Z`, lin(0, 15.6, 0, 20, '#e9ecf0', '#aab1bd'));
  }, L, 22, L * 2, 44);
  // lettering in crisp pixels; pre-mirrored when the jet is drawn flipped, so it always reads correctly
  const g = c.getContext('2d');
  const word = (x, y, k, col) => {
    const order = mirror ? ['S', 'A', 'S'].reverse() : ['S', 'A', 'S'], F = { S: '111100111001111', A: '111101111101101' };
    g.fillStyle = col;
    order.forEach((ch, i) => [...F[ch]].forEach((bit, n) => { if (bit === '1') g.fillRect(x + (i * 4 + (mirror ? 2 - (n % 3) : n % 3)) * k, y + Math.floor(n / 3) * k, k, k); }));
  };
  word(6, 13, 1, '#ffffff');
  word(extra ? (L - 20) * 2 : 30, 29, 2, '#8a94a5');
  cache.set(key, c);
  return c;
}

/** Draw the jet with its top left corner at x/y, S canvas pixels per plane unit. */
export function drawJet(g, x, y, S, frame, extra, mirror) {
  const img = planeFrame(frame, extra, mirror);
  g.drawImage(img, x + S * 0.5, y + S * 0.5, (img.width * S) / 2, (img.height * S) / 2);
}

/** A Santa on screen as a DOM canvas, animated by the shared loop. */
export class SantaView {
  constructor({ scale = 4, pose = 'stand', mood = 'normal', fps = 6 } = {}) {
    this.el = document.createElement('div');
    this.el.className = 'santa';
    this.cv = canvas(SW * SQ, SH * SQ);
    this.cv.className = 'px';
    this.g = this.cv.getContext('2d');
    this.el.appendChild(this.cv);
    this.setScale(scale);
    this.pose = pose;
    this.mood = mood;
    this.fps = fps;
    this.t = 0;
    this.blinkIn = 1.5 + Math.random() * 2;
    this.blinkFor = 0;
    this.look = 0;
    this.key = '';
    this.off = onFrame((dt) => this.tick(dt));
    this.tick(0);
  }
  setScale(s) {
    this.scale = s;
    this.cv.style.width = `${SW * s}px`;
    this.cv.style.height = `${SH * s}px`;
  }
  set(pose, mood) {
    if (pose) this.pose = pose;
    if (mood) this.mood = mood;
    this.tick(0);
  }
  tick(dt) {
    this.t += dt;
    this.blinkIn -= dt;
    if (this.blinkIn < 0) { this.blinkFor = 0.13; this.blinkIn = 2 + Math.random() * 3; }
    this.blinkFor -= dt;
    const animated = ['walk', 'celebrate', 'wave', 'stomp'].includes(this.pose);
    const frame = animated ? Math.floor(this.t * this.fps) % 4 : 0;
    const opts = {
      pose: this.pose,
      mood: this.mood,
      frame,
      blink: this.blinkFor > 0,
      look: this.look,
      bulb: this.mood === 'tired' ? false : Math.floor(this.t * 1.5) % 2 === 0,
    };
    const key = JSON.stringify(opts);
    if (key === this.key) return;
    this.key = key;
    this.g.clearRect(0, 0, this.cv.width, this.cv.height);
    this.g.drawImage(santaFrame(opts), 0, 0);
  }
  destroy() { this.off(); }
}

/** Santa's legs and boots, upside down, as if he dived head first into something. */
export function legsUp(frame = 0) {
  const key = `legs|${frame}`;
  if (cache.has(key)) return cache.get(key);
  const src = santaFrame({ pose: 'walk', frame: frame ? 2 : 0, bag: false });
  const c = canvas(SW * SQ, 13 * SQ);
  const g = c.getContext('2d');
  g.translate(0, 13 * SQ);
  g.scale(1, -1);
  g.drawImage(src, 0, 32 * SQ, SW * SQ, 13 * SQ, 0, 0, SW * SQ, 13 * SQ);
  cache.set(key, c);
  return c;
}

/** A small Santa portrait canvas (for dialogs and the quiz). */
export class Portrait {
  constructor(scale = 3) {
    this.cv = canvas(32 * SQ, 31 * SQ);
    this.cv.className = 'px portrait';
    this.cv.style.width = `${32 * scale}px`;
    this.cv.style.height = `${31 * scale}px`;
    this.g = this.cv.getContext('2d');
    this.mood = 'normal';
    this.t = 0;
    this.blinkIn = 2;
    this.key = '';
    this.off = onFrame((dt) => this.tick(dt));
    this.tick(0);
  }
  set(mood) { this.mood = mood; this.tick(0); }
  tick(dt) {
    this.t += dt;
    this.blinkIn -= dt;
    let blink = false;
    if (this.blinkIn < 0) { blink = true; if (this.blinkIn < -0.13) this.blinkIn = 2 + Math.random() * 3; }
    const opts = { mood: this.mood, blink, bulb: Math.floor(this.t * 1.5) % 2 === 0 };
    const key = JSON.stringify(opts);
    if (key === this.key) return;
    this.key = key;
    this.g.clearRect(0, 0, this.cv.width, this.cv.height);
    this.g.drawImage(portraitFrame(opts), 0, 0);
  }
  destroy() { this.off(); }
}

/** Santa's bust in the cockpit: S = canvas pixels per plane pixel, x/y = top left of the plane. */
export function drawPilot(g, x, y, S, mood, t, extra, grid = 45) {
  const b = santaBust(mood === 'mad' || mood === 'cool' ? mood : mood === 'happy' ? 'happy' : 'normal', Math.floor(t * 2) % 2 === 0, t % 2.9 < 0.12, grid);
  const k = (S * 0.6 * 33) / grid;
  g.drawImage(b, Math.round(x + (14 + extra) * S - (b.width * k) / 2), Math.round(y + 12 * S - b.height * k * 0.93), b.width * k, b.height * k);
}

/** A still of Santa alone in his jet at S pixels per plane pixel. */
export function soloJet(S = 4) {
  const top = 6 * S, c = canvas(33 * S, 24 * S + top), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  drawPilot(g, 0, top, S, 'happy', 1, 0, 40);
  drawJet(g, 0, top, S, 0, 0, false);
  return c;
}
