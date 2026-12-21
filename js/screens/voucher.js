// Screen 17: voucher image (1080 × 1920 JPEG) drawn on her phone, shared via the iOS share sheet.

import { C, fill, val } from '../content.js';
import { audio } from '../audio.js';
import { fx } from '../fx.js';
import { h, button } from '../ui.js';
import { state } from '../state.js';
import { formatRange, rangeParts } from './dates.js';
import { loadImage } from './street.js';
import { santaFrame, SantaView } from '../santa.js';
import { avatarFrame } from '../avatars.js';
import { PAL, canvas, heart, bigSun, gull, bus, laCabra } from '../sprites.js';
import { madridSkyline } from './story.js';
import { onFrame, tween } from '../loop.js';
import { sky, sparkles } from '../scenery.js';
import { sticker } from '../stickers.js';

const FONTS = {
  heading: '"Press Start 2P", monospace',
  body: '"Pixelify Sans", monospace',
};

function wrapLines(g, text, maxWidth) {
  const out = [];
  String(text).split('\n').forEach((para) => {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); return; }
    let line = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${line} ${words[i]}`;
      if (g.measureText(test).width <= maxWidth) line = test;
      else { out.push(line); line = words[i]; }
    }
    out.push(line);
  });
  return out;
}

function drawText(g, text, spec, isPlaceholder) {
  const size = spec.size || 48;
  g.font = `${size}px ${FONTS[spec.font] || FONTS.body}`;
  g.textBaseline = 'top';
  g.textAlign = spec.align || 'center';
  const lines = wrapLines(g, text, spec.maxWidth || 900);
  const lh = size * (spec.lineHeight || 1.35);
  lines.forEach((line, i) => {
    const y = (spec.y || 0) + i * lh;
    if (isPlaceholder) {
      const w = g.measureText(line).width;
      const x0 = g.textAlign === 'center' ? spec.x - w / 2 : g.textAlign === 'right' ? spec.x - w : spec.x;
      g.fillStyle = '#ff2fa0';
      g.fillRect(x0 - 12, y - 10, w + 24, size + 20);
      g.fillStyle = '#ffffff';
    } else {
      g.fillStyle = PAL.ink;
      g.fillText(line, spec.x + size * 0.08, y + size * 0.08);
      g.fillStyle = spec.color || PAL.cream;
    }
    g.fillText(line, spec.x, y);
  });
  return (spec.y || 0) + lines.length * lh;
}

function drawCover(g, img, x, y, w, hh) {
  const k = Math.max(w / img.naturalWidth, hh / img.naturalHeight);
  const sw = w / k, sh = hh / k;
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, hh);
}

function tag(g, text, x, y) {
  g.font = `28px ${FONTS.body}`;
  g.textBaseline = 'top';
  g.textAlign = 'left';
  const w = g.measureText(text).width;
  g.fillStyle = '#ff2fa0';
  g.fillRect(x, y, w + 24, 48);
  g.fillStyle = '#ffffff';
  g.fillText(text, x + 12, y + 8);
}

/** Everything that stands still: Madrid at golden hour, the skyline, the square and the frame. */
function sceneBackdrop(W, H) {
  const c = canvas(W, H), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H * 0.86);
  [[0, '#1a1440'], [0.42, '#47286b'], [0.66, '#a34a6e'], [0.82, '#ee8a5c'], [1, '#ffd08a']].forEach(([p, col]) => gr.addColorStop(p, col));
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  g.imageSmoothingEnabled = false;
  const sky = madridSkyline(), k = W / sky.width, top = H - 190 - sky.height * k;
  g.drawImage(sky, 0, top, W, sky.height * k);
  // paving of the square
  g.fillStyle = '#e0a878'; g.fillRect(0, H - 190, W, 190);
  g.fillStyle = '#f6d3a6'; g.fillRect(0, H - 196, W, 8);
  g.fillStyle = 'rgba(120,60,40,0.3)';
  for (let y = H - 170, r = 0; y < H; y += 36, r++) { g.fillRect(0, y, W, 5); for (let x = r % 2 ? 0 : 45; x < W; x += 90) g.fillRect(x, y, 5, 36); }
  return c;
}

function frameBorder(g, W, H) {
  const b = 24;
  g.fillStyle = PAL.gold;
  g.fillRect(b, b, W - 2 * b, b); g.fillRect(b, H - 2 * b, W - 2 * b, b);
  g.fillRect(b, b, b, H - 2 * b); g.fillRect(W - 2 * b, b, b, H - 2 * b);
  g.fillStyle = PAL.red;
  for (let x = 2 * b; x < W - 3 * b; x += 96) { g.fillRect(x, b, 48, b); g.fillRect(x + 48, H - 2 * b, 48, b); }
  for (let y = 2 * b; y < H - 3 * b; y += 96) { g.fillRect(b, y, b, 48); g.fillRect(W - 2 * b, y + 48, b, 48); }
}

/** Everything that moves, at time t (seconds). */
function sceneLife(g, W, H, t, { santa: withSanta = true } = {}) {
  g.imageSmoothingEnabled = false;
  const draw = (img, x, y, k) => g.drawImage(img, Math.round(x), Math.round(y), img.width * k, img.height * k);
  let s = 11;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 70; i++) { // stars, only in the dark part and off the text
    const x = Math.floor(rnd() * W / 6) * 6, y = Math.floor(rnd() * 150) * 6, p = rnd();
    if (x > 130 && x < W - 130 && y > 270) continue;
    g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + p * 9));
    g.fillStyle = p < 0.3 ? PAL.gold3 : '#ffffff';
    g.fillRect(x, y, p < 0.2 ? 12 : 6, p < 0.2 ? 12 : 6);
  }
  g.globalAlpha = 1;
  draw(bigSun(), W - 300, 1060 + Math.sin(t * 0.7) * 8, 7);
  g.fillStyle = 'rgba(255,236,214,0.75)';
  [[0, 1170, 1], [420, 1120, 0.7], [760, 1230, 0.85]].forEach(([x0, y, k], i) => {
    const x = ((x0 + t * (22 + i * 9)) % (W + 400)) - 300, u = 16 * k;
    g.fillRect(x, y, u * 12, u); g.fillRect(x + u * 2, y - u, u * 7, u); g.fillRect(x + u, y + u, u * 9, u);
  });
  [0, 1, 2].forEach((i) => draw(gull(Math.floor(t * 4 + i) % 2), ((i * 390 + t * 70) % (W + 200)) - 100, 1105 + i * 46 + Math.sin(t * 2 + i) * 14, 6));
  // evening lights in the windows
  for (let i = 0; i < 34; i++) { const x = Math.floor(rnd() * 40) * 27, y = H - 620 + Math.floor(rnd() * 9) * 46; if (Math.sin(t * 0.9 + i * 2.1) > 0.1) { g.fillStyle = 'rgba(255,226,122,0.9)'; g.fillRect(x + 14, y, 13, 18); } }
  draw(bus(Math.floor(t * 6) % 2), ((t * 130) % (W + 700)) - 350, H - 192 - 17 * 8, 8);
  draw(laCabra(), 74, H - 108 - 24 * 7, 7);
  if (withSanta) {
    const santa = santaFrame({ pose: 'wave', mood: 'happy', frame: Math.floor(t * 3) % 2, bulb: Math.floor(t * 2) % 2 === 0 });
    draw(santa, W - 318, H - 120 - santa.height * 4, 4);
  }
  // the two of them, close together
  [['chris', 418, 0], ['sophie', 640, 0.5]].forEach(([who, cx, d]) => {
    const u = (t * 0.9 + d) % 2, up = u < 0.5 ? Math.sin(u * 2 * Math.PI) : 0;
    const a = avatarFrame(who, { mood: 'happy', pose: u < 0.5 ? 'jump' : 'stand' }, 88); // finer grid: as sharp as the rest
    draw(a, cx - (a.width * 4) / 2, H - 78 - a.height * 4 - Math.max(0, up) * 34, 4);
  });
  const k = 9 + Math.round(Math.sin(t * 5) * 1.5), hb = heart('R');
  draw(hb, 530 - (hb.width * k) / 2, H - 720 - (hb.height * k) / 2, k);
}

/** The two dates in a gold-framed ticket: big crisp pixel letters and a pixel arrow between them. */
function dateTicket(g, cx, top, parts) {
  const [a, b] = parts || ['[DATES]', ''];
  const size = 46, font = `${size}px ${FONTS.heading}`;
  g.font = font; g.textBaseline = 'top'; g.textAlign = 'left';
  const wa = g.measureText(a).width, wb = g.measureText(b).width, arrowW = 84, gap = 30;
  const inner = wa + gap + arrowW + gap + wb, w = Math.round(inner + 96), h = 124, x = Math.round(cx - w / 2), y = Math.round(top);
  const u = 6;
  // pixel frame: ink outline, gold rim, dark inside, little notches like a ticket
  g.fillStyle = PAL.ink; g.fillRect(x - u, y + u, w + u * 2, h - u * 2); g.fillRect(x, y, w, h);
  g.fillStyle = PAL.gold3; g.fillRect(x + u, y + u, w - u * 2, h - u * 2);
  g.fillStyle = '#2a1546'; g.fillRect(x + u * 2, y + u * 2, w - u * 4, h - u * 4);
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + u * 2, y + u * 2, w - u * 4, u * 2);
  [y + h / 2 - u * 2].forEach((ny) => { g.fillStyle = PAL.ink; g.fillRect(x - u, ny, u * 3, u * 4); g.fillRect(x + w - u * 2, ny, u * 3, u * 4); });
  for (let i = x + u * 5; i < x + w - u * 5; i += u * 3) { g.fillStyle = 'rgba(246,193,59,0.35)'; g.fillRect(i, y + u * 3, u, u * 0.5); g.fillRect(i, y + h - u * 3.5, u, u * 0.5); }
  // the dates, with a hard shadow
  let tx = Math.round(cx - inner / 2);
  const ty = Math.round(y + (h - size) / 2 + 2);
  const word = (s, x0) => { g.fillStyle = PAL.ink; g.fillText(s, x0 + 5, ty + 5); g.fillStyle = '#fff3d6'; g.fillText(s, x0, ty); };
  word(a, tx); tx += wa + gap;
  // pixel arrow
  const ax = Math.round(tx), ay = Math.round(y + h / 2), q = 6;
  const arrow = (c, dx, dy) => { g.fillStyle = c; g.fillRect(ax + dx, ay - q + dy, arrowW - q * 4, q * 2); for (let i = 0; i < 5; i++) g.fillRect(ax + arrowW - q * 5 + i * q + dx, ay - q * (5 - i) + dy, q, q * 2 * (5 - i)); };
  arrow(PAL.ink, 5, 5); arrow(PAL.red3, 0, 0); g.fillStyle = '#ff8fa0'; g.fillRect(ax, ay - q, arrowW - q * 4, q * 0.8);
  tx += arrowW + gap;
  word(b, tx);
}

export async function drawVoucher(startIso) {
  const V = C.voucher || {};
  const W = V.width || 1080, H = V.height || 1920;
  try {
    await Promise.all([
      document.fonts.load(`${(V.title && V.title.size) || 64}px "Press Start 2P"`),
      document.fonts.load(`${(V.body && V.body.size) || 50}px "Pixelify Sans"`),
    ]);
  } catch (e) { /* draw with fallback fonts */ }

  // custom picture = still; otherwise Madrid comes alive behind the text
  let still = null;
  if (V.background && V.background !== 'generated') {
    try { still = canvas(W, H); drawCover(still.getContext('2d'), await loadImage(V.background), 0, 0, W, H); } catch (e) { still = null; }
  }
  const back = still || sceneBackdrop(W, H);
  const front = canvas(W, H);
  const g = front.getContext('2d');
  if (!still) frameBorder(g, W, H);

  if (V.photo) {
    const b = V.photoBox || { x: 140, y: 1080, w: 800, h: 560 };
    try {
      const img = await loadImage(V.photo);
      g.fillStyle = PAL.ink; g.fillRect(b.x - 20, b.y - 20, b.w + 40, b.h + 40);
      g.fillStyle = PAL.gold; g.fillRect(b.x - 12, b.y - 12, b.w + 24, b.h + 24);
      drawCover(g, img, b.x, b.y, b.w, b.h);
    } catch (e) {
      g.fillStyle = 'rgba(255,47,160,0.25)'; g.fillRect(b.x, b.y, b.w, b.h);
      tag(g, '[VOUCHER_PHOTO]', b.x + 20, b.y + 20);
    }
  }

  const title = val('VOUCHER_TITLE');
  drawText(g, title ?? '[VOUCHER_TITLE]', V.title || { x: W / 2, y: 330, size: 64, font: 'heading' }, title == null);

  // the text, then the dates on their own in a ticket box ({DATES} marks where the sentence leads into them)
  const parts = rangeParts(startIso);
  const body = val('VOUCHER_BODY');
  const bodySpec = V.body || { x: W / 2, y: 620, size: 50, font: 'body' };
  let y;
  if (body == null) y = drawText(g, '[VOUCHER_BODY]', bodySpec, true);
  else {
    const [before, after = ''] = body.split('{DATES}');
    y = drawText(g, before.replace(/[ \t:–-]+$/, '').replace(/\n$/, ''), bodySpec, false); // the sentence runs straight into the ticket
    const tail = after.replace(/^[\s.,!]+$/, '').trim();
    if (tail) y = drawText(g, tail, { ...bodySpec, y: y + 10 }, false);
  }
  dateTicket(g, W / 2, y + 36, parts);

  const paint = (ctx, t, opts) => {
    ctx.drawImage(back, 0, 0);
    if (!still) sceneLife(ctx, W, H, t, opts);
    ctx.drawImage(front, 0, 0);
  };
  const cv = canvas(W, H);
  paint(cv.getContext('2d'), 0.22, { santa: false }); // the picture that gets sent: just the two of them
  return { cv, paint, W, H };
}

export const voucher = (root, app) => {
  let url = null;
  let file = null;
  let sendBtn, fallback, img, live, off, santaOn = true;

  /** Santa hops out of the picture and away: the voucher is just for the two of them. */
  function santaLeaves() {
    if (!santaOn || !live) return Promise.resolve();
    santaOn = false;
    const r = live.getBoundingClientRect(), wr = root.getBoundingClientRect(), k = r.width / 1080;
    const v = new SantaView({ scale: 4 * k * 2, pose: 'celebrate', mood: 'happy', fps: 8 });
    v.el.classList.add('voucher-santa');
    root.appendChild(v.el);
    const x0 = r.left - wr.left + (1080 - 318) * k, y0 = r.top - wr.top + (1920 - 120) * k - 45 * 4 * k;
    audio.sfx('boing');
    audio.sfx('hohoho');
    return tween(750, (q) => {
      // first a big hop up out of the frame, a moment of waving, then off to the side
      let x = x0, y = y0, rot = 0, sc = 1;
      if (q < 0.35) { const u = q / 0.35; y = y0 - Math.sin(u * Math.PI * 0.5) * 190; sc = 1 + u * 0.3; }
      else if (q < 0.6) { y = y0 - 190 + Math.sin((q - 0.35) * 25) * 6; sc = 1.3; }
      else { const u = (q - 0.6) / 0.4; x = x0 + u * (wr.width - x0 + 80); y = y0 - 190 - Math.sin(u * Math.PI) * 80 + u * u * 120; rot = u * 200; sc = 1.3; }
      v.el.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${sc})`;
}, (q) => q).then(() => { v.destroy(); v.el.remove(); });
  }

  function showFallback() {
    // long-press saving needs the real picture instead of the animation
    if (off) { off(); off = null; }
    if (live) live.remove();
    img.hidden = false;
    fallback.hidden = false;
    fallback.classList.add('fade-in');
  }

  async function share() {
    if (!file) return;
    // Santa jumps out of the picture first, then the share sheet opens
    const first = santaOn;
    if (first) await santaLeaves();
    const text = val('VOUCHER_SHARE_TEXT') ?? '[VOUCHER_SHARE_TEXT]';
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
        audio.sfx('coin');
        sticker(['hug'], { delay: 300, force: true });
        fx.burst({ n: 60, kinds: ['confetti', 'heart', 'star'], speed: 600 });
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        // iOS only opens the sheet right after a tap: if Santa's exit took too long, the next tap shares at once
        if (first && e && e.name === 'NotAllowedError') { sendBtn.classList.remove('nudge'); void sendBtn.offsetWidth; sendBtn.classList.add('nudge'); return; }
        showFallback();
      }
    } else {
      showFallback();
    }
  }

  return {
    steps: () => 1,
    async enter() {
      root.classList.add('s-voucher');
      sky(root, { cls: 'warmnight', stars: 0.8, shooting: 4 });
      const wrap = h('div', 'voucher-wrap', root);
      sparkles(wrap, 10, 'voucher-sparkles');
      const holder = h('div', 'voucher-holder', wrap);
      img = h('img', 'voucher-img loading', holder);
      img.alt = '';
      img.setAttribute('data-ui', '');
      const actions = h('div', 'voucher-actions', root);
      sendBtn = button('BTN_SEND', { parent: actions, color: 'green', onClick: share });
      sendBtn.classList.add('btn-big');
      sendBtn.disabled = true;
      fallback = h('div', 'voucher-fallback', root);
      fallback.hidden = true;
      fill(h('div', 'line small', fallback), 'VOUCHER_SAVE_HINT');
      const dl = button('BTN_DOWNLOAD', {
        parent: fallback, color: 'cream',
        onClick: () => {
          if (!url) return;
          const a = document.createElement('a');
          a.href = url;
          a.download = (C.voucher && C.voucher.fileName) || 'madrid.jpg';
          document.body.appendChild(a);
          a.click();
          a.remove();
        },
      });
      dl.classList.add('btn-small');

      const { cv, paint, W, H } = await drawVoucher(state.dates && state.dates.start);
      if (!root.isConnected) return;
      const q = (C.voucher && C.voucher.jpegQuality) || 0.92;
      const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', q));
      if (!blob) return;
      url = URL.createObjectURL(blob);
      file = new File([blob], (C.voucher && C.voucher.fileName) || 'madrid.jpg', { type: 'image/jpeg' });
      img.src = url;
      img.classList.remove('loading');
      live = canvas(W / 2, H / 2);
      live.className = 'voucher-img print';
      holder.appendChild(live);
      img.hidden = true;
      const lg = live.getContext('2d');
      lg.scale(0.5, 0.5);
      let t = 0.22, acc = 1;
      off = onFrame((dt) => { t += dt; acc += dt; if (acc < 1 / 15) return; acc = 0; paint(lg, t, { santa: santaOn }); });
      sendBtn.disabled = false;
      audio.sfx('shutter');
      setTimeout(() => audio.sfx('sparkle'), 300);
    },
    show() {},
    leave() { if (off) off(); if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); },
  };
};
