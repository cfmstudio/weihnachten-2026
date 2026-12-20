// Story screens (tap to advance, skippable): 1–9, 12, 14, 18.

import { C, fill, lineKeys, typeText, graphemes, val, placeholder } from '../content.js';
import { audio } from '../audio.js';
import { fx } from '../fx.js';
import { h, button, bubble } from '../ui.js';
import { SantaView, soloJet } from '../santa.js';
import { AvatarView } from '../avatars.js';
import {
  canvas, speaker, bulb, question, tree, present, heart, star, suitcase, palm,
  vinyl, bigSun, bus, gull, churros, abanico, alcala,
} from '../sprites.js';
import { onFrame } from '../loop.js';
import { sky, smoke, rings, shock, floaters, sparkles, orbit, revealText, px, px2, onCleanup, captionBox } from '../scenery.js';

/** Generic "one line per tap" screen. impl: build(ctx), step(ctx, i, key, dir, first) → typer|null, leave(ctx) */
export function lineScreen(prefix, impl) {
  return (root, app) => {
    const keys = lineKeys(prefix);
    const ctx = { root, app, keys, timers: [] };
    let typer = null;
    const s = {
      steps: () => Math.max(1, keys.length),
      enter(step, dir) {
        impl.build(ctx, step, dir);
        s.show(step, dir, true);
      },
      show(step, dir, first = false) {
        if (typer && typer.finish) typer.finish();
        typer = impl.step(ctx, step, keys[step], dir, first) || null;
      },
      leave() {
        if (typer && typer.finish) typer.finish();
        ctx.timers.forEach(clearTimeout);
        impl.leave && impl.leave(ctx);
      },
      busy: () => Boolean(typer && typer.isDone && !typer.isDone()),
      finish: () => typer && typer.finish && typer.finish(),
    };
    return s;
  };
}

function santaScale(root, frac = 0.5) {
  const w = root.clientWidth || 390;
  const hgt = root.clientHeight || 700;
  return Math.max(3, Math.floor(Math.min((w * frac) / 35, (hgt * 0.34) / 45)));
}

/** Pick a font size so text fits the box. */
function fitSize(el, maxW, maxH, start = 160) {
  let lo = 8, hi = start;
  for (let k = 0; k < 10; k++) {
    const mid = (lo + hi) / 2;
    el.style.fontSize = `${mid}px`;
    const fits = el.scrollWidth <= maxW + 1 && el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= maxH;
    if (fits) lo = mid; else hi = mid;
  }
  el.style.fontSize = `${lo}px`;
  return lo;
}

/** Render text as wobbling letters grouped by word. */
function letters(el, key) {
  el.textContent = '';
  const s = val(key);
  if (s == null) { el.appendChild(placeholder(key)); return; }
  let i = 0;
  s.split(/(\s+)/).forEach((word) => {
    if (/^\s+$/.test(word)) {
      if (word.includes('\n')) el.appendChild(document.createElement('br'));
      else el.appendChild(document.createTextNode(' '));
      return;
    }
    const w = h('span', 'word', el);
    graphemes(word).forEach((ch) => {
      const l = h('span', 'letter', w);
      l.textContent = ch;
      l.dataset.ch = ch;
      l.style.setProperty('--i', i++);
    });
  });
}

function center(root) {
  const r = root.getBoundingClientRect();
  return { w: r.width, h: r.height };
}

/** Chris and Sophie next to Santa; each in their own positioned box (.crew-chris / .crew-sophie). */
export function addCrew(root, cls, opts) {
  ['chris', 'sophie'].forEach((who) => {
    const box = h('div', `crew crew-${who} ${cls}`, root);
    const v = new AvatarView(who, opts);
    box.appendChild(v.el);
    onCleanup(root, () => v.destroy());
  });
}

function snowGround(root, cls = '') {
  const g = h('div', `ground ${cls}`, root);
  sparkles(g, 10, 'ground-sparkles');
  return g;
}

/** Tree with blinking fairy lights. */
function lightTree(parent, scale, cls = '') {
  const t = h('div', `light-tree ${cls}`, parent);
  t.appendChild(px(tree(), scale));
  const spots = [[5, 4], [4, 7], [7, 8], [3, 10], [6, 11], [8, 12], [2, 13], [5, 14], [9, 14]];
  spots.forEach(([x, y], i) => {
    const l = h('i', `bulb-light c${i % 4}`, t);
    l.style.left = `${(x + 1) * scale}px`;
    l.style.top = `${(y + 1) * scale}px`;
    l.style.width = l.style.height = `${scale}px`;
    l.style.animationDelay = `${-(i * 0.37) % 1.2}s`;
  });
  return t;
}

