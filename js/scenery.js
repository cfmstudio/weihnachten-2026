// Reusable animated decoration: skies with parallax stars, aurora and shooting stars,
// smoke, rings, shine sweeps, floating sprites, sparkles, letter-by-letter text.
// Anything with a timer registers a cleanup on the screen root (run by main.js on leave).

import { canvas, PAL, bigMoon, heart } from './sprites.js';
import { val, placeholder, graphemes, isDraft, typeText } from './content.js';

export function el(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}

export function onCleanup(root, fn) {
  (root.__cleanup = root.__cleanup || []).push(fn);
}

/** A sprite canvas shown at an integer pixel scale. */
export function px(img, scale, cls = '') {
  const c = canvas(img.width, img.height);
  c.getContext('2d').drawImage(img, 0, 0);
  c.className = `px ${cls}`;
  c.style.width = `${img.width * scale}px`;
  c.style.height = `${img.height * scale}px`;
  return c;
}

/** Two-frame sprite (flapping, blinking) swapped by CSS. */
export function px2(a, b, scale, cls = '') {
  const w = el('div', `px2 ${cls}`);
  w.appendChild(px(a, scale, 'f0'));
  w.appendChild(px(b, scale, 'f1'));
  w.style.width = `${a.width * scale}px`;
  w.style.height = `${a.height * scale}px`;
  return w;
}

function starLayer(n, size, colors) {
  const W = 400, H = 900;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    const x = Math.floor(Math.random() * W), y = Math.floor(Math.random() * H);
    g.fillRect(x, y, size, size);
    if (size > 2 && Math.random() < 0.5) { g.fillRect(x - size, y + size / 2 - 1, size * 3, 2); }
  }
  return c.toDataURL();
}

const layers = {};

/**
 * Animated sky. opts: aurora, moon, shooting (stars per minute), stars (density 0..2), cls (gradient preset)
 */
export function sky(root, { aurora = false, moon = false, shooting = 6, stars = 1, cls = 'night', emojis = 7 } = {}) {
  const s = el('div', `sky sky-${cls}`);
  root.insertBefore(s, root.firstChild);
  if (stars) {
    layers.a = layers.a || starLayer(140, 2, [PAL.cream, PAL.cream2, '#9fb4ff']);
    layers.b = layers.b || starLayer(40, 3, [PAL.cream, PAL.gold3]);
    ['a', 'b'].forEach((k, i) => {
      const l = el('div', `stars stars-${k}`, s);
      l.style.backgroundImage = `url(${layers[k]})`;
      l.style.opacity = String(Math.min(1, 0.55 + i * 0.3) * Math.min(1, stars));
    });
    for (let i = 0; i < 10 * stars; i++) {
      const t = el('i', 'twinkle', s);
      t.style.left = `${Math.random() * 100}%`;
      t.style.top = `${Math.random() * 70}%`;
      t.style.animationDelay = `${-Math.random() * 4}s`;
      t.style.animationDuration = `${2 + Math.random() * 3}s`;
    }
  }
  // Christmas emojis drifting among the stars
  const set = ['🎄', '🎁', '⭐️', '❄️', '🔔', '🍪', '🦌', '⛄️', '🕯️', '🎅', '🧦', '❤️'].sort(() => Math.random() - 0.5);
  for (let i = 0; i < emojis; i++) {
    const e = el('span', 'sky-emoji', s);
    e.textContent = set[i % set.length];
    e.style.left = `${4 + ((i * 37 + Math.random() * 14) % 88)}%`;
    e.style.top = `${6 + (i + Math.random() * 0.6) * (84 / emojis)}%`;
    e.style.fontSize = `${15 + Math.random() * 11}px`;
    e.style.animationDelay = `${-Math.random() * 7}s`;
  }
  if (aurora) {
    const a = el('div', 'aurora', s);
    el('i', 'a1', a); el('i', 'a2', a); el('i', 'a3', a);
  }
  if (moon) {
    const m = el('div', 'sky-moon', s);
    m.appendChild(px(bigMoon(), 3));
  }
  if (shooting) {
    let t;
    const shoot = () => {
      const st = el('i', 'shoot', s);
      st.style.left = `${10 + Math.random() * 70}%`;
      st.style.top = `${5 + Math.random() * 35}%`;
      setTimeout(() => st.remove(), 1400);
      t = setTimeout(shoot, (60 / shooting) * 1000 * (0.5 + Math.random()));
    };
    t = setTimeout(shoot, 800 + Math.random() * 2000);
    onCleanup(root, () => clearTimeout(t));
  }
  return s;
}

/** Rising smoke puffs from a point (CSS only). */
export function smoke(parent, x, y, cls = '') {
  const s = el('div', `smoke ${cls}`, parent);
  s.style.left = x;
  s.style.top = y;
  for (let i = 0; i < 4; i++) { const p = el('i', '', s); p.style.animationDelay = `${i * -0.7}s`; }
  return s;
}

