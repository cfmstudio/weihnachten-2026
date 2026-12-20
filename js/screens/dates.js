// Screen 16: custom calendar. She taps a start date; a 10-day block lights up.
// Night icons, Madrid climate card, Easter bunny, confirm button.

import { C, fill, lineKeys, val, placeholder, parseDate, graphemes } from '../content.js';
import { audio } from '../audio.js';
import { fx } from '../fx.js';
import { h, button } from '../ui.js';
import { nightIcon, bunny, egg, weatherIcon } from '../sprites.js';
import { onFrame } from '../loop.js';
import { state, save } from '../state.js';
import { sky, captionBox } from '../scenery.js';

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const dayDiff = (a, b) => Math.round((b - a) / 86400000);

export function windowSettings() {
  const s = C.settings || {};
  const start = parseDate(s.windowStart) || new Date(2027, 1, 1, 12);
  const end = parseDate(s.windowEnd) || new Date(2027, 2, 24, 12);
  const length = Math.max(1, Number(s.windowLength) || 10);
  const nights = Math.max(0, Number(s.nights) || 4);
  const blocked = new Set((s.blockedDates || []).map(parseDate).filter(Boolean).map(ymd));
  const easter = parseDate(s.easterSunday);
  return { start, end, length, nights, blocked, easter, icon: s.weatherIcon || {} };
}

/** "12.02.–21.02.2027" */
/** The two ends of the window as day.month., without the year: ['12.02.', '21.02.'] */
export function rangeParts(startIso) {
  if (!startIso) return null;
  const { length } = windowSettings();
  const a = parseDate(startIso), b = addDays(a, length - 1);
  const dm = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;
  return [dm(a), dm(b)];
}

export function formatRange(startIso) {
  if (!startIso) return null;
  const { length } = windowSettings();
  const a = parseDate(startIso);
  const b = addDays(a, length - 1);
  const dm = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;
  if (a.getFullYear() === b.getFullYear()) return `${dm(a)}–${dm(b)}${b.getFullYear()}`;
  return `${dm(a)}${a.getFullYear()}–${dm(b)}${b.getFullYear()}`;
}

const climate = {};
function loadClimate(city) {
  if (!climate[city]) climate[city] = fetch(`data/${city}-climate.json`).then((r) => r.json()).catch(() => null);
  return climate[city];
}

function px(img, scale, cls = '') {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.getContext('2d').drawImage(img, 0, 0);
  c.className = `px ${cls}`;
  c.style.width = `${img.width * scale}px`;
  c.style.height = `${img.height * scale}px`;
  return c;
}

