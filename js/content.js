// Content: every word on screen comes from content.json.
// Missing or empty copy renders as its key, e.g. [HEY_1], in a visible placeholder style.

export const C = {
  copy: {}, gifts: [], cities: [], quiz: [], settings: {}, audio: {}, hotel: {}, voucher: {},
};

export async function loadContent() {
  const res = await fetch('content.json', { cache: 'no-cache' });
  const json = await res.json();
  Object.assign(C, json);
  C.copy = C.copy || {};
}

const has = (s) => typeof s === 'string' && s.trim() !== '';

/**
 * The text for a key, or null when missing. Pass `v` for structured fields.
 * Real copy wins; while it is empty, a stand-in from content.json "drafts" is used.
 */
const breaks = (t) => (typeof t === 'string' ? t.replace(/\s*\[new ?line\]\s*/gi, '\n') : t); // "[new line]" in the doc = a line break

export function val(key, v) {
  const s = v !== undefined ? v : C.copy[key];
  if (has(s)) return breaks(s);
  const d = C.drafts && C.drafts[key];
  return has(d) ? breaks(d) : null;
}

/** True when the text on screen is a stand-in draft, not Chris's own copy. */
export function isDraft(key, v) {
  const s = v !== undefined ? v : C.copy[key];
  return !has(s) && Boolean(C.drafts && has(C.drafts[key]));
}

/** Text for canvas/share use: the copy, or "[KEY]" if missing. */
export function str(key, v) {
  return val(key, v) ?? `[${key}]`;
}

export function isMissing(key, v) {
  return val(key, v) == null;
}

/** Fill an element with copy, or a placeholder chip showing the key. */
export function fill(el, key, v) {
  const s = val(key, v);
  el.textContent = '';
  el.classList.toggle('has-ph', s == null);
  el.classList.toggle('is-draft', isDraft(key, v));
  if (s == null) el.appendChild(placeholder(key));
  else el.textContent = s;
  return el;
}

export function placeholder(key) {
  const span = document.createElement('span');
  span.className = 'ph';
  span.textContent = `[${key}]`;
  return span;
}

/** Keys PREFIX_1, PREFIX_2, ... that exist in the copy (empty ones included), in order. */
export function lineKeys(prefix) {
  const re = new RegExp(`^${prefix}_(\\d+)$`);
  return Object.keys(C.copy)
    .map((k) => [k, re.exec(k)])
    .filter(([, m]) => m)
    .sort((a, b) => Number(a[1][1]) - Number(b[1][1]))
    .map(([k]) => k);
}

export function graphemes(s) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment);
  }
  return Array.from(s);
}

/**
 * Typewriter: types copy into `el`. Missing copy shows its placeholder at once.
 * Returns { done: Promise, finish(), isDone() }.
 */
export function typeText(el, key, v, { speed = 26, onChar, reserve = true } = {}) {
  const s = val(key, v);
  el.classList.add('typing');
  el.classList.toggle('is-draft', isDraft(key, v));
  if (s == null) {
    fill(el, key, v);
    el.classList.remove('typing');
    return { done: Promise.resolve(), finish() {}, isDone: () => true };
  }
  el.textContent = '';
  el.classList.remove('has-ph');
  const chars = graphemes(s);
  const shown = document.createTextNode('');
  const rest = document.createElement('span');
  rest.className = 'untyped';
  el.append(shown, rest);
  if (reserve) rest.textContent = s;
  let i = 0;
  let timer = null;
  let resolve;
  let finished = false;
  const done = new Promise((r) => { resolve = r; });
  const end = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    el.textContent = s;
    el.classList.remove('typing');
    resolve();
  };
  const step = () => {
    if (finished) return;
    if (i >= chars.length) { end(); return; }
    const ch = chars[i++];
    shown.data += ch;
    if (reserve) rest.textContent = chars.slice(i).join('');
    if (onChar && ch.trim() && i % 2 === 1) onChar(ch);
    const pause = /[.!?…]/.test(ch) ? speed * 6 : /[,;:]/.test(ch) ? speed * 3 : speed;
    timer = setTimeout(step, pause);
  };
  step();
  return { done, finish: end, isDone: () => finished };
}

/** Parse "DD.MM.YYYY" (or ISO "YYYY-MM-DD") into a local Date at noon. */
export function parseDate(s) {
  if (!s) return null;
  let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(s).trim());
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], 12);
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s).trim());
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12);
  return null;
}
