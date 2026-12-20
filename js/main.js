// Story engine: Instagram-Stories navigation, progress bars, resume, debug params.
//   tap right = next, tap left = back, swipe = skip a screen
//   ?screen=N jumps to screen N, ?reset clears saved progress

import { sticker, preloadStickers } from './stickers.js';
import { C, loadContent } from './content.js';
import { state, save, clearAll, resetForReplay } from './state.js';
import { audio } from './audio.js';
import { fx } from './fx.js';
import { speaker } from './sprites.js';
import { SCREENS } from './screens/index.js';
import { preloadGifts } from './screens/street.js';
import { onFrame } from './loop.js';

const N = SCREENS.length;
const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const world = $('#world');
const screensEl = $('#screens');
const progressEl = $('#progress');
const muteBtn = $('#mute');

const app = {
  n: 0,
  step: 0,
  cur: null,
  root: null,
  resumeTo: 2,
  started: false,
  goTo,
  next,
  prev,
  start,
  replay,
};
window.__app = app; // handy for debugging in the console

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// ---------- pixel wipe between screens ----------
let wiping = false;
let queued = null;
const WIPE_COLORS = ['#f6c13b', '#c8203a', '#41ad62', '#7af4ff'];

function runWipe(mid) {
  const cv = $('#wipe');
  const r = stage.getBoundingClientRect();
  const W = Math.ceil(r.width), H = Math.ceil(r.height);
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const S = 26;
  const cols = Math.ceil(W / S), rows = Math.ceil(H / S);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const rnd = Math.random();
      cells.push({ x, y, s: ((x / cols) * 0.55 + (y / rows) * 0.45) * 0.6 + rnd * 0.1, c: rnd < 0.06 ? WIPE_COLORS[Math.floor(rnd * 66) % 4] : '#140f24' });
    }
  }
  const T = 0.26;
  let t = 0;
  let phase = 0;
  cv.style.display = 'block';
  const off = onFrame((dt) => {
    t += dt;
    const f = Math.min(1, t / T);
    g.clearRect(0, 0, W, H);
    cells.forEach((c) => {
      let p = Math.max(0, Math.min(1, (f - c.s) / 0.32));
      if (phase === 1) p = 1 - p;
      if (p <= 0) return;
      const sz = Math.ceil(S * p);
      g.fillStyle = c.c;
      g.fillRect(c.x * S + (S - sz) / 2, c.y * S + (S - sz) / 2, sz, sz);
    });
    if (f >= 1) {
      if (phase === 0) {
        phase = 1;
        t = 0;
        try { mid(); } catch (e) { console.error(e); }
        while (queued) { const q = queued; queued = null; swap(...q); }
      } else {
        off();
        g.clearRect(0, 0, W, H);
        cv.style.display = 'none';
        wiping = false;
      }
    }
  });
}

/** iPhone: the strips behind the status bar and under Safari's bar take the page colour, so match each screen's edges. */
const EDGES = { 1: ['#080b1d', '#ccc4b0'], 2: ['#080b1d', '#202e5d'], 3: ['#05091c', '#1d2b5b'], 4: ['#05050a', '#05050a'], 5: ['#0f1a3d', '#bb9ea0'], 6: ['#060a1c', '#b2a384'], 7: ['#060a1e', '#1d2b5b'], 8: ['#060a1c', '#ccc4b0'], 9: ['#060a1c', '#ccc4b0'], 10: ['#090f27', '#0f1a3d'], 11: ['#090f27', '#0f1a3d'], 12: ['#060a1c', '#ccc4b0'], 13: ['#060a1c', '#b2a384'], 14: ['#5e8da7', '#b68861'], 15: ['#151034', '#99856a'], 16: ['#090f27', '#a05657'], 17: ['#090f27', '#8a4457'], 18: ['#060a1c', '#ccc4b0'] }; // measured at iPhone size: the colour of the top and bottom rows of each screen
function paintEdges(n) {
  const [top, bottom] = EDGES[n] || ['#070a1d', '#070a1d'];
  const root = document.documentElement;
  root.style.backgroundColor = top; // Safari tints its top bar with this
  root.style.setProperty('--edge-top', top);
  root.style.setProperty('--edge-bottom', bottom);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', top);
}