export const dates = (root, app) => {
  const keys = lineKeys('DATES');
  const W = windowSettings();
  const cells = new Map(); // ymd -> el
  let sel = state.dates ? parseDate(state.dates.start) : null;
  let text, confirmBtn, offFrame, typer = null;
  const cards = {}; // city -> { el, icon, temp, rain }

  const isValidStart = (s) => {
    if (s < W.start) return false;
    const last = addDays(s, W.length - 1);
    if (last > W.end) return false;
    for (let i = 0; i < W.length; i++) if (W.blocked.has(ymd(addDays(s, i)))) return false;
    return true;
  };

  const nearestStart = (tap) => {
    for (let k = 0; k < W.length; k++) {
      const s = addDays(tap, -k);
      if (isValidStart(s)) return s;
    }
    const span = dayDiff(W.start, W.end) + 1;
    for (let k = 1; k <= span; k++) {
      for (const s of [addDays(tap, k), addDays(tap, -k)]) if (isValidStart(s)) return s;
    }
    return null;
  };

  function paint(animate) {
    cells.forEach((el) => { el.classList.remove('sel', 'first', 'last'); el.style.transitionDelay = ''; });
    if (!sel) return;
    for (let i = 0; i < W.length; i++) {
      const el = cells.get(ymd(addDays(sel, i)));
      if (!el) continue;
      el.classList.add('sel');
      if (i === 0) el.classList.add('first');
      if (i === W.length - 1) el.classList.add('last');
      if (animate) {
        el.style.transitionDelay = `${i * 28}ms`;
        setTimeout(() => audio.sfx('select', { pitch: 1 + i * 0.08 }), i * 28);
        if (i === W.length - 1) setTimeout(() => {
          const r = el.getBoundingClientRect();
          const wr = document.getElementById('world').getBoundingClientRect();
          fx.burst({ x: r.left - wr.left + r.width / 2, y: r.top - wr.top + r.height / 2, n: 14, kinds: ['spark', 'star'], speed: 200, up: 0.3, gravity: 300, life: 0.9 });
        }, i * 28);
      }
    }
  }

  async function updateWeather() {
    for (const [city, card] of Object.entries(cards)) {
      const data = await loadClimate(city);
      if (!sel || !data || !data.days) {
        card.temp.textContent = '– °C';
        card.rain.textContent = '– %';
        continue;
      }
      let t = 0, r = 0, n = 0;
      for (let i = 0; i < W.length; i++) {
        const d = addDays(sel, i);
        const v = data.days[`${pad(d.getMonth() + 1)}-${pad(d.getDate())}`];
        if (v) { t += v.tmax; r += v.rain; n++; }
      }
      if (!n) continue;
      const rain = r / n;
      card.tVal = Math.round(t / n);
      card.rVal = Math.round(rain * 100);
      card.temp.textContent = `${card.tVal} °C`;
      card.rain.textContent = `${card.rVal} %`;
      const kind = rain >= (W.icon.rainFromRainChance ?? 0.3) ? 'rain' : rain >= (W.icon.cloudFromRainChance ?? 0.2) ? 'cloud' : 'sun';
      card.icon.textContent = '';
      card.icon.appendChild(px(weatherIcon(kind), 2, `wx wx-${kind}`));
      card.el.classList.remove('tick'); void card.el.offsetWidth; card.el.classList.add('tick');
    }
    updatePills();
  }

  function updatePills() {
    const a = cards.madrid, b = cards.copenhagen;
    if (!a || !b || a.tVal == null || b.tVal == null) return;
    const dt = a.tVal - b.tVal, dr = a.rVal - b.rVal;
    a.tPill.textContent = `${dt >= 0 ? '+' : '−'}${Math.abs(dt)} °C`;
    a.rPill.textContent = `${dr > 0 ? '+' : '−'}${Math.abs(dr)} %`;
    a.tPill.className = `wx-pill ${dt >= 0 ? 'good' : 'bad'}`;
    a.rPill.className = `wx-pill ${dr <= 0 ? 'good' : 'bad'}`;
  }

  function weatherCard(parent, city, titleKey) {
    const el = h('div', `weather wx-${city}`, parent);
    const title = h('div', 'wx-title', el);
    const s = val(titleKey);
    if (s == null) fill(title, titleKey);
    else {
      const EMO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
      const gs = graphemes(s);
      h('span', 'wx-name', title).textContent = gs.filter((g) => !EMO.test(g)).join('').trim();
      h('span', 'wx-emoji', title).textContent = gs.filter((g) => EMO.test(g)).join('');
    }
    const body = h('div', 'wx-body', el);
    const icon = h('div', 'wx-icon', body);
    icon.appendChild(px(weatherIcon(city === 'madrid' ? 'sun' : 'cloud'), 2, 'wx wx-idle'));
    const vals = h('div', 'wx-vals', body);
    fill(h('div', 'wx-label', vals), 'WEATHER_TEMP');
    const temp = h('div', 'wx-val', vals);
    fill(h('div', 'wx-label', vals), 'WEATHER_RAIN');
    const rain = h('div', 'wx-val', vals);
    const card = { el, icon, temp: h('span', 'wx-num', temp), rain: h('span', 'wx-num', rain) };
    if (city === 'madrid') {
      // pills: how Madrid compares with home for the same days
      card.tPill = h('span', 'wx-pill', temp);
      card.rPill = h('span', 'wx-pill', rain);
    }
    cards[city] = card;
  }

  function choose(day) {
    const s = nearestStart(day);
    if (!s) { audio.sfx('error'); return; }
    sel = s;
    state.dates = { start: ymd(s) };
    state.datesConfirmed = false;
    save();
    paint(true);
    updateWeather();
    confirmBtn.disabled = false;
    confirmBtn.classList.add('pulse');
  }

  return {
    steps: () => Math.max(1, keys.length),
    canForward: () => state.datesConfirmed && Boolean(state.dates),
    nudge() {
      audio.sfx('error');
      confirmBtn.classList.remove('wiggle'); void confirmBtn.offsetWidth; confirmBtn.classList.add('wiggle');
    },
    enter(step) {
      root.classList.add('s-dates');
      sky(root, { cls: 'dusk', stars: 0.6, shooting: 3 });
      text = h('div', 'line caption dates-text', root);

      const nights = h('div', 'nights', root);
      for (let i = 0; i < W.nights; i++) {
        const m = px(nightIcon(), 3, 'night');
        m.style.animationDelay = `${i * -0.4}s`;
        nights.appendChild(m);
      }

      nights.prepend(Object.assign(document.createElement('span'), { className: 'night-emoji', textContent: '🎄' }));
      nights.append(Object.assign(document.createElement('span'), { className: 'night-emoji', textContent: '🎁' }));
      const calWrap = h('div', 'cal-wrap', root);
      const cal = h('div', 'cal', calWrap);
      cal.setAttribute('data-ui', '');
      // weekday header
      const wd = val('CAL_WEEKDAYS');
      const names = wd ? wd.split(/[\s,]+/).filter(Boolean) : null;
      if (names && names.length >= 7) {
        names.slice(0, 7).forEach((n, i) => { const e = h('div', `wd${i >= 5 ? ' we' : ''}`, cal); e.textContent = n; });
      } else {
        const e = h('div', 'wd span7', cal);
        e.appendChild(placeholder('CAL_WEEKDAYS'));
      }
      // months from window start to window end (and Easter, if later)
      const lastDay = W.easter && W.easter > W.end ? W.easter : W.end;
      let m = new Date(W.start.getFullYear(), W.start.getMonth(), 1, 12);
      let rows = 1;
      while (m <= lastDay) {
        const head = h('div', 'month span7', cal);
        fill(head, `CAL_MONTH_${pad(m.getMonth() + 1)}`);
        rows++;
        const offset = (m.getDay() + 6) % 7; // Monday first
        for (let i = 0; i < offset; i++) h('div', 'day blank', cal);
        const dim = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
        rows += Math.ceil((offset + dim) / 7);
        for (let d = 1; d <= dim; d++) {
          const day = new Date(m.getFullYear(), m.getMonth(), d, 12);
          const key = ymd(day);
          const el = h('button', 'day', cal);
          el.type = 'button';
          el.setAttribute('data-ui', '');
          const col = (offset + d - 1) % 7;
          if (col >= 5) el.classList.add('we');
          h('span', 'num', el).textContent = String(d);
          const inRange = day >= W.start && day <= W.end && !W.blocked.has(key);
          if (!inRange) { el.classList.add('out'); el.disabled = true; }
          if (W.blocked.has(key)) el.classList.add('blocked');
          if (W.easter && key === ymd(W.easter)) {
            el.classList.add('easter');
            const b = h('div', 'bunny', el);
            const f0 = px(bunny(0), 2, 'f0');
            const f1 = px(bunny(1), 2, 'f1');
            b.appendChild(f0); b.appendChild(f1);
            const e = px(egg(), 2, 'egg');
            el.appendChild(e);
            let t = 0;
            offFrame = onFrame((dt) => {
              t += dt;
              const twitch = (t % 2.2) > 1.9;
              f0.style.visibility = twitch ? 'hidden' : 'visible';
              f1.style.visibility = twitch ? 'visible' : 'hidden';
            });
          }
          if (inRange) el.addEventListener('click', (ev) => { ev.stopPropagation(); choose(day); });
          cells.set(key, el);
        }
        // Christmas emojis in the empty cells after the last day of a month
        const XM = ['🎄', '🎁', '🎅', '⛄️', '🦌', '🔔'];
        for (let i = (offset + dim) % 7, n = 0; i > 0 && i < 7; i++, n++) {
          const e = h('div', 'day blank cal-emoji', cal);
          e.textContent = XM[n % XM.length];
          e.style.animationDelay = `${n * -0.4}s`;
        }
        m = new Date(m.getFullYear(), m.getMonth() + 1, 1, 12);
      }
      cal.style.setProperty('--rows', rows);

      // weather: Madrid next to home (Copenhagen, grey border) for the same 10 days
      const pair = h('div', 'weather-pair', root);
      weatherCard(pair, 'madrid', 'MAP_MAD');
      weatherCard(pair, 'copenhagen', 'MAP_CPH');

      const act = h('div', 'dates-actions', root);
      confirmBtn = button('BTN_CONFIRM', {
        parent: act, color: 'green', sfx: 'coin',
        onClick: () => {
          if (!sel) return;
          state.dates = { start: ymd(sel) };
          state.datesConfirmed = true;
          save();
          const r = confirmBtn.getBoundingClientRect();
          const wr = document.getElementById('world').getBoundingClientRect();
          fx.burst({ x: r.left - wr.left + r.width / 2, y: r.top - wr.top, n: 30, kinds: ['confetti', 'star'], speed: 400 });
          setTimeout(() => app.goTo(17, 0, 1), 350);
        },
      });
      confirmBtn.classList.add('btn-big');
      confirmBtn.disabled = !sel;

      paint(false);
      updateWeather();
      this.show(step);
    },
    show(step) {
      const key = keys[step];
      if (!key) return;
      if (typer) typer.finish();
      typer = captionBox(text, key, { first: typer == null, onChar: () => audio.sfx('blip'), onSwap: () => audio.sfx('chime') });
    },
    busy: () => Boolean(typer && !typer.isDone()),
    finish: () => typer && typer.finish(),
    leave() { if (offFrame) offFrame(); if (typer) typer.finish(); },
  };
};
