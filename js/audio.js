// Audio: unlocked by the first tap, songs per screen (from content.json) with
// crossfades, a mute toggle, and chiptune sound effects synthesised in code.

const AC = window.AudioContext || window.webkitAudioContext;
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// ---------- songs ----------

class BufferSong {
  /** begin: where in the file the song starts (seconds); it also loops back to there. */
  constructor(engine, buffer, out, begin = 0) {
    this.e = engine;
    this.buffer = buffer;
    this.gain = engine.ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    this.src = null;
    this.begin = Math.max(0, Math.min(buffer.duration - 1, Number(begin) || 0));
    this.offset = this.begin;
    this.startOffset = this.begin;
    this.startTime = 0;
    this.playing = false;
    this.slowed = false;
    this.speed = 1;
  }
  setSpeed(k) {
    this.speed = k;
    if (this.src && !this.slowed) this.src.playbackRate.setTargetAtTime(k, this.e.ctx.currentTime, 0.12);
  }
  start(restart) {
    const ctx = this.e.ctx;
    if (restart) { this.stop(); this.offset = this.begin; }
    if (this.playing) return;
    const s = ctx.createBufferSource();
    s.buffer = this.buffer;
    s.loop = true;
    s.loopStart = this.begin;
    s.loopEnd = this.buffer.duration;
    s.playbackRate.value = this.speed;
    s.connect(this.gain);
    s.start(0, this.offset);
    this.startOffset = this.offset;
    this.startTime = ctx.currentTime;
    this.src = s;
    this.playing = true;
    this.slowed = false;
  }
  stop() {
    if (!this.playing) return;
    const span = this.buffer.duration - this.begin;
    const played = (this.e.ctx.currentTime - this.startTime) * this.speed;
    this.offset = this.begin + ((this.startOffset - this.begin + played) % span);
    try { this.src.stop(); } catch (e) { /* already stopped */ }
    this.src.disconnect();
    this.src = null;
    this.playing = false;
    this.slowed = false;
  }
  /** Record-stop: playback slows down to nothing. */
  tapeStop(sec) {
    if (!this.src) return;
    const now = this.e.ctx.currentTime;
    const p = this.src.playbackRate;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.exponentialRampToValueAtTime(0.02, now + sec);
    this.slowed = true;
  }
  unslow() {
    if (!this.src || !this.slowed) return;
    const now = this.e.ctx.currentTime;
    const p = this.src.playbackRate;
    p.cancelScheduledValues(now);
    p.setValueAtTime(this.speed, now);
    this.slowed = false;
  }
}

/** Placeholder song: a looping chiptune band, used while the MP3 is missing. */
class ChipSong {
  constructor(engine, score, out) {
    this.e = engine;
    this.score = score;
    const ctx = engine.ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    this.bus = ctx.createGain();
    this.bus.connect(this.gain);
    if (score.reverb) {
      // a soft hall: synthetic impulse response (decaying stereo noise)
      const secs = score.reverb.seconds || 2.6;
      const len = Math.floor(ctx.sampleRate * secs);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      const conv = ctx.createConvolver();
      conv.buffer = ir;
      const wet = ctx.createGain();
      wet.gain.value = score.reverb.wet ?? 0.4;
      this.bus.connect(conv);
      conv.connect(wet).connect(this.gain);
    }
    if (score.echo) {
      // soft echo for the chill intro
      const d = ctx.createDelay(1);
      d.delayTime.value = score.echo.time;
      const fb = ctx.createGain();
      fb.gain.value = score.echo.feedback;
      const wet = ctx.createGain();
      wet.gain.value = score.echo.wet;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      this.bus.connect(d);
      d.connect(lp).connect(fb).connect(d);
      lp.connect(wet).connect(this.gain);
    }
    this.playing = false;
    this.pos = 0; // in steps (1 step = 1/4 beat)
    this.speed = 1;
    this.slowed = false;
  }
  get stepDur() { return 60 / this.score.bpm / 4 / this.speed; }
  start(restart) {
    if (restart) { this.stop(); this.pos = 0; }
    if (this.playing) return;
    this.playing = true;
    this.slowed = false;
    this.next = this.e.ctx.currentTime + 0.06;
    this.timer = setInterval(() => this.schedule(), 25);
    this.schedule();
  }
  stop() {
    if (!this.playing) return;
    clearInterval(this.timer);
    this.playing = false;
  }
  tapeStop() { this.slowed = true; }
  unslow() { this.slowed = false; }
  setSpeed(k) { this.speed = k; }
  schedule() {
    const ctx = this.e.ctx;
    while (this.next < ctx.currentTime + 0.2) {
      if (!this.slowed) {
        const evs = this.score.steps[this.pos % this.score.length];
        if (evs) evs.forEach((ev) => this.play(ev, this.next));
      }
      this.pos++;
      this.next += this.stepDur;
    }
  }
  /** A breathy flute: soft harmonics, a little chiff of air, delayed vibrato. */
  flute(ev, t, spec) {
    const ctx = this.e.ctx;
    const f = midi(ev.n);
    const dur = ev.d * this.stepDur * (spec.legato || 0.97);
    if (!this.e.fluteWave) {
      const imag = new Float32Array([0, 1, 0.38, 0.11, 0.05, 0.02]);
      this.e.fluteWave = ctx.createPeriodicWave(new Float32Array(imag.length), imag);
    }
    const v = spec.vol;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(v * 1.12, t + 0.05);
    out.gain.linearRampToValueAtTime(v, t + 0.12);
    out.gain.setValueAtTime(v, t + Math.max(0.13, dur - 0.14));
    out.gain.linearRampToValueAtTime(0, t + dur + 0.08);
    out.connect(this.bus);
    const o = ctx.createOscillator();
    o.setPeriodicWave(this.e.fluteWave);
    o.frequency.setValueAtTime(f * 0.985, t);
    o.frequency.linearRampToValueAtTime(f, t + 0.06);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.1;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(0, t + 0.22);
    depth.gain.linearRampToValueAtTime(f * 0.0065, t + 0.6);
    lfo.connect(depth).connect(o.frequency);
    o.connect(out);
    // breath noise, strongest at the start of each note
    const n = ctx.createBufferSource();
    n.buffer = this.e.noiseBuf;
    n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.min(9000, f * 2.2);
    bp.Q.value = 0.9;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(v * 0.55, t + 0.02);
    ng.gain.exponentialRampToValueAtTime(v * 0.09, t + 0.18);
    ng.gain.setValueAtTime(v * 0.09, t + Math.max(0.19, dur - 0.1));
    ng.gain.linearRampToValueAtTime(0, t + dur + 0.06);
    n.connect(bp).connect(ng).connect(this.bus);
    const end = t + dur + 0.12;
    [o, lfo].forEach((x) => { x.start(t); x.stop(end); });
    n.start(t, Math.random() * 0.5);
    n.stop(end);
  }

