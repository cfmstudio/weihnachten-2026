// Progress saved on the phone, so closing the tab resumes at the same screen.

const KEY = 'sophie-xmas-2026-v1';

function defaults() {
  return {
    screen: 1,
    step: 0,
    street: { idx: 0, done: false },
    flight: { idx: 0, done: false },
    quizIdx: 0,
    dates: null, // { start: 'YYYY-MM-DD' }
    datesConfirmed: false,
    muted: false,
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults(), ...JSON.parse(raw) };
  } catch (e) { /* private mode etc. */ }
  return defaults();
}

export const state = load();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

export function clearAll() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  Object.assign(state, defaults());
}

/** Replay: restart story and games, keep chosen dates and mute setting. */
export function resetForReplay() {
  const keep = { dates: state.dates, datesConfirmed: state.datesConfirmed, muted: state.muted };
  Object.assign(state, defaults(), keep);
  save();
}
