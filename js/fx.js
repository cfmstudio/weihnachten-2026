// Full-screen particle layer (confetti, hearts, trees, emojis, snow, fireworks) and screen shake.

import { onFrame } from './loop.js';
import { heart, tree, star, snowflake, present, confettiColors, canvas, PAL } from './sprites.js';

const PX = 4; // CSS pixels per sprite pixel for particles
const emojiCache = new Map();

function emojiSprite(e) {
  if (emojiCache.has(e)) return emojiCache.get(e);
  const c = canvas(72, 72);
  const g = c.getContext('2d');
  g.font = '56px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(e, 36, 40);
  emojiCache.set(e, c);
  return c;
}

const KINDS = {
  heart: () => heart('R'),
  pinkheart: () => heart('Q'),
  tree: () => tree(),
  star: () => star(),
  flake: () => snowflake(),
  present: () => present(Math.random() < 0.5 ? 'R' : 'G'),
};

export const EMOJIS = ['🎄', '❤️', '🎁', '✨', '🥳', '😍', '🎅', '⭐️', '💖', '🦌', '⛄️', '🍪', '💝', '🎉', '🔔'];

class FX {
  constructor() {
    this.parts = [];
    this.snow = [];
    this.snowLevel = 0;
    this.shakeT = 0;
    this.shakeAmp = 0;
    this.emitters = new Set();
    this.off = null;
  }

  mount(cv, world) {
    this.cv = cv;
    this.world = world;
    this.g = cv.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const r = this.cv.getBoundingClientRect();
    this.w = r.width;
    this.h = r.height;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cv.width = Math.round(r.width * this.dpr);
    this.cv.height = Math.round(r.height * this.dpr);
  }

  ensure() {
    if (this.off) return;
    this.off = onFrame((dt) => this.tick(dt));
  }

  spawn(p) {
    this.parts.push(p);
    this.ensure();
  }

