// Plays the original soundtrack (composed in tools/compose.js). Three loops of equal length run in sync
// and are mixed live: "lobby" (tense), "game" (driving beat) and "heat" (extra layer for heavy fighting).
const LEN = 16 * 16 * 60 / 140 / 4, PAD = .3;
const VOL = { lobby: .3, game: .3, heat: .17 };
let ac = null, master = null, gains = {}, on = true, mode = 'lobby', heat = 0, t0 = 0, loading = false;
export function start(ctx) {
  if (!ctx || loading) return; loading = true; ac = ctx;
  master = ac.createGain(); master.gain.value = on ? 1 : 0; master.connect(ac.destination);
  for (const name of ['lobby', 'game', 'heat']) load(name).catch(() => {});
}
async function load(name) {
  const r = await fetch(new URL(`music/${name}.mp3`, import.meta.url)); if (!r.ok) return;
  const b = await ac.decodeAudioData(await r.arrayBuffer());
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = 0; s.connect(g); g.connect(master);
  // files carry PAD seconds of the loop's own end and start around it, so the loop point is seamless in any decoder
  s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LEN;
  if (!t0) t0 = ac.currentTime + .05; // all loops share one clock
  const at = Math.max(t0, ac.currentTime + .05); s.start(at, PAD + (at - t0) % LEN); gains[name] = g; mix(.8);
}
function mix(k = .5) {
  const want = { lobby: mode === 'lobby' ? 1 : 0, game: mode === 'game' ? 1 : mode === 'down' ? .35 : 0, heat: mode === 'game' ? heat : 0 };
  if (mode === 'game' && !gains.game) want.lobby = 1; // still being prepared
  for (const n in gains) gains[n].gain.setTargetAtTime(want[n] * VOL[n], ac.currentTime, k);
}
export function set(m, h = 0) { h = Math.round(Math.min(1, Math.max(0, h)) * 20) / 20; if (m === mode && h === heat) return; const k = m === mode ? .7 : .35; mode = m; heat = h; if (ac) mix(k); }
export function enable(v) { on = v; if (master) master.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .1); }
export const state = () => ({ mode, heat, on, ready: Object.keys(gains), running: ac && ac.state });