// ---------- 1 Sound on ----------
export const soundOn = (root, app) => ({
  steps: () => 1,
  enter() {
    root.classList.add('s-sound');
    sky(root, { aurora: true, shooting: 8 });
    const ground = snowGround(root);
    lightTree(ground, 6, 'tree-left');
    lightTree(ground, 5, 'tree-right');
    const gifts = h('div', 'ground-gifts', ground);
    gifts.appendChild(px(present('R'), 4, 'bob'));
    gifts.appendChild(px(present('G'), 3, 'bob d2'));
    const box = h('div', 'sound-box', root);
    const icon = h('div', 'sound-icon', box);
    rings(icon, 'speaker-rings');
    icon.appendChild(px(speaker(true), 7, 'speaker'));
    const t = h('div', 'line caption sound-text', box);
    fill(t, 'SOUND_ON');
    const b = button('BTN_START', { parent: box, color: 'red', sfx: null, onClick: () => app.start() });
    b.classList.add('btn-big', 'pulse');
    fx.setSnow(0.5);
  },
  show() {},
  leave() {},
});

// ---------- epic title letters, drawn on canvas so they look the same in every browser ----------
const EPIC_F = 128; // Press Start 2P sits on an 8px grid: 16 canvas px per font pixel
const glyphCache = new Map();
function glyphCanvas(ch) {
  if (glyphCache.has(ch)) return glyphCache.get(ch);
  const F = EPIC_F, U = F / 8, pad = U, depth = U * 2;
  const c = canvas(F + pad * 2 + depth, F + pad * 2 + depth);
  const g = c.getContext('2d');
  g.font = `${F}px "Press Start 2P", monospace`;
  g.textBaseline = 'top';
  const x = pad, y = pad;
  // 3D extrusion in deep reds (no black)
  for (let d = depth; d > 0; d -= U / 2) {
    g.fillStyle = d > depth * 0.55 ? '#6e0f22' : '#a3182f';
    g.fillText(ch, x + d * 0.55, y + d);
  }
  // outline
  g.lineJoin = 'miter';
  g.miterLimit = 2;
  g.lineWidth = U * 0.75;
  g.strokeStyle = '#a3182f';
  g.strokeText(ch, x, y);
  // shiny gold face
  const gr = g.createLinearGradient(0, y, 0, y + F * 0.9);
  gr.addColorStop(0, '#fffbe6');
  gr.addColorStop(0.28, '#ffe27a');
  gr.addColorStop(0.55, '#f6c13b');
  gr.addColorStop(0.8, '#ff9a3d');
  gr.addColorStop(1, '#ff6b5a');
  g.fillStyle = gr;
  g.fillText(ch, x, y);
  // white highlight on the top pixel row of the face
  g.save();
  g.beginPath();
  g.rect(0, y, c.width, U);
  g.clip();
  g.globalAlpha = 0.65;
  g.fillStyle = '#ffffff';
  g.fillText(ch, x, y);
  g.restore();
  const out = { c, F, pad, depth };
  glyphCache.set(ch, out);
  return out;
}

/** Big stretched canvas letters filling the screen width. Returns the letter count. */
function epicLetters(el, key, rootW, rootH) {
  el.textContent = '';
  const s = (val(key) || `[${key}]`).replace(/\s+/g, ' ').trim();
  const chars = graphemes(s);
  const n = Math.max(1, chars.length);
  const cellW = Math.min((rootW * 1.02) / n, rootH * 0.2);
  const cellH = Math.min(cellW * 2.25, rootH * 0.4);
  chars.forEach((ch, i) => {
    const w = h('span', 'eletter', el);
    w.style.setProperty('--i', i);
    if (ch === ' ') { w.style.width = `${cellW * 0.5}px`; return; }
    const { c, F, pad, depth } = glyphCanvas(ch);
    const img = document.createElement('canvas');
    img.width = c.width; img.height = c.height;
    img.getContext('2d').drawImage(c, 0, 0);
    const sx = cellW / F, sy = cellH / F;
    img.style.width = `${c.width * sx}px`;
    img.style.height = `${c.height * sy}px`;
    w.appendChild(img);
    w.style.marginRight = `${-(pad * 2 + depth) * sx - cellW * 0.03}px`;
    w.style.marginLeft = `${i === 0 ? 0 : 0}px`;
  });
  return chars.length;
}

