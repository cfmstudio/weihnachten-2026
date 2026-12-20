// Chris and Sophie as Memoji-style pixel avatars: drawn as smooth, softly shaded shapes,
// then averaged down to a small pixel grid with a dark outline so they match the game.
// who:   'chris' | 'sophie'
// pose:  stand, walk, jump, wave      mood: smile, happy, wow, cool, love

import { PAL, canvas, outline } from './sprites.js';
import { onFrame } from './loop.js';

const W = 44; // drawing units
const H = 64;
const SS = 6; // supersampling before pixelating

const LOOK = {
  chris: {
    skin: ['#ffdcc4', '#f3bd9c', '#d08f72'],
    brow: '#a37f52', iris: '#7b4a26', lip: '#c9776d',
    top: '#1f1f27', topHi: '#44444f', topLo: '#121217', legs: '#2b2b34', legsLo: '#1a1a21', shoe: '#3a3a44',
  },
  sophie: {
    skin: ['#ffe0cb', '#f5c3a4', '#d8977b'],
    brow: '#4d3022', iris: '#6fa3c8', lip: '#dd7f8b',
    top: '#2c2936', topHi: '#4b4759', topLo: '#1b1923', legs: '#6f8fc2', legsLo: '#5572a1', shoe: '#f4f1ea',
  },
};

const cache = new Map();

/** Draw with smooth shapes (draw(g) in w × h units), average down to gw × gh pixels, add the dark outline. */
export function pixelate(draw, w, h, gw, gh) {
  const big = canvas(gw * SS, gh * SS);
  const g = big.getContext('2d', { willReadFrequently: true });
  g.scale((gw * SS) / w, (gh * SS) / h);
  draw(g);
  const src = g.getImageData(0, 0, gw * SS, gh * SS).data;
  const out = canvas(gw + 2, gh + 2);
  const o = out.getContext('2d');
  const img = o.createImageData(gw, gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let r = 0, gg = 0, b = 0, a = 0;
      for (let j = 0; j < SS; j++) {
        for (let i = 0; i < SS; i++) {
          const p = ((y * SS + j) * gw * SS + x * SS + i) * 4;
          const al = src[p + 3];
          r += src[p] * al; gg += src[p + 1] * al; b += src[p + 2] * al; a += al;
        }
      }
      if (a < 255 * SS * SS * 0.5) continue;
      const q = (y * gw + x) * 4;
      const st = (v) => Math.min(255, Math.round(v / a / 6) * 6);
      img.data[q] = st(r); img.data[q + 1] = st(gg); img.data[q + 2] = st(b); img.data[q + 3] = 255;
    }
  }
  o.putImageData(img, 1, 1);
  return outline(out, PAL.ink);
}

/** One avatar frame, `grid` pixels wide (plus a 1px outline all round). */
export function avatarFrame(who, { pose = 'stand', mood = 'smile', frame = 0, blink = false, look = 0 } = {}, grid = 44) {
  const key = `${who}|${pose}|${mood}|${frame}|${blink}|${look}|${grid}`;
  if (cache.has(key)) return cache.get(key);
  const out = pixelate((g) => drawAvatar(g, who, { pose, mood, frame, blink, look }), W, H, grid, Math.round((H * grid) / W));
  cache.set(key, out);
  return out;
}

