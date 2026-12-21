// Screen 10: gift street (game, not skippable) and screen 11: Santa exhausted.

import { C, typeText, placeholder } from '../content.js';
import { audio } from '../audio.js';
import { fx } from '../fx.js';
import { h, Dialog, runQuiz, sophieAnswers } from '../ui.js';
import { avatarFrame, avatarBust } from '../avatars.js';
import { sticker, notYet } from '../stickers.js';
import { crashZoom, punchIn, flash } from '../edit.js';
import { santaFrame, santaBust, SW, SH, SQ, Portrait } from '../santa.js';
import { PAL, canvas, present, lamp, bench, steamPuff, sweat, todo, reindeer, snowman } from '../sprites.js';
import { PLACES, layout, drawPlace, clearSigns } from '../places.js';
import { onFrame, wait, tween, ease, Abort } from '../loop.js';
import { state, save } from '../state.js';
import { lineScreen } from './story.js';

const VIEW_W = 136;
const PLAN = layout();
const WORLD_W = PLAN.width;
const ITEM_X = PLAN.gifts;
const BENCH_X = PLAN.bench;
const STROLL = 44; // walking speed while she holds the button
const DRIVE = 52; // the same for the car
const BIKE = 78; // on the tandem (won with the bonus question)
const BERLIN_X = PLAN.at[PLACES.findIndex((p) => p.id === 'berlin')] - 20; // the tandem stays in Copenhagen
const BIKE_X = ITEM_X[0] + 120; // the tandem waits on the pavement a little after the first present: the bonus stop
const START_X = 34;
const GAP = 28; // how far Sophie walks behind Santa
const SOPHIE_GRID = 52;
const INKC = PAL.ink;
const CARD = 52; // item card size in game pixels

function rng(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

export function pixelate(img, target = 64) {
  const k = target / Math.max(img.naturalWidth, img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * k));
  const hh = Math.max(1, Math.round(img.naturalHeight * k));
  const c = canvas(w, hh);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, hh);
  const d = g.getImageData(0, 0, w, hh);
  const a = d.data;
  const L = 14;
  for (let i = 0; i < a.length; i += 4) {
    a[i] = Math.min(255, Math.round(a[i] / L) * L);
    a[i + 1] = Math.min(255, Math.round(a[i + 1] / L) * L);
    a[i + 2] = Math.min(255, Math.round(a[i + 2] / L) * L);
    a[i + 3] = a[i + 3] < 110 ? 0 : 255;
  }
  g.putImageData(d, 0, 0);
  return c;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const giftImages = {};
export function preloadGifts() {
  (C.gifts || []).forEach((g, i) => {
    if (!g.image || g.image.startsWith('pixel:') || giftImages[i]) return;
    giftImages[i] = loadImage(g.image).then((img) => pixelate(img)).catch(() => null);
  });
}

/**
 * The walk button: they only move while it is held down. It fills the dialog box between the
 * presents. No words on it, just footprints (or the car), arrows and a finger showing what to do.
 */
/** The top `part` of a standing figure (for riders on the tandem), cached per frame image. */
const riderCache = new WeakMap();
function riderTop(img, part) {
  let m = riderCache.get(img);
  if (!m) { m = new Map(); riderCache.set(img, m); }
  if (!m.has(part)) {
    const h = Math.round(img.height * part), c = document.createElement('canvas');
    c.width = img.width; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, img.width, h, 0, 0, img.width, h);
    m.set(part, c);
  }
  return m.get(part);
}

class WalkPad {
  constructor(dialogEl) {
    this.box = dialogEl;
    this.held = false;
    this.known = false; // has she understood it yet?
    // a small button on the left: hold it to walk back a bit
    const bb = this.backEl = h('button', 'walk-back', dialogEl);
    bb.type = 'button';
    bb.setAttribute('data-ui', '');
    const ba = h('span', 'wb-arrows', bb);
    for (let i = 0; i < 2; i++) h('i', '', ba);
    this.backHeld = false;
    const bdown = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!this.box.classList.contains('walking')) return;
      try { bb.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
      if (!this.backHeld) audio.sfx('select', { pitch: 0.8 });
      this.backHeld = true; bb.classList.add('held');
    };
    const bup = () => { this.backHeld = false; bb.classList.remove('held'); };
    bb.addEventListener('pointerdown', bdown);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => bb.addEventListener(n, bup));
    bb.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this.bup = bup;
    const b = this.el = h('button', 'walk-pad', dialogEl);
    b.type = 'button';
    b.setAttribute('data-ui', '');
    this.icon = h('span', 'wp-icon', b);
    const arrows = h('span', 'wp-arrows', b);
    for (let i = 0; i < 3; i++) h('i', '', arrows);
    h('span', 'wp-finger', b).textContent = '👆';
    const down = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!this.box.classList.contains('walking')) return;
      try { b.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
      this.set(true);
    };
    const up = () => { this.set(false); this.bup(); };
    b.addEventListener('pointerdown', down);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => b.addEventListener(n, up));
    b.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // no iOS magnifier or text menu
    this.blur = up;
    window.addEventListener('blur', up);
    document.addEventListener('visibilitychange', up);
    this.key = (e) => {
      const on = e.type === 'keydown' && this.box.classList.contains('walking');
      if (e.code === 'ArrowRight' || e.code === 'Space') { e.preventDefault(); this.set(on); }
      if (e.code === 'ArrowLeft' && this.box.classList.contains('can-back')) { e.preventDefault(); this.backHeld = on; this.backEl.classList.toggle('held', on); }
    };
    window.addEventListener('keydown', this.key);
    window.addEventListener('keyup', this.key);
  }
  set(on) {
    if (on && !this.held) audio.sfx('select');
    this.held = on;
    if (on) { this.known = true; this.el.classList.add('known'); }
    this.el.classList.toggle('held', on);
  }
  show(icon = '🚶🏻‍♀️', { back = true } = {}) {
    if (!this.box.classList.contains('walking') || this.icon.textContent !== icon) { this.held = false; this.el.classList.remove('held'); }
    this.icon.textContent = icon;
    const t = this.box.querySelector('.dlg-text'); if (t) t.textContent = ''; // the last line must not show up again when the button goes
    this.box.classList.toggle('can-back', back);
    this.box.classList.add('walking');
  }
  hide() { this.set(false); this.bup(); this.box.classList.remove('walking', 'can-back'); }
  destroy() {
    window.removeEventListener('blur', this.blur);
    document.removeEventListener('visibilitychange', this.blur);
    window.removeEventListener('keydown', this.key);
    window.removeEventListener('keyup', this.key);
  }
}

