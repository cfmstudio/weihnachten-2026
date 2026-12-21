// Our WhatsApp stickers, slapped onto the screen as a reaction to something she just did (a tap, an answer).
// Hers come up most often (the flork OK, the loading kitten, the sad hamster), plus a few of mine like the boy in the hood.
// Never often: at most one every COOLDOWN seconds and MAX in the whole story. Drawn as crisp pixel art so they stay sharp when big.

import { audio } from './audio.js';
import { fx } from './fx.js';

const FILES = { ok: 'ok', cat: 'cat', hamster: 'hamster', hug: 'hug', pingu: 'pingu', dog: 'dog', kid: 'kid', cam: 'cam' };
const WEIGHT = { ok: 3, cat: 3, hamster: 3, kid: 2, hug: 1.5, pingu: 1.5, dog: 1, cam: 1 };
const COOLDOWN = 45, MAX = 7;
let lastAt = -1e9, shown = 0;
const seen = new Set();

/** True while a sticker has not come up yet in this play (Cam from Modern Family must appear once). */
export const notYet = (kind) => !seen.has(kind);
const cache = {};
let last = '';
let side = Math.random() < 0.5 ? -1 : 1;

/** Start loading the pictures so they pop up without a delay. */
export function preloadStickers() {
  Object.values(FILES).forEach((f) => { if (!cache[f]) { const i = new Image(); i.src = `assets/stickers/${f}.png`; cache[f] = i; } });
}

/**
 * Show one of `kinds` (weighted, never the same one twice in a row) with probability `chance`.
 * Placed in the upper part of the screen, alternating left and right.
 */
export function sticker(kinds, { chance = 1, delay = 0, size = 0.8, hold = 950, force = false } = {}) {
  const now = performance.now() / 1000;
  if (!force && (shown >= MAX || now - lastAt < COOLDOWN || Math.random() > chance)) return;
  lastAt = now; shown++;
  const pool = kinds.filter((k) => k !== last && FILES[k]);
  const list = pool.length ? pool : kinds;
  let r = Math.random() * list.reduce((s, k) => s + (WEIGHT[k] || 1), 0), pick = list[0];
  for (const k of list) { r -= WEIGHT[k] || 1; if (r <= 0) { pick = k; break; } }
  last = pick;
  seen.add(pick);
  setTimeout(() => {
    const world = document.getElementById('world');
    if (!world) return;
    // stamped onto the middle of the screen: big, hard and quick
    const img = cache[FILES[pick]];
    if (!img || !img.naturalWidth) return;
    const ar = img.naturalWidth / img.naturalHeight;
    const W = world.clientWidth, H = world.clientHeight;
    // a whole number of screen pixels per sticker pixel: every pixel stays a sharp square
    const dpr = window.devicePixelRatio || 1, want = Math.min(W * size, H * 0.55 * ar) * dpr;
    const k = Math.max(1, Math.round(want / img.naturalWidth)), pw = img.naturalWidth * k, ph = img.naturalHeight * k, sh = 2 * k;
    const el = document.createElement('canvas');
    el.className = 'sticker';
    el.width = pw; el.height = ph + sh;
    const g = el.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 0.4; g.drawImage(img, 0, sh, pw, ph); // a hard shadow below, darkened next
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#14101f'; g.fillRect(0, 0, pw, ph + sh);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(img, 0, 0, pw, ph);
    const w = pw / dpr;
    side = -side;
    el.style.width = `${w}px`;
    el.style.left = `${Math.round((W - w) / 2 + side * W * (0.02 + Math.random() * 0.04))}px`;
    el.style.top = `${Math.round(H * (0.4 + (Math.random() - 0.5) * 0.08))}px`;
    el.style.setProperty('--rot', `${Math.round(side * (4 + Math.random() * 9))}deg`);
    el.style.setProperty('--hold', `${hold}ms`);
    world.appendChild(el);
    audio.sfx('whoosh');
    setTimeout(() => { audio.sfx('thud', { pitch: 0.75 }); audio.sfx('stomp'); fx.shake(11, 0.22); }, 130);
    setTimeout(() => el.remove(), hold + 600);
  }, delay);
}