  /** Warm, slow pad (two detuned soft oscillators). */
  pad(ev, t, spec) {
    const ctx = this.e.ctx;
    const dur = ev.d * this.stepDur;
    const g = ctx.createGain();
    const v = spec.vol;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + Math.min(0.6, dur * 0.4));
    g.gain.setValueAtTime(v, t + dur * 0.8);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.5);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    g.connect(lp).connect(this.bus);
    [-6, 6].forEach((det) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = midi(ev.n);
      o.detune.value = det;
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.55);
    });
  }

  noiseHit(t, type, freq, vol, len) {
    const ctx = this.e.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.e.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(g).connect(this.bus);
    src.start(t, Math.random() * 0.5, len + 0.02);
  }
  play(ev, t) {
    const ctx = this.e.ctx;
    const inst = this.score.inst;
    if (ev.ch === 'hat') { this.noiseHit(t, 'highpass', 7500, inst.hat || 0.04, 0.05); return; }
    if (ev.ch === 'snare') {
      this.noiseHit(t, 'bandpass', 1900, inst.snare || 0.18, 0.13);
      return;
    }
    if (ev.ch === 'kick') {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(inst.kick || 0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g).connect(this.bus);
      o.start(t);
      o.stop(t + 0.17);
      return;
    }
    const spec = inst[ev.ch] || { type: 'square', vol: 0.06 };
    if (spec.type === 'flute') { this.flute(ev, t, spec); return; }
    if (spec.type === 'pad') { this.pad(ev, t, spec); return; }
    const dur = ev.d * this.stepDur * (spec.legato || 0.95);
    const o = ctx.createOscillator();
    o.type = spec.type;
    o.frequency.value = midi(ev.n);
    if (spec.detune) o.detune.value = spec.detune;
    if (spec.vib) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = 5.5;
      lg.gain.value = spec.vib;
      l.connect(lg).connect(o.frequency);
      l.start(t + 0.08);
      l.stop(t + dur + 0.05);
    }
    const g = ctx.createGain();
    const v = spec.vol;
    const a = spec.attack || 0.005;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    if (spec.pluck) g.gain.exponentialRampToValueAtTime(Math.max(0.0005, v * 0.08), t + Math.max(a + 0.01, dur));
    else {
      g.gain.setValueAtTime(v * 0.8, t + Math.max(a + 0.01, dur * 0.6));
      g.gain.linearRampToValueAtTime(0, t + dur);
    }
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}

/** parts: { channel: [[midi|null, beats], ...] }, drums: { kick|snare|hat: 'x...' pattern in 1/4-beat steps } */
function compile(bpm, parts, inst, { drums, echo, reverb } = {}) {
  const steps = [];
  let len = 0;
  Object.entries(parts).forEach(([ch, list]) => {
    let p = 0;
    list.forEach(([n, beats]) => {
      const d = Math.max(1, Math.round(beats * 4));
      if (n != null) (steps[p] = steps[p] || []).push({ ch, n, d });
      p += d;
    });
    len = Math.max(len, p);
  });
  if (drums) {
    Object.entries(drums).forEach(([ch, pat]) => {
      for (let p = 0; p < len; p++) if (pat[p % pat.length] === 'x') (steps[p] = steps[p] || []).push({ ch, d: 1 });
    });
  }
  return { bpm, steps, length: len, inst, echo, reverb };
}