class StreetScene {
  constructor(parent) {
    this.wrap = h('div', 'street', parent);
    this.cv = canvas(VIEW_W * SQ, 160 * SQ);
    this.cv.className = 'px street-cv';
    this.wrap.appendChild(this.cv);
    this.g = this.cv.getContext('2d');
    this.layer = h('div', 'street-items', this.wrap);
    this.sophie = { x: START_X - GAP, pose: 'stand', mood: 'smile', look: 1, hop: 0, shake: 0, alert: 0, back: 0, follow: true, blinkIn: 1.5 };
    this.santa = { x: START_X, pose: 'stand', mood: 'normal', look: 0, dy: 0, shake: false, sitting: false };
    this.items = ITEM_X.map((x) => ({ x, state: 'box', lid: 0, card: null }));
    this.camX = 0;
    this.camShift = 0; // eased away after a jump in position
    this.car = { x: PLAN.ride.from, front: null, back: null, v: 0 };
    this.bike = false; // riding the tandem
    this.parkedBike = null; // where it was left
    this.crank = 0;
    this.puffs = [];
    this.smoke = [];
    this.sweats = [];
    this.flakes = [];
    this.t = 0;
    this.blinkIn = 2;
    this.lastFrame = -1;
    this.onFoot = null;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.wrap);
    this.resize();
    // the signs need the web font; redraw once it is there
    Promise.all([document.fonts.load('700 16px "Pixelify Sans"', 'ø'), document.fonts.load('16px "Press Start 2P"', 'ÅA')]).then(() => { if (this.H && this.off) { clearSigns(); this.buildBg(); } }).catch(() => {});
    this.off = onFrame((dt) => this.tick(dt));
  }

  get floorY() { return this.groundY + 9; }

  resize() {
    const r = this.wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.scale = r.width / VIEW_W;
    const H = Math.max(120, Math.round(r.height / this.scale));
    if (H !== this.H) {
      this.H = H;
      this.cv.height = H * SQ;
      this.groundY = H - 24;
      this.buildBg();
      this.flakes = Array.from({ length: 55 }, (_, i) => ({ x: Math.random() * VIEW_W, y: Math.random() * H, v: i < 12 ? 16 + Math.random() * 10 : 6 + Math.random() * 10, p: Math.random() * 6, s: i < 12 ? 2 : 1 }));
    }
    this.cv.style.width = `${r.width}px`;
    this.cv.style.height = `${H * this.scale}px`;
  }

  buildBg() {
    const H = this.H, gy = this.groundY;
    const rand = rng(7);
    // sky
    const sky = canvas(VIEW_W, H);
    let g = sky.getContext('2d');
    const bands = [PAL.night0, '#0f1a3d', PAL.night, '#182a5c', PAL.night2];
    const bh = Math.ceil(gy / bands.length);
    bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * bh, VIEW_W, bh + 1); });
    for (let i = 1; i < bands.length; i++) {
      g.fillStyle = bands[i];
      for (let x = (i % 2); x < VIEW_W; x += 2) g.fillRect(x, i * bh - 1, 1, 1);
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = rand() < 0.3 ? PAL.gold3 : PAL.cream;
      g.fillRect(Math.floor(rand() * VIEW_W), Math.floor(rand() * gy * 0.6), 1, 1);
    }
    g.fillStyle = PAL.cream;
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y <= 27) g.fillRect(106 + x, 16 + y, 1, 1);
    g.fillStyle = PAL.cream2;
    [[104, 15], [108, 18], [105, 19]].forEach(([x, y]) => g.fillRect(x, y, 2, 1));
    this.sky = sky;

    // far rooftops (parallax 0.5)
    const farW = Math.ceil(WORLD_W * 0.5 + VIEW_W + 20);
    const far = canvas(farW, H);
    g = far.getContext('2d');
    let x = -6;
    while (x < farW) {
      const w = 18 + Math.floor(rand() * 20);
      const hh = 40 + Math.floor(rand() * 40);
      g.fillStyle = '#1a2756';
      g.fillRect(x, gy - hh, w, hh);
      if (rand() < 0.5) { for (let k = 0; k < w / 2; k++) g.fillRect(x + k, gy - hh - k, w - 2 * k, 1); }
      g.fillStyle = PAL.cream3;
      g.fillRect(x, gy - hh, w, 1);
      for (let k = 0; k < 4; k++) {
        if (rand() < 0.45) { g.fillStyle = rand() < 0.7 ? PAL.gold2 : '#24346a'; g.fillRect(x + 3 + Math.floor(rand() * (w - 6)), gy - hh + 6 + Math.floor(rand() * (hh - 12)), 2, 3); }
      }
      x += w + Math.floor(rand() * 4);
    }
    this.far = far;

    // near houses, lamps, sidewalk
    const near = canvas(WORLD_W * SQ, H * SQ);
    g = near.getContext('2d');
    g.scale(SQ, SQ);
    g.imageSmoothingEnabled = false;
    const R = (xx, yy, w, hh, c) => { g.fillStyle = c; g.fillRect(xx, yy, w, hh); };
    this.lights = [];
    this.chimneys = [];
    PLACES.forEach((p, i) => drawPlace(g, p, PLAN.at[i], gy, rand, this));
    // sidewalk + road
    R(0, gy, WORLD_W, H - gy, PAL.cream);
    for (let i = 0; i < WORLD_W; i += 3) R(i + (Math.floor(i / 3) % 2), gy + 3 + (i % 5), 1, 1, PAL.cream2);
    R(0, gy, WORLD_W, 1, '#ffffff');
    R(0, gy + 14, WORLD_W, 2, PAL.steel2);
    R(0, gy + 16, WORLD_W, H - gy - 16, PAL.night2);
    for (let i = 0; i < WORLD_W; i += 7) R(i, gy + 17 + (i % 3), 3, 1, PAL.night3);
    for (let i = 0; i < WORLD_W; i += 11) R(i + 2, gy + 19, 4, 1, PAL.cream2);
    // lamps
    const lampImg = lamp();
    [40, ...ITEM_X.map((ix) => ix + 24), BENCH_X - 12, BENCH_X + 46].forEach((lx) => {
      g.fillStyle = 'rgba(255,241,166,0.10)';
      for (let rr = 14; rr > 4; rr -= 3) {
        for (let yy = -rr; yy <= rr; yy++) {
          const ww = Math.floor(Math.sqrt(rr * rr - yy * yy));
          g.fillRect(lx + 4 - ww, gy - 44 + yy, ww * 2, 1);
        }
      }
      g.drawImage(lampImg, lx, gy + 6 - lampImg.height);
    });
    const sm = snowman();
    [16, ITEM_X[1] - 14].forEach((sx) => g.drawImage(sm, sx, gy + 7 - sm.height));
    this.near = near;
    this.sleigh = { x: -80, wait: 3 };
  }

  cam() {
    const target = this.santa.x + 17 - VIEW_W * 0.38 + this.camShift;
    return Math.max(0, Math.min(WORLD_W - VIEW_W, target));
  }

  tick(dt) {
    if (!this.H) return;
    this.t += dt;
    const g = this.g;
    const s = this.santa;
    this.camX = this.cam();
    g.setTransform(SQ, 0, 0, SQ, 0, 0);
    const cx = Math.round(this.camX);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.sky, 0, 0);
    // Rudolph & co. cross the sky past the moon now and then
    const sl = this.sleigh;
    if (sl.wait > 0) sl.wait -= dt;
    else {
      sl.x += 22 * dt;
      const ry = 12 + Math.round(Math.sin(sl.x / 18) * 3);
      g.drawImage(reindeer(Math.floor(this.t * 6) % 2), Math.round(sl.x), ry);
      if (sl.x > VIEW_W + 10) { sl.x = -60; sl.wait = 10 + Math.random() * 8; }
    }
    g.drawImage(this.far, -Math.round(this.camX * 0.5) - 10, 0);
    g.drawImage(this.near, cx * SQ, 0, VIEW_W * SQ, this.H * SQ, 0, 0, VIEW_W, this.H);
    PLACES.forEach((p, i) => {
      const x = PLAN.at[i] - cx;
      if (p.anim && x > -p.w && x < VIEW_W) { p.anim(g, x, this.groundY, this.t); g.globalAlpha = 1; }
    });

    // chimney smoke
    if (Math.random() < dt * 6 && this.chimneys.length) {
      const [chx, chy] = this.chimneys[Math.floor(Math.random() * this.chimneys.length)];
      if (chx - cx > -10 && chx - cx < VIEW_W + 10) this.smoke.push({ x: chx, y: chy, age: 0 });
    }
    const sp = steamPuff();
    this.smoke = this.smoke.filter((q) => {
      q.age += dt;
      q.y -= 7 * dt;
      q.x += 3 * dt;
      if (q.age > 2.6) return false;
      g.globalAlpha = 0.5 * (1 - q.age / 2.6);
      g.drawImage(sp, Math.round(q.x - cx - 3), Math.round(q.y - 3));
      g.globalAlpha = 1;
      return true;
    });

    // twinkling roof lights
    const cols = [PAL.red3, PAL.gold, PAL.green3, PAL.cyan, PAL.pink];
    const tk = Math.floor(this.t * 2.5);
    this.lights.forEach(([lx, ly], i) => {
      const x = lx - cx;
      if (x < -2 || x > VIEW_W + 2) return;
      g.fillStyle = cols[(i + tk) % cols.length];
      g.fillRect(x, ly, 1, 1);
    });

    // bench
    const b = bench();
    g.drawImage(b, BENCH_X - cx, this.floorY - b.height + 1);

    // gift boxes
    this.items.forEach((it, i) => {
      if (it.state === 'gone') return;
      const box = present(i === 1 ? 'G' : 'R', i === 1 ? 'Y' : 'Y');
      const bx = it.x - cx, by = this.floorY - box.height + 1;
      if (bx < -20 || bx > VIEW_W + 20) return;
      g.drawImage(box, 0, 6, box.width, box.height - 6, bx, by + 6, box.width, box.height - 6);
      g.drawImage(box, 0, 0, box.width, 6, bx, by + it.lid, box.width, 6);
    });

    if (this.car.front === 'santa') this.car.x = s.x - 18;
    this.drawCar(g, this.car.x - cx, dt);
    if (this.parkedBike != null) this.drawTandem(g, this.parkedBike - cx, false);
    if (this.bike) { this.sophie.x = s.x - GAP; this.drawTandem(g, s.x - 30 - cx, true); }
    if (!this.bike && this.car.front !== 'sophie' && this.car.back !== 'sophie') this.drawSophie(g, cx, dt);

    // Santa
    const walking = s.pose === 'walk' || s.pose === 'stomp';
    const frame = walking ? Math.floor(this.t * (s.pose === 'stomp' ? 7 : 8)) % 4 : 0;
    if (frame !== this.lastFrame) {
      this.lastFrame = frame;
      if (walking && (frame === 1 || frame === 3) && this.onFoot) this.onFoot(frame);
    }
    this.blinkIn -= dt;
    if (this.blinkIn < -0.13) this.blinkIn = 2 + Math.random() * 3;
    const pant = s.sitting && s.mood === 'tired' ? (Math.floor(this.t * 2.5) % 2) : 0;
    const img = santaFrame({
      pose: s.pose,
      mood: s.mood,
      frame,
      blink: this.blinkIn < 0,
      look: s.look,
      bulb: s.mood === 'tired' ? false : Math.floor(this.t * 1.5) % 2 === 0,
    });
    const jx = s.shake ? Math.round((Math.random() * 2 - 1)) : 0;
    const sx = Math.round(s.x - cx) + jx;
    const sy = this.floorY - SH + 1 + s.dy + pant;
    if (this.car.front !== 'santa' && !this.bike) g.drawImage(img, sx, sy, SW, SH);

    // steam puffs
    if (s.mood === 'mad' && Math.random() < dt * 7) {
      const left = Math.random() < 0.5;
      this.puffs.push({ x: s.x + (left ? 3 : 28), y: sy + 16, vx: left ? -6 : 6, life: 1.1, age: 0 });
    }
    const puff = steamPuff();
    this.puffs = this.puffs.filter((p) => {
      p.age += dt;
      p.x += p.vx * dt;
      p.y -= 16 * dt;
      if (p.age > p.life) return false;
      g.globalAlpha = 1 - p.age / p.life;
      g.drawImage(puff, Math.round(p.x - cx - 4), Math.round(p.y));
      g.globalAlpha = 1;
      return true;
    });

    // sweat drops
    if (s.mood === 'tired' && Math.random() < dt * 1.6) this.sweats.push({ x: s.x + (Math.random() < 0.5 ? 5 : 28), y: sy + 12, age: 0 });
    const sw = sweat();
    this.sweats = this.sweats.filter((p) => {
      p.age += dt;
      p.y += 14 * dt;
      if (p.age > 1.2) return false;
      g.globalAlpha = 1 - p.age / 1.2;
      g.drawImage(sw, Math.round(p.x - cx), Math.round(p.y));
      g.globalAlpha = 1;
      return true;
    });

    // snow
    g.fillStyle = PAL.cream;
    this.flakes.forEach((f) => {
      f.y += f.v * dt;
      f.p += dt;
      if (f.y > this.H) { f.y = -2; f.x = Math.random() * VIEW_W; }
      g.fillRect(Math.round(f.x + Math.sin(f.p) * 2), Math.round(f.y), f.s, f.s);
    });

    // item cards follow the camera
    this.items.forEach((it) => {
      if (!it.card) return;
      const left = (it.x - 6 - this.camX) * this.scale;
      const top = (this.floorY - 14 - CARD - 4) * this.scale;
      it.card.style.transform = `translate(${left}px, ${top}px)`;
    });
  }

  /** Sophie strolls along behind Santa and reacts to what he shows her. */
  drawSophie(g, cx, dt) {
    const p = this.sophie;
    let moving = false;
    if (p.follow) {
      const d = this.santa.x - GAP - p.back - p.x;
      if (Math.abs(d) > 0.4) {
        const v = Math.max(-110, Math.min(110, d * 9));
        p.x += v * dt;
        moving = Math.abs(v) > 5;
      }
    } else moving = p.pose === 'walk';
    p.hop = Math.max(0, p.hop - dt);
    p.shake = Math.max(0, p.shake - dt);
    p.alert = Math.max(0, p.alert - dt);
    p.blinkIn -= dt;
    if (p.blinkIn < -0.13) p.blinkIn = 2 + Math.random() * 3;
    const air = p.hop ? Math.abs(Math.sin(p.hop * Math.PI * 2.4)) : 0;
    const pose = p.hop ? (air > 0.3 ? 'jump' : 'stand') : moving ? 'walk' : p.pose === 'walk' ? 'stand' : p.pose;
    const img = avatarFrame('sophie', {
      pose,
      mood: p.mood,
      frame: pose === 'walk' ? Math.floor(this.t * 6) % 2 : pose === 'wave' ? Math.floor(this.t * 5) % 2 : 0,
      blink: p.blinkIn < 0,
      look: p.shake ? (Math.floor(p.shake * 7) % 2 ? 1 : -1) : p.look,
    }, SOPHIE_GRID);
    const w = img.width / SQ, hh = img.height / SQ;
    const step = pose === 'walk' ? Math.floor(this.t * 6) % 2 : 0;
    const wag = p.shake ? Math.round(Math.sin(p.shake * 22) * 2) : 0;
    const x = Math.round(p.x - cx) + wag;
    const y = Math.round((this.floorY - hh + 2 - step - air * 7 - (p.lift || 0)) * SQ) / SQ;
    g.drawImage(img, x, y, w, hh);
    if (p.alert) { // "!" over her head
      const ax = x + Math.round(w / 2) - 2, ay = Math.round(this.floorY - hh - 14 - Math.min(4, p.alert * 8));
      g.fillStyle = PAL.ink; g.fillRect(ax - 1, ay - 1, 6, 13);
      g.fillStyle = PAL.gold; g.fillRect(ax, ay, 4, 7); g.fillRect(ax, ay + 8, 4, 3);
    }
  }

  /** The little convertible for the stretch along the Elbe, with both of them in it while driving. */
  drawCar(g, x, dt) {
    const c = this.car;
    if (x < -80 || x > VIEW_W + 10) return;
    const R = (dx, dy, w, h, col) => { g.fillStyle = col; g.fillRect(x + dx, y + dy, w, h); };
    const bob = c.v > 5 ? Math.round(Math.sin(this.t * 26)) * 0.5 : 0;
    const y = this.floorY + 5 - 21 + bob;
    // who sits where: the back seat behind, the driver's seat in front
    const seat = (who, front) => {
      if (who === 'sophie') {
        const so = avatarBust('sophie', c.v > 5 || front ? 'happy' : 'smile', this.sophie.blinkIn < 0, 46);
        const hop = Math.abs(Math.sin(this.t * 7)) * (c.v > 5 ? 1.5 : 0);
        g.drawImage(so, x + (front ? 28 : 6), y + 8 - so.height / SQ - hop, so.width / SQ, so.height / SQ);
      } else if (who === 'santa') {
        const sa = santaBust(this.santa.mood === 'mad' ? 'mad' : 'happy', Math.floor(this.t * 2) % 2 === 0, false, 56);
        g.drawImage(sa, x + 26, y + 10 - sa.height / SQ, sa.width / SQ, sa.height / SQ);
      }
    };
    seat(c.back, false);
    seat(c.front, true);
    // body: mint convertible with the tree on the back
    R(-9, -3, 9, 3, '#1d6b42'); R(-12, 0, 13, 4, '#2c8d57'); R(-7, -5, 4, 2, '#2c8d57'); R(-3, 1, 3, 2, '#6e4520'); R(-8, 1, 1, 1, '#ffd25a'); R(-5, -2, 1, 1, '#e2334d');
    R(0, 4, 62, 12, INKC); R(1, 5, 60, 10, '#7fd6c2'); R(1, 5, 60, 2, '#b9f0e2'); R(1, 11, 60, 1, '#f4f6fa'); R(1, 13, 60, 2, '#4fa893'); R(50, 3, 11, 2, INKC); R(50, 4, 10, 2, '#7fd6c2');
    R(27, 5, 1, 10, '#4fa893'); R(29, 8, 4, 1, '#f4f6fa'); R(47, -6, 1.5, 11, '#c3ccd8'); R(48.5, -5, 1.5, 9, 'rgba(143,227,255,0.6)');
    R(59, 7, 3, 3, '#fff3b0'); R(0, 7, 2, 3, '#e2334d'); R(60, 13, 4, 2, '#c3ccd8'); R(-2, 13, 4, 2, '#c3ccd8');
    if (c.front) { g.fillStyle = 'rgba(255,243,176,0.22)'; for (let i = 0; i < 26; i++) g.fillRect(x + 62 + i, y + 8 - i * 0.12, 1, 3 + i * 0.28); }
    [12, 48].forEach((wx) => {
      const a = this.t * c.v * 0.18;
      for (let yy = -5; yy <= 5; yy += 0.5) { const w = Math.sqrt(25 - yy * yy); g.fillStyle = INKC; g.fillRect(x + wx - w, y + 16 + yy, w * 2, 0.5); if (Math.abs(yy) < 3) { const q = Math.sqrt(9 - yy * yy); g.fillStyle = '#e9edf3'; g.fillRect(x + wx - q, y + 16 + yy, q * 2, 0.5); } }
      R(wx - 0.75 + Math.cos(a) * 1.8, 15.5 + Math.sin(a) * 1.8, 1.5, 1.5, '#6f7a88'); R(wx - 0.75 - Math.cos(a) * 1.8, 15.5 - Math.sin(a) * 1.8, 1.5, 1.5, '#6f7a88');
    });
    if (c.v > 5 && Math.random() < dt * 12) this.smoke.push({ x: x + this.camX - 6, y: y + 12, age: 1.2 });
  }

  /** Move both of them to x without the camera jumping. */
  async teleport(x, ms = 380) {
    const from = this.santa.x;
    this.santa.x = x;
    this.camShift = from - x;
    await tween(ms, (k) => { this.camShift = (from - x) * (1 - k); }, ease.inOut);
  }

  /** Hop in, drive along the Elbe, hop out. */
  /** Sophie walks to x (left edge) at `speed`, on her own. */
  async sophieWalk(x, speed, mood) {
    const p = this.sophie;
    p.follow = false;
    if (mood) p.mood = mood;
    p.pose = 'walk';
    const x0 = p.x, ms = (Math.abs(x - x0) / speed) * 1000;
    const steps = setInterval(() => audio.sfx('step'), speed < 20 ? 420 : 230);
    await tween(ms, (k) => { p.x = x0 + (x - x0) * k; }, (t) => t);
    clearInterval(steps);
    p.pose = 'stand';
  }

  /** Sophie hops from where she is to x with a little arc (from a seat: start a bit higher). */
  async sophieHop(x, { from = 0, up = 12, ms = 420 } = {}) {
    const p = this.sophie, x0 = p.x;
    p.follow = false;
    p.pose = 'jump';
    audio.sfx('boing', { pitch: 1.35 });
    await tween(ms, (k) => { p.x = x0 + (x - x0) * k; p.lift = from * (1 - k) + Math.sin(k * Math.PI) * up; }, (t) => t);
    p.lift = 0;
    p.pose = 'stand';
  }

  /** Santa walks to x, then hops into the driver's seat. */
  async santaWalk(x, speed) {
    const s = this.santa, x0 = s.x;
    s.pose = 'walk'; s.look = 1;
    this.onFoot = () => audio.sfx('step');
    await tween((Math.abs(x - x0) / speed) * 1000, (k) => { s.x = x0 + (x - x0) * k; }, (t) => t);
    this.onFoot = null;
    s.pose = 'stand';
  }

  async santaHop(x, { up = 14, ms = 420 } = {}) {
    const s = this.santa, x0 = s.x;
    audio.sfx('boing');
    await tween(ms, (k) => { s.x = x0 + (x - x0) * k; s.dy = -Math.sin(k * Math.PI) * up; }, (t) => t);
    s.dy = 0;
  }

  /** Hop in, drive along the Elbe, hop out. */
  async ride(check, dialog) {
    const c = this.car, s = this.santa, p = this.sophie;
    const seat = { back: c.x + 4.5, front: c.x + 26.5 }; // where her left edge is when she sits there
    s.look = 1; s.mood = 'happy';
    this.pad.hide();
    // she runs past him straight to the driver's door and jumps in
    await this.sophieWalk(c.x + 30, 46, 'happy'); check();
    await this.sophieHop(seat.front, { up: 10 }); check();
    c.front = 'sophie';
    audio.sfx('honk');
    await wait(600); check();
    // which he does not allow
    s.mood = 'mad'; s.shake = true;
    audio.sfx('mad');
    await dialog.say('DRIVE_STOP', undefined, 'mad', { auto: true }); check();
    dialog.hide();
    dialog.text.textContent = '';
    s.shake = false;
    // she climbs out, trudges to the back and gets in there
    c.front = null;
    p.x = seat.front; p.mood = 'sad';
    await this.sophieHop(c.x + 30, { from: 9, up: 4, ms: 360 }); check();
    audio.sfx('sigh');
    await this.sophieWalk(seat.back + 2, 9, 'sad'); check();
    await this.sophieHop(seat.back, { up: 9, ms: 380 }); check();
    c.back = 'sophie';
    s.mood = 'happy';
    // and he walks round and takes the wheel
    await this.santaWalk(c.x + 23, 34); check();
    await this.santaHop(c.x + 18); check();
    c.front = 'santa';
    audio.sfx('pop');
    const x0 = c.x;
    audio.sfx('honk');
    await wait(350); check();
    const eng = audio.engine();
    this.eng = eng;
    const end = PLAN.ride.to + 18, pad = this.pad;
    let honked = false;
    pad.show('🚗', { back: false }); // now it is the accelerator
    await new Promise((resolve) => {
      const off = onFrame((dt) => {
        const left = end - s.x;
        const top = Math.min(DRIVE, Math.sqrt(Math.max(0, left) * 2 * 46) + 3); // brakes for the end of the road
        const want = pad.held ? top : 0;
        c.v += Math.max(-80 * dt, Math.min(44 * dt, want - c.v));
        s.x = Math.min(end, s.x + c.v * dt);
        eng.set(0.08 + (c.v / DRIVE) * 0.45);
        if (!honked && s.x > (x0 + end) / 2) { honked = true; audio.sfx('honk'); }
        if (left < 0.6) { off(); resolve(); }
      });
      this.stopWalk = off;
    });
    pad.hide();
    eng.stop();
    this.eng = null;
    c.v = 0;
    check();
    await wait(200); check();
    // he hops out at the front, she climbs out of the back and walks round to him
    c.x = PLAN.ride.to;
    c.front = null;
    s.x = c.x + 23;
    await this.santaHop(c.x + 68, { up: 16, ms: 520 }); check();
    s.look = -1;
    c.back = null;
    p.x = seat.back - PLAN.ride.from + c.x; p.mood = 'happy';
    await this.sophieHop(c.x - 6, { from: 9, up: 8, ms: 400 }); check();
    p.follow = true; // runs round the car to him
    await wait(1200); check();
    s.look = 1;
  }

  /** The tandem: Santa steers in front, Sophie pedals behind. Both sit on the saddles with their whole upper body. */
  drawTandem(g, bx, riders) {
    if (bx < -80 || bx > VIEW_W + 10) return;
    const fy = this.floorY;
    const snap = (v) => Math.round(v * SQ) / SQ; // whole screen pixels only: no soft, broken edges
    const P = (x, y, c, w = 1, h = w) => { g.fillStyle = c; g.fillRect(snap(bx + x - w / 2), snap(y - h / 2), Math.max(1 / SQ, snap(w)), Math.max(1 / SQ, snap(h))); };
    const line = (x0, y0, x1, y1, c, w = 1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * SQ); for (let i = 0; i <= n; i++) P(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c, w); };
    const FRAME = '#f2b632', FRAME_HI = '#ffe08a', SPOKE = '#c3ccd8';
    const wheel = (cx) => {
      for (let a = 0; a < 6.28; a += 0.1) P(cx + Math.cos(a) * 7, fy - 7 + Math.sin(a) * 7, INKC, 1.5);
      for (let k = 0; k < 4; k++) { const a = k * 0.785 + this.crank * 0.5; line(cx - Math.cos(a) * 5.6, fy - 7 - Math.sin(a) * 5.6, cx + Math.cos(a) * 5.6, fy - 7 + Math.sin(a) * 5.6, SPOKE, 0.5); }
      P(cx, fy - 7, '#8a93a6', 2);
    };
    // one leg: hip on the saddle, knee up and forward, foot on the turning pedal
    const leg = (hx, kx, phase, far, trousers, shoe) => {
      const a = this.crank + phase + (far ? Math.PI : 0), px = kx + Math.cos(a) * 3.2, py = fy - 8 + Math.sin(a) * 3.2;
      const hy = fy - 20, d = Math.hypot(px - hx, py - hy), L = 7.2; // thigh and shin length
      const h = Math.sqrt(Math.max(0, L * L - (d / 2) * (d / 2)));
      const mx = (hx + px) / 2, my = (hy + py) / 2, nx = (py - hy) / d, ny = -(px - hx) / d; // knee bends forward
      const knx = mx - nx * h, kny = my - ny * h;
      const c = far ? shade(trousers) : trousers;
      line(hx, hy, knx, kny, c, 3); line(knx, kny, px, py, c, 2.6);
      P(px + 1, py + 0.5, far ? '#2a2a33' : shoe, 3.4, 1.8);
    };
    const shade = (hex) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.round(v * 0.62); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
    const JEANS = '#6f8fc2', SNEAK = '#f4f1ea', SUIT = '#a8182c', BOOT = '#1f1f27';
    if (riders) { leg(25, 27, 0.6, true, JEANS, SNEAK); leg(45, 47, 0, true, SUIT, BOOT); }
    wheel(9); wheel(65);
    // frame: two saddles, two cranks, chain stays, front fork and handlebar
    line(9, fy - 7, 27, fy - 8, FRAME, 1.6); line(27, fy - 8, 47, fy - 8, FRAME, 1.6); line(47, fy - 8, 65, fy - 7, FRAME, 1.6);
    line(25, fy - 19, 27, fy - 8, FRAME, 1.6); line(45, fy - 19, 47, fy - 8, FRAME, 1.6); line(25, fy - 16, 45, fy - 16, FRAME, 1.6); line(45, fy - 16, 60, fy - 18, FRAME, 1.6);
    line(60, fy - 18, 65, fy - 7, FRAME, 1.6); line(26, fy - 16.5, 44, fy - 16.5, FRAME_HI, 0.5);
    line(59.5, fy - 22.5, 60, fy - 18, '#8a93a6', 1.2); line(57, fy - 22.5, 62.5, fy - 22.5, INKC, 1.5); P(63.5, fy - 20.5, '#fff3b0', 2); // bar and lamp
    [27, 47].forEach((kx) => { P(kx, fy - 8, '#8a93a6', 2.4); const a = this.crank; line(kx, fy - 8, kx + Math.cos(a) * 3.2, fy - 8 + Math.sin(a) * 3.2, '#5f616f', 1); });
    g.fillStyle = INKC; P(24, fy - 20, INKC, 7, 2); P(44, fy - 20, INKC, 7, 2); // saddles
    for (let i = 0; i < 6; i++) P(12 + i * 2, fy - 12 - (i % 2), i % 2 ? '#ffffff' : '#d6213a', 1); // ribbon on the rack
    if (!riders) return;
    const bob = Math.round(Math.sin(this.crank * 2)) * 0.5;
    // each rider is the standing figure cut off at the hips (jacket, coat, belt and hands included), sat on the saddle
    const so = riderTop(avatarFrame('sophie', { mood: 'happy', blink: this.sophie.blinkIn < 0 }, 46), 0.84);
    const sa = riderTop(santaFrame({ mood: 'happy', bulb: Math.floor(this.t * 2) % 2 === 0, bag: false }, 56), 0.86);
    g.drawImage(so, snap(bx + 26 - so.width / SQ / 2), snap(fy - 19.5 - so.height / SQ + bob), so.width / SQ, so.height / SQ);
    leg(25, 27, 0.6, false, JEANS, SNEAK);
    g.drawImage(sa, snap(bx + 46 - sa.width / SQ / 2), snap(fy - 19 - sa.height / SQ - bob), sa.width / SQ, sa.height / SQ);
    leg(45, 47, 0, false, SUIT, BOOT);
  }

  /** Both hop onto the parked tandem: Santa to the front saddle, Sophie to the back one. */
  async mountBike() {
    const front = BIKE_X + 30; // where Santa stands while riding (the bike is drawn 30 to his left)
    this.sophie.follow = false;
    await Promise.all([this.santaHop(front, { up: 16, ms: 520 }), wait(120).then(() => this.sophieHop(front - GAP, { up: 13, ms: 480 }))]);
    audio.sfx('poof'); audio.sfx('sparkle'); fx.shake(4, 0.2);
    this.sophie.follow = true;
    this.bike = true;
    this.parkedBike = null;
    state.street.bike = true;
    save();
    await wait(500);
  }

  /** Off the tandem where Copenhagen ends; it stays parked there. */
  dismountBike() {
    this.bike = false;
    this.parkedBike = this.santa.x - 30;
    this.santa.x = this.parkedBike + 76;
    this.sophie.x = this.santa.x - GAP;
    this.camShift = -76;
    tween(380, (k) => { this.camShift = -76 * (1 - k); }, ease.inOut);
    audio.sfx('boing'); audio.sfx('poof');
  }

  /** Point just above Sophie's head, in screen pixels. */
  sophieHead() {
    if (this.bike) return { x: (this.santa.x - 4 - this.cam()) * this.scale, y: (this.floorY - 50) * this.scale };
    return { x: (this.sophie.x - this.cam() + 13.5) * this.scale, y: (this.floorY - 43) * this.scale };
  }

  /** Santa's face, in pixels inside the street. */
  santaFace() {
    if (this.bike) return { x: (this.santa.x + 16 - this.cam()) * this.scale, y: (this.floorY - 39) * this.scale };
    return { x: (this.santa.x - this.cam() + SW / 2) * this.scale, y: (this.floorY - SH + 17) * this.scale };
  }

  /** She says Ja (hops) or Nein (shakes her head). */
  sophieReact(ans) {
    const p = this.sophie;
    punchIn(this.wrap, this.sophieHead(), 1.28, 620);
    if (ans === 'yes') { p.mood = 'happy'; p.hop = 0.83; } else { p.mood = 'smile'; p.shake = 0.9; }
  }

  /** Start of the walk: Santa looks back and waits until she has caught up. */
  async sophieJoins() {
    const p = this.sophie, s = this.santa;
    p.follow = false;
    p.x = -30;
    s.look = -1;
    await wait(350);
    p.pose = 'walk';
    p.mood = 'happy';
    const steps = setInterval(() => audio.sfx('step'), 210);
    await tween(1300, (k) => { p.x = -30 + (s.x - GAP + 30) * k; }, (t) => t);
    clearInterval(steps);
    p.pose = 'wave';
    s.mood = 'happy';
    audio.sfx('sparkle');
    await wait(800);
    p.pose = 'stand';
    p.mood = 'smile';
    p.follow = true;
  }

  /** Walk to x, but only while the button is held. After a while without it Santa waves her on. */
  walkTo(x, speed = STROLL) {
    const s = this.santa, pad = this.pad;
    pad.show(this.bike ? '🚴🏻‍♀️' : '🚶🏻‍♀️');
    this.onFoot = () => audio.sfx('step');
    let idle = 0, v = 0;
    return new Promise((resolve) => {
      const off = onFrame((dt) => {
        if (this.bike && s.x >= BERLIN_X) { this.dismountBike(); pad.icon.textContent = '🚶🏻‍♀️'; }
        const top = this.bike ? BIKE : speed;
        const want = pad.held ? top : pad.backHeld && s.x > START_X + 2 ? -top * 0.8 : 0;
        v += (want - v) * Math.min(1, dt * (this.bike ? 4 : 12));
        if (v < 0 && s.x <= START_X + 2) v = 0;
        this.crank += v * dt * 0.22;
        const d = x - s.x;
        if (d <= Math.max(0.2, v * dt)) {
          s.x = x;
          s.pose = 'stand';
          s.look = 1;
          this.onFoot = null;
          pad.hide();
          off();
          resolve();
          return;
        }
        if (pad.held) { idle = 0; s.pose = 'walk'; s.look = 1; this.sophie.look = 1; } else if (pad.backHeld && v < -1) {
          idle = 0; s.pose = 'walk'; s.look = -1; this.sophie.look = -1; // back the way they came: she leads
        } else {
          idle += dt;
          s.pose = Math.abs(v) > 8 ? 'walk' : idle > 3 ? 'wave' : 'stand';
          if (idle > 1) s.look = -1;
          if (v >= 0) this.sophie.look = 1;
        }
        if (Math.abs(v) > 1) s.x = Math.max(START_X, s.x + v * dt);
      });
      this.stopWalk = off;
    });
  }

  async openItem(i, gift) {
    const it = this.items[i];
    audio.sfx('pop');
    await tween(260, (k) => { it.lid = Math.round(-10 * k); }, ease.out);
    const card = h('div', 'item-card', this.layer);
    card.style.width = `${CARD * this.scale}px`;
    card.style.height = `${CARD * this.scale}px`;
    const inner = h('div', 'card-in rise', card);
    h('div', 'card-glow', inner);
    const pic = h('div', 'card-pic', inner);
    if (gift && gift.image === 'pixel:todo') {
      const t = todo();
      const c = canvas(t.width, t.height);
      c.getContext('2d').drawImage(t, 0, 0);
      c.className = 'px';
      pic.appendChild(c);
    } else {
      const c = await (giftImages[i] || Promise.resolve(null));
      if (c) { c.className = 'px'; pic.appendChild(c); }
      else { pic.classList.add('missing'); pic.appendChild(placeholder(`GIFT_${i + 1}_IMAGE`)); }
    }
    it.card = card;
    it.state = 'open';
    this.sophie.mood = 'wow';
    this.tick(0);
    audio.sfx('coin');
    audio.sfx('sparkle');
    audio.sfx('thud', { pitch: 1.4 });
    punchIn(this.wrap, { x: (it.x - 6 + CARD / 2 - this.camX) * this.scale, y: (this.floorY - 14 - CARD / 2) * this.scale }, 1.3, 520);
    flash(this.wrap, '#fff3c4', 240);
    const r = card.getBoundingClientRect();
    const wr = document.getElementById('world').getBoundingClientRect();
    fx.burst({ x: r.left - wr.left + r.width / 2, y: r.top - wr.top + r.height / 2, n: 26, kinds: ['spark', 'star'], speed: 260, up: 0.3, gravity: 500, life: 1.2 });
    await wait(600);
  }

  notHers(i) {
    const it = this.items[i];
    if (!it.card) return;
    it.card.classList.add('not-hers');
    const badge = h('div', 'card-badge', it.card);
    badge.textContent = '💔';
  }

  async stomp() {
    const s = this.santa;
    s.pose = 'stomp';
    s.shake = true;
    this.onFoot = () => { audio.sfx('stomp'); fx.shake(7, 0.18); };
    await wait(1300);
    this.onFoot = null;
    s.pose = 'stand';
  }

  mad(on) {
    this.santa.mood = on ? 'mad' : 'happy';
    this.santa.shake = on;
    const p = this.sophie;
    p.mood = on ? 'wow' : 'happy';
    p.back = on ? 3 : 0; // she takes a step back
    if (on) p.alert = 1.2; else p.hop = 0.83;
    if (on) { audio.sfx('mad'); audio.sfx('steam'); }
  }

  poof(i) {
    const it = this.items[i];
    audio.sfx('poof');
    if (it.card) {
      const r = it.card.getBoundingClientRect();
      const wr = document.getElementById('world').getBoundingClientRect();
      fx.burst({ x: r.left - wr.left + r.width / 2, y: r.top - wr.top + r.height / 2, n: 16, kinds: ['flake', 'spark'], speed: 200, up: 0, gravity: 100, life: 0.8 });
      it.card.classList.add('poof');
      const c = it.card;
      setTimeout(() => c.remove(), 400);
      it.card = null;
    }
    it.state = 'gone';
  }

  async sit() {
    const s = this.santa;
    s.look = 0;
    s.pose = 'sit';
    s.sitting = true;
    s.dy = -5;
    s.mood = 'tired';
    audio.sfx('sigh');
  }

  placeAtEnd() {
    this.items.forEach((it) => { it.state = 'gone'; });
    Object.assign(this.santa, { x: BENCH_X + 4, pose: 'sit', sitting: true, dy: -5, mood: 'tired', look: 0 });
    this.sophie.x = this.santa.x - GAP;
  }

  restoreProgress(idx) {
    for (let k = 0; k < idx; k++) this.items[k].state = 'gone';
    this.santa.x = idx === 0 ? START_X : ITEM_X[idx - 1] - 44;
    this.sophie.x = idx === 0 ? -30 : this.santa.x - GAP;
    this.sophie.follow = idx !== 0;
    this.bike = Boolean(state.street.bike) && idx >= 1 && this.santa.x < BERLIN_X;
    if (!state.street.bike) this.parkedBike = BIKE_X; // waiting for the bonus question
    else if (!this.bike && idx >= 1) this.parkedBike = BERLIN_X - 30;
  }

  destroy() {
    this.off();
    this.off = null;
    this.ro.disconnect();
    if (this.eng) this.eng.stop();
    if (this.stopWalk) this.stopWalk();
    if (this.pad) this.pad.destroy();
  }
}

