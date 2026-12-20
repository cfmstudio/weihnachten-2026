// Fast "edit" effects: crash zooms in hard cuts, big reaction close-ups, punch-ins, flashes.

import { h } from './ui.js';
import { audio } from './audio.js';
import { fx } from './fx.js';
import { santaFrame } from './santa.js';
import { avatarFrame } from './avatars.js';
import { wait } from './loop.js';

/** Quick zoom towards a point inside `stage` that springs back by itself. */
export function punchIn(stage, at, scale = 1.22, ms = 420) {
  stage.style.transformOrigin = `${Math.round(at.x)}px ${Math.round(at.y)}px`;
  stage.animate(
    [{ transform: 'scale(1)' }, { transform: `scale(${scale})`, offset: 0.22, easing: 'ease-out' }, { transform: `scale(${1 + (scale - 1) * 0.7})`, offset: 0.6 }, { transform: 'scale(1)' }],
    { duration: ms, easing: 'cubic-bezier(.2,1.4,.5,1)' },
  );
}

/** One soft flash over the whole screen. */
export function flash(root, color = '#ffffff', ms = 260) {
  const f = h('div', 'edit-flash', root);
  f.style.background = color;
  f.animate([{ opacity: 0.75 }, { opacity: 0 }], { duration: ms, fill: 'both', easing: 'ease-out' });
  setTimeout(() => f.remove(), ms + 40);
}

function face(parent, img, cls = '') {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.className = `px closeup-face ${cls}`;
  c.getContext('2d').drawImage(img, 0, 0);
  parent.appendChild(c);
}

/**
 * Crash zoom: three hard cuts towards `at` (pixels inside stage), then a full-screen reaction
 * close-up, then a whip back. who: 'santa' | 'crew'
 */
export async function crashZoom(root, stage, at, { who = 'santa', mood = 'mad', hold = 1000 } = {}) {
  stage.style.transformOrigin = `${Math.round(at.x)}px ${Math.round(at.y)}px`;
  for (const [i, s] of [1.6, 2.5, 3.9].entries()) {
    stage.style.transform = `scale(${s}) rotate(${[-2, 2, -3][i]}deg)`;
    audio.sfx('thud', { pitch: 1 + i * 0.25 });
    fx.shake(5 + i * 3, 0.14);
    await wait(125);
  }
  const ov = h('div', `closeup closeup-${who}`, root);
  h('div', 'closeup-rays', ov);
  const box = h('div', 'closeup-box', ov);
  if (who === 'santa') {
    face(box, santaFrame({ pose: mood === 'mad' ? 'stomp' : 'stand', mood, frame: 1, bag: false }, 100));
    if (mood === 'mad') {
      [0, 1, 2, 3].forEach((i) => { h('i', `closeup-steam s${i}`, ov); });
      h('span', 'closeup-emoji', ov).textContent = '💢';
    }
  } else {
    face(box, avatarFrame('chris', { mood }, 74), 'is-chris');
    face(box, avatarFrame('sophie', { mood }, 74), 'is-sophie');
  }
  audio.sfx('slam');
  if (mood === 'mad') { audio.sfx('mad'); audio.sfx('steam'); }
  fx.shake(12, 0.45);
  await wait(hold);
  stage.style.transform = '';
  ov.classList.add('out');
  audio.sfx('whoosh');
  await wait(200);
  ov.remove();
}