// ---------- 2 Hey Sophie ----------
export const hey = lineScreen('HEY', {
  build(ctx) {
    ctx.root.classList.add('s-hey');
    sky(ctx.root, { shooting: 4 });
    ctx.rays = h('div', 'hey-rays', ctx.root);
    ctx.halo = h('div', 'hey-halo', ctx.root);
    ctx.box = h('div', 'hey-box', ctx.root);
    ctx.text = h('div', 'hey-text', ctx.box);
    ctx.orbit = orbit(ctx.root, [heart('R'), star(), heart('Q'), star()], Math.min(170, ctx.root.clientWidth * 0.42), 4, 7);
    ctx.orbit.classList.add('hey-orbit');
    const W = ctx.root.clientWidth * 0.9;
    const H = (ctx.root.clientHeight - 80) * 0.7;
    const probe = h('div', 'hey-text probe', ctx.root);
    const last = ctx.keys.length - 1;
    ctx.sizes = ctx.keys.map((k, i) => {
      letters(probe, k);
      if (i === last && last > 0) return 0; // drawn by epicLetters
      return Math.min(fitSize(probe, W, H, 220), 22 * Math.pow(1.7, i));
    });
    probe.remove();
    fx.setSnow(0.3);
  },
  step(ctx, i, key, dir) {
    const n = Math.max(1, ctx.keys.length);
    const k = (i + 1) / n;
    const epic = i === ctx.keys.length - 1 && ctx.keys.length > 1;
    ctx.timers.forEach(clearTimeout);
    ctx.timers.length = 0;
    ctx.root.dataset.level = String(Math.min(3, Math.round(k * 3)));
    ctx.root.classList.toggle('is-epic', epic);
    ctx.orbit.classList.toggle('show', i >= 1);
    if (!key) return null;
    ctx.text.classList.toggle('epic', epic);
    ctx.text.classList.toggle('settled', epic && dir < 0);
    const { w, h: hh } = center(ctx.root);
    let count = 0;
    if (epic) {
      count = epicLetters(ctx.text, key, w, hh);
      ctx.text.style.fontSize = '';
    } else {
      letters(ctx.text, key);
      ctx.text.style.fontSize = `${ctx.sizes[i]}px`;
      ctx.text.style.setProperty('--wob', `${4 + i * 4}deg`);
    }
    if (!epic) {
      ctx.box.classList.remove('pop'); void ctx.box.offsetWidth; ctx.box.classList.add('pop');
      audio.sfx('boing', { pitch: 0.8 + i * 0.3 });
      fx.shake(3 + 12 * k, 0.25 + 0.3 * k);
      shock(ctx.root, w / 2, hh / 2, i % 2 ? 'var(--red3)' : 'var(--gold3)');
      if (dir >= 0) fx.burst({ n: Math.round(8 + 30 * k), kinds: ['confetti', 'star'], speed: 250 + 300 * k });
      return null;
    }
    ctx.box.classList.remove('pop');
    if (dir < 0) return null;
    // letters slam down one by one, then everything goes off
    audio.sfx('whoosh');
    for (let j = 0; j < count; j++) {
      ctx.timers.push(setTimeout(() => {
        audio.sfx('stomp');
        audio.sfx('boing', { pitch: 0.7 + j * 0.12 });
        fx.shake(7 + j, 0.16);
      }, 300 + j * 110));
    }
    ctx.timers.push(setTimeout(() => {
      audio.sfx('boom');
      audio.sfx('sparkle');
      fx.shake(26, 0.8);
      ctx.root.classList.remove('flash-go'); void ctx.root.offsetWidth; ctx.root.classList.add('flash-go');
      shock(ctx.root, w / 2, hh / 2, 'var(--gold3)');
      setTimeout(() => shock(ctx.root, w / 2, hh / 2, 'var(--red3)'), 140);
      fx.burst({ x: 20, y: hh - 20, n: 70, kinds: ['confetti', 'confetti', 'heart', 'star'], speed: 1000, up: 1.1, gravity: 900, life: 2.6 });
      fx.burst({ x: w - 20, y: hh - 20, n: 70, kinds: ['confetti', 'confetti', 'heart', 'star'], speed: 1000, up: 1.1, gravity: 900, life: 2.6 });
      fx.burst({ x: w / 2, y: hh / 2, n: 40, kinds: ['star', 'spark', 'pinkheart'], speed: 700, up: 0.2, gravity: 500, life: 1.8, size: 1.3 });
    }, 300 + count * 110 + 120));
    return null;
  },
});

// ---------- 3 Merry Christmas (tiny) ----------
export const xmasSmall = (root) => ({
  steps: () => 1,
  enter() {
    root.classList.add('s-small');
    sky(root, { stars: 0.35, shooting: 0 });
    const t = h('div', 'tiny-text', root);
    fill(t, 'XMAS_SMALL');
    h('i', 'lonely-flake', root);
  },
  show() {},
  leave() {},
});

// ---------- 4 Not enough ----------
export const notEnough = (root) => ({
  steps: () => 1,
  enter() {
    root.classList.add('s-notenough');
    const rec = h('div', 'record', root);
    rec.appendChild(px(vinyl(), 6));
    h('div', 'tonearm', rec);
    h('div', 'glitch-bars', root);
    const t = h('div', 'ne-text', root);
    fill(t, 'NOT_ENOUGH');
    t.dataset.text = t.textContent;
    audio.sfx('scratch');
    // jolt on every push of the record, then a thud when it stops
    [0, 90, 170, 240, 310, 370].forEach((ms, k) => setTimeout(() => fx.shake(k % 2 ? 9 : 6, 0.08), ms));
    setTimeout(() => { fx.shake(12, 0.35); root.classList.add('stopped'); }, 1250);
  },
  show() {},
  leave() {},
});