// ---------- 10 Gift street ----------
export const street = (root, app) => {
  let scene = null;
  let dialog = null;
  let dead = false;
  const check = () => { if (dead) throw new Abort(); };

  async function run() {
    const start = state.street.idx || 0;
    scene.restoreProgress(start);
    if (start === 0) {
      // the box (and its walk button) only comes up once she has walked in: before that it would do nothing
      dialog.el.classList.add('away');
      await wait(500); check();
      await scene.sophieJoins(); check();
      scene.pad.show();
      dialog.el.classList.remove('away');
      audio.sfx('pop');
    } else {
      scene.pad.show();
      await wait(500); check();
    }
    for (let i = start; i < ITEM_X.length; i++) {
      const gift = (C.gifts || [])[i] || {};
      const n = i + 1;
      dialog.hide();
      if (i === 1 && !state.street.bike) {
        // the bonus stop: they walk up to a tandem; get the question right and the rest of Copenhagen is by bike
        await scene.walkTo(BIKE_X - 44, STROLL); check();
        scene.santa.look = 1;
        await dialog.say('BONUS_INTRO', undefined, 'happy', { auto: true }); check();
        dialog.hide();
        await runQuiz(root, { bonus: true, isDead: () => dead }); check();
        if (notYet('cam')) sticker(['cam'], { delay: 250, force: true }); // Cam from Modern Family shows up once for sure
        await scene.mountBike(); check();
        dialog.hide();
      }
      if (i === ITEM_X.length - 1) audio.finalLap(true);
      await scene.walkTo(ITEM_X[i] - 44, STROLL); check();
      scene.santa.look = 1;
      await scene.openItem(i, gift); check();
      const ans = await dialog.ask(`GIFT_${n}_ASK`, gift.askLine, 'happy', sophieAnswers(scene.wrap, () => scene.sophieHead(), (a) => scene.sophieReact(a)));
      check();
      if (ans === 'yes') {
        scene.notHers(i);
        audio.sfx('wrong');
        await wait(600); check();
        dialog.hide();
        scene.mad(true);
        dialog.mood('mad');
        await crashZoom(root, scene.wrap, scene.santaFace()); check();
        await scene.stomp(); check();
        await dialog.say(`GIFT_${n}_MAD`, gift.madLine, 'mad', { auto: true });
        dialog.hide();
        await runQuiz(root, { onMad: () => { audio.sfx('steam'); }, onCalm: () => scene.mad(false), isDead: () => dead });
        check();
        scene.mad(false);
        dialog.mood('happy');
      } else {
        await dialog.say(`GIFT_${n}_NO`, gift.noLine, 'normal', { auto: true });
      }
      check();
      scene.poof(i);
      scene.sophie.mood = 'smile';
      state.street.idx = n;
      save();
      await wait(450); check();
    }
    dialog.hide();
    await scene.walkTo(PLAN.ride.from - 42, STROLL); check();
    await scene.ride(check, dialog); check();
    await scene.walkTo(BENCH_X + 4, STROLL); check();
    audio.finalLap(false);
    await scene.sit();
    state.street.done = true;
    save();
    await wait(1600); check();
    app.goTo(11, 0, 1, { cut: true }); // same street, so no wipe
  }

  return {
    steps: () => 1,
    locked: () => !state.street.done,
    enter() {
      root.classList.add('s-street');
      preloadGifts();
      const col = h('div', 'game-col', root);
      scene = new StreetScene(col);
      dialog = new Dialog(col);
      scene.pad = new WalkPad(dialog.el);
      if (state.street.done) {
        scene.placeAtEnd();
        dialog.el.classList.add('idle');
        return;
      }
      run().catch((e) => { if (!(e instanceof Abort)) console.error(e); });
    },
    show() {},
    leave() {
      dead = true;
      audio.finalLap(false);
      dialog.destroy();
      scene.destroy();
    },
  };
};

// ---------- 11 Santa exhausted ----------
export const tired = lineScreen('TIRED', {
  build(ctx, step, dir) {
    ctx.root.classList.add('s-tired');
    const col = h('div', 'game-col', ctx.root);
    ctx.scene = new StreetScene(col);
    ctx.scene.placeAtEnd();
    // same box as the game dialog, but a story panel: taps on it advance the story
    const panel = h('div', 'dialog story-panel', col);
    const top = h('div', 'dlg-top', panel);
    ctx.portrait = new Portrait(2);
    ctx.portrait.set('tired');
    h('div', 'dlg-portrait', top).appendChild(ctx.portrait.cv);
    ctx.text = h('div', 'dlg-text', top);
    if (dir >= 0) ctx.timers.push(setTimeout(() => audio.sfx('sigh'), 300));
  },
  step(ctx, i, key) {
    if (!key) return null;
    return typeText(ctx.text, key, undefined, { onChar: () => audio.sfx('blip') });
  },
  leave(ctx) { ctx.scene.destroy(); ctx.portrait.destroy(); },
});
