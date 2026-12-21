// Screen 13: flight over an illustrated pixel map (game, not skippable).
// Copenhagen → Paris → Amsterdam → back to Copenhagen → Madrid.
// At every city the map zooms in and a little animated scene pops up.

import { C, fill, val, isDraft, graphemes } from '../content.js';
import { audio } from '../audio.js';
import { fx } from '../fx.js';
import { crashZoom, punchIn, flash } from '../edit.js';
import { airport } from '../airport.js';
import { sticker } from '../stickers.js';
import { h, Dialog, runQuiz, sophieAnswers } from '../ui.js';
import { drawJet, drawPilot, SEATS, SantaView, legsUp } from '../santa.js';
import { avatarBust, AvatarView } from '../avatars.js';
import {
  PAL, canvas, eiffel, windmill, nyhavn, homeHeart, steamPuff, star, heart, croissant, mushroom, tulip,
  bolle, coffee, canalHouse, churros, debod, laCabra, disco, rowboat, gull, bigSun,
} from '../sprites.js';
import { onFrame, wait, tween, ease, Abort } from '../loop.js';
import { state, save } from '../state.js';
import { POLYGONS, BOUNDS, CITIES } from '../europe.js';
import { px, px2, smoke, floaters, sparkles, sky } from '../scenery.js';

const MW = 297;
const MH = 324;
const COS = Math.cos((48 * Math.PI) / 180);
const SPAN_X = (BOUNDS.lonMax - BOUNDS.lonMin) * COS;
const ZOOM = 4.2;

export function proj([lat, lon]) {
  return {
    x: ((lon - BOUNDS.lonMin) * COS / SPAN_X) * MW,
    y: ((BOUNDS.latMax - lat) / (BOUNDS.latMax - BOUNDS.latMin)) * MH,
  };
}

// The three loop legs bulge outwards so the CPH → Paris → Amsterdam → CPH loop reads as a loop.
const STOPS = [
  { id: 'paris', city: 0, curve: -0.2, color: PAL.gold },
  { id: 'ams', city: 1, curve: -0.5, color: PAL.gold },
  { id: 'cph', city: 2, curve: -0.38, color: PAL.gold },
  { id: 'mad', city: null, curve: -0.22, color: PAL.red3 },
];
const ORDER = ['cph', 'paris', 'ams', 'cph', 'mad'];
const CREW_MOOD = { paris: 'love', ams: 'happy', cph: 'smile', mad: 'cool' };
const LABELS = { cph: 'MAP_CPH', paris: 'MAP_PARIS', ams: 'MAP_AMS', mad: 'MAP_MAD' };

// ---------- the three-seater: Santa in front, Chris and Sophie on the back seats ----------
export const PLANE_W = 33 + SEATS; // in plane pixels, outline included
const SEAT = { sophie: 22, chris: 11.6 }; // seat centres

/** Draw the plane with its passengers; x, y = top left of the plane, S = canvas pixels per plane pixel. */
export function drawCrewPlane(g, x, y, S, { mood = 'normal', frame = 0, empty = false, crew = { sophie: true, chris: true }, crewMood = 'smile', sophieMood = null, t = 0, grid = 33, bob = 0, mirror = false } = {}) {
  const k = (S * 0.375 * 44) / grid; // canvas pixels per avatar pixel
  ['sophie', 'chris'].forEach((who, i) => {
    if (!crew[who]) return;
    const blink = (t + i * 1.3) % 3.4 < 0.13;
    const b = avatarBust(who, (who === 'sophie' && sophieMood) || crewMood, blink, grid);
    const hop = Math.round(Math.sin(t * 7 + i * 1.6) * bob);
    g.drawImage(b, Math.round(x + SEAT[who] * S - (b.width * k) / 2), Math.round(y + 12 * S - 40 * (grid / 44) * k - hop), b.width * k, b.height * k);
  });
  if (!empty) drawPilot(g, x, y, S, mood, t, SEATS);
  // the fuselage covers the busts: only the seat and everything below is drawn over them
  drawJet(g, x, y, S, frame, SEATS, mirror);
}