function drawAvatar(g, who, o) {
  const L = LOOK[who];
  const he = who === 'chris';
  const el = (x, y, rx, ry, c, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); };
  const path = (d, c) => { g.fillStyle = c; g.fill(new Path2D(d)); };
  const line = (d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
  const jump = o.pose === 'jump';
  const step = o.pose === 'walk' ? (o.frame % 2 ? 1 : -1) : 0;

  // ---- Sophie's long hair, behind everything ----
  if (!he) {
    const hg = g.createLinearGradient(0, 4, 0, 48);
    hg.addColorStop(0, '#5b3a29'); hg.addColorStop(0.6, '#6d4732'); hg.addColorStop(1, '#8a5d41');
    path('M22 3 C9 2 4 11 5 22 C3 26 6 29 4 33 C2 37 5 40 4 44 C6 48 9 45 11 48 C14 49 16 45 18 43 L26 43 C28 45 30 49 33 48 C35 45 38 48 40 44 C39 40 42 37 40 33 C38 29 41 26 39 22 C40 11 35 2 22 3 Z', hg);
  }

  // ---- legs ----
  const legY = jump ? 57 : 58.5;
  const lift = (s) => (step === s ? 2.2 : 0);
  line(`M18.5 50 L${jump ? 16.5 : 18.5 + step * 1.2} ${legY - lift(1)}`, L.legs, 5.4);
  line(`M25.5 50 L${jump ? 27.5 : 25.5 + step * 1.2} ${legY - lift(-1)}`, L.legsLo, 5.4);
  el(jump ? 16 : 17.8 + step * 1.2, legY + 2.6 - lift(1), 3.6, 2, L.shoe);
  el(jump ? 28 : 26.2 + step * 1.2, legY + 2.6 - lift(-1), 3.6, 2, L.shoe);

  // ---- arms (behind the torso) ----
  const up = (side) => jump || (o.pose === 'wave' && side === 1);
  const arm = (side) => {
    const s = side; // -1 left, 1 right
    const sx = 22 + s * (up(s) ? 9.4 : 8.2);
    let ex = 22 + s * 11.5, ey = 50 + s * step * 1.2;
    if (jump) { ex = 22 + s * 15.5; ey = 33; }
    if (o.pose === 'wave' && s === 1) { ex = 37.5 + (o.frame % 2 ? 1.6 : 0); ey = 32; }
    const mx = (sx + ex) / 2, my = (41 + ey) / 2;
    line(`M${sx} 41 L${ex} ${ey}`, he ? L.skin[1] : L.top, 4.6);
    line(`M${sx} 41 L${mx} ${my}`, s < 0 ? L.topHi : L.top, 5.6);
    el(ex, ey, 2.5, 2.5, L.skin[1]);
  };
  [-1, 1].forEach((side) => { if (!up(side)) arm(side); });

  // ---- torso ----
  const tg = g.createLinearGradient(12, 0, 32, 0);
  tg.addColorStop(0, L.topHi); tg.addColorStop(0.45, L.top); tg.addColorStop(1, L.topLo);
  path('M16 37 C13 37.5 12.6 40 12.8 44 L13.4 51 C13.5 53 30.5 53 30.6 51 L31.2 44 C31.4 40 31 37.5 28 37 Z', tg);
  if (!he) {
    path('M19 37 L25 37 L24.6 52.4 L19.4 52.4 Z', '#f7f3ec'); // white tee under the black coat
    line('M18.8 37.4 L20 45', L.topHi, 1); line('M25.2 37.4 L24 45', L.topLo, 1);
  }
  // neck
  path('M18.6 31 L25.4 31 L25.8 37.2 C24 39.4 20 39.4 18.2 37.2 Z', L.skin[2]);
  if (he) line('M17.8 37.4 C19.6 40 24.4 40 26.2 37.4', L.topLo, 1.2);

  // ---- ears ----
  if (he) {
    el(8.2, 21.5, 2.5, 3.4, L.skin[1]); el(35.8, 21.5, 2.5, 3.4, L.skin[2]);
    el(8.4, 21.8, 1.1, 1.8, L.skin[2]); el(35.6, 21.8, 1.1, 1.8, '#b97a60');
  }

  // ---- head ----
  const sg = g.createRadialGradient(17, 13, 2, 22, 20, 18);
  sg.addColorStop(0, L.skin[0]); sg.addColorStop(0.6, L.skin[1]); sg.addColorStop(1, L.skin[2]);
  const head = he
    ? 'M22 4.6 C13 4.6 8.6 10.4 8.6 19.5 C8.6 26.4 10.4 31.2 15 33.6 C18.2 35.2 25.8 35.2 29 33.6 C33.6 31.2 35.4 26.4 35.4 19.5 C35.4 10.4 31 4.6 22 4.6 Z'
    : 'M22 4.8 C13.4 4.8 9 10.6 9 19 C9 27 13.6 34.4 22 34.6 C30.4 34.4 35 27 35 19 C35 10.6 30.6 4.8 22 4.8 Z';
  path(head, sg);

  // cheeks
  [13.6, 30.4].forEach((x) => {
    const c = g.createRadialGradient(x, 26.6, 0.3, x, 26.6, 4);
    c.addColorStop(0, 'rgba(240,110,110,0.42)'); c.addColorStop(1, 'rgba(240,110,110,0)');
    g.fillStyle = c; g.fillRect(x - 4, 22.6, 8, 8);
  });
  // light stubble
  if (he) { g.save(); g.clip(new Path2D(head)); g.globalAlpha = 0.13; el(22, 31.5, 10.5, 6, '#7a5a40'); g.restore(); }

  // ---- eyes ----
  const m = o.mood;
  const eyes = [16.3, 27.7];
  if (m === 'happy' || (o.blink && m !== 'cool' && m !== 'love')) {
    eyes.forEach((x) => line(m === 'happy' ? `M${x - 2.9} 22 C${x - 1.6} 18.7 ${x + 1.6} 18.7 ${x + 2.9} 22` : `M${x - 2.8} 21 C${x - 1.4} 22.4 ${x + 1.4} 22.4 ${x + 2.8} 21`, '#33201c', 1.5));
  } else if (m === 'love') {
    eyes.forEach((x) => path(`M${x} 24.8 C${x - 5.4} 21.2 ${x - 3.6} 16.6 ${x} 19 C${x + 3.6} 16.6 ${x + 5.4} 21.2 ${x} 24.8 Z`, '#ff3f5e'));
  } else if (m !== 'cool') {
    const big = m === 'wow' ? 1.16 : 1;
    eyes.forEach((x, i) => {
      el(x, 21, 3.2 * big, 3.3 * big, '#ffffff');
      const ix = x + (o.look ? o.look * 0.95 : i ? -0.2 : 0.2); // look: -1 left, 1 right
      const iy = m === 'sad' ? 22.1 : 21.2; // sad: looking down
      el(ix, iy, 2.15, 2.3, L.iris);
      el(ix, iy, 1.15, 1.25, '#1b1420');
      el(x - 0.7, 20.1, 0.8, 0.8, '#ffffff');
      line(`M${x - 3.2 * big} ${21 - 1.6 * big} C${x - 1.8} ${21 - 3.9 * big} ${x + 1.8} ${21 - 3.9 * big} ${x + 3.2 * big} ${21 - 1.6 * big}`, he ? '#5a4030' : '#2a1a18', he ? 0.9 : 1.4);
      if (!he) line(i ? `M${x + 3} 19 L${x + 4.5} 17.6` : `M${x - 3} 19 L${x - 4.5} 17.6`, '#2a1a18', 1.1);
    });
  }
  // brows
  const by = m === 'wow' ? 13.6 : 15.4;
  if (m !== 'cool') {
    if (m === 'sad') { // inner ends up: a worried, sad look
      line(`M12.6 ${by + 1.4} C14.8 ${by + 0.8} 17.4 ${by - 0.4} 19.4 ${by - 1.2}`, L.brow, he ? 1.6 : 1.4);
      line(`M31.4 ${by + 1.4} C29.2 ${by + 0.8} 26.6 ${by - 0.4} 24.6 ${by - 1.2}`, L.brow, he ? 1.6 : 1.4);
    } else {
    line(`M12.6 ${by + 0.6} C14.6 ${by - 1.2} 17.6 ${by - 1.1} 19.4 ${by + 0.2}`, L.brow, he ? 1.6 : 1.4);
    line(`M31.4 ${by + 0.6} C29.4 ${by - 1.2} 26.4 ${by - 1.1} 24.6 ${by + 0.2}`, L.brow, he ? 1.6 : 1.4);
    }
  }
  // nose
  line('M20.6 26 C21.2 27 22.8 27 23.4 26', L.skin[2], 1.2);
  el(21.8, 24.4, 0.9, 1, L.skin[0]);

  // ---- mouth ----
  if (m === 'wow') {
    el(22, 30.4, 2.3, 2.7, '#6b1c28'); el(22, 31.6, 1.4, 1, '#e8707a');
  } else if (m === 'sad') {
    line('M18.2 31 C19.8 29.4 24.2 29.4 25.8 31', L.lip, 1.4);
  } else {
    const wide = m === 'happy' || m === 'love' ? 5.2 : 4.4;
    const deep = m === 'happy' || m === 'love' ? 5.4 : 3.6;
    const d = `M${22 - wide} 28.4 C${22 - wide * 0.5} 29.2 ${22 + wide * 0.5} 29.2 ${22 + wide} 28.4 C${22 + wide * 0.7} ${28.4 + deep} ${22 - wide * 0.7} ${28.4 + deep} ${22 - wide} 28.4 Z`;
    path(d, '#7a2432');
    g.save(); g.clip(new Path2D(d)); g.fillStyle = '#ffffff'; g.fillRect(14, 27, 16, 3.1); g.restore();
    line(d, L.lip, he ? 0.7 : 1.2);
  }

  // ---- hair ----
  if (he) {
    // platinum buzz cut
    const hg = g.createLinearGradient(10, 3, 34, 16);
    hg.addColorStop(0, '#fff8dc'); hg.addColorStop(0.5, '#efe0b0'); hg.addColorStop(1, '#cdb57c');
    path('M8 19.6 C7 8.8 12.4 3.4 22 3.4 C31.6 3.4 37 8.8 36 19.6 L34.6 18.6 C34.6 14.4 33.6 12 31.4 10.6 C28 9.4 16 9.4 12.6 10.6 C10.4 12 9.4 14.4 9.4 18.6 Z', hg);
    g.save();
    g.clip(new Path2D('M8 19.6 C7 8.8 12.4 3.4 22 3.4 C31.6 3.4 37 8.8 36 19.6 L34.6 18.6 C34.6 14.4 33.6 12 31.4 10.6 C28 9.4 16 9.4 12.6 10.6 C10.4 12 9.4 14.4 9.4 18.6 Z'));
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 60; i++) {
      const a = Math.PI * (1.04 + rnd() * 0.92), r = 11.6 + rnd() * 4.4;
      el(22 + Math.cos(a) * r * 0.86, 19 + Math.sin(a) * r * 0.96, 0.42, 0.42, rnd() < 0.5 ? '#c9b079' : '#fffbe8');
    }
    g.restore();
  } else {
    const hg = g.createLinearGradient(0, 4, 0, 46);
    hg.addColorStop(0, '#6a4430'); hg.addColorStop(0.5, '#7a5039'); hg.addColorStop(1, '#9a6a4a');
    path('M20.6 3.4 C10 2.6 4.2 9.6 4.8 19.5 C2.8 23.5 5.8 26.5 3.8 30.5 C1.6 34.5 4.8 37.5 3 41.5 C3 46.5 7 44.5 8.6 47.4 C12.4 46.8 10.4 42.6 12.4 40 C13.8 36.6 10 35 11.2 31.4 C12 28.6 9.2 27.2 9.8 23.8 C10.2 16.8 13.4 10.6 20.8 8.6 Z', hg);
    path('M20.4 3.4 C33.4 2.2 39.8 9.6 39.2 19.5 C41.2 23.5 38.2 26.5 40.2 30.5 C42.4 34.5 39.2 37.5 41 41.5 C41 46.5 37 44.5 35.4 47.4 C31.6 46.8 33.6 42.6 31.6 40 C30.2 36.6 34 35 32.8 31.4 C32 28.6 34.8 27.2 34.2 23.8 C34 16.8 29.6 9.8 20.6 8.6 Z', hg);
    // waves and highlights
    line('M8.4 12 C5.8 17 8.4 21.5 6.6 26 C4.8 30 8.6 33 6.4 37 C5.2 39.6 7.4 41 7 44', '#b08361', 1);
    line('M10.6 33 C9 36 11 38 9.6 42', '#5a3827', 0.8);
    line('M35.6 12 C38.2 17 35.6 21.5 37.4 26 C39.2 30 35.4 33 37.6 37 C38.8 39.6 36.6 41 37 44', '#5a3827', 1);
    line('M33.6 33 C35 36 33 38 34.4 42', '#a87a56', 0.8);
    line('M14 6.6 C11.4 8.6 9.8 11.4 9.2 14.6', '#a87a56', 0.8);
    // gold hoops
    [[9.2, 30], [34.8, 30]].forEach(([x, y]) => { g.strokeStyle = '#ffcf4a'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.stroke(); });
    // sunglasses pushed up into her hair
    if (m !== 'cool') shades(g, 6.6, 0.82);
  }
  if (m === 'cool') shades(g, 20.8, 1);
  [-1, 1].forEach((side) => { if (up(side)) arm(side); });
}