// ---------- 5 Over the top ----------
export const ott = lineScreen('OTT', {
  build(ctx) {
    ctx.root.classList.add('s-ott');
    h('div', 'sunburst', ctx.root);
    h('div', 'disco', ctx.root);
    const big = h('div', 'ott-star', ctx.root);
    big.appendChild(px(star(), 18));
    ctx.flash = h('div', 'flash', ctx.root);
    ctx.text = h('div', 'ott-text', ctx.root);
    audio.sfx('burst');
    fx.shake(22, 0.9);
    const w = ctx.root.clientWidth, hh = ctx.root.clientHeight;
    fx.burst({ x: w / 2, y: hh / 2, n: 90, kinds: ['confetti', 'confetti', 'heart', 'pinkheart', 'tree', 'star', 'emoji', 'present'], speed: 900, up: 0.3, gravity: 700, life: 3.2, size: 1.3 });
    ctx.em1 = fx.emit({ rate: 24, kinds: ['confetti'], from: 'top', gravity: 160, life: 6 });
  },
  step(ctx, i, key, dir, first) {
    ctx.timers.forEach(clearTimeout);
    ctx.timers.length = 0;
    if (!first) { audio.sfx('boing', { pitch: 1.2 }); fx.shake(14, 0.5); }
    if (!key) return null;
    const t = ctx.text;
    t.classList.remove('done');
    fill(t, key);
    fitSize(t, Infinity, ctx.root.clientHeight * 0.5, 64);
    letters(t, key);
    const ls = [...t.querySelectorAll('.letter')];
    const gap = Math.max(60, Math.min(170, 2400 / Math.max(1, ls.length)));
    const t0 = first ? 900 : 250;
    const from = ['-120vw, -30vh', '120vw, 20vh', '0, -90vh', '0, 90vh'];
    ls.forEach((l, n) => {
      l.style.setProperty('--from', from[n % 4]);
      l.style.animationDelay = `${t0 + n * gap}ms`;
      ctx.timers.push(setTimeout(() => {
        audio.sfx('stomp');
        audio.sfx('boing', { pitch: 0.7 + n * 0.06 });
        fx.shake(6 + n * 0.5, 0.14);
        const a = l.getBoundingClientRect(), w = ctx.root.getBoundingClientRect();
        fx.burst({ x: a.left - w.left + a.width / 2, y: a.top - w.top + a.height / 2, n: 8, kinds: ['spark'], speed: 320, life: 0.6 });
      }, t0 + n * gap + 330));
    });
    ctx.timers.push(setTimeout(() => {
      t.classList.add('done');
      ctx.flash.classList.remove('go'); void ctx.flash.offsetWidth; ctx.flash.classList.add('go');
      audio.sfx('boom');
      audio.sfx('sparkle');
      fx.shake(26, 0.8);
      const w = ctx.root.clientWidth, hh = ctx.root.clientHeight;
      shock(ctx.root, w / 2, hh / 2, 'var(--gold3)');
      [20, w - 20].forEach((x) => fx.burst({ x, y: hh - 20, n: 60, kinds: ['confetti', 'heart', 'star', 'emoji', 'tree'], speed: 1000, up: 1.1, gravity: 900, life: 2.8 }));
      ctx.em2 = fx.emit({ rate: 3, kinds: ['emoji', 'heart', 'tree', 'pinkheart'], from: 'bottom', gravity: 500, life: 4, speed: 330, size: 1.1 });
      ctx.em3 = fx.emit({ rate: 2, kinds: ['emoji', 'present'], from: 'sides', gravity: 600, life: 4, speed: 260, size: 1.2 });
    }, t0 + ls.length * gap + 480));
    return null;
  },
  leave(ctx) { [ctx.em1, ctx.em2, ctx.em3].forEach((e) => e && e.stop()); },
});

