// Original soundtrack, composed in code. Three loops of the same length, tempo and key, so they can be
// mixed live: "lobby" (tense, waiting), "game" (driving beat) and "heat" (extra layer for heavy fighting).
// This is the source of the files in music/ and is not loaded by the game. See README for how to render them.
const BPM = 140, S = 60 / BPM / 4, BARS = 16, LEN = BARS * 16 * S, RATE = 32000, TAIL = 2;
const hz = m => 440 * 2 ** ((m - 69) / 12);
// two bars per chord: Dm Dm Bb C | Dm Dm Gm A
const CH = [[38, 3, 7], [38, 3, 7], [34, 4, 7], [36, 4, 7], [38, 3, 7], [38, 3, 7], [31, 3, 7], [33, 4, 7]];

function kit(c, out) {
  const nb = c.createBuffer(1, RATE, RATE), d = nb.getChannelData(0); let r = 9; for (let i = 0; i < d.length; i++) { r = (r * 16807) % 2147483647; d[i] = r / 1073741823.5 - 1; }
  const pump = c.createGain(); pump.connect(out); // everything tonal ducks under the kick
  const echo = c.createDelay(1), fb = c.createGain(), wet = c.createGain(); echo.delayTime.value = 3 * S; fb.gain.value = .38; wet.gain.value = .3; echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(pump);
  const env = (t, a, v, len, to = pump) => { const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(to); return g; };
  const pan = (p, to) => { const n = c.createStereoPanner(); n.pan.value = p; n.connect(to); return n; };
  const osc = (type, f, t, len, to, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(t + len + .02); return o; };
  const filt = (type, f, q, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const noise = (t, len, to, off = 0) => { const s = c.createBufferSource(); s.buffer = nb; s.connect(to); s.start(t, off, len); };
  return {
    kick(t, v = 1) {
      const o = osc('sine', 150, t, .3, env(t, .002, v, .3, out)); o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(46, t + .09);
      noise(t, .012, filt('highpass', 1800, .5, env(t, .001, v * .35, .014, out)));
      pump.gain.setValueAtTime(.38, t); pump.gain.linearRampToValueAtTime(1, t + S * 2.6);
    },
    snare(t, v = .5) { noise(t, .2, filt('bandpass', 1900, .6, env(t, .001, v * 1.5, .19, out)), .1); const o = osc('triangle', 210, t, .12, env(t, .001, v * .8, .12, out)); o.frequency.exponentialRampToValueAtTime(140, t + .1); },
    hat(t, v, open) { noise(t, open ? .16 : .04, filt('highpass', 7200, .7, env(t, .001, v, open ? .16 : .04, pan(.25, out))), .3); },
    tom(t, f, v = .6) { const o = osc('sine', f * 1.7, t, .28, env(t, .002, v, .28, pan(f > 110 ? -.4 : .4, out))); o.frequency.setValueAtTime(f * 1.8, t); o.frequency.exponentialRampToValueAtTime(f, t + .1); noise(t, .04, filt('lowpass', 1500, .5, env(t, .001, v * .4, .05, out))); },
    bass(t, m, len, v, bright) { const f = filt('lowpass', 200, 7, env(t, .004, v, len)); f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(170, t + len); osc('sawtooth', hz(m), t, len, f); osc('square', hz(m), t, len, f, 7); osc('sine', hz(m - 0), t, len, env(t, .004, v * .7, len)); },
    pluck(t, m, v, p = 0) { const e = env(t, .003, v, .24, pan(p, pump)), f = filt('lowpass', 3200, 3, e); f.frequency.exponentialRampToValueAtTime(500, t + .2); osc('sawtooth', hz(m), t, .24, f, -6); osc('sawtooth', hz(m), t, .24, f, 6); e.connect(echo); },
    pad(t, notes, len, v, bright) { for (const [i, m] of notes.entries()) { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .3); g.gain.setValueAtTime(v, t + len * .8); g.gain.linearRampToValueAtTime(0, t + len * 1.05); g.connect(pan([-.5, .5, 0][i % 3], pump)); const f = filt('lowpass', bright * .5, 1, g); f.frequency.setValueAtTime(bright * .45, t); f.frequency.linearRampToValueAtTime(bright, t + len); for (const det of [-9, 8]) osc('sawtooth', hz(m), t, len * 1.05, f, det); } },
    stab(t, notes, v) { for (const [i, m] of notes.entries()) { const e = env(t, .006, v, .34, pan([-.35, .35, 0][i % 3], pump)), f = filt('lowpass', 2600, 1.5, e); f.frequency.exponentialRampToValueAtTime(600, t + .3); for (const det of [-11, 0, 10]) osc('sawtooth', hz(m), t, .34, f, det); if (!i) e.connect(echo); } },
    lead(t, m, len, v) { const e = env(t, .012, v, len + .06), f = filt('lowpass', 3600, 2, e); const a = osc('sawtooth', hz(m), t, len + .06, f, -5), b = osc('square', hz(m), t, len + .06, f, 5); for (const o of [a, b]) { o.frequency.setValueAtTime(hz(m) * .97, t); o.frequency.linearRampToValueAtTime(hz(m), t + .03); } e.connect(echo); },
    rise(t, len, v) { const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len); g.gain.linearRampToValueAtTime(0, t + len + .02); g.connect(out); const f = filt('bandpass', 500, 1.2, g); f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(6500, t + len); const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.connect(f); s.start(t); s.stop(t + len + .03); },
    boom(t, v) { const o = osc('sine', 90, t, 1.6, env(t, .004, v, 1.6, out)); o.frequency.exponentialRampToValueAtTime(34, t + .9); noise(t, .9, filt('lowpass', 900, .5, env(t, .003, v * .4, .9, out))); },
  };
}
const tri = ([r, a, b], oct = 24) => [r + oct, r + a + oct, r + b + oct];