function shades(g, y, k) {
  g.save();
  g.translate(22, y);
  g.scale(k, k);
  g.strokeStyle = '#3a2018'; g.lineWidth = 1.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-2.4, -1); g.quadraticCurveTo(0, -2.4, 2.4, -1); g.moveTo(-10.6, -1); g.lineTo(-13.4, -2); g.moveTo(10.6, -1); g.lineTo(13.4, -2); g.stroke();
  [-6.4, 6.4].forEach((x) => {
    const lg = g.createLinearGradient(x - 4, -3, x + 4, 4);
    lg.addColorStop(0, '#4c4a7a'); lg.addColorStop(0.5, '#1f1b30'); lg.addColorStop(1, '#14101f');
    g.fillStyle = lg;
    g.beginPath(); g.ellipse(x, 0.2, 4.6, 3.7, 0, 0, 7); g.fill();
    g.strokeStyle = '#3a2018'; g.lineWidth = 0.9; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(x - 2.6, 0.2); g.lineTo(x - 0.8, -1.9); g.stroke();
  });
  g.restore();
}

/** Head and shoulders, for sitting in the plane. */
export function avatarBust(who, mood, blink, grid) {
  const key = `bust|${who}|${mood}|${blink}|${grid}`;
  if (cache.has(key)) return cache.get(key);
  const src = avatarFrame(who, { mood, blink }, grid);
  const c = canvas(src.width, Math.round(src.height * 0.64));
  c.getContext('2d').drawImage(src, 0, 0);
  cache.set(key, c);
  return c;
}