  /** Burst of particles from a point. kinds: confetti, heart, tree, star, emoji, present, spark */
  burst({ x = this.w / 2, y = this.h / 2, n = 40, kinds = ['confetti'], speed = 420, up = 0.4, gravity = 900, life = 2.2, size = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.75);
      this.spawn(this.make(kind, x, y, Math.cos(a) * v, Math.sin(a) * v - speed * up, gravity, life, size));
    }
  }

  make(kind, x, y, vx, vy, gravity, life, size = 1) {
    const p = { kind, x, y, vx, vy, gravity, life, age: 0, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8, size };
    if (kind === 'confetti') {
      p.color = confettiColors[Math.floor(Math.random() * confettiColors.length)];
      p.w = PX * (1 + Math.floor(Math.random() * 2));
      p.h = PX * 2;
      p.drag = 0.985;
    } else if (kind === 'emoji') {
      p.img = emojiSprite(EMOJIS[Math.floor(Math.random() * EMOJIS.length)]);
      p.s = (28 + Math.random() * 26) * size;
      p.vr *= 0.4;
      p.drag = 0.99;
    } else if (kind === 'spark') {
      p.color = [PAL.gold3, PAL.gold, PAL.cream, PAL.red3][Math.floor(Math.random() * 4)];
      p.drag = 0.97;
      p.vr = 0;
    } else {
      p.img = KINDS[kind] ? KINDS[kind]() : heart();
      p.scale = PX * size * (0.8 + Math.random() * 0.6);
      p.vr *= 0.3;
      p.drag = 0.99;
    }
    return p;
  }

  /** Continuous rain/fountain of particles until stop() is called. */
  emit({ rate = 20, kinds = ['confetti'], from = 'top', gravity = 300, life = 4, size = 1, speed = 200 } = {}) {
    const em = { rate, kinds, from, gravity, life, size, speed, acc: 0 };
    this.emitters.add(em);
    this.ensure();
    return { stop: () => this.emitters.delete(em) };
  }

  setSnow(level) {
    this.snowLevel = level;
    const want = Math.round(level * 70);
    while (this.snow.length < want) this.snow.push(this.flake(true));
    this.snow.length = Math.min(this.snow.length, want);
    if (level) this.ensure();
  }

  flake(anywhere) {
    const s = Math.random() < 0.2 ? 2 : 1;
    return {
      x: Math.random() * (this.w || 400),
      y: anywhere ? Math.random() * (this.h || 800) : -10,
      vy: 25 + Math.random() * 45 * s,
      sway: Math.random() * 6.28,
      s: s * 3,
    };
  }

  firework(x, y) {
    const col = [PAL.gold, PAL.red3, PAL.cream, PAL.green3, PAL.pink][Math.floor(Math.random() * 5)];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const v = 160 + Math.random() * 60;
      this.spawn({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 120, life: 1.3, age: 0, color: col, drag: 0.96, rot: 0, vr: 0 });
    }
  }

  shake(amp = 8, dur = 0.4) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeT = Math.max(this.shakeT, dur);
    this.shakeDur = Math.max(this.shakeDur || 0, dur);
    this.ensure();
  }

  clear() {
    this.parts = [];
    this.emitters.clear();
    this.setSnow(0);
  }

  tick(dt) {
    const g = this.g;
    const { w, h } = this;
    // emitters
    this.emitters.forEach((em) => {
      em.acc += em.rate * dt;
      while (em.acc >= 1) {
        em.acc -= 1;
        const kind = em.kinds[Math.floor(Math.random() * em.kinds.length)];
        if (em.from === 'top') {
          this.parts.push(this.make(kind, Math.random() * w, -30, (Math.random() - 0.5) * 60, 40 + Math.random() * 80, em.gravity, em.life, em.size));
        } else if (em.from === 'bottom') {
          this.parts.push(this.make(kind, Math.random() * w, h + 30, (Math.random() - 0.5) * 160, -em.speed * (1.6 + Math.random()), em.gravity, em.life, em.size));
        } else if (em.from === 'sides') {
          const left = Math.random() < 0.5;
          this.parts.push(this.make(kind, left ? -20 : w + 20, h * (0.3 + Math.random() * 0.6), (left ? 1 : -1) * em.speed * (1.5 + Math.random()), -em.speed * (1.2 + Math.random()), em.gravity, em.life, em.size));
        }
      }
    });

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;

    // snow
    if (this.snow.length) {
      g.fillStyle = PAL.cream;
      this.snow.forEach((f) => {
        f.y += f.vy * dt;
        f.sway += dt * 1.5;
        const x = f.x + Math.sin(f.sway) * 8;
        if (f.y > h + 5) Object.assign(f, this.flake(false));
        g.globalAlpha = f.s > 3 ? 0.95 : 0.6;
        g.fillRect(Math.round(x), Math.round(f.y), f.s, f.s);
      });
      g.globalAlpha = 1;
    }

    // particles
    const keep = [];
    for (const p of this.parts) {
      p.age += dt;
      if (p.age > p.life) continue;
      p.vy += p.gravity * dt;
      p.vx *= p.drag; p.vy *= p.drag;
      if (p.kind === 'confetti') p.vx += Math.sin(p.age * 6 + p.rot) * 30 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y > h + 80 && p.vy > 0) continue;
      keep.push(p);
      const fade = Math.min(1, (p.life - p.age) / 0.4);
      g.globalAlpha = fade;
      if (p.kind === 'confetti') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.scale(1, Math.abs(Math.cos(p.age * 7 + p.rot)) + 0.2);
        g.fillStyle = p.color;
        g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
      } else if (p.kind === 'spark') {
        g.fillStyle = p.color;
        g.fillRect(Math.round(p.x), Math.round(p.y), PX, PX);
      } else if (p.kind === 'emoji') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s);
        g.restore();
      } else {
        const sw = p.img.width * p.scale, sh = p.img.height * p.scale;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.sin(p.rot) * 0.5);
        g.drawImage(p.img, -sw / 2, -sh / 2, sw, sh);
        g.restore();
      }
    }
    g.globalAlpha = 1;
    this.parts = keep;

    // shake
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const k = Math.max(0, this.shakeT / this.shakeDur);
      const a = this.shakeAmp * k;
      this.world.style.transform = `translate(${(Math.random() * 2 - 1) * a}px, ${(Math.random() * 2 - 1) * a}px) rotate(${(Math.random() * 2 - 1) * a * 0.08}deg)`;
      if (this.shakeT <= 0) { this.world.style.transform = ''; this.shakeAmp = 0; this.shakeDur = 0; }
    }

    if (!this.parts.length && !this.snow.length && !this.emitters.size && this.shakeT <= 0) {
      g.clearRect(0, 0, w, h);
      this.off();
      this.off = null;
    }
  }
}

export const fx = new FX();
