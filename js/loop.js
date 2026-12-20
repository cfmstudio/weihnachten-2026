// One shared requestAnimationFrame loop for all animations.

const subs = new Set();
let last = 0;
let running = false;

function frame(t) {
  const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
  last = t;
  subs.forEach((fn) => {
    try { fn(dt, t / 1000); } catch (e) { console.error(e); }
  });
  if (subs.size) requestAnimationFrame(frame);
  else { running = false; last = 0; }
}

// Debug helper (console): advance all animations by hand, e.g. when the tab is throttled.
window.__frame = (dt = 1 / 60) => subs.forEach((fn) => fn(dt, performance.now() / 1000));

export function onFrame(fn) {
  subs.add(fn);
  if (!running) { running = true; requestAnimationFrame(frame); }
  return () => subs.delete(fn);
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Animate a value over time with easing; resolves when done. */
export function tween(ms, fn, ease = (x) => x) {
  return new Promise((resolve) => {
    let t = 0;
    const off = onFrame((dt) => {
      t += dt * 1000;
      const k = Math.min(1, t / ms);
      fn(ease(k));
      if (k >= 1) { off(); resolve(); }
    });
  });
}

export const ease = {
  inOut: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  out: (x) => 1 - Math.pow(1 - x, 3),
  in: (x) => x * x * x,
  back: (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
};

export class Abort extends Error {
  constructor() { super('aborted'); this.name = 'Abort'; }
}
