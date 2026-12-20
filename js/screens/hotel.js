// Screen 15: Madrid photos to swipe through, each with its own title, one line per tap.

import { C, fill, placeholder } from '../content.js';
import { audio } from '../audio.js';
import { fx } from '../fx.js';
import { h } from '../ui.js';
import { lineScreen, addCrew, madridSkyline } from './story.js';
import { sky, shine, sparkles, floaters, onCleanup, captionBox, px } from '../scenery.js';
import { heart, star } from '../sprites.js';

export const hotel = lineScreen('HOTEL', {
  build(ctx) {
    const { root } = ctx;
    root.classList.add('s-hotel');
    sky(root, { cls: 'sunset', stars: 0.4, shooting: 2 });
    h('div', 'hotel-sun', root);
    floaters(root, [heart('R'), heart('Q'), star()], 7, 3, 'hotel-floaters');
    const name = h('div', 'hotel-name logo', root);

    const frame = h('div', 'photo-frame', root);
    sparkles(frame, 8, 'frame-sparkles');
    const car = h('div', 'carousel', frame);
    car.setAttribute('data-ui', '');
    shine(car);
    const track = h('div', 'track', car);
    // titles are keys: HOTEL_NAME over the first photo, HOTEL_TITLE_2, HOTEL_TITLE_3 ... over the others
    const photos = ((C.hotel && C.hotel.photos) || []).map((p) => (typeof p === 'string' ? { src: p } : p));
    const dots = h('div', 'dots', root);
    photos.forEach(({ src }, i) => {
      const slide = h('div', 'slide', track);
      const img = new Image();
      img.draggable = false;
      img.alt = '';
      img.onload = () => slide.appendChild(img);
      img.onerror = () => {
        slide.classList.add('missing');
        slide.appendChild(placeholder(`HOTEL_PHOTO_${i + 1}`));
      };
      img.src = src;
      h('i', '', dots);
    });
    let cur = 0;
    let shown = null;
    const setTitle = () => {
      const key = cur === 0 ? 'HOTEL_NAME' : `HOTEL_TITLE_${cur + 1}`;
      if (shown === key) return;
      const first = shown === null;
      shown = key;
      name.textContent = '';
      fill(name, key);
      if (!first) { name.classList.remove('swap'); void name.offsetWidth; name.classList.add('swap'); }
    };
    const go = (i, sound = true) => {
      cur = Math.max(0, Math.min(photos.length - 1, i));
      setTitle();
      track.style.transition = '';
      track.style.transform = `translateX(${-cur * 100}%)`;
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k === cur));
      if (sound) audio.sfx('whoosh');
    };
    const arrows = [['prev', -1], ['next', 1]].map(([cls, d]) => {
      const b = h('button', `photo-arrow ${cls}`, frame);
      b.type = 'button';
      b.setAttribute('data-ui', '');
      b.innerHTML = '<span class="tri"></span>';
      b.addEventListener('click', (e) => { e.stopPropagation(); go(cur + d); });
      return b;
    });
    if (photos.length < 2) arrows.forEach((a) => { a.hidden = true; });

    // swipe photos
    let sx = null, dx = 0;
    car.addEventListener('pointerdown', (e) => { sx = e.clientX; dx = 0; track.style.transition = 'none'; car.setPointerCapture(e.pointerId); });
    car.addEventListener('pointermove', (e) => {
      if (sx == null) return;
      dx = e.clientX - sx;
      track.style.transform = `translateX(calc(${-cur * 100}% + ${dx}px))`;
    });
    const end = () => {
      if (sx == null) return;
      sx = null;
      if (dx < -40) go(cur + 1);
      else if (dx > 40) go(cur - 1);
      else go(cur, false);
    };
    car.addEventListener('pointerup', end);
    car.addEventListener('pointercancel', end);
    go(0, false);

    ctx.text = h('div', 'line caption hotel-text', root);
    const pair = h('div', 'hotel-crew', root);
    const city = px(madridSkyline(), 1, 'hotel-city');
    city.style.width = '100%';
    city.style.height = 'auto';
    root.insertBefore(city, root.querySelector('.hotel-floaters'));
    addCrew(pair, 'crew-hotel', { grid: 44, scale: 3.5, mood: 'love', pose: 'jump', fps: 4 });
    onCleanup(root, () => (pair.__cleanup || []).forEach((fn) => fn()));
  },
  step(ctx, i, key, dir, first) {
    if (!key) return null;
    return captionBox(ctx.text, key, { first, onChar: () => audio.sfx('blip'), onSwap: () => audio.sfx('chime') });
  },
});