// ---------- 6 Apart ----------
export const apart = lineScreen('APART', {
  build(ctx) {
    const { root } = ctx;
    root.classList.add('s-apart');
    sky(root, { aurora: true, moon: true, shooting: 5 });
    const scene = h('div', 'apart-scene', root);
    const L = h('div', 'apart-house left', scene);
    const R = h('div', 'apart-house right', scene);
    smoke(L, '70%', '-34px');
    smoke(R, '22%', '-34px');
    h('i', 'chimney', L); h('i', 'chimney', R);
    // a little heart travelling between the two houses along a dotted arc
    const arc = h('div', 'apart-arc', root);
    const hrt = px(heart('Q'), 4, 'arc-heart');
    root.appendChild(hrt);
    const dots = [];
    for (let i = 0; i < 24; i++) dots.push(h('i', 'arc-dot', arc));
    let t = 0;
    const off = onFrame((dt) => {
      t += dt;
      const r = root.getBoundingClientRect();
      const x0 = r.width * 0.17, x1 = r.width * 0.83, y0 = r.height - 150, top = r.height * 0.6;
      const at = (k) => ({ x: x0 + (x1 - x0) * k, y: (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * (top - 80) + k * k * y0 });
      dots.forEach((d, i) => { const p = at((i + 0.5) / dots.length); d.style.transform = `translate(${p.x}px, ${p.y}px)`; });
      const k = (Math.sin(t * 0.6) + 1) / 2;
      const p = at(k);
      hrt.style.transform = `translate(${p.x - 18}px, ${p.y - 16 + Math.sin(t * 5) * 3}px)`;
    });
    onCleanup(root, off);
    ctx.text = h('div', 'line caption apart-text', root);
    fx.setSnow(0.35);
  },
  step(ctx, i, key, dir, first) {
    ctx.root.classList.toggle('warm', i > 0); // second line: sad turns into cosy
    if (!key) return null;
    return captionBox(ctx.text, key, {
      first,
      onChar: () => audio.sfx('blip', { pitch: i ? 1.2 : 0.7 }),
      onSwap: () => {
        audio.sfx(dir > 0 ? 'chime' : 'whoosh');
        if (dir > 0) fx.burst({ y: ctx.root.clientHeight * 0.42, n: 34, kinds: ['heart', 'pinkheart', 'star', 'flake'], speed: 420, up: 0.3, gravity: 200, life: 2.2 });
      },
    });
  },
});

// ---------- 7 AI to the rescue ----------
export const ai = lineScreen('AI', {
  build(ctx) {
    const { root } = ctx;
    root.classList.add('s-ai');
    sky(root, { shooting: 3 });
    const circuits = h('div', 'circuits', root);
    for (let i = 0; i < 9; i++) {
      const c = h('i', i % 2 ? 'v' : 'hz', circuits);
      c.style.left = `${(i * 37) % 100}%`;
      c.style.top = `${(i * 53) % 100}%`;
      c.style.animationDelay = `${-i * 0.45}s`;
    }
    const mon = h('div', 'monitor', root);
    const scr = h('div', 'monitor-screen', mon);
    // falling code rain behind the text
    const rain = canvas(120, 120);
    rain.className = 'px code-rain';
    scr.appendChild(rain);
    const g = rain.getContext('2d');
    const cols = Array.from({ length: 30 }, () => Math.random() * 120);
    let acc = 0;
    const off = onFrame((dt) => {
      acc += dt;
      if (acc < 0.06) return;
      acc = 0;
      g.fillStyle = 'rgba(7,22,13,0.25)';
      g.fillRect(0, 0, 120, 120);
      cols.forEach((y, i) => {
        g.fillStyle = Math.random() < 0.1 ? '#d6ffe0' : '#2fbf63';
        const bit = Math.random() < 0.5 ? 1 : 2;
        g.fillRect(i * 4, Math.floor(y), 2, bit * 2);
        cols[i] = y > 120 + Math.random() * 60 ? 0 : y + 3;
      });
    });
    onCleanup(root, off);
    ctx.text = h('div', 'term-text', scr);
    h('span', 'cursor', scr);
    const base = h('div', 'monitor-base', mon);
    h('i', 'led', base); h('i', 'led g', base); h('i', 'led y', base);
    sparkles(root, 10, 'ai-sparkles');
    audio.sfx('robot');
  },
  step(ctx, i, key) {
    if (!key) return null;
    return typeText(ctx.text, key, undefined, { speed: 32, reserve: false, onChar: () => audio.sfx('blip', { pitch: 1.4 }) });
  },
});

// ---------- Santa + speech bubble helper ----------
function santaBubbleScreen(prefix, { cls, skyOpts, ground = true, setup, onStep }) {
  return lineScreen(prefix, {
    build(ctx, step, dir) {
      ctx.root.classList.add('s-santa', cls);
      if (skyOpts !== false) sky(ctx.root, skyOpts || { aurora: true, shooting: 5 });
      ctx.top = h('div', 'santa-top', ctx.root);
      ctx.bub = bubble(ctx.top);
      ctx.stageEl = h('div', 'santa-stage', ctx.root);
      ctx.santa = new SantaView({ scale: santaScale(ctx.root) });
      ctx.santa.el.classList.add('idle');
      ctx.stageEl.appendChild(ctx.santa.el);
      if (ground) snowGround(ctx.root);
      setup && setup(ctx, step, dir);
    },
    step(ctx, i, key, dir, first) {
      onStep && onStep(ctx, i, dir, first);
      if (!key) { ctx.bub.el.hidden = true; return null; }
      ctx.bub.el.hidden = false;
      ctx.bub.el.classList.remove('pop'); void ctx.bub.el.offsetWidth; ctx.bub.el.classList.add('pop');
      const delay = first && ctx.entranceDelay ? ctx.entranceDelay : 0;
      if (delay) {
        ctx.bub.el.style.visibility = 'hidden';
        let typer = null;
        const ctl = {
          done: false,
          isDone: () => ctl.done && (!typer || typer.isDone()),
          finish: () => { ctl.done = true; clearTimeout(ctl.t); ctx.bub.el.style.visibility = ''; if (!typer) typer = typeText(ctx.bub.text, key); typer.finish(); },
        };
        ctl.t = setTimeout(() => {
          ctl.done = true;
          ctx.bub.el.style.visibility = '';
          typer = typeText(ctx.bub.text, key, undefined, { onChar: () => audio.sfx('blip') });
        }, delay);
        ctx.timers.push(ctl.t);
        return ctl;
      }
      return typeText(ctx.bub.text, key, undefined, { onChar: () => audio.sfx('blip') });
    },
    leave(ctx) { ctx.santa.destroy(); },
  });
}

// ---------- 8 Santa appears ----------
export const santaIntro = santaBubbleScreen('SANTA_INTRO', {
  cls: 's-intro',
  setup(ctx, step, dir) {
    fx.setSnow(0.3);
    const halo = orbit(ctx.stageEl, [heart('Q'), star(), heart('R')], 120, 3, 8);
    halo.classList.add('santa-halo');
    if (step === 0 && dir >= 0) {
      ctx.entranceDelay = 2100;
      h('div', 'beam', ctx.stageEl);
      rings(ctx.stageEl, 'teleport-rings', 3);
      ctx.santa.el.classList.add('materialize');
      halo.classList.add('late');
      audio.sfx('beam');
      audio.sfx('whoosh');
      ctx.timers.push(setTimeout(() => audio.sfx('powerup'), 250));
      ctx.timers.push(setTimeout(() => {
        audio.sfx('land');
        audio.sfx('chime');
        fx.shake(8, 0.3);
        fx.burst({ y: ctx.root.clientHeight * 0.72, n: 50, kinds: ['spark', 'star', 'flake'], speed: 380 });
      }, 1100));
      ctx.timers.push(setTimeout(() => audio.sfx('hohoho'), 1450));
      ctx.timers.push(setTimeout(() => audio.sfx('robot'), 2550));
    }
  },
  onStep(ctx, i, dir, first) {
    ctx.santa.set(i === 0 ? 'wave' : 'stand', i === 0 ? 'happy' : 'normal');
    if (!first) audio.sfx('robot');
  },
});

// ---------- 9 Game intro ----------
export const gameIntro = santaBubbleScreen('GAME_INTRO', {
  cls: 's-gameintro',
  setup(ctx) {
    fx.setSnow(0.25);
    const qs = h('div', 'qmarks', ctx.stageEl);
    [0, 1, 2].forEach((k) => qs.appendChild(px(question(), 4, `q q${k}`)));
    const side = h('div', 'side-gifts', ctx.root);
    [['R', 5], ['G', 4], ['R', 3]].forEach(([c, s], i) => side.appendChild(px(present(c), s, `bob d${i}`)));
  },
  onStep(ctx, i) {
    ctx.santa.set(i % 2 === 0 ? 'think' : 'stand', i % 2 === 0 ? 'think' : 'surprised');
    audio.sfx('robot');
  },
});

// ---------- 12 Trip idea ----------
export const tripIdea = santaBubbleScreen('TRIP_IDEA', {
  cls: 's-trip',
  skyOpts: { aurora: true, shooting: 4 },
  setup(ctx) {
    fx.setSnow(0.15);
    const b = h('div', 'idea-bulb', ctx.stageEl);
    h('div', 'bulb-rays', b);
    b.appendChild(px(bulb(false), 5, 'off'));
    b.appendChild(px(bulb(true), 5, 'on'));
    ctx.bulbEl = b;
    ctx.sky = h('div', 'trip-sky', ctx.root);
    ctx.extras = h('div', 'trip-extras', ctx.root);
  },
  onStep(ctx, i, dir) {
    if (!ctx.bulbEl.classList.contains('lit')) {
      ctx.timers.push(setTimeout(() => {
        ctx.bulbEl.classList.add('lit');
        audio.sfx('ding');
        const r = ctx.bulbEl.getBoundingClientRect();
        const sr = ctx.root.getBoundingClientRect();
        fx.burst({ x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2, n: 24, kinds: ['spark', 'star'], speed: 260, up: 0.2 });
      }, dir >= 0 ? 350 : 0));
    }
    ctx.santa.set(i === 0 ? 'stand' : 'celebrate', i === 0 ? 'surprised' : 'happy');
    if (i >= 1 && !ctx.sky.firstChild) {
      ctx.sky.appendChild(px(soloJet(4), 1, 'trip-plane'));
      ctx.extras.appendChild(px(suitcase(), 5, 'trip-suitcase'));
      ctx.extras.appendChild(px(palm(), 6, 'trip-palm'));
      if (dir >= 0) { audio.sfx('whoosh'); audio.sfx('whee'); }
    }
  },
});

// ---------- 14 Madrid ----------
let skylineCache = null;
export function madridSkyline() {
  if (skylineCache) return skylineCache;
  const W = 160, H = 90;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const R = (x, y, w, hh, col) => { g.fillStyle = col; g.fillRect(x, y, w, hh); };
  let s = 9;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // sierra and the four towers far behind
  for (let x = 0; x < W; x++) { const y = Math.round(52 - 9 * Math.sin(x / 19) - 4 * Math.sin(x / 7)); R(x, y, 1, H - y, '#b7a3b8'); }
  [[104, 14], [114, 8], [124, 11], [134, 17]].forEach(([x, y], i) => { R(x, y, 7, H - y, i % 2 ? '#8b9cc4' : '#9db0d6'); for (let k = y + 3; k < 60; k += 4) R(x + 1, k, 5, 1, '#c9d8f2'); });
  // Gran Via: cream and ochre facades with balconies and roofs
  const facades = ['#f3dfb6', '#e9b872', '#f7ecd6', '#d98e6a', '#f0cf96', '#e6a98a'];
  let x = -3;
  while (x < W) {
    const w = 13 + Math.floor(rnd() * 8), top = 40 + Math.floor(rnd() * 16), col = facades[Math.floor(rnd() * facades.length)];
    R(x, top, w, H - top, col); R(x + w - 1, top, 1, H - top, 'rgba(80,40,30,0.25)');
    R(x - 1, top - 2, w + 2, 2, '#a9543a'); R(x, top - 3, w, 1, '#8f4430');
    for (let wy = top + 4; wy < H - 3; wy += 7) for (let wx = x + 2; wx < x + w - 3; wx += 4) { R(wx, wy, 2, 3, '#4a5f8f'); R(wx - 0, wy + 3, 2, 1, '#3a2a2a'); }
    x += w;
  }
  // Metropolis corner building: dome with a golden figure
  R(16, 40, 20, 50, '#fbf3e0'); for (let k = 44; k < 86; k += 7) for (let q = 18; q < 35; q += 5) { R(q, k, 2, 4, '#5a6c98'); R(q - 1, k + 4, 4, 1, '#d6b67a'); }
  R(15, 38, 22, 2, '#d6b67a'); R(19, 30, 14, 8, '#fbf3e0'); for (let q = 20; q < 33; q += 3) R(q, 31, 1, 7, '#b99a63');
  R(19, 24, 14, 6, '#3b4a63'); R(21, 20, 10, 4, '#3b4a63'); R(23, 17, 6, 3, '#4c5d7a'); R(20, 25, 1, 4, '#f6c13b'); R(26, 24, 1, 5, '#f6c13b'); R(31, 25, 1, 4, '#f6c13b');
  R(25, 12, 2, 5, '#f6c13b'); R(23, 13, 6, 1, '#f6c13b'); R(25, 10, 2, 1, '#fff1a6');
  // Puerta de Alcala in front
  g.drawImage(alcala(), 112, 66, 40, 25);
  skylineCache = c;
  return c;
}

export const madrid = santaBubbleScreen('MADRID', {
  cls: 's-madrid',
  skyOpts: false,
  ground: false,
  setup(ctx, step, dir) {
    const { root } = ctx;
    const sun = h('div', 'mad-sun', root);
    sun.appendChild(px(bigSun(), 6));
    root.insertBefore(sun, root.firstChild);
    const gulls = h('div', 'gulls', root);
    [0, 1, 2].forEach((i) => { const g2 = px2(gull(0), gull(1), 4, `gull g${i}`); gulls.appendChild(g2); });
    const hills = px(madridSkyline(), Math.ceil(root.clientWidth / 160) + 0.0001, 'mad-hills');
    hills.style.width = '100%';
    hills.style.height = 'auto';
    root.insertBefore(hills, ctx.top);
    const tr = h('div', 'mad-tram', root);
    tr.appendChild(px2(bus(0), bus(1), 4));
    const tiles = h('div', 'azulejo', root);
    const snacks = h('div', 'mad-snacks', root);
    snacks.appendChild(px(churros(), 4, 'snack s1'));
    snacks.appendChild(px(abanico(), 3, 'snack s2'));
    snacks.appendChild(px(heart('R'), 3, 'snack s3'));
    root.appendChild(tiles);
    addCrew(root, 'crew-madrid', { grid: 40, scale: 3, pose: 'jump', mood: 'cool', fps: 4 });
    if (dir >= 0) {
      // the plane's zoom was the build-up: everything blows up on the cut, together with the song's first beat
      const drop = 0;
      const flash = h('div', 'flash', root);
      root.animate([{ transform: 'scale(1.18)', filter: 'brightness(1.8) saturate(1.4)' }, { transform: 'scale(.97)', offset: 0.55 }, { transform: 'scale(1)', filter: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.9,.3,1)' });
      ctx.timers.push(setTimeout(() => { // aftershock
        audio.sfx('fanfare'); audio.sfx('boom', { pitch: 1.4 }); fx.shake(12, 0.4);
        const w = root.clientWidth, hh = root.clientHeight;
        shock(root, w / 2, hh * 0.45, '#ffffff');
        fx.burst({ x: w / 2, y: hh * 0.45, n: 60, kinds: ['star', 'pinkheart', 'confetti'], speed: 800, up: 0.4, gravity: 600, life: 2.6 });
        [0, 140, 280, 420].forEach((t, k) => setTimeout(() => fx.firework(w * (0.15 + 0.23 * k), hh * (0.12 + 0.06 * (k % 2))), t));
      }, 520));
      ctx.timers.push(setTimeout(() => {
        root.classList.remove('building');
        audio.sfx('boom');
        audio.sfx('sparkle');
        fx.shake(24, 0.9);
        flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
        const w = root.clientWidth, hh = root.clientHeight;
        shock(root, w / 2, hh * 0.45, 'var(--gold3)');
        setTimeout(() => shock(root, w / 2, hh * 0.45, 'var(--red3)'), 150);
        fx.burst({ x: w / 2, y: hh * 0.45, n: 110, kinds: ['confetti', 'confetti', 'star', 'heart', 'pinkheart', 'emoji'], speed: 1000, up: 0.3, gravity: 600, life: 3.2, size: 1.2 });
        fx.burst({ x: 20, y: hh - 30, n: 50, kinds: ['confetti', 'star'], speed: 950, up: 1.1, gravity: 900, life: 2.6 });
        fx.burst({ x: w - 20, y: hh - 30, n: 50, kinds: ['confetti', 'star'], speed: 950, up: 1.1, gravity: 900, life: 2.6 });
        [0, 180, 360].forEach((t, k) => setTimeout(() => fx.firework(w * (0.2 + 0.3 * k), hh * (0.15 + 0.05 * k)), t));
      }, drop));
      ctx.timers.push(setTimeout(() => audio.sfx('tram'), drop + 1200));
    }
    ctx.em = fx.emit({ rate: 14, kinds: ['confetti'], from: 'top', gravity: 150, life: 6 });
    const fw = () => {
      const w = root.clientWidth, hh = root.clientHeight;
      fx.firework(w * (0.15 + Math.random() * 0.7), hh * (0.12 + Math.random() * 0.22));
      ctx.timers.push(setTimeout(fw, 900 + Math.random() * 900));
    };
    ctx.timers.push(setTimeout(fw, 400));
  },
  onStep(ctx) { ctx.santa.set('celebrate', 'cool'); },
});

// ---------- 18 Final ----------
export const final = (root, app) => lineScreen('FINAL', {
  build(ctx) {
    root.classList.add('s-final');
    sky(root, { aurora: true, moon: true, shooting: 10 });
    ctx.text = h('div', 'line caption final-text', root);
    ctx.btnWrap = h('div', 'final-btn', root);
    const b = button('BTN_REPLAY', { parent: ctx.btnWrap, color: 'gold', onClick: () => app.replay() });
    b.classList.add('btn-big');
    const st = h('div', 'final-santa', root);
    ctx.santa = new SantaView({ scale: Math.max(3, santaScale(root, 0.28)), pose: 'wave', mood: 'happy' });
    ctx.santa.el.classList.add('idle');
    st.appendChild(ctx.santa.el);
    const ground = snowGround(root);
    lightTree(ground, 5, 'tree-right');
    addCrew(root, 'crew-final', { grid: 44, scale: 2, pose: 'wave', mood: 'happy', fps: 3 });
    h('div', 'crew-heart', root).appendChild(px(heart('R'), 4));
    floaters(root, [heart('R'), heart('Q'), star()], 10, 3, 'final-floaters');
    fx.setSnow(0.4);
    const fw = () => {
      const w = root.clientWidth, hh = root.clientHeight;
      fx.firework(w * (0.15 + Math.random() * 0.7), hh * (0.1 + Math.random() * 0.25));
      audio.sfx('pop');
      ctx.timers.push(setTimeout(fw, 1300 + Math.random() * 1500));
    };
    ctx.timers.push(setTimeout(fw, 800));
  },
  step(ctx, i, key, dir, first) {
    ctx.btnWrap.classList.toggle('show', i >= ctx.keys.length - 1);
    if (!key) return null;
    return captionBox(ctx.text, key, { first, onChar: () => audio.sfx('blip'), onSwap: () => audio.sfx('chime') });
  },
  leave(ctx) { ctx.santa.destroy(); },
})(root, app);