/** Expanding rings (speaker waves, teleport, taps). */
export function rings(parent, cls = '', n = 3) {
  const r = el('div', `rings ${cls}`, parent);
  for (let i = 0; i < n; i++) { const c = el('i', '', r); c.style.animationDelay = `${(i * 1.6) / n}s`; }
  return r;
}

/** One-off shockwave ring at a point. */
export function shock(parent, x, y, color = 'var(--gold3)') {
  const r = el('i', 'shock', parent);
  r.style.left = `${x}px`;
  r.style.top = `${y}px`;
  r.style.borderColor = color;
  setTimeout(() => r.remove(), 700);
}

/** Diagonal light sweep over an element. */
export function shine(target) {
  target.classList.add('has-shine');
  el('i', 'shine', target);
}

/** Sprites floating up from the bottom of an area, forever (CSS). */
export function floaters(parent, imgs, n = 8, scale = 3, cls = '') {
  const f = el('div', `floaters ${cls}`, parent);
  for (let i = 0; i < n; i++) {
    const w = el('div', 'floater', f);
    w.appendChild(px(imgs[i % imgs.length], scale));
    w.style.left = `${5 + Math.random() * 90}%`;
    w.style.animationDelay = `${-Math.random() * 8}s`;
    w.style.animationDuration = `${6 + Math.random() * 5}s`;
  }
  return f;
}

/** Twinkling 4-point sparkles scattered over an area (CSS). */
export function sparkles(parent, n = 12, cls = '') {
  const s = el('div', `sparkles ${cls}`, parent);
  for (let i = 0; i < n; i++) {
    const k = el('i', '', s);
    k.style.left = `${Math.random() * 100}%`;
    k.style.top = `${Math.random() * 100}%`;
    k.style.animationDelay = `${-Math.random() * 2.4}s`;
  }
  return s;
}

/** Sprites circling around the centre of an element. */
export function orbit(parent, imgs, radius = 120, scale = 3, secs = 9) {
  const o = el('div', 'orbit', parent);
  o.style.setProperty('--r', `${radius}px`);
  o.style.animationDuration = `${secs}s`;
  imgs.forEach((img, i) => {
    const arm = el('div', 'orbit-arm', o);
    arm.style.transform = `rotate(${(360 / imgs.length) * i}deg)`;
    const item = el('div', 'orbit-item', arm);
    item.style.animationDuration = `${secs}s`;
    item.appendChild(px(img, scale));
  });
  return o;
}

/** Copy revealed letter by letter with a little bounce (missing copy shows its key). */
export function revealText(target, key, v) {
  target.textContent = '';
  target.classList.toggle('is-draft', isDraft(key, v));
  const s = val(key, v);
  if (s == null) { target.appendChild(placeholder(key)); return; }
  let i = 0;
  s.split(/(\s+)/).forEach((word) => {
    if (/^\s+$/.test(word)) {
      if (word.includes('\n')) target.appendChild(document.createElement('br'));
      else target.appendChild(document.createTextNode(' '));
      return;
    }
    const w = el('span', 'rw', target);
    graphemes(word).forEach((ch) => {
      const l = el('span', 'rl', w);
      l.textContent = ch;
      l.style.animationDelay = `${i++ * 22}ms`;
    });
  });
}

/**
 * Narration box: opens with a pop and types its text. On the next line the box folds up into
 * a beating heart and unfolds again. Returns a typer ({ isDone, finish }).
 */
export function captionBox(box, key, { first = false, speed = 30, onChar, onSwap } = {}) {
  let typer = null, timers = [], done = false;
  const open = () => {
    box.classList.remove('box-out', 'box-in'); void box.offsetWidth; box.classList.add('box-in');
    typer = typeText(box, key, undefined, { speed, onChar });
  };
  const run = () => {
    if (first) { box.textContent = ''; open(); done = true; return; }
    box.classList.remove('box-in'); box.classList.add('box-out');
    const hrt = el('div', 'box-heart', box.parentNode);
    hrt.appendChild(px(heart('R'), 6));
    const r = box.getBoundingClientRect(), pr = box.parentNode.getBoundingClientRect();
    hrt.style.left = `${r.left - pr.left + r.width / 2}px`;
    hrt.style.top = `${r.top - pr.top + r.height / 2}px`;
    if (onSwap) onSwap();
    timers = [setTimeout(() => { hrt.remove(); open(); done = true; }, 950)];
    ctl.hrt = hrt;
  };
  const ctl = {
    isDone: () => done && (!typer || typer.isDone()),
    finish: () => { timers.forEach(clearTimeout); if (ctl.hrt) ctl.hrt.remove(); if (!done) { done = true; open(); } typer.finish(); },
  };
  run();
  return ctl;
}