const SCORE = {
  lobby(k, at) {
    for (let b = 0; b < BARS; b++) {
      const c = CH[b >> 1], n = tri(c), late = b >= 8;
      if (b % 2 === 0) k.pad(at(b, 0), n, 32 * S, .05, late ? 1500 : 900);
      for (const s of [0, 3, 6, 8, 11, 14]) k.bass(at(b, s), c[0] + (s === 14 ? 12 : 0), S * 1.7, s ? .16 : .22, late ? 620 : 420);
      k.kick(at(b, 0), .6); if (late) k.kick(at(b, 10), .4);
      if (b % 2) k.snare(at(b, 8), .22);
      for (let s = 2; s < 16; s += 4) k.hat(at(b, s), .05);
      if (b % 4 >= 2 || late) for (const [i, s] of [0, 3, 6, 9, 12, 14].entries()) k.pluck(at(b, s), [n[0], n[2], n[1] + 12, n[0] + 12, n[2], n[1]][i] + 12, .055, i % 2 ? .5 : -.5);
    }
    k.boom(at(0, 0), .5); k.boom(at(8, 0), .4); k.rise(at(15, 0), 16 * S, .05);
  },
  game(k, at) {
    for (let b = 0; b < BARS; b++) {
      const c = CH[b >> 1], n = tri(c), fill = b % 8 === 7;
      for (const s of fill ? [0, 4, 8] : [0, 4, 8, 12]) k.kick(at(b, s), .95);
      k.snare(at(b, 4), .42); k.snare(at(b, 12), .42);
      if (fill) for (const [i, s] of [9, 10, 11, 13, 14, 15].entries()) k.tom(at(b, s), [165, 165, 130, 130, 98, 82][i]);
      for (let s = 0; s < 16; s++) { if (s % 4 !== 0) k.bass(at(b, s), c[0] + (s % 8 === 7 ? 12 : 0), S * .95, s % 4 === 2 ? .27 : .2, 900 + (b % 4) * 260); if (s % 2 === 0) k.hat(at(b, s), s % 4 === 2 ? .15 : .07, s % 8 === 6); }
      for (const s of b % 2 ? [0, 6, 10] : [0, 3, 6]) k.stab(at(b, s), n.map(m => m + 12), .1);
    }
    k.boom(at(0, 0), .5); k.rise(at(7, 0), 16 * S, .07); k.rise(at(15, 0), 16 * S, .09);
  },
  heat(k, at) {
    const tune = [[0, 0, 3], [3, 2, 3], [6, 3, 4], [10, 2, 2], [12, 1, 4], [16, 3, 3], [19, 4, 3], [22, 3, 4], [26, 2, 2], [28, 1, 2], [30, 0, 2]];
    for (let q = 0; q < 8; q++) {
      const n = tri(CH[q], 36), deg = [n[0], n[1], n[2], n[0] + 12, n[1] + 12];
      for (const [s, d, l] of tune) k.lead(at(q * 2, s), deg[q % 4 === 3 ? 4 - d : d], l * S * .9, .1);
      for (let s = 0; s < 32; s++) { k.pluck(at(q * 2, s), [n[0], n[1], n[2], n[0] + 12][(s * 3) % 4], .035, s % 2 ? .7 : -.7); if (s % 2) k.hat(at(q * 2, s), .07); }
      for (const s of [14, 15, 30, 31]) k.snare(at(q * 2, s), .16);
      for (const s of [3, 11, 19, 27]) k.tom(at(q * 2, s), s % 16 === 3 ? 110 : 82, .32);
    }
  },
};

export async function renderLoop(name) {
  const c = new OfflineAudioContext(2, Math.round((LEN + TAIL) * RATE), RATE), bus = c.createDynamicsCompressor();
  bus.threshold.value = -14; bus.ratio.value = 4; bus.attack.value = .004; bus.release.value = .12; 
  // tuned for phone speakers: less deep bass, added overtones so the bass line is still heard, brighter top
  const eq = (type, f, g) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = g; return b; };
  const warm = c.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * 2.2); warm.curve = curve;
  [bus, eq('lowshelf', 170, -7), warm, eq('peaking', 900, 5), eq('highshelf', 2200, name === 'heat' ? 3 : 8), c.destination].reduce((a, b) => (a.connect(b), b));
  SCORE[name](kit(c, bus), (bar, step) => (bar * 16 + step) * S);
  const full = await c.startRendering(), n = Math.round(LEN * RATE), chans = [0, 1].map(i => { const d = full.getChannelData(i), o = d.slice(0, n); for (let j = n; j < d.length; j++) o[j - n] += d[j]; return o; }); // echoes past the end continue at the start
  let peak = 0; for (const d of chans) for (const v of d) { const a = v < 0 ? -v : v; if (a > peak) peak = a; }
  for (const d of chans) for (let i = 0; i < n; i++) d[i] *= .9 / peak;
  return chans;
}
