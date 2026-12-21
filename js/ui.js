// Shared UI: chunky buttons, the in-game dialog box, the quiz window, speech bubbles.

import { fill, typeText, str } from './content.js';
import { audio } from './audio.js';
import { fx } from './fx.js';
import { Portrait } from './santa.js';
import { Abort, wait, onFrame } from './loop.js';
import { sticker, notYet } from './stickers.js';
import { state, save } from './state.js';
import { C } from './content.js';

export function h(tag, cls, parent) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (parent) parent.appendChild(el);
  return el;
}

/** Chunky game button. Copy comes from content via key (+ optional explicit value). */
export function button(key, { value, color = 'gold', onClick, parent, sfx = 'button' } = {}) {
  const b = h('button', `btn btn-${color}`, parent);
  b.type = 'button';
  b.setAttribute('data-ui', '');
  const label = h('span', 'btn-label', b);
  fill(label, key, value);
  const press = () => b.classList.add('pressed');
  const release = () => b.classList.remove('pressed');
  b.addEventListener('pointerdown', press);
  b.addEventListener('pointerup', release);
  b.addEventListener('pointerleave', release);
  b.addEventListener('pointercancel', release);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (b.disabled) return;
    if (sfx) audio.sfx(sfx);
    onClick && onClick(e);
  });
  return b;
}

/** Bottom dialog box used during the games. */
export class Dialog {
  constructor(parent) {
    this.el = h('div', 'dialog', parent);
    this.el.setAttribute('data-ui', '');
    const top = h('div', 'dlg-top', this.el);
    this.portrait = new Portrait(2);
    const pw = h('div', 'dlg-portrait', top);
    pw.appendChild(this.portrait.cv);
    this.pwrap = pw;
    this.text = h('div', 'dlg-text', top);
    this.actions = h('div', 'dlg-actions', this.el);
    this.pending = null;
    this.dead = false;
    this.el.addEventListener('click', () => {
      if (this.typer && !this.typer.isDone()) this.typer.finish();
    });
  }

  mood(m) {
    this.portrait.set(m);
    this.pwrap.classList.toggle('mad', m === 'mad');
  }

  check() { if (this.dead) throw new Abort(); }

  async type(key, value) {
    this.check();
    this.actions.textContent = '';
    this.typer = typeText(this.text, key, value, { onChar: () => audio.sfx('blip') });
    await this.typer.done;
    this.check();
  }

  /** Show a line; resolves when she taps the ▶ button. */
  /** With `auto` the line also moves on by itself after a short reading time (a tap is still quicker). */
  async say(key, value, mood = 'normal', { auto = false } = {}) {
    this.mood(mood);
    this.el.classList.add('show');
    await this.type(key, value);
    await this.waitFor((resolve) => {
      if (auto) {
        const len = (this.text.textContent || '').length;
        const t = setTimeout(resolve, Math.max(1700, Math.min(3800, 900 + len * 38)));
        const done = resolve; resolve = () => { clearTimeout(t); done(); };
      }
      // a tap anywhere on the box continues; the little arrow only shows it
      const b = h('button', 'btn-next dlg-next', this.actions);
      b.type = 'button';
      b.setAttribute('data-ui', '');
      b.innerHTML = '<span class="tri"></span>';
      b.addEventListener('click', (e) => { e.stopPropagation(); audio.sfx('tap'); resolve(); });
    });
  }

  /**
   * Show a question; resolves 'yes' or 'no'. With `choose` (see sophieAnswers) her character
   * answers in the scene, otherwise the buttons sit in the dialog.
   */
  async ask(key, value, mood = 'normal', choose = null) {
    this.mood(mood);
    this.el.classList.add('show');
    await this.type(key, value);
    if (choose) return this.waitFor(choose);
    return this.waitFor((resolve) => {
      button('BTN_YES', { color: 'green', parent: this.actions, onClick: () => resolve('yes') });
      button('BTN_NO', { color: 'red', parent: this.actions, onClick: () => resolve('no') });
    });
  }

  waitFor(setup) {
    this.check();
    return new Promise((resolve, reject) => {
      this.pending = reject;
      setup((v) => {
        this.pending = null;
        this.actions.textContent = '';
        resolve(v);
      });
    });
  }

  hide() { this.el.classList.remove('show'); }

  destroy() {
    this.dead = true;
    if (this.typer) this.typer.finish();
    if (this.pending) this.pending(new Abort());
    this.portrait.destroy();
  }
}

/**
 * Sophie's character answers: a bubble over her head offers Ja / Nein, then she says it herself.
 * head() gives the point above her head in pixels inside `parent`; react(answer) animates her.
 */