let mapCache = null;
const RES = 2; // the map image is drawn at twice the logical size so zoom-ins look finer
function buildMap() {
  if (mapCache) return mapCache;
  const W = MW * RES, H = MH * RES;
  const mask = canvas(W, H);
  const g = mask.getContext('2d');
  g.scale(RES, RES);
  g.fillStyle = '#000';
  POLYGONS.forEach((poly) => {
    g.beginPath();
    poly.forEach((p, i) => {
      const { x, y } = proj(p);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.closePath();
    g.fill();
  });
  const a = g.getImageData(0, 0, W, H).data;
  const land = (x, y) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 120;
  const out = canvas(W, H);
  const o = out.getContext('2d');
  const img = o.createImageData(W, H);
  const d = img.data;
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const SEA = hex(PAL.night2), SEA2 = hex('#26408a'), SEA3 = hex('#2a4a9a'), WAVE = hex('#3556a8');
  const LAND = hex('#2f8a4f'), LAND2 = hex('#277a44'), LAND3 = hex('#3a9a5a');
  const SNOW = hex(PAL.cream), SNOW2 = hex('#e6dcc2'), COAST = hex('#f1e3bd'), INK = hex('#1c4a2e');
  let seed = 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let c;
      if (land(x, y)) {
        const edge = !land(x - 1, y) || !land(x + 1, y) || !land(x, y - 1) || !land(x, y + 1);
        const inner = !edge && (!land(x - 2, y) || !land(x + 2, y) || !land(x, y - 2) || !land(x, y + 2));
        const lat = BOUNDS.latMax - (y / H) * (BOUNDS.latMax - BOUNDS.latMin);
        const north = Math.max(0, Math.min(1, (lat - 54.3) / 1.9));
        if (edge) c = COAST;
        else if (inner) c = north > 0.5 ? SNOW2 : INK;
        else if (rnd() < north) c = rnd() < 0.85 ? SNOW : SNOW2;
        else { const r = rnd(); c = r < 0.05 ? LAND2 : r < 0.09 ? LAND3 : (((x >> 2) + (y >> 2)) % 9 === 0 ? LAND2 : LAND); }
      } else {
        let near = 0;
        for (let k = 1; k <= 4 && !near; k++) if (land(x - k, y) || land(x + k, y) || land(x, y - k) || land(x, y + k)) near = k;
        if (near && near <= 2) c = SEA3;
        else if (near) c = SEA2;
        else c = (y % 10 === 0 && ((x + (y >> 1)) % 14) < 5) ? WAVE : SEA;
      }
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
  }
  o.putImageData(img, 0, 0);
  mapCache = out;
  return out;
}

function bezier(a, b, curve) {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const dx = b.x - a.x, dy = b.y - a.y;
  const c = { x: mx - dy * curve, y: my + dx * curve };
  const at = (t) => ({
    x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
    y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
  });
  let len = 0, p = a;
  for (let i = 1; i <= 30; i++) { const q = at(i / 30); len += Math.hypot(q.x - p.x, q.y - p.y); p = q; }
  return { at, len };
}


// ---------- animated city scenes (DOM, pixel sprites + CSS animation) ----------

function item(v, node, x, y, cls = '', delay = 0) {
  const w = h('div', `vg-item ${cls}`, v);
  w.style.left = `${x}px`;
  w.style.top = `${y}px`;
  w.style.animationDelay = `${delay}ms`;
  w.appendChild(node);
  return w;
}

const SCENES = {
  paris(v) {
    item(v, px(eiffel(), 6), -140, -165, 'anim-sway', 0);
    item(v, px(heart('Q'), 5), 72, -140, 'anim-pulse', 120);
    item(v, px(heart('R'), 4), -60, -150, 'anim-float', 200);
    item(v, px(croissant(), 5), 50, -10, 'anim-bob', 280);
    item(v, px(heart('R'), 3), 104, -70, 'anim-float', 360);
    floaters(v, [heart('Q'), heart('R')], 6, 3, 'vg-floaters');
    sparkles(v, 8, 'vg-sparkles');
  },
  ams(v) {
    [0, 1, 2].forEach((k) => item(v, px(canalHouse(k + (k > 1 ? 1 : 0)), 4), -160 + k * 40, -170 + (k % 2) * 6, 'anim-pop', k * 90));
    item(v, px2(windmill(0), windmill(1), 5, 'flip-fast'), 62, -160, 'anim-pop', 380);
    [[-120, 0], [-60, 22], [40, 12]].forEach(([x, y], k) => item(v, px(mushroom(), 5), x, y, 'anim-hop', 450 + k * 110));
    [['R', -90], ['Y', -20], ['Q', 90], ['R', 120]].forEach(([c, x], k) => item(v, px(tulip(c), 4), x, 48, 'anim-sway', 600 + k * 60));
  },
  cph(v) {
    item(v, px(nyhavn(), 6), -160, -160, 'anim-pop', 0);
    item(v, px(homeHeart(), 5), 70, -150, 'anim-pulse', 150);
    item(v, px(bolle(), 5), -150, -20, 'anim-hop', 250);
    const cup = item(v, px(coffee(), 5), 70, -30, 'anim-bob', 380);
    smoke(cup, '18px', '-26px', 'coffee-steam');
    sparkles(v, 6, 'vg-sparkles');
  },
  mad(v) {
    // their Madrid: sunset at Debod, La Cabra, the Retiro boats, churros and a disco ball
    item(v, px(bigSun(), 4), 70, -215, 'anim-spin', 0);
    item(v, px(debod(), 5), -165, -200, 'anim-pop', 100);
    item(v, px(laCabra(), 5), -162, -42, 'anim-hop', 220);
    item(v, px2(disco(0), disco(1), 4, 'flip-fast'), 84, -62, 'anim-bob', 320);
    item(v, px2(rowboat(0), rowboat(1), 4, 'flip-slow'), -100, 88, 'anim-wiggle', 420);
    item(v, px(churros(), 4), 88, 62, 'anim-bob', 520);
    item(v, px2(gull(0), gull(1), 3, 'flip-slow'), 0, -190, 'anim-glide', 600);
    sparkles(v, 8, 'vg-sparkles');
  },
};

// Stunts per leg: [type, from, to] along the flight (0..1)
const STUNTS = [
  [['jump', 0.1, 0.24], ['jump', 0.27, 0.41], ['loop', 0.5, 0.78]],
  [['bumpy', 0.08, 0.5], ['jump', 0.55, 0.82]],
  [['jump', 0.08, 0.2], ['roll', 0.28, 0.5], ['loop', 0.58, 0.84]],
  [['jump', 0.06, 0.16], ['loop', 0.2, 0.4], ['roll', 0.46, 0.6], ['loop', 0.66, 0.86]],
];

class MapScene {
  constructor(parent) {
    this.wrap = h('div', 'map-wrap', parent);
    this.box = h('div', 'map-box', this.wrap);
    this.cv = canvas(10, 10);
    this.cv.className = 'px map-cv';
    this.box.appendChild(this.cv);
    this.labels = h('div', 'map-labels', this.box);
    this.vigLayer = h('div', 'vig-layer', this.box);
    this.g = this.cv.getContext('2d');
    this.map = buildMap();
    this.pos = {};
    Object.keys(CITIES).forEach((k) => { this.pos[k] = proj(CITIES[k]); });
    this.cam = { x: this.pos.cph.x, y: this.pos.cph.y, z: ZOOM };
    this.pad = 0; // space the dialog covers at the bottom, eased
    this.plane = { x: this.pos.cph.x, y: this.pos.cph.y, dir: -1, mood: 'normal', shake: false, hover: true, flying: false, landed: 0, dx: 0, dy: 0, rot: 0, roll: 1, tilt: 0, scared: false };
    this.trail = [];
    this.leg = null;
    this.shown = new Set(['cph']);
    this.labelEls = {};
    this.puffs = [];
    this.streaks = [];
    this.ribbon = []; // Dannebrog behind the jet
    this.warp = 0; // 0..1 lightspeed
    this.warpStars = Array.from({ length: 110 }, () => ({ a: Math.random() * Math.PI * 2, r: Math.random(), v: 0.6 + Math.random(), c: Math.floor(Math.random() * 5) }));
    this.clouds = Array.from({ length: 9 }, (_, i) => ({ x: Math.random() * MW, y: (i + 0.5) * (MH / 9), v: 0.6 + (i % 4) * 0.4, w: 1 + (i % 3) * 0.5 }));
    this.t = 0;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.wrap);
    this.resize();
    this.addLabel('cph');
    this.off = onFrame((dt) => this.tick(dt));
  }

  /** The map always fills the whole screen; its edges are far outside the view. */
  resize() {
    const r = this.wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.CW = this.cv.width = Math.round(r.width);
    this.CH = this.cv.height = Math.round(r.height);
    this.base = Math.max(Math.min(this.CW / 125, (this.CH - 60) / 165), this.CH / (MH - 20));
  }

  view() {
    const k = this.base * this.cam.z * (1 + (this.punch || 0));
    const ox = this.CW / 2 - this.cam.x * k;
    const oy = (this.CH - this.pad) / 2 + 14 - this.cam.y * k;
    return { k, ox: Math.min(0, Math.max(this.CW - MW * k, ox)), oy: Math.min(0, Math.max(this.CH - MH * k, oy)) };
  }

  screen(p, v = this.view()) { return { x: v.ox + p.x * v.k, y: v.oy + p.y * v.k }; }

  /** City sign: the name on a little banner, the emojis bouncing underneath. */
  addLabel(id) {
    const key = LABELS[id];
    const l = h('div', `map-label lbl-${id}`, this.labels);
    const ml = h('div', 'ml', l);
    const name = h('div', 'ml-name', ml);
    const s = val(key);
    if (s == null) fill(name, key);
    else {
      const EMO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
      const gs = graphemes(s);
      const text = gs.filter((g) => !EMO.test(g)).join('').trim();
      const emos = gs.filter((g) => EMO.test(g));
      if (text) name.textContent = text; else name.hidden = true;
      if (emos.length) {
        const row = h('div', 'ml-emoji', ml);
        emos.forEach((e, i) => { const sp = h('span', 'em', row); sp.textContent = e; sp.style.setProperty('--i', i); });
      }
      l.classList.toggle('is-draft', isDraft(key));
    }
    this.labelEls[id] = l;
    requestAnimationFrame(() => l.classList.add('show'));
  }

  dot(g, x, y, color, s) {
    g.fillStyle = PAL.ink;
    g.fillRect(Math.round(x) - s, Math.round(y) - s, s * 2 + 1, s * 2 + 1);
    g.fillStyle = color;
    g.fillRect(Math.round(x) - s + 1, Math.round(y) - s + 1, s * 2 - 1, s * 2 - 1);
  }

  drawLeg(g, v, curve, upto, color) {
    const n = Math.max(2, Math.floor(curve.len / 4));
    const s = this.cam.z > 1.8 ? 4 : 2;
    for (let i = 0; i <= n * upto; i++) {
      const p = this.screen(curve.at(i / n), v);
      if (p.x > -9 && p.y > -9 && p.x < this.CW + 9 && p.y < this.CH + 9) this.dot(g, p.x, p.y, color, s);
    }
  }

  tick(dt) {
    if (!this.CW) return;
    this.t += dt;
    const dlg = this.dialogEl;
    const want = dlg && dlg.classList.contains('show') ? dlg.offsetHeight + 12 : 0;
    this.pad += (want - this.pad) * Math.min(1, dt * 5);
    const g = this.g;
    const v = this.view();
    const pl = this.plane;
    g.imageSmoothingEnabled = false;
    g.drawImage(this.map, Math.round(v.ox), Math.round(v.oy), Math.round(MW * v.k), Math.round(MH * v.k));
    this.trail.forEach((c) => this.drawLeg(g, v, c, 1, c.color || PAL.gold));
    if (this.leg) this.drawLeg(g, v, this.leg.curve, this.leg.t, this.leg.curve.color || PAL.gold3);

    const pulse = Math.floor(this.t * 3) % 2;
    this.shown.forEach((id) => {
      const p = this.screen(this.pos[id], v);
      this.dot(g, p.x, p.y, id === 'mad' ? PAL.red3 : pulse ? PAL.gold3 : PAL.gold, this.cam.z > 1.8 ? 5 : 3);
    });

    // clouds live in the world, so they rush past when the camera moves
    g.fillStyle = 'rgba(248,238,214,0.7)';
    const u = Math.max(3, Math.round(v.k * 0.8));
    this.clouds.forEach((c) => {
      c.x = (c.x + c.v * dt) % MW;
      const p = this.screen(c, v), x = Math.round(p.x), y = Math.round(p.y), w = Math.round(u * 8 * c.w);
      if (x > this.CW || y > this.CH || x < -w - u || y < -u * 3) return;
      g.fillRect(x, y, w, u); g.fillRect(x + u * 2, y - u, Math.round(w * 0.5), u); g.fillRect(x + u, y + u, w - u * 2, u);
    });

    if (this.warp > 0) this.drawWarp(g, dt, this.screen(pl, v));

    // plane
    const p = this.screen(pl, v);
    // the warm glow behind a city scene: painted under the plane, so it never washes the plane out
    this.vigGlow = this.vig ? Math.min(1, (this.vigGlow || 0) + dt * 2.5) : Math.max(0, (this.vigGlow || 0) - dt * 3);
    if (this.vigGlow > 0) {
      const r = g.canvas.clientWidth ? this.CW / g.canvas.clientWidth : 1, gx = p.x, gy = p.y - 55 * r, R = 170 * r;
      const glow = g.createRadialGradient(gx, gy, 0, gx, gy, R);
      glow.addColorStop(0, `rgba(255, 241, 166, ${0.28 * this.vigGlow})`); glow.addColorStop(0.65, 'rgba(255, 241, 166, 0)');
      g.fillStyle = glow; g.fillRect(gx - R, gy - R, R * 2, R * 2);
    }
    const sc = (2.1 + 0.7 * Math.max(0, Math.min(1, (this.cam.z - 1.35) / (ZOOM - 1.35)))) * (1 - pl.landed * 0.25) * (1 + 11 * (pl.grow || 0) * (pl.grow || 0));
    const w = PLANE_W * sc, hh = 24 * sc;
    const jit = pl.shake ? 3 : pl.scared ? 2 : 0;
    const bob = pl.flying ? Math.sin(this.t * 6) * 2 : Math.sin(this.t * 2.5) * 3;
    const gr = pl.grow || 0;
    const cx = (p.x + pl.dx) * (1 - gr) + (this.CW / 2) * gr + (Math.random() * 2 - 1) * jit;
    const cy = (p.y + pl.dy - hh / 2 + 8 + bob - (pl.hover ? 18 : 0)) * (1 - gr) + this.CH * 0.42 * gr + (Math.random() * 2 - 1) * jit;
    if (pl.flying) {
      if (Math.random() < dt * 30) this.puffs.push({ x: cx - pl.dir * w * 0.42 * Math.cos(pl.rot), y: cy + hh * 0.3, age: 0, steam: false });
      if (this.warp < 0.3 && Math.random() < dt * 26) this.streaks.push({ x: pl.dir > 0 ? this.CW + 20 : -20, y: Math.random() * this.CH, age: 0, l: 40 + Math.random() * 70 });
    }
    if (pl.mood === 'mad' && Math.random() < dt * 8) this.puffs.push({ x: cx + pl.dir * 20 + (Math.random() * 20 - 10), y: cy - hh / 2 + 6, age: 0, steam: true });
    this.drawRibbon(g, dt, pl.flying ? { x: cx - pl.dir * Math.cos(pl.rot) * w * 0.4, y: cy - Math.sin(pl.rot) * w * 0.4 + 6 } : null, pl.dir);
    g.fillStyle = 'rgba(255,255,255,0.4)';
    this.streaks = this.streaks.filter((q) => { q.age += dt; q.x -= pl.dir * 900 * dt; g.fillRect(Math.round(q.x), Math.round(q.y), q.l, 2); return q.age < 0.9; });
    const puff = steamPuff();
    this.puffs = this.puffs.filter((q) => {
      q.age += dt;
      if (q.steam) q.y -= 24 * dt;
      if (q.age > 1) return false;
      g.globalAlpha = Math.max(0, 0.85 - q.age);
      const s2 = q.steam ? 2 : 1 + q.age;
      g.drawImage(puff, Math.round(q.x - 4 * s2), Math.round(q.y), puff.width * s2, puff.height * s2);
      g.globalAlpha = 1;
      return true;
    });
    const crewMood = pl.mood === 'mad' || pl.scared ? 'wow' : this.vig ? CREW_MOOD[this.vigId] : pl.flying || pl.landed ? 'happy' : 'smile';
    g.save();
    g.translate(Math.round(cx), Math.round(cy));
    g.scale(pl.dir, 1);
    g.rotate(pl.rot + pl.tilt);
    g.scale(1 + (pl.stretch || 0), pl.roll * (1 - (pl.stretch || 0) * 0.35));
    drawCrewPlane(g, Math.round(-w / 2), Math.round(-hh / 2), sc, { mood: pl.mood, frame: Math.floor(this.t * 14) % 2, crewMood, sophieMood: this.sophieMood, t: this.t, bob: pl.flying ? 1.6 : 0, mirror: pl.dir < 0 });
    g.restore();
    this.santaFace = { x: cx + pl.dir * ((14 + SEATS) * sc - w / 2), y: cy - hh / 2 - 1 * sc };
    this.sophieHead = { x: cx + pl.dir * (SEAT.sophie * sc - w / 2), y: cy - hh / 2 - 4 * sc };

    Object.entries(this.labelEls).forEach(([id, l]) => {
      const q = this.screen(this.pos[id], v);
      const half = l.offsetWidth / 2 + 6;
      const near = q.x > -60 && q.x < this.CW + 60; // keep signs of visible cities inside the screen
      const x = near ? Math.max(half, Math.min(this.CW - half, q.x)) : q.x;
      l.style.transform = `translate(${Math.round(x)}px, ${Math.round(q.y + 12)}px) translateX(-50%)`;
      l.classList.toggle('active', Boolean(this.vig) && this.vigId === id);
    });
    if (this.vig) {
      const q = this.screen(this.pos[this.vigId], v);
      this.vig.style.transform = `translate(${Math.round(q.x)}px, ${Math.round(q.y)}px) scale(${Math.min(1.2, this.CW / 345)})`;
    }
  }

  /** Lightspeed: light streaks rush past along the edges; the map in the middle stays clear. */
  drawWarp(g, dt, o) {
    const w = this.warp, R = Math.hypot(this.CW, this.CH) * 0.62, P = 3;
    const cols = ['#ffffff', '#d5ecff', '#8fd0ff', '#4f95ff', '#ffffff'];
    this.warpStars.forEach((q) => {
      q.r *= 1 + dt * q.v * (0.5 + 2.2 * w);
      if (q.r > 1.05) { q.r = 0.34 + Math.random() * 0.2; q.a = Math.random() * Math.PI * 2; q.v = 0.6 + Math.random(); }
      const r0 = q.r * R, len = 4 + r0 * 0.3 * w * w, ca = Math.cos(q.a), sa = Math.sin(q.a);
      const fade = Math.max(0, Math.min(1, (q.r - 0.36) * 4)) * 0.7 * w;
      if (fade <= 0) return;
      g.fillStyle = cols[q.c];
      for (let d = 0; d < len; d += P) {
        const x = o.x + ca * (r0 + d), y = o.y + sa * (r0 + d);
        if (x < -4 || y < -4 || x > this.CW + 4 || y > this.CH + 4) break;
        g.globalAlpha = fade * (0.2 + 0.8 * (d / len));
        g.fillRect(Math.round(x / P) * P, Math.round(y / P) * P, P, P);
      }
    });
    g.globalAlpha = 1;
  }

  /** A Danish flag streaming out behind the jet: red with the white cross. */
  drawRibbon(g, dt, at, dir) {
    this.ribbon.forEach((q) => { q.age += dt; q.x -= dir * (90 + 90 * this.warp) * dt; });
    this.ribbon = this.ribbon.filter((q) => q.age < 0.8);
    if (at) { this.ribbonN = (this.ribbonN || 0) + dt; this.ribbon.push({ ...at, age: 0, bar: this.ribbonN % 0.36 < 0.05 }); }
    g.lineCap = 'butt';
    const seg = (color, width, only) => {
      g.strokeStyle = color;
      for (let i = 1; i < this.ribbon.length; i++) {
        const a = this.ribbon[i - 1], b = this.ribbon[i];
        if (only && !b.bar) continue;
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
        if (l > 90 || l < 0.01) continue;
        const k = 1 - b.age / 0.8;
        g.globalAlpha = Math.min(1, k * 1.6);
        g.lineWidth = width * (0.55 + 0.45 * k);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x + dx * 0.2, b.y + dy * 0.2); g.stroke();
      }
    };
    seg('#d6213a', 17); seg('#ffffff', 4); seg('#ffffff', 17, true);
    g.globalAlpha = 1;
  }

  /** At the start the camera sits on the first city, so nothing has to jump. */
  showScene(id) {
    this.hideScene();
    const v = h('div', `vignette vg-${id}`, this.vigLayer);
    SCENES[id](v);
    this.vig = v;
    this.vigId = id;
    audio.sfx('chime');
  }

  hideScene() {
    if (!this.vig) return;
    const v = this.vig;
    v.classList.add('out');
    setTimeout(() => v.remove(), 350);
    this.vig = null;
  }

  stunt(list, k, fired) {
    const pl = this.plane;
    pl.dx = 0; pl.dy = 0; pl.rot = 0; pl.roll = 1; pl.scared = false;
    list.forEach(([type, a, b], i) => {
      if (k < a || k > b) return;
      const u = (k - a) / (b - a);
      if (!fired.has(i)) {
        fired.add(i);
        audio.sfx(type === 'jump' ? 'boing' : 'whee', { pitch: 1.2 });
        if (type === 'bumpy') fx.shake(5, 1.1);
      }
      if (type === 'jump') { pl.dy = -Math.sin(u * Math.PI) * 85; pl.rot = -Math.cos(u * Math.PI) * 0.45; }
      if (type === 'loop') { const t = ease.inOut(u) * Math.PI * 2, R = 62; pl.dx = Math.sin(t) * R * pl.dir; pl.dy = -(1 - Math.cos(t)) * R; pl.rot = -t; }
      if (type === 'roll') { const c = Math.cos(u * Math.PI * 4); pl.roll = Math.abs(c) < 0.12 ? 0.12 : c; }
      if (type === 'bumpy') { pl.scared = true; pl.dy = Math.sin(u * 44) * 14; pl.rot = Math.sin(u * 37) * 0.2; }
    });
  }

  /** Fly one leg: the camera pulls out of the old city, follows the plane and dives into the next. */
  async fly(fromId, toId, i) {
    const a = this.pos[fromId], b = this.pos[toId];
    const curve = bezier(a, b, STOPS[i].curve);
    curve.color = STOPS[i].color;
    const pl = this.plane;
    this.hideScene();
    pl.flying = true;
    pl.hover = false;
    audio.sfx('takeoff');
    const eng = audio.engine();
    this.eng = eng;
    this.leg = { curve, t: 0 };
    const fired = new Set();
    const z0 = this.cam.z, mid = curve.len > 60 ? 1.35 : 1.9;
    const y0 = { x: this.cam.x, y: this.cam.y };
    const IN = 0.13, OUT = 0.86;
    await tween(Math.max(3600, (curve.len / 24) * 1000), (k) => {
      const e = ease.inOut(k);
      const p = curve.at(e), q = curve.at(Math.min(1, e + 0.02));
      if (Math.abs(q.x - p.x) > 0.05) pl.dir = q.x >= p.x ? 1 : -1;
      pl.tilt = k > 0.97 ? 0 : Math.max(-0.35, Math.min(0.35, Math.atan2(q.y - p.y, Math.abs(q.x - p.x) + 0.001) * 0.35));
      pl.x = p.x; pl.y = p.y;
      this.leg.t = e;
      this.stunt(STUNTS[i], k, fired);
      const out = ease.inOut(Math.min(1, k / 0.35)), back = ease.inOut(Math.max(0, (k - 0.68) / 0.32));
      this.cam.z = z0 + (mid - z0) * out + (ZOOM - mid) * back;
      const f = Math.min(1, k * 6);
      this.cam.x = y0.x + (p.x - y0.x) * f;
      this.cam.y = y0.y + (p.y - y0.y) * f;
      eng.set(Math.sin(k * Math.PI));
      // lightspeed: the jet stretches, jumps, and drops out again just before the city
      this.warp = Math.max(0, Math.min(1, (k - IN) / 0.04, (OUT - k) / 0.02));
      pl.stretch = k < IN ? Math.max(0, (k - IN + 0.07) / 0.07) * 0.55 : this.warp * 0.12;
      this.punch = k < IN ? -pl.stretch * 0.12 : Math.max(0, 0.3 - (k - IN) * 5) + (k > OUT ? Math.max(0, 0.35 - (k - OUT) * 5) : 0);
      if (k > IN - 0.07 && !fired.has('in')) { fired.add('in'); audio.sfx('warp'); }
      if (k > IN && !fired.has('jump')) { fired.add('jump'); this.box.classList.add('warping'); fx.shake(6, 0.25); }
      if (k > OUT && !fired.has('out')) { fired.add('out'); this.box.classList.remove('warping'); audio.sfx('unwarp'); fx.shake(5, 0.2); }
    }, (x) => x);
    eng.stop();
    this.warp = 0; this.punch = 0; pl.stretch = 0;
    Object.assign(pl, { dx: 0, dy: 0, rot: 0, roll: 1, tilt: 0, scared: false, flying: false, hover: true });
    this.trail.push(curve);
    this.leg = null;
    if (!this.shown.has(toId)) { this.shown.add(toId); this.addLabel(toId); }
    audio.sfx('pop');
    this.sparkle(toId);
    this.showScene(toId);
  }

  sparkle(id) {
    const p = this.screen(this.pos[id]);
    const r = this.cv.getBoundingClientRect();
    const wr = document.getElementById('world').getBoundingClientRect();
    fx.burst({ x: r.left - wr.left + p.x, y: r.top - wr.top + p.y, n: 26, kinds: ['spark', 'star'], speed: 260, up: 0.3, gravity: 300, life: 1 });
  }

  /** Arrival: a little victory hop, then the jet comes straight at the camera until it fills the screen. */
  async arrive() {
    const pl = this.plane;
    this.hideScene();
    this.box.classList.add('warping');
    pl.mood = 'happy';
    audio.sfx('boing'); audio.sfx('whee', { pitch: 1.2 });
    await tween(520, (k) => { pl.dy = -Math.sin(k * Math.PI) * 70; pl.rot = -Math.sin(k * Math.PI * 2) * 0.5; }, (t) => t);
    pl.dy = 0; pl.rot = 0;
    pl.flying = true; pl.hover = false;
    audio.sfx('riser');
    const eng = audio.engine();
    this.eng = eng;
    let whoosh = false;
    await tween(1700, (k) => {
      pl.grow = k;
      pl.tilt = Math.sin(k * 9) * 0.06 * (1 - k);
      this.warp = Math.min(1, k * 1.4) * 0.8;
      this.cam.z = ZOOM * (1 + k * 0.5);
      eng.set(0.3 + k * 0.7);
      if (k > 0.55 && !whoosh) { whoosh = true; audio.sfx('whoosh'); fx.shake(6, 0.5); }
    }, ease.in);
    eng.stop(); this.eng = null;
  }

  async land() {
    const pl = this.plane;
    await tween(900, (k) => { pl.hover = k < 0.5; pl.landed = k; }, ease.out);
    audio.sfx('land');
    fx.shake(6, 0.25);
    pl.mood = 'happy';
    this.sparkle('mad');
  }

  restore(idx) {
    for (let i = 0; i < idx; i++) {
      const c = bezier(this.pos[ORDER[i]], this.pos[ORDER[i + 1]], STOPS[i].curve);
      c.color = STOPS[i].color;
      this.trail.push(c);
      const id = ORDER[i + 1];
      if (!this.shown.has(id)) { this.shown.add(id); this.addLabel(id); }
    }
    const at = this.pos[ORDER[idx]];
    this.plane.x = this.cam.x = at.x;
    this.plane.y = this.cam.y = at.y;
  }

  destroy() {
    this.off();
    this.ro.disconnect();
    if (this.eng) this.eng.stop();
  }
}