/** A few stickers that belong to whole screens. */
let stickerTimers = [];
function screenStickers(n) {
  stickerTimers.forEach(clearTimeout); stickerTimers = [];
  const at = (ms, kinds, o) => stickerTimers.push(setTimeout(() => { if (app.n === n) sticker(kinds, o); }, ms));
  // none on their own any more: stickers only answer something she does
}

function goTo(n, step = 0, dir = 1, { cut = false } = {}) {
  if (!app.started || (cut && !wiping)) { swap(n, step, dir); return; }
  if (wiping) { queued = [n, step, dir]; return; }
  wiping = true;
  runWipe(() => swap(n, step, dir));
}

function swap(n, step = 0, dir = 1) {
  n = clamp(n, 1, N);
  const oldRoot = app.root;
  if (app.cur) {
    try { app.cur.leave(); } catch (e) { console.error(e); }
  }
  if (oldRoot && oldRoot.__cleanup) oldRoot.__cleanup.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
  fx.clear();
  const root = document.createElement('div');
  root.className = `screen s${n} entering`;
  screensEl.appendChild(root);
  const sc = SCREENS[n - 1](root, app);
  app.cur = sc;
  app.root = root;
  app.n = n;
  const steps = sc.steps();
  app.step = step === 'last' ? steps - 1 : clamp(step, 0, steps - 1);
  try { sc.enter(app.step, dir); } catch (e) { console.error(e); }
  audio.screen(n);
  screenStickers(n);
  paintEdges(n);
  requestAnimationFrame(() => root.classList.remove('entering'));
  if (oldRoot) oldRoot.remove();
  if (n > 1) {
    state.screen = n;
    state.step = app.step;
    save();
  }
  muteBtn.hidden = true; // no sound button: the sound simply stays on
  renderProgress();
}

function persist() {
  if (app.n > 1) { state.screen = app.n; state.step = app.step; save(); }
  renderProgress();
}

function locked() {
  return Boolean(app.cur && app.cur.locked && app.cur.locked());
}

function next() {
  const sc = app.cur;
  if (!sc || locked() || wiping) return;
  if (sc.busy && sc.busy()) { sc.finish(); return; }
  const steps = sc.steps();
  if (app.step < steps - 1) {
    app.step++;
    sc.show(app.step, 1);
    audio.sfx('tap');
    persist();
    return;
  }
  if (app.n === 1) { start(); return; }
  if (app.n >= N) return;
  if (sc.canForward && !sc.canForward()) { sc.nudge && sc.nudge(); return; }
  audio.sfx('tap');
  goTo(app.n + 1, 0, 1);
}

function prev() {
  const sc = app.cur;
  if (!sc || locked() || wiping) return;
  if (sc.busy && sc.busy()) sc.finish();
  if (app.step > 0) {
    app.step--;
    sc.show(app.step, -1);
    audio.sfx('back');
    persist();
    return;
  }
  if (app.n > 1) { audio.sfx('back'); goTo(app.n - 1, 'last', -1); }
}

function skip(dir) {
  const sc = app.cur;
  if (!sc || locked() || wiping) return;
  if (dir > 0) {
    if (app.n === 1) { start(); return; }
    if (app.n >= N) return;
    if (sc.canForward && !sc.canForward()) { sc.nudge && sc.nudge(); return; }
    audio.sfx('whoosh');
    goTo(app.n + 1, 0, 1);
  } else if (app.n > 1) {
    audio.sfx('whoosh');
    goTo(app.n - 1, 0, -1);
  }
}

/** BTN_START: unlocks audio (must be inside the tap), then goes to the saved screen. */
function start() {
  audio.unlock();
  app.started = true;
  const to = app.resumeTo || 2;
  app.resumeTo = 2;
  goTo(to, to === state.screen ? state.step : 0, 1);
}

function replay() {
  resetForReplay();
  goTo(2, 0, 1);
}

// ---------- progress bars ----------
function buildProgress() {
  progressEl.textContent = '';
  for (let i = 0; i < N; i++) {
    const b = document.createElement('div');
    b.className = 'bar';
    b.appendChild(document.createElement('i'));
    progressEl.appendChild(b);
  }
}