export function sophieAnswers(parent, head, react) {
  return (resolve) => {
    const el = h('div', 'bubble choice pop', parent);
    el.setAttribute('data-ui', '');
    const place = () => {
      if (!el.isConnected) { off(); return; }
      const p = head();
      const w = el.offsetWidth, W = parent.clientWidth;
      const x = Math.max(12, Math.min(W - w - 12, p.x - w / 2));
      el.style.left = `${Math.round(x)}px`;
      el.style.top = `${Math.max(30, Math.round(p.y - 26 - el.offsetHeight))}px`;
      el.style.setProperty('--tail', `${Math.round(Math.max(24, Math.min(w - 24, p.x - x)))}px`);
    };
    const pick = async (ans, key) => {
      if (el.classList.contains('said')) return;
      el.textContent = '';
      el.classList.add('said');
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      fill(h('span', 'said-text', el), key);
      place();
      audio.sfx(ans === 'yes' ? 'boing' : 'blip');
      if (ans === 'no') { if (notYet('cam')) sticker(['cam'], { delay: 300, force: true }); else sticker(['hamster', 'kid'], { chance: 0.5, delay: 300 }); }
      react && react(ans);
      await wait(950);
      off();
      el.remove();
      resolve(ans);
    };
    button('BTN_YES', { color: 'green', parent: el, onClick: () => pick('yes', 'BTN_YES') });
    button('BTN_NO', { color: 'red', parent: el, onClick: () => pick('no', 'BTN_NO') });
    const off = onFrame(place);
    audio.sfx('pop');
    place();
  };
}

/**
 * Quiz: question with 3–4 options. Wrong: retry line, Santa reacts, option greys out.
 * Right: right line, Santa calms down. Resolves when she continues.
 */
export async function runQuiz(parent, { onMad, onCalm, isDead, bonus = false } = {}) {
  // bonus: the next regular question, asked in a friendly green window to win the tandem
  const idx = state.quizIdx;
  const q = (C.quiz || [])[idx];
  if (!q) return;
  const n = idx + 1;
  const K = `QUIZ_${n}`;
  const ov = h('div', 'quiz', parent);
  ov.setAttribute('data-ui', '');
  const win = h('div', 'quiz-win', ov);
  const head = h('div', 'quiz-head', win);
  const portrait = new Portrait(2);
  const pw = h('div', 'dlg-portrait mad', head);
  pw.appendChild(portrait.cv);
  portrait.set(bonus ? 'happy' : 'mad');
  if (bonus) { pw.classList.remove('mad'); ov.classList.add('bonus'); }
  const qText = h('div', 'quiz-q', head);
  const opts = h('div', 'quiz-opts', win);
  const feedback = h('div', 'quiz-feedback', win);
  const next = h('div', 'quiz-next', win);

  let reject;
  const dead = new Promise((_, r) => { reject = r; });
  const guard = setInterval(() => { if (isDead && isDead()) reject(new Abort()); }, 100);
  const cleanup = () => { clearInterval(guard); portrait.destroy(); ov.remove(); };

  requestAnimationFrame(() => ov.classList.add('show'));
  audio.sfx('pop');

  try {
    let typer = typeText(qText, `${K}_QUESTION`, q.question, { onChar: () => audio.sfx('blip') });
    win.addEventListener('click', () => typer && typer.finish());
    const right = Math.max(1, Math.min((q.options || []).length, Number(q.rightOption) || 1));
    const answered = new Promise((resolve) => {
      (q.options || []).forEach((o, i) => {
        const b = button(`${K}_OPTION_${i + 1}`, {
          value: o, color: 'cream', parent: opts, sfx: null,
          onClick: async () => {
            if (opts.classList.contains('locked')) return;
            typer.finish();
            if (i + 1 === right) {
              opts.classList.add('locked');
              b.classList.add('right');
              audio.sfx('right');
              sticker(['ok', 'pingu', 'hug'], { chance: 0.5, delay: 250 });
              audio.sfx('coin');
              portrait.set('happy');
              pw.classList.remove('mad');
              const r = b.getBoundingClientRect();
              const sr = parent.getBoundingClientRect();
              fx.burst({ x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2, n: 24, kinds: ['star', 'spark', 'confetti'], speed: 300 });
              onCalm && onCalm();
              resolve();
            } else {
              b.disabled = true;
              b.classList.add('wrong');
              audio.sfx('wrong');
              if (notYet('cam')) sticker(['cam'], { delay: 150, force: true }); else sticker(['cat', 'kid', 'hamster', 'cam'], { chance: 0.5, delay: 150 });
              audio.sfx('steam');
              pw.classList.remove('shake'); void pw.offsetWidth; pw.classList.add('shake');
              fx.shake(6, 0.3);
              onMad && onMad();
              feedback.classList.remove('good');
              typer = typeText(feedback, `${K}_RETRY`, q.retryLine, { onChar: () => audio.sfx('blip') });
            }
          },
        });
      });
    });
    await Promise.race([answered, dead]);
    feedback.classList.add('good');
    typer = typeText(feedback, `${K}_RIGHT`, q.rightLine, { onChar: () => audio.sfx('blip') });
    await Promise.race([typer.done, dead]);
    await Promise.race([new Promise((resolve) => {
      const b = h('button', 'btn btn-gold btn-next', next);
      b.type = 'button';
      b.setAttribute('data-ui', '');
      b.innerHTML = '<span class="tri"></span>';
      b.addEventListener('click', (e) => { e.stopPropagation(); audio.sfx('tap'); resolve(); });
    }), dead]);
    state.quizIdx = idx + 1;
    save();
    ov.classList.remove('show');
    await wait(200);
  } finally {
    cleanup();
  }
}

/** Speech bubble pointing at Santa (story screens). */
export function bubble(parent, cls = '') {
  const b = h('div', `bubble ${cls}`, parent);
  const t = h('div', 'bubble-text', b);
  return { el: b, text: t };
}

export { str };