/** An avatar on screen as a DOM canvas, animated by the shared loop. */
export class AvatarView {
  constructor(who, { scale = 3, grid = 40, pose = 'stand', mood = 'smile', fps = 5, flip = false } = {}) {
    this.who = who;
    this.grid = grid;
    this.pose = pose;
    this.mood = mood;
    this.fps = fps;
    const f = avatarFrame(who, {}, grid);
    this.el = document.createElement('div');
    this.el.className = `avatar avatar-${who}`;
    this.cv = canvas(f.width, f.height);
    this.cv.className = 'px';
    this.cv.style.width = `${f.width * scale}px`;
    this.cv.style.height = `${f.height * scale}px`;
    if (flip) this.cv.style.transform = 'scaleX(-1)';
    this.width = f.width * scale;
    this.height = f.height * scale;
    this.g = this.cv.getContext('2d');
    this.el.appendChild(this.cv);
    this.t = Math.random();
    this.blinkIn = 1 + Math.random() * 3;
    this.key = '';
    this.off = onFrame((dt) => this.tick(dt));
    this.tick(0);
  }
  set(pose, mood) {
    if (pose) this.pose = pose;
    if (mood) this.mood = mood;
    this.tick(0);
  }
  tick(dt) {
    this.t += dt;
    this.blinkIn -= dt;
    if (this.blinkIn < -0.13) this.blinkIn = 2 + Math.random() * 3;
    const frame = this.pose === 'stand' ? 0 : Math.floor(this.t * this.fps) % 2;
    // jumping = hop between arms-up and standing
    const pose = this.pose === 'jump' && frame ? 'stand' : this.pose;
    const opts = { pose, mood: this.mood, frame: pose === 'stand' ? 0 : frame, blink: this.blinkIn < 0 };
    const key = JSON.stringify(opts);
    if (key === this.key) return;
    this.key = key;
    this.g.clearRect(0, 0, this.cv.width, this.cv.height);
    this.g.drawImage(avatarFrame(this.who, opts, this.grid), 0, 0);
  }
  destroy() { this.off(); }
}