function renderProgress() {
  const steps = app.cur ? app.cur.steps() : 1;
  [...progressEl.children].forEach((b, i) => {
    let f = 0;
    if (i < app.n - 1) f = 1;
    else if (i === app.n - 1) f = (app.step + 1) / steps;
    b.firstChild.style.transform = `scaleX(${f})`;
    b.classList.toggle('game', !!(SCREENS[i] && (i === 9 || i === 12)));
  });
}

// ---------- gestures ----------
function setupGestures() {
  let start = null;
  stage.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    if (e.target.closest('[data-ui]')) { start = null; return; }
    start = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  stage.addEventListener('pointerup', (e) => {
    if (!start || !e.isPrimary) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const dt = performance.now() - start.t;
    start = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3 && dt < 900) {
      skip(dx < 0 ? 1 : -1);
      return;
    }
    if (Math.abs(dx) < 14 && Math.abs(dy) < 14 && dt < 700) {
      const r = stage.getBoundingClientRect();
      // Madrid slideshow: taps next to the photos must not skip to the calendar; only the bottom half moves on
      if (app.root && app.root.classList.contains('s-hotel') && e.clientY - r.top < r.height * 0.5) return;
      if (e.clientX - r.left < r.width * 0.3) prev(); else next();
    }
  });
  stage.addEventListener('pointercancel', () => { start = null; });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ') next();
    if (e.key === 'ArrowLeft') prev();
  });
  // iOS: no long-press menus, no double-tap zoom, no pinch
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest('.voucher-img')) e.preventDefault(); });
}

// ---------- mute ----------
function renderMute() {
  muteBtn.textContent = '';
  const img = speaker(!audio.muted);
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.getContext('2d').drawImage(img, 0, 0);
  c.className = 'px';
  muteBtn.appendChild(c);
}

function setupMute() {
  renderMute();
  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!audio.unlocked) audio.unlock();
    audio.setMuted(!audio.muted);
    state.muted = audio.muted;
    save();
    renderMute();
    if (!audio.muted) audio.sfx('tap');
  });
}

// ---------- boot ----------
function setHeight() {
  document.documentElement.style.setProperty('--vh', `${window.innerHeight}px`);
  fx.resize();
}

(async function boot() {
  const params = new URLSearchParams(location.search);
  if (params.has('drafts')) document.body.classList.add('show-drafts');
  // testing on this Mac: every reload starts from the beginning (add ?resume to test resuming)
  const local = /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname);
  if (local && !params.has('resume') && !params.has('screen')) clearAll();
  if (params.has('reset')) {
    clearAll();
    params.delete('reset');
    const q = params.toString();
    history.replaceState(null, '', location.pathname + (q ? `?${q}` : ''));
  }
  try {
    await loadContent();
  } catch (e) {
    console.error('content.json could not be loaded', e);
  }
  try { await document.fonts.ready; } catch (e) { /* ignore */ }

  fx.mount($('#fx'), world);
  setHeight();
  window.addEventListener('resize', setHeight);
  audio.muted = false;
  preloadStickers();
  audio.init(C.audio);
  buildProgress();
  setupGestures();
  setupMute();
  preloadGifts();

  const jump = Number(params.get('screen'));
  if (jump >= 1 && jump <= N) {
    app.resumeTo = jump;
    state.screen = jump;
    state.step = Math.max(0, Number(params.get('step')) || 0);
    if (jump === 1) app.resumeTo = 2;
  } else {
    app.resumeTo = state.screen > 1 ? state.screen : 2;
  }
  // any first tap unlocks audio (also when the start gate was skipped)
  document.addEventListener('pointerdown', () => { if (!audio.unlocked) audio.unlock(); }, true);
  goTo(1, 0, 1);
  // debug: ?go skips the start gate (no sound until the first tap)
  if (params.has('go')) { start(); document.body.classList.add('ready'); return; }
  // show where we will resume in the bars
  if (app.resumeTo > 2) {
    const saved = app.resumeTo;
    [...progressEl.children].forEach((b, i) => { if (i < saved - 1) b.firstChild.style.transform = 'scaleX(1)'; });
  }
  document.body.classList.add('ready');
})();