/** Chord tones as a broken arpeggio, `per` notes per beat, for `beats` beats. */
function arpeggio(chord, beats, per = 2, oct = 0) {
  const out = [];
  const n = Math.round(beats * per);
  for (let i = 0; i < n; i++) out.push([chord[i % chord.length] + oct, 1 / per]);
  return out;
}
const CH = { C: [60, 64, 67, 72], F: [60, 65, 69, 72], G: [59, 62, 67, 71], Am: [57, 60, 64, 69], D: [62, 66, 69, 74] };
const ROOT = { C: 36, F: 41, G: 43, Am: 45, D: 38 };

// Public-domain melodies as chiptune placeholders.
function placeholderScore(name) {
  if (name === 'intro') {
    // Silent Night on a soft flute, in F, with harp arpeggios, a warm pad and a hall
    const T = 5; // transpose up a fourth, into a sweet flute register
    const G = 67, A = 69, E = 64, D5 = 74, B = 71, C5 = 72, F5 = 77, E5 = 76, C4 = 60, F = 65, D = 62;
    const melody = [
      [G, 1.5], [A, 0.5], [G, 1], [E, 3], [G, 1.5], [A, 0.5], [G, 1], [E, 3],
      [D5, 2], [D5, 1], [B, 3], [C5, 2], [C5, 1], [G, 3],
      [A, 2], [A, 1], [C5, 1.5], [B, 0.5], [A, 1], [G, 1.5], [A, 0.5], [G, 1], [E, 3],
      [A, 2], [A, 1], [C5, 1.5], [B, 0.5], [A, 1], [G, 1.5], [A, 0.5], [G, 1], [E, 3],
      [D5, 2], [D5, 1], [F5, 1.5], [D5, 0.5], [B, 1], [C5, 3], [E5, 3],
      [C5, 1.5], [G, 0.5], [E, 1], [G, 1.5], [F, 0.5], [D, 1], [C4, 6],
    ];
    const lead = melody.map(([n, b]) => [n + T, b]);
    lead.push([null, 3]);
    const bars = 'C C C C G G C C F F C C F F C C G G C C C G C C C'.split(' ');
    const chordT = (c) => CH[c].map((n) => n + T);
    const harp = bars.flatMap((c) => arpeggio(chordT(c), 3, 2, -12));
    const pad = bars.flatMap((c) => [[chordT(c)[0] - 12, 3]]);
    const pad2 = bars.flatMap((c) => [[chordT(c)[2] - 12, 3]]);
    const bass = bars.flatMap((c) => [[ROOT[c] + T, 3]]);
    return compile(66, { lead, harp, pad, pad2, bass }, {
      lead: { type: 'flute', vol: 0.16, legato: 0.98 },
      harp: { type: 'triangle', vol: 0.045, pluck: true, legato: 1.6 },
      pad: { type: 'pad', vol: 0.03 },
      pad2: { type: 'pad', vol: 0.025 },
      bass: { type: 'triangle', vol: 0.09, attack: 0.04, legato: 0.9 },
    }, { reverb: { seconds: 2.8, wet: 0.45 } });
  }

  if (name === 'game' || name === 'jingle' || name === 'deck') {
    // jingle: Jingle Bells (the street) · deck: Deck the Halls (from Santa's idea through the flight), with drums
    const E = 76, D = 74, C = 72, G = 79, F = 77, B4 = 71, A = 81, B = 83, C6 = 84, Fs = 78;
    const jb = [[E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4],
      [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5]];
    const jingle = [...jb, [E, 1], [D, 1], [D, 1], [E, 1], [D, 2], [G, 2], ...jb, [G, 1], [G, 1], [F, 1], [D, 1], [C, 4]];
    const l1 = [[G, 1.5], [F, 0.5], [E, 1], [D, 1], [C, 1], [D, 1], [E, 1], [C, 1],
      [D, 0.5], [E, 0.5], [F, 0.5], [D, 0.5], [E, 1.5], [D, 0.5], [C, 1], [B4, 1], [C, 2]];
    const l3 = [[D, 1.5], [E, 0.5], [F, 1], [D, 1], [E, 1.5], [F, 0.5], [G, 1], [D, 1],
      [E, 0.5], [Fs, 0.5], [G, 1], [A, 0.5], [B, 0.5], [C6, 1], [B, 1], [A, 1], [G, 2]];
    const l4 = [[G, 1.5], [F, 0.5], [E, 1], [D, 1], [C, 1], [D, 1], [E, 1], [C, 1],
      [A, 0.5], [A, 0.5], [A, 0.5], [A, 0.5], [G, 1.5], [F, 0.5], [E, 1], [D, 1], [C, 2]];
    const jbBars = 'C C C C F C D G C C C C F C G C'.split(' ');
    const dtBars = 'C C G C C C G C G C D G C C F C'.split(' ');
    const lead = name === 'jingle' ? jingle : name === 'deck' ? [...l1, ...l1, ...l3, ...l4] : [...jingle, ...l1, ...l1, ...l3, ...l4];
    const allBars = name === 'jingle' ? jbBars : name === 'deck' ? dtBars : [...jbBars, ...dtBars];
    const bass = allBars.flatMap((c) => { const r = ROOT[c] + 12; return [[r, 0.5], [r + 7, 0.5], [r + 12, 0.5], [r + 7, 0.5], [r, 0.5], [r + 7, 0.5], [r + 12, 0.5], [r + 7, 0.5]]; });
    const arp = allBars.flatMap((c) => arpeggio(CH[c], 4, 4, 12));
    return compile(168, { lead, bass, arp }, {
      lead: { type: 'square', vol: 0.065 },
      arp: { type: 'square', vol: 0.014, pluck: true, legato: 1 },
      bass: { type: 'triangle', vol: 0.22 },
      kick: 0.4, snare: 0.13, hat: 0.035,
    }, { drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.' } });
  }

  // celebrate: Joy to the World, big and bright
  const C6 = 84, B5 = 83, A5 = 81, G5 = 79, F5 = 77, E5 = 76, D5 = 74, C5 = 72;
  const lead = [
    [C6, 1], [B5, 0.75], [A5, 0.25], [G5, 1.5], [F5, 0.5], [E5, 1], [D5, 1], [C5, 1.5], [G5, 0.5],
    [A5, 1.5], [A5, 0.5], [B5, 1.5], [B5, 0.5], [C6, 1.5], [C6, 0.5],
    [C6, 0.5], [B5, 0.5], [A5, 0.5], [G5, 0.5], [G5, 0.75], [F5, 0.25], [E5, 0.5], [C6, 0.5],
    [C6, 0.5], [B5, 0.5], [A5, 0.5], [G5, 0.5], [G5, 0.75], [F5, 0.25], [E5, 0.5], [E5, 0.5],
    [E5, 0.5], [E5, 0.5], [E5, 0.5], [E5, 0.25], [F5, 0.25], [G5, 1.5], [F5, 0.25], [E5, 0.25],
    [D5, 0.5], [D5, 0.5], [D5, 0.5], [D5, 0.25], [E5, 0.25], [F5, 1.5], [E5, 0.25], [D5, 0.25],
    [C5, 0.5], [C6, 1], [A5, 0.5], [G5, 0.75], [F5, 0.25], [E5, 0.5], [F5, 0.5], [E5, 1], [D5, 1], [C5, 2],
  ];
  const harmony = lead.map(([n, b]) => [n - 12, b]);
  const bars = 'C C G C F G C C C C C C C G G C C G C C'.split(' ');
  const bass = bars.flatMap((c) => { const r = ROOT[c] + 12; return [[r, 0.5], [r + 12, 0.5], [r, 0.5], [r + 12, 0.5]]; });
  const arp = bars.flatMap((c) => arpeggio(CH[c], 2, 4, 12));
  return compile(152, { lead, harmony, bass, arp }, {
    lead: { type: 'square', vol: 0.07, vib: 4 },
    harmony: { type: 'triangle', vol: 0.09 },
    arp: { type: 'square', vol: 0.016, pluck: true, legato: 1 },
    bass: { type: 'triangle', vol: 0.22 },
    kick: 0.42, snare: 0.15, hat: 0.04,
  }, { drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' } });
}

// ---------- engine ----------

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
    this.muted = false;
    this.cfg = { songs: {}, screens: {} };
    this.songs = {};
    this.want = null; // current screen audio config
    this.stopTimers = {};
    this.delayTimer = null;
    this.loops = new Set();
  }

  init(cfg) {
    this.cfg = cfg || this.cfg;
    if (!AC) return;
    this.ctx = new AC();
    this.buildGraph();
    Object.entries(this.cfg.songs || {}).forEach(([name, url]) => this.load(name, url));

    // Back from another app, iOS often leaves the audio dead: 'interrupted', or claiming 'running' but silent.
    // So: try to resume at once, and on her first touch afterwards rebuild the audio inside that touch
    // (always allowed) and carry every song on from where it was.
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx || !this.unlocked) return;
      if (document.hidden) { this.away = true; this.ctx.suspend().catch(() => {}); return; }
      this.ctx.resume().catch(() => {});
    });
    window.addEventListener('pagehide', () => { if (this.unlocked) this.away = true; });
    ['pointerdown', 'touchend', 'keydown'].forEach((n) => window.addEventListener(n, () => {
      if (!this.ctx || !this.unlocked) return;
      if (this.away) { this.away = false; this.revive(); } else if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    }, { capture: true, passive: true }));
  }

  /** The volume nodes and the noise buffer for the current context. */
  buildGraph() {
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.music = this.ctx.createGain();
    this.music.gain.value = this.cfg.musicVolume ?? 0.8;
    this.music.connect(this.master);
    this.fx = this.ctx.createGain();
    this.fx.gain.value = this.cfg.effectsVolume ?? 0.7;
    this.fx.connect(this.master);
    this.master.gain.value = this.muted ? 0 : 1;
    const n = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, n, n);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }

  /** A fresh audio context (inside a touch), with every song continuing from where it was. */
  revive() {
    try {
      Object.values(this.songs).forEach((s) => { try { s.stop(); } catch (e) { /* fine */ } });
      const old = this.ctx;
      this.ctx = new AC();
      try { old.close(); } catch (e) { /* fine */ }
      this.buildGraph();
      const fresh = {};
      Object.entries(this.songs).forEach(([name, s]) => {
        let ns;
        if (s instanceof BufferSong) { ns = new BufferSong(this, s.buffer, this.music, s.begin); ns.offset = s.offset; } else { ns = new ChipSong(this, s.score, this.music); ns.pos = s.pos; ns.placeholder = s.placeholder; }
        ns.speed = s.speed || 1;
        fresh[name] = ns;
      });
      this.songs = fresh;
      this.unlocked = false;
      this.unlock(true);
      const cfg = this.want;
      if (cfg && cfg.song && this.songs[cfg.song]) {
        const song = this.songs[cfg.song];
        song.start(false);
        this.ramp(song.gain.gain, cfg.volume ?? 0.8, 0.25);
      }
    } catch (e) { console.error(e); }
  }

  /** spec: "path.mp3" or { "file": "path.mp3", "start": seconds } */
  async load(name, spec) {
    let song = null;
    const url = typeof spec === 'string' ? spec : spec && spec.file;
    const begin = typeof spec === 'object' && spec ? spec.start : 0;
    try {
      if (!url || url === 'builtin') throw new Error('built-in chiptune');
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      const buf = await res.arrayBuffer();
      const audioBuf = await new Promise((ok, fail) => this.ctx.decodeAudioData(buf, ok, fail));
      song = new BufferSong(this, audioBuf, this.music, begin);
    } catch (e) {
      song = new ChipSong(this, placeholderScore(name), this.music);
      song.placeholder = true;
    }
    this.songs[name] = song;
    if (this.unlocked && this.want && this.want.song === name) this.apply(false);
  }

  /** Must run inside a user gesture (the tap on screen 1). */
  unlock(quiet = false) {
    if (!this.ctx) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ignore */ }
    this.ctx.resume().catch(() => {}); // a still-waiting resume of a replaced context just gives up quietly
    const b = this.ctx.createBuffer(1, 1, 22050);
    const s = this.ctx.createBufferSource();
    s.buffer = b;
    s.connect(this.ctx.destination);
    s.start(0);
    this.unlocked = true;
    if (this.want && !quiet) this.apply(true);
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(m ? 0 : 1, now + 0.08);
  }

  /** Mario Kart style "final lap": the current music speeds up (on) or goes back to normal (off). */
  /** Everything that plays stops right now (a hard cut for a big impact). */
  cutAll() {
    Object.values(this.songs).forEach((s) => { if (s.playing) { this.ramp(s.gain.gain, 0, 0.04); setTimeout(() => s.stop(), 80); } });
  }

  finalLap(on) {
    const k = on ? (this.cfg.finalLapSpeed || 1.15) : 1;
    if (Boolean(on) === Boolean(this.lap)) return;
    this.lap = Boolean(on);
    Object.values(this.songs).forEach((s) => s.setSpeed && s.setSpeed(k));
    if (on) this.sfx('finallap');
  }

  /** Called on every screen change. */
  screen(n) {
    const cfg = (this.cfg.screens || {})[String(n)] || { song: null };
    const prev = this.want;
    this.want = cfg;
    if (!this.unlocked || !this.ctx) return;
    this.apply(prev && prev.song !== cfg.song);
  }

  ramp(param, to, sec) {
    const now = this.ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(to, now + Math.max(0.02, sec));
  }

  apply() {
    const cfg = this.want || { song: null };
    const xf = this.cfg.crossfadeSeconds ?? 1.5;
    clearTimeout(this.delayTimer);

    Object.entries(this.songs).forEach(([name, s]) => {
      if (name === cfg.song) return;
      if (!s.playing) return;
      this.ramp(s.gain.gain, 0, xf);
      clearTimeout(this.stopTimers[name]);
      this.stopTimers[name] = setTimeout(() => {
        if (this.want && this.want.song === name) return;
        s.stop();
      }, xf * 1000 + 100);
    });

    if (!cfg.song) return;
    const s = this.songs[cfg.song];
    if (!s) return; // still loading; load() calls apply() again
    clearTimeout(this.stopTimers[cfg.song]);
    const vol = cfg.volume ?? 0.8;

    if (cfg.recordStop) {
      if (s.playing) {
        s.tapeStop(0.7);
        this.ramp(s.gain.gain, 0, 0.8);
      }
      return;
    }

    const go = () => {
      const fresh = !s.playing;
      s.start(Boolean(cfg.restart && fresh));
      if (s.slowed) {
        s.unslow();
        this.ramp(s.gain.gain, vol, 0.05);
      } else {
        const fade = cfg.fadeIn != null ? cfg.fadeIn : fresh ? Math.min(0.6, xf) : xf * 0.6;
        this.ramp(s.gain.gain, vol, fade);
      }
    };
    if (cfg.delay && !s.playing) this.delayTimer = setTimeout(go, cfg.delay * 1000);
    else if (cfg.delay && s.slowed) this.delayTimer = setTimeout(go, cfg.delay * 1000);
    else go();
  }

  // ---------- sound effects ----------

  tone({ type = 'square', f0 = 440, f1 = null, dur = 0.1, vol = 0.2, at = 0, attack = 0.004, curve = 'exp', vib = 0 }) {
    if (!this.unlocked) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 != null) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      else o.frequency.linearRampToValueAtTime(f1, t + dur);
    }
    if (vib) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = 14;
      lg.gain.value = vib;
      l.connect(lg).connect(o.frequency);
      l.start(t); l.stop(t + dur);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.fx);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise({ dur = 0.2, vol = 0.2, at = 0, type = 'bandpass', f0 = 1000, f1 = null, q = 1, attack = 0.005 }) {
    if (!this.unlocked) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 != null) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.fx);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  sfx(name, o = {}) {
    if (!this.unlocked || !this.ctx) return;
    const p = o.pitch || 1;
    const T = (x) => this.tone(x);
    const N = (x) => this.noise(x);
    switch (name) {
      case 'tap': T({ f0: 700 * p, dur: 0.05, vol: 0.08 }); break;
      case 'blip': T({ f0: (520 + Math.random() * 260) * p, dur: 0.035, vol: 0.045 }); break;
      case 'button': T({ f0: 880, dur: 0.05, vol: 0.12 }); T({ f0: 1320, dur: 0.08, vol: 0.12, at: 0.05 }); break;
      case 'back': T({ f0: 660, dur: 0.05, vol: 0.07 }); T({ f0: 440, dur: 0.06, vol: 0.07, at: 0.04 }); break;
      case 'boing': T({ f0: 180 * p, f1: 720 * p, dur: 0.2, vol: 0.2 }); T({ type: 'triangle', f0: 90 * p, f1: 360 * p, dur: 0.22, vol: 0.25 }); break;
      case 'coin': T({ f0: 988, dur: 0.08, vol: 0.14 }); T({ f0: 1319, dur: 0.35, vol: 0.14, at: 0.075 }); break;
      case 'scratch': {
        // wicka-wicka: the record pushed back and forth, then dragged to a stop
        const moves = [[500, 3800, 0.09], [3800, 500, 0.08], [600, 4200, 0.07], [4200, 400, 0.07], [500, 3500, 0.06], [3500, 300, 0.16]];
        let at = 0;
        moves.forEach(([a, b, d]) => {
          N({ f0: a, f1: b, dur: d + 0.03, vol: 1.0, q: 7, at, attack: 0.004 });
          T({ type: 'sawtooth', f0: a / 9, f1: b / 9, dur: d + 0.02, vol: 0.22, at, curve: 'exp' });
          at += d;
        });
        T({ type: 'sawtooth', f0: 330, f1: 22, dur: 0.85, vol: 0.32, at: at + 0.02 });
        N({ type: 'lowpass', f0: 2500, f1: 90, dur: 0.85, vol: 0.45, q: 1.5, at: at + 0.02 });
        T({ type: 'sine', f0: 90, f1: 30, dur: 0.25, vol: 0.6, at: at + 0.85 });
        break;
      }
      case 'riser':
        N({ f0: 250, f1: 5000, dur: 1.0, vol: 0.45, q: 2, attack: 0.9 });
        T({ type: 'sawtooth', f0: 110, f1: 880, dur: 1.0, vol: 0.09, curve: 'lin', attack: 0.9 });
        T({ type: 'square', f0: 220, f1: 1760, dur: 1.0, vol: 0.04, curve: 'lin', attack: 0.9 });
        break;
      case 'burst':
        N({ type: 'lowpass', f0: 4000, f1: 120, dur: 0.9, vol: 0.55, q: 0.5 });
        T({ f0: 160, f1: 40, dur: 0.5, vol: 0.25 });
        for (let i = 0; i < 8; i++) T({ f0: 1200 + Math.random() * 2000, dur: 0.06, vol: 0.05, at: 0.1 + i * 0.06 });
        break;
      case 'robot':
        for (let i = 0; i < 6; i++) {
          const f = 500 + Math.random() * 1500;
          T({ type: i % 2 ? 'sine' : 'square', f0: f, f1: f * (Math.random() < 0.5 ? 1.6 : 0.6), dur: 0.07, vol: 0.09, at: i * 0.085 });
        }
        break;
      case 'mad':
        T({ type: 'sawtooth', f0: 120, f1: 90, dur: 0.55, vol: 0.18, vib: 18 });
        T({ f0: 60, f1: 45, dur: 0.55, vol: 0.12 });
        break;
      case 'steam': N({ type: 'highpass', f0: 3500, f1: 6000, dur: 0.7, vol: 0.12, attack: 0.05 }); break;
      case 'stomp':
        T({ type: 'sine', f0: 160, f1: 38, dur: 0.18, vol: 0.5 });
        N({ type: 'lowpass', f0: 700, f1: 100, dur: 0.12, vol: 0.3 });
        break;
      case 'thud':
        T({ type: 'sine', f0: 150 * p, f1: 42, dur: 0.13, vol: 0.5 });
        N({ type: 'lowpass', f0: 1800 * p, f1: 200, dur: 0.08, vol: 0.25 });
        break;
      case 'slam':
        T({ type: 'sine', f0: 88, f1: 30, dur: 1.1, vol: 0.65 });
        T({ type: 'sawtooth', f0: 92, f1: 44, dur: 0.7, vol: 0.16 });
        N({ type: 'lowpass', f0: 3200, f1: 90, dur: 0.5, vol: 0.4, q: 0.6 });
        break;
      case 'warp': // stars stretch, then the jump
        T({ type: 'sawtooth', f0: 70, f1: 520, dur: 0.55, vol: 0.14, curve: 'lin', attack: 0.4 });
        N({ f0: 200, f1: 6000, dur: 0.6, vol: 0.32, q: 1.4, attack: 0.5 });
        T({ type: 'sine', f0: 170, f1: 32, dur: 0.9, vol: 0.55, at: 0.55 });
        N({ type: 'highpass', f0: 5000, f1: 900, dur: 1.1, vol: 0.2, at: 0.55 });
        break;
      case 'unwarp':
        N({ f0: 5000, f1: 160, dur: 0.5, vol: 0.32, q: 1 });
        T({ type: 'sine', f0: 420, f1: 46, dur: 0.45, vol: 0.4 });
        break;
      case 'sigh':
        N({ f0: 1400, f1: 450, dur: 1.1, vol: 0.18, q: 1.5, attack: 0.15 });
        T({ type: 'triangle', f0: 520, f1: 210, dur: 0.95, vol: 0.12, curve: 'lin', attack: 0.1 });
        break;
      case 'wrong': T({ f0: 230, dur: 0.12, vol: 0.15 }); T({ f0: 150, dur: 0.3, vol: 0.15, at: 0.12 }); break;
      case 'right': [784, 988, 1175, 1568].forEach((f, i) => T({ f0: f, dur: 0.12, vol: 0.12, at: i * 0.07 })); break;
      case 'pop': T({ type: 'sine', f0: 300, f1: 1100, dur: 0.1, vol: 0.25 }); break;
      case 'poof': N({ f0: 900, f1: 250, dur: 0.3, vol: 0.25, q: 0.8 }); break;
      case 'whoosh': N({ f0: 300, f1: 2500, dur: 0.35, vol: 0.2, q: 1.2, attack: 0.12 }); break;
      case 'ding': T({ type: 'triangle', f0: 1568, dur: 0.6, vol: 0.2 }); T({ type: 'triangle', f0: 2093, dur: 0.8, vol: 0.14, at: 0.1 }); break;
      case 'select': T({ f0: 600 * p, dur: 0.04, vol: 0.06 }); break;
      case 'error': T({ type: 'sawtooth', f0: 110, dur: 0.2, vol: 0.12 }); break;
      case 'step': N({ type: 'lowpass', f0: 500, dur: 0.04, vol: 0.06 }); break;
      case 'sparkle': for (let i = 0; i < 5; i++) T({ type: 'triangle', f0: 1500 + i * 250, dur: 0.08, vol: 0.06, at: i * 0.05 }); break;
      case 'shutter': N({ type: 'highpass', f0: 2000, dur: 0.04, vol: 0.25 }); N({ type: 'highpass', f0: 1500, dur: 0.05, vol: 0.2, at: 0.08 }); break;
      case 'takeoff': N({ f0: 200, f1: 1800, dur: 1.0, vol: 0.18, attack: 0.3 }); T({ type: 'sawtooth', f0: 80, f1: 160, dur: 1, vol: 0.08 }); break;
      case 'land':
        T({ type: 'sine', f0: 140, f1: 50, dur: 0.15, vol: 0.4 });
        N({ f0: 2000, f1: 800, dur: 0.35, vol: 0.12, at: 0.05 });
        break;
      case 'beam': T({ type: 'sine', f0: 200, f1: 1600, dur: 0.9, vol: 0.15, curve: 'lin', vib: 40 }); break;
      case 'boom':
        T({ type: 'sine', f0: 110, f1: 28, dur: 0.9, vol: 0.6 });
        T({ f0: 55, f1: 40, dur: 0.35, vol: 0.18 });
        N({ type: 'lowpass', f0: 2600, f1: 70, dur: 1.1, vol: 0.5, q: 0.6 });
        [1047, 1319, 1568, 2093].forEach((f, i) => T({ type: 'triangle', f0: f, dur: 0.5, vol: 0.05, at: 0.05 + i * 0.04 }));
        break;
      case 'powerup':
        [60, 64, 67, 72, 76, 79, 84, 88, 91].forEach((n, i) => {
          T({ f0: midi(n), dur: 0.09, vol: 0.1, at: i * 0.055 });
          T({ f0: midi(n), dur: 0.09, vol: 0.035, at: 0.32 + i * 0.055 });
        });
        break;
      case 'hohoho': this.robotVoice([152, 142, 128]); break;
      case 'cough':
        N({ type: 'lowpass', f0: 900, f1: 180, dur: 0.2, vol: 0.5, q: 0.7 });
        T({ f0: 72, f1: 44, dur: 0.16, vol: 0.22 });
        break;
      case 'squeak': T({ type: 'triangle', f0: 1200 + Math.random() * 600, f1: 1800, dur: 0.07, vol: 0.06 }); break;
      case 'finallap': {
        [72, 76, 79, 84, 76, 79, 84, 88].forEach((n, i) => T({ f0: midi(n), dur: 0.09, vol: 0.12, at: i * 0.065 }));
        T({ f0: midi(91), dur: 0.5, vol: 0.1, at: 0.55, vib: 8 });
        T({ type: 'triangle', f0: midi(67), dur: 0.5, vol: 0.18, at: 0.55 });
        break;
      }
      case 'whee': T({ type: 'triangle', f0: 600, f1: 1800, dur: 0.25, vol: 0.12 }); break;
      case 'chime': [1047, 1319, 1568, 2093].forEach((f, i) => T({ type: 'triangle', f0: f, dur: 0.35, vol: 0.07, at: i * 0.09 })); break;
      case 'honk': [0, 0.2].forEach((at) => { T({ f0: 440, dur: 0.14, vol: 0.12, at }); T({ f0: 554, dur: 0.14, vol: 0.1, at }); }); break;
      case 'tram': T({ f0: 1568, dur: 0.12, vol: 0.1 }); T({ f0: 1568, dur: 0.12, vol: 0.1, at: 0.18 }); break;
      case 'fanfare': {
        const seq = [[72, 0.12], [76, 0.12], [79, 0.12], [84, 0.36], [79, 0.12], [84, 0.9]];
        let t = 0;
        seq.forEach(([n, d]) => {
          T({ f0: midi(n), dur: d + 0.05, vol: 0.13, at: t });
          T({ type: 'triangle', f0: midi(n - 12), dur: d + 0.05, vol: 0.2, at: t });
          t += d;
        });
        T({ f0: midi(88), dur: 0.9, vol: 0.07, at: t - 0.9, vib: 6 });
        T({ f0: midi(91), dur: 0.9, vol: 0.06, at: t - 0.9, vib: 6 });
        break;
      }
      default: break;
    }
  }

  /** A robot "Ho ho ho": sawtooth through two vowel formants, with a buzzy tremolo. */
  robotVoice(pitches) {
    if (!this.unlocked || !this.ctx) return;
    const ctx = this.ctx;
    pitches.forEach((p, k) => {
      const t = ctx.currentTime + 0.05 + k * 0.34;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(p * 1.08, t);
      o.frequency.exponentialRampToValueAtTime(p * 0.92, t + 0.26);
      const sum = ctx.createGain();
      [[520, 6, 1], [880, 8, 0.6], [2600, 10, 0.12]].forEach(([f, q, v]) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f;
        bp.Q.value = q;
        const g = ctx.createGain();
        g.gain.value = v * 2.6;
        o.connect(bp).connect(g).connect(sum);
      });
      const trem = ctx.createGain();
      trem.gain.value = 0.6;
      const lfo = ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = 34;
      const lg = ctx.createGain();
      lg.gain.value = 0.35;
      lfo.connect(lg).connect(trem.gain);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.32, t + 0.03);
      env.gain.setValueAtTime(0.3, t + 0.2);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      sum.connect(trem).connect(env).connect(this.fx);
      [o, lfo].forEach((x) => { x.start(t); x.stop(t + 0.32); });
    });
  }

  /** A continuous sound (plane engine). Returns { stop() }. */
  engine() {
    if (!this.unlocked || !this.ctx) return { stop() {}, set() {} };
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuf;
    n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 350;
    bp.Q.value = 0.8;
    const whine = ctx.createOscillator();
    whine.type = 'triangle';
    whine.frequency.value = 520;
    const wg = ctx.createGain();
    wg.gain.value = 0.05;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.5);
    n.connect(bp).connect(g);
    whine.connect(wg).connect(g);
    g.connect(this.fx);
    n.start(t);
    whine.start(t);
    let done = false;
    return {
      set: (k) => {
        const now = ctx.currentTime;
        bp.frequency.setTargetAtTime(350 + 1500 * k, now, 0.15);
        whine.frequency.setTargetAtTime(520 + 900 * k, now, 0.2);
      },
      stop: () => {
        if (done) return;
        done = true;
        const now = ctx.currentTime;
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        [n, whine].forEach((x) => x.stop(now + 0.5));
      },
    };
  }
}

export const audio = new AudioEngine();