// ---------- cutscene: Santa boards the plane (badly) ----------
async function boarding(parent, isDead) {
  const check = () => { if (isDead()) throw new Abort(); };
  const ov = h('div', 'boarding', parent);
  const stage = h('div', 'boarding-stage', ov);
  sky(stage, { aurora: true, shooting: 0 });
  const ground = h('div', 'boarding-ground', stage);
  {
    // Copenhagen Airport behind the apron
    const aw = ov.clientWidth || 390, ah = Math.max(150, (ov.clientHeight || 500) - 150), K = 3;
    const ap = airport(Math.ceil(aw / K), Math.min(150, Math.floor(ah / K)));
    ap.cv.className = 'px airport';
    ap.cv.style.width = `${ap.cv.width * K}px`;
    ap.cv.style.height = `${ap.cv.height * K}px`;
    stage.insertBefore(ap.cv, ground);
    const bc = h('i', 'airport-beacon', stage);
    bc.style.left = `${ap.beacon.x * K - 3}px`;
    bc.style.bottom = `${150 + (ap.cv.height - ap.beacon.y) * K}px`;
  }
  const lights = h('div', 'runway', ground);
  for (let i = 0; i < 9; i++) h('i', '', lights).style.animationDelay = `${i * 0.12}s`;
  const W = ov.clientWidth || 390, H = ov.clientHeight || 500;
  const groundTop = H - 150;
  const S = W < 380 ? 4 : 5; // plane pixel scale
  const TOP = 5 * S; // headroom for the passengers
  const px0 = 6; // the plane waits on the left, nose to the right: the whole apron is runway
  const PW = PLANE_W * S;
  const planeTop = groundTop - 22 * S;
  const planeBox = h('div', 'boarding-plane', stage);
  planeBox.style.left = `${px0}px`;
  planeBox.style.top = `${planeTop - TOP}px`;
  const planeCv = canvas(PLANE_W * S, 24 * S + TOP);
  planeCv.className = 'px';
  const pg = planeCv.getContext('2d');
  const ride = { mood: 'normal', frame: 0, empty: true, crew: { sophie: false, chris: false }, crewMood: 'smile', t: 1, grid: 41 };
  const drawPlane = (o = {}) => {
    Object.assign(ride, o);
    pg.clearRect(0, 0, planeCv.width, planeCv.height);
    pg.imageSmoothingEnabled = false;
    drawCrewPlane(pg, 0, TOP, S, ride);
  };
  drawPlane();
  const jolt = () => { planeBox.classList.remove('jolt'); void planeBox.offsetWidth; planeBox.classList.add('jolt'); };
  const seat = px0 + (14.5 + SEATS) * S; // Santa's cockpit
  const legs = px2(legsUp(0), legsUp(1), 1.5, 'flip-fast boarding-legs');
  legs.style.left = `${seat - (35 * 3) / 2}px`;
  legs.style.top = `${planeTop + 11 * S - 13 * 3 + 5}px`;
  legs.hidden = true;
  stage.appendChild(legs);
  planeBox.appendChild(planeCv);

  const santa = new SantaView({ scale: 3, pose: 'walk', mood: 'happy', fps: 8 });
  const sw = 35 * 3, sh = 45 * 3;
  santa.el.classList.add('boarding-santa');
  stage.appendChild(santa.el);
  // everyone comes from the right and faces left, towards the plane
  const move = (v, x, y, rot = 0, sc = 1, left = true) => { v.el.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${left ? -sc : sc}, ${sc})`; };
  const sy = groundTop - sh + 6;
  move(santa, W + 10, sy);

  // Chris and Sophie wait off screen
  const crew = ['sophie', 'chris'].map((who) => {
    const v = new AvatarView(who, { grid: 40, scale: 2, pose: 'walk', mood: 'happy', fps: 9 });
    v.el.classList.add('boarding-crew');
    stage.appendChild(v.el);
    move(v, W + 10, groundTop - v.height + 8);
    return v;
  });
  const [sophie, chris] = crew;
  const ay = groundTop - sophie.height + 8;
  const home = { chris: Math.min(W - chris.width - 70, px0 + PW + 8) };
  home.sophie = Math.min(W - sophie.width - 2, home.chris + 64);

  /** One of them hops into their seat. */
  const hopIn = async (v, who) => {
    audio.sfx('boing', { pitch: who === 'chris' ? 1 : 1.35 });
    v.set('jump', 'happy');
    const x0 = home[who], x1 = px0 + SEAT[who] * S - v.width / 2, y1 = planeTop - v.height * 0.4;
    await tween(520, (k) => { move(v, x0 + (x1 - x0) * k, ay + (y1 - ay) * k - Math.sin(k * Math.PI) * 90, who === 'sophie' ? -k * 360 : 0); }, (t) => t);
    check();
    v.el.hidden = true;
    drawPlane({ crew: { ...ride.crew, [who]: true }, crewMood: 'happy' });
    audio.sfx('pop');
    audio.sfx('squeak');
    jolt();
  };

  let prop = 0, steps = 0, squeaks = 0, eng = null;
  try {
    await wait(300); check();
    // 1. Santa strolls in
    steps = setInterval(() => audio.sfx('step'), 260);
    const x1 = Math.min(W - sw - 4, px0 + PW + 40);
    await tween(1200, (k) => move(santa, W + 10 + (x1 - W - 10) * k, sy), ease.out);
    clearInterval(steps); check();
    // 2. notices the plane
    santa.set('stand', 'surprised');
    audio.sfx('robot');
    await wait(550); check();
    // 3. run up and jump
    santa.set('walk', 'happy');
    santa.fps = 14;
    const x2 = Math.min(x1 - 20, px0 + PW - 20);
    await tween(380, (k) => move(santa, x1 + (x2 - x1) * k, sy), (t) => t); check();
    audio.sfx('boing', { pitch: 1.1 });
    santa.set('celebrate', 'happy');
    const tx = seat - sw / 2, ty = planeTop - sh * 0.35;
    await tween(800, (k) => move(santa, x2 + (tx - x2) * k, sy + (ty - sy) * k - Math.sin(k * Math.PI) * 150, -k * 540, 1 - 0.25 * k), (t) => t); check();
    // 4. head first into the cockpit, while Chris and Sophie run in and stare
    santa.el.hidden = true;
    legs.hidden = false;
    audio.sfx('stomp');
    audio.sfx('poof');
    fx.shake(8, 0.3);
    jolt();
    squeaks = setInterval(() => audio.sfx('squeak'), 170);
    steps = setInterval(() => audio.sfx('step'), 130);
    await tween(850, (k) => {
      move(chris, W + 10 + (home.chris - W - 10) * k, ay);
      move(sophie, W + 70 + (home.sophie - W - 70) * k, ay);
    }, ease.out); check();
    clearInterval(steps);
    crew.forEach((v) => v.set('stand', 'wow'));
    await wait(450); check();
    await crashZoom(ov, stage, { x: (home.chris + home.sophie + sophie.width) / 2, y: ay + 30 }, { who: 'crew', mood: 'wow', hold: 800 }); check();
    clearInterval(squeaks);
    // 5. pops up the right way round
    legs.hidden = true;
    drawPlane({ mood: 'happy', empty: false });
    audio.sfx('pop');
    audio.sfx('sparkle');
    jolt();
    crew.forEach((v) => v.set('jump', 'happy'));
    await wait(700); check();
    // 6. the two of them hop in behind him
    await hopIn(sophie, 'sophie');
    await wait(160); check();
    await hopIn(chris, 'chris');
    await wait(500); check();
    // 7. the engine coughs
    for (let i = 0; i < 3; i++) {
      const bang = i === 2;
      const puff = h('i', `cough-puff${bang ? ' big' : ''}`, stage);
      puff.style.left = `${px0 + 12 * S}px`;
      puff.style.top = `${planeTop + 17 * S}px`;
      setTimeout(() => puff.remove(), 1200);
      audio.sfx('cough');
      if (bang) { audio.sfx('boom'); fx.shake(10, 0.3); }
      jolt();
      drawPlane({ mood: bang ? 'mad' : 'normal', frame: i % 2, crewMood: bang ? 'wow' : 'smile' });
      await wait(bang ? 700 : 450); check();
    }
    // 8. take off
    let f = 0;
    prop = setInterval(() => drawPlane({ mood: 'happy', crewMood: 'happy', frame: f++ % 2, t: f * 0.05, bob: 3 }), 50);
    eng = audio.engine();
    audio.sfx('takeoff');
    await tween(2300, (k) => { // a long run along the apron, then up and away to the right
      const up = Math.max(0, (k - 0.5) / 0.5);
      planeBox.style.left = `${px0 + (W + PW * 0.2) * k * k}px`;
      planeBox.style.transform = `translateY(${-(H * 0.5) * up * up}px) rotate(${-13 * up}deg)`;
      eng.set(k);
    }, (t) => t);
    audio.sfx('whee');
    check();
    ov.classList.add('out');
    await wait(450);
  } finally {
    [prop, steps, squeaks].forEach(clearInterval);
    if (eng) eng.stop();
    santa.destroy();
    crew.forEach((v) => v.destroy());
    ov.remove();
  }
}

export const flight = (root, app) => {
  let scene = null;
  let dialog = null;
  let dead = false;
  const check = () => { if (dead) throw new Abort(); };
  // she answers from her seat in the plane
  const herAnswer = () => sophieAnswers(scene.wrap, () => scene.sophieHead, (a) => {
    scene.sophieMood = a === 'yes' ? 'happy' : 'wow';
    punchIn(scene.box, scene.sophieHead, 1.3, 620);
    setTimeout(() => { scene.sophieMood = null; }, 1100);
  });

  async function run() {
    const start = state.flight.idx || 0;
    scene.restore(start);
    if (start > 0) { await wait(500); check(); }
    if (start === 0) {
      // Santa boards the plane at home (badly), then off we go
      await boarding(scene.wrap, () => dead); check();
    }
    for (let i = start; i < STOPS.length; i++) {
      const stop = STOPS[i];
      dialog.hide();
      if (i === STOPS.length - 1) audio.finalLap(true);
      await scene.fly(ORDER[i], ORDER[i + 1], i); check();
      await wait(700); check();
      if (stop.city != null) {
        const city = (C.cities || [])[stop.city] || {};
        const n = stop.city + 1;
        const ans = await dialog.ask(`CITY_${n}_ASK`, city.askLine, 'normal', herAnswer()); check();
        if (ans === 'yes') {
          scene.plane.mood = 'mad';
          scene.plane.shake = true;
          audio.sfx('mad');
          audio.sfx('steam');
          dialog.hide();
          await crashZoom(root, scene.box, scene.santaFace); check();
          await dialog.say(`CITY_${n}_MAD`, city.madLine, 'mad'); check();
          dialog.hide();
          await runQuiz(root, { onCalm: () => { scene.plane.mood = 'happy'; scene.plane.shake = false; }, isDead: () => dead });
          check();
          scene.plane.mood = 'normal';
          scene.plane.shake = false;
        } else {
          await dialog.say(`CITY_${n}_NO`, city.noLine, 'normal'); check();
        }
        state.flight.idx = i + 1;
        save();
        dialog.hide();
        await wait(250); check();
      } else {
        // Madrid: ask until yes
        for (;;) {
          const ans = await dialog.ask('MADRID_ASK', undefined, 'happy', herAnswer()); check();
          if (ans === 'yes') { sticker(['ok', 'pingu'], { delay: 200, force: true }); break; }
          await dialog.say('MADRID_NO', undefined, 'surprised'); check();
        }
        dialog.hide();
        await scene.arrive(); check();
        state.flight.idx = STOPS.length;
        state.flight.done = true;
        save();
        // white-out on the impact, straight into the reveal: the music cuts and Madrid drops on the same frame
        audio.cutAll();
        flash(document.getElementById('world'), '#ffffff', 700);
        app.goTo(14, 0, 1, { cut: true });
        return;
      }
    }
  }

  return {
    steps: () => 1,
    locked: () => !state.flight.done,
    enter() {
      root.classList.add('s-flight');
      const col = h('div', 'game-col', root);
      scene = new MapScene(col);
      dialog = new Dialog(col);
      scene.dialogEl = dialog.el;
      if (state.flight.done) {
        scene.restore(STOPS.length);
        scene.plane.mood = 'happy';
        scene.cam = { x: scene.pos.mad.x, y: scene.pos.mad.y, z: ZOOM };
        scene.showScene('mad');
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
