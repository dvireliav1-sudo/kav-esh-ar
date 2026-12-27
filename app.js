import * as FX from './fx3d.js';
import * as MUS from './music.js';
import { FilesetResolver, PoseLandmarker } from './vendor/vision_bundle.mjs';

const $ = id => document.getElementById(id);
const vid = $('vid'), cv = $('cv'), ctx = cv.getContext('2d');
const Q = new URLSearchParams(location.search);
const APP = window.KavEshApp || null; // set only inside the Android app (android/): share sheet and screen rotation
const SITE = 'https://dvireliav1-sudo.github.io/kav-esh-ar/';

const COLORS = ['#ff4a1c', '#ffb020', '#2ec4ff', '#ff3d9a', '#8f6bff', '#3ddc97'];
const WEAP = [
  { n: 'רובה סער', mag: 30, res: 120, dmg: 12, rate: 110, auto: true, rl: 1700, spread: 14, zoom: 1.9 },
  { n: 'אקדח', mag: 12, res: Infinity, dmg: 22, rate: 240, auto: false, rl: 1100, spread: 6, zoom: 1.5 },
  { n: 'רובה ציד', mag: 6, res: 24, dmg: 9, pellets: 6, rate: 750, auto: false, rl: 2200, spread: 34, zoom: 1.25 },
];
let gl3 = true; try { FX.init($('gl')); } catch (e) { gl3 = false; }
const HEAD_X = 1.8, RESPAWN = 5000;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const okC = c => COLORS.includes(c) ? c : '#9aa3ad';
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const now = () => performance.now();
const show = (id, on = true) => $(id).classList.toggle('hide', !on);

/* ================= state ================= */
const me = { id: null, name: ls('ka_n') || '', color: ls('ka_c') || COLORS[0], sig: null };
try { const s = JSON.parse(ls('ka_sig') || 'null'); if (Array.isArray(s) && s.length === 3) me.sig = s; } catch {}
let mode = null;            // 'host' | 'client' | 'solo'
let code = '';
let G = null;               // host-authoritative game
let V = null;               // last state seen (host: built from G)
let screen = 'lobby';
let soundOn = ls('ka_snd') !== '0';

/* ================= lobby ui ================= */
$('nm').value = me.name;
function drawSw() { document.body.style.setProperty('--pc', okC(me.color)); $('sw').innerHTML = COLORS.map(c => `<button style="background:${c}" aria-label="צבע" aria-pressed="${c === me.color}" data-c="${c}"></button>`).join(''); }
drawSw();
if (gl3) FX.setAccent(okC(me.color));
$('sw').onclick = e => { const c = e.target.dataset.c; if (!c) return; me.color = c; if (gl3) FX.setAccent(c); ls('ka_c', c); drawSw(); sendProfile(); };
$('nm').oninput = () => { me.name = $('nm').value.trim().slice(0, 14); ls('ka_n', me.name); };
$('nm').onchange = sendProfile;
drawSig();
const err = t => { $('err').textContent = t || ''; };
function needName() { me.name = $('nm').value.trim().slice(0, 14); if (!me.name) { err('צריך לבחור כינוי'); $('nm').focus(); return false; } ls('ka_n', me.name); err(''); return true; }

// Relay through a public MQTT broker over secure WebSocket: works between any two networks (no direct phone-to-phone link needed).
const BROKERS = Q.get('mq') ? [Q.get('mq')] : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
let bIdx = Math.max(0, Math.min(BROKERS.length - 1, +Q.get('b') || 0));
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 5 }, () => ALPH[crypto.getRandomValues(new Uint8Array(1))[0] % ALPH.length]).join('');
// The relay is public, so everything is encrypted between the phones. Both the channel name and the
// AES-256-GCM key are derived (slowly, on purpose) from the game code; the code itself is never sent.
const te = new TextEncoder(), td = new TextDecoder(), keyMemo = {};
const roomKey = c => keyMemo[c] ||= (async () => {
  const base = await crypto.subtle.importKey('raw', te.encode(c.toUpperCase()), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('kavesh-ar/v2'), iterations: 400000 }, base, 384));
  return { topic: 'kavesh-ar/v2/' + Array.from(bits.subarray(0, 16), b => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', bits.subarray(16), 'AES-GCM', false, ['encrypt', 'decrypt']) };
})();
let room = null, sealQ = Promise.resolve(), openQ = Promise.resolve(), seenIv = new Set();
async function seal(r, sub, m) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(sub) }, r.key, te.encode(JSON.stringify(m))));
  let s = ''; for (const b of iv) s += String.fromCharCode(b); for (const b of ct) s += String.fromCharCode(b); return btoa(s);
}
// null for anything not encrypted with this room's key, changed on the way, or sent twice
async function unseal(r, sub, buf) {
  try {
    if (buf.length > 60000) return null;
    const raw = Uint8Array.from(atob(buf.toString()), c => c.charCodeAt(0)), iv = raw.subarray(0, 12), id = String.fromCharCode(...iv);
    if (seenIv.has(id)) return null;
    const m = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: te.encode(sub) }, r.key, raw.subarray(12))));
    seenIv.add(id); if (seenIv.size > 20000) seenIv = new Set([...seenIv].slice(-10000));
    return m && typeof m === 'object' ? m : null;
  } catch { return null; }
}
function receive(c, r, sub, fn) { c.on('message', (t, buf) => { openQ = openQ.then(() => unseal(r, sub, buf)).then(m => { if (m && mq === c) fn(m); }).catch(() => {}); }); }
const rid = () => Math.random().toString(36).slice(2, 10);

$('bHost').onclick = () => { if (!needName()) return; A(); primeCam(); startHost(); };
$('bJoin').onclick = () => { if (!needName()) return; A(); const c = $('jc').value.trim().toUpperCase(); if (!/^[A-Z0-9]{4,6}$/.test(c)) return err('קוד לא תקין'); primeCam(); startClient(c); };
$('bSolo').onclick = () => { if (!needName()) return; A(); primeCam(); startSolo(); };
$('bSwarm').onclick = () => { if (!needName()) return; if (!gl3) return err('הטלפון הזה לא תומך בגרפיקה התלת־ממדית של המצב הזה.'); A(); FX.askMotion(); startSwarm(); };
$('bLeave').onclick = leave;
$('bShare').onclick = async () => {
  const url = shareUrl();
  if (APP) return APP.share(`בוא לשחק איתי קו אש! קוד: ${code}\n${url}`);
  try { if (navigator.share) { await navigator.share({ title: 'קו אש AR', text: `בוא לשחק איתי! קוד: ${code}`, url }); return; } } catch {}
  try { await navigator.clipboard.writeText(url); toast('הקישור הועתק'); } catch { toast('העתק את הקישור שמתחת לקוד'); }
};
const extra = () => (bIdx ? '&b=' + bIdx : '') + (Q.get('mq') ? '&mq=' + encodeURIComponent(Q.get('mq')) : '');
const shareUrl = () => (APP ? SITE : location.origin + location.pathname) + '?r=' + code + extra();
$('bStart').onclick = () => { if (!G) return; A(); if (mode === 'host') { G.kw = +$('kills').value; G.mins = +$('mins').value; } startMatch(); };
$('bScan').onclick = () => scanShirt();
$('kills').onchange = $('mins').onchange = () => { if (G) { G.kw = +$('kills').value; G.mins = +$('mins').value; pushState(); } };

if (Q.get('r')) { $('jc').value = Q.get('r').toUpperCase().slice(0, 6); if (me.name) setTimeout(() => $('bJoin').click(), 50); else err('בחר כינוי ולחץ "הצטרף"'); }

function showRoom() {
  screen = 'room';
  show('lobby'); show('cJoin', false); show('cRoom'); show('hud', false);
  $('rc').textContent = code || 'אימון';
  $('link').textContent = mode === 'solo' ? '' : shareUrl();
  $('bStart').textContent = mode === 'solo' ? 'התחל אימון' : 'התחל משחק';
  drawQR();
  show('bShare', mode !== 'solo');
  show('hostOpts', mode === 'host'); show('bStart', mode === 'host'); show('wait', mode === 'client');
  renderRoom();
}
function drawQR() {
  const el = $('qr'); const on = mode !== 'solo' && !!code && typeof qrcode !== 'undefined';
  show('qrbox', on); if (!on) { el.innerHTML = ''; return; }
  const q = qrcode(0, 'M'); q.addData(shareUrl()); q.make();
  el.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

/* ---- join by scanning the host's QR code ---- */
let qrOn = false, qrDet = null;
const qrCv = document.createElement('canvas'), qrCtx = qrCv.getContext('2d', { willReadFrequently: true });
$('bQR').onclick = async () => {
  if (!needName()) return; A();
  show('lobby', false); show('qrS'); $('qrMsg').textContent = 'הקוד מופיע במסך של מי שיצר את המשחק'; qrOn = true;
  if (!qrDet && 'BarcodeDetector' in window) { try { if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) qrDet = new BarcodeDetector({ formats: ['qr_code'] }); } catch {} }
  if (!(await cam('environment'))) { stopQR(); return; }
  qrLoop();
};
$('bQRX').onclick = () => stopQR();
async function qrLoop() {
  while (qrOn) {
    let txt = null;
    if (vid.readyState >= 2 && vid.videoWidth) {
      if (qrDet) { try { const r = await qrDet.detect(vid); if (r[0]) txt = r[0].rawValue; } catch { qrDet = null; } }
      else if (typeof jsQR !== 'undefined') {
        // square crop from the middle of the frame (where the viewfinder is), at high resolution
        const vw = vid.videoWidth, vh = vid.videoHeight, side = Math.min(vw, vh) * .9, n = 720;
        qrCv.width = qrCv.height = n; qrCtx.drawImage(vid, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, n, n);
        const r = jsQR(qrCtx.getImageData(0, 0, n, n).data, n, n, { inversionAttempts: 'dontInvert' }); if (r) txt = r.data;
      }
    }
    if (txt && handleQR(txt)) return;
    await new Promise(r => setTimeout(r, 120));
  }
}
function handleQR(t) {
  let c = null;
  try {
    const u = new URL(t.trim());
    c = u.searchParams.get('r');
    if (c && (u.origin + u.pathname === location.origin + location.pathname || u.origin + u.pathname === SITE)) { stopQR(); buzz(40); location.href = location.pathname + u.search; return true; }
  } catch {}
  if (!c && /^[A-Z0-9]{4,6}$/i.test(t.trim())) c = t.trim();
  if (!c || !/^[A-Z0-9]{4,6}$/i.test(c)) { $('qrMsg').textContent = 'זה לא קוד של המשחק. סרוק את הקוד שבמסך של המארח.'; return false; }
  stopQR(); buzz(40); $('jc').value = c.toUpperCase(); $('bJoin').click(); return true;
}
function stopQR() { if (!qrOn && $('qrS').classList.contains('hide')) return; qrOn = false; stopCam(); show('qrS', false); if (!mode) show('lobby'); }

function renderRoom() {
  if (!V) return;
  const list = V.players.filter(p => !p.dummy);
  $('pl').innerHTML = list.map(p => `<li><span class="dot" style="background:${okC(p.c)}"></span>${esc(p.n)}${p.id === me.id ? ' (אתה)' : ''}${p.id === 'host' ? ' · מארח' : ''}<em>${p.sig ? 'חולצה נסרקה' : 'לא נסרק'}</em></li>`).join('');
  if (mode === 'host') $('bStart').textContent = list.length < 2 ? 'התחל (מחכים לחברים…)' : `התחל משחק (${list.length} שחקנים)`;
}

function leave() {
  qrOn = false; show('qrS', false);
  if (mq) { try { if (mode === 'host') pub('/s', { t: 'closed' }); else if (mode === 'client') pub('/h', { t: 'bye' }); } catch {} setTimeout(((c) => () => { try { c.end(true); } catch {} })(mq), 300); }
  mq = null; clients.clear(); G = V = null; mode = null; code = ''; clearInterval(beatT);
  stopCam(); exitGame();
  screen = 'lobby'; show('cRoom', false); show('cJoin'); show('lobby');
  try { history.replaceState(null, '', location.pathname + (Q.get('mq') ? '?mq=' + encodeURIComponent(Q.get('mq')) : '')); } catch {}
}

/* ================= networking (MQTT relay) ================= */
let mq = null, beatT = 0, lastHostMsg = 0;
const clients = new Map();  // host: clientId -> last seen (ms)
function connectBroker(i, ms = 7000) {
  return new Promise((res, rej) => {
    if (typeof mqtt === 'undefined') return rej(new Error('nolib'));
    const c = mqtt.connect(BROKERS[i], { clientId: 'ka_' + rid(), clean: true, reconnectPeriod: 2000, connectTimeout: ms, keepalive: 30 });
    const to = setTimeout(() => { try { c.end(true); } catch {} rej(new Error('timeout')); }, ms);
    c.once('connect', () => { clearTimeout(to); res(c); });
    c.once('error', e => { clearTimeout(to); try { c.end(true); } catch {} rej(e); });
  });
}
function pub(sub, m) {
  const c = mq, r = room; if (!c || !c.connected || !r) return;
  sealQ = sealQ.then(() => seal(r, sub, m)).then(x => { if (c.connected) c.publish(r.topic + sub, x, { qos: 0 }); }).catch(() => {});
}
function wireStatus(c) {
  c.on('offline', () => { if (mode) toast('החיבור נפל, מתחבר מחדש…'); });
  c.on('reconnect', () => {});
  c.on('connect', () => { if (mode === 'client') sendProfile(); });
}

async function startHost() {
  mode = 'host'; code = newCode(); me.id = 'host';
  err('יוצר חדר…'); $('bHost').disabled = true;
  room = await roomKey(code);
  let c = null;
  for (let i = 0; i < BROKERS.length && !c; i++) { try { c = await connectBroker(i); bIdx = i; } catch {} }
  $('bHost').disabled = false;
  if (!c || mode !== 'host') { mode = null; return err('אין חיבור לשרת המשחק. בדוק את האינטרנט ונסה שוב, או שחק "אימון לבד".'); }
  mq = c; wireStatus(c);
  c.subscribe(room.topic + '/h', { qos: 0 });
  receive(c, room, '/h', m => {
    if (!G || typeof m.f !== 'string' || m.f.length > 20 || m.f === 'host') return;
    if (m.t === 'bye') { clients.delete(m.f); if (G) { delete G.players[m.f]; pushState(); } return; }
    clients.set(m.f, Date.now());
    if (m.t === 'ping') { if (!G.players[m.f]) pub('/s', { t: 'who', to: m.f }); return; }
    onHostMsg(m.f, m);
  });
  err(''); G = newGame(); addPlayer('host', me); pushState(); showRoom();
  try { history.replaceState(null, '', '?r=' + code + extra()); } catch {}
}
async function startClient(c) {
  mode = 'client'; code = c; me.id = rid(); V = null;
  err('מתחבר למשחק ' + c + '…'); $('bJoin').disabled = true;
  room = await roomKey(c);
  const order = Q.get('b') || Q.get('mq') ? [bIdx] : BROKERS.map((_, i) => i);
  for (const i of order) {
    if (mode !== 'client') break;
    let cl; try { cl = await connectBroker(i); } catch { continue; }
    mq = cl; bIdx = i;
    cl.subscribe(room.topic + '/s', { qos: 0 });
    receive(cl, room, '/s', m => {
      lastHostMsg = Date.now();
      if (m.t === 'closed') { if (mode === 'client') { leave(); err('המארח סגר את המשחק'); } return; }
      if (m.t === 'who') { if (m.to === me.id) sendProfile(); return; }
      if (m.t === 'state' || m.t === 'fx') { if (!V && m.t === 'state') err(''); onClientMsg(m); }
    });
    sendProfile();
    const t0 = Date.now();
    while (!V && Date.now() - t0 < 5000 && mode === 'client') { await new Promise(r => setTimeout(r, 200)); if (!V && (Date.now() - t0) % 1500 < 200) sendProfile(); }
    if (V) break;
    try { cl.end(true); } catch {} mq = null;
  }
  $('bJoin').disabled = false;
  if (!V) { if (mode === 'client') { mode = null; err('לא נמצא משחק עם הקוד הזה. ודא שהמארח עדיין בחדר, שהקוד נכון ושלכולם יש את הגרסה האחרונה.'); } return; }
  wireStatus(mq);
  clearInterval(beatT);
  beatT = setInterval(() => {
    if (mode !== 'client') return clearInterval(beatT);
    pub('/h', { f: me.id, t: 'ping' });
    if (Date.now() - lastHostMsg > 15000) { toast('אין קשר עם המארח'); }
    if (Date.now() - lastHostMsg > 40000) { leave(); err('החיבור למארח נותק'); }
  }, 2000);
}
function startSolo() {
  mode = 'solo'; code = ''; me.id = 'host';
  G = newGame(); G.solo = true; G.kw = 10; G.mins = 5; addPlayer('host', me); pushState();
  showRoom(); show('bStart'); $('bStart').textContent = 'התחל אימון';
}
/* ---- swarm: waves of flying enemies around the player, played alone ---- */
let wave = 0, waveQ = [], waveGap = 0, combo = 0, comboT = 0, score = 0, best = +ls('ka_best') || 0, bestWave = 0, spawnT = 0;
function startSwarm() {
  mode = 'solo'; code = ''; me.id = 'host';
  G = newGame(); G.solo = G.swarm = true; addPlayer('host', me);
  wave = score = combo = 0; waveQ = []; waveGap = 1.6; FX.clearSwarm(); startMatch();
}
function nextWave() {
  wave++; const n = 2 + Math.ceil(wave * 1.3); waveQ = [];
  if (wave % 5 === 0) waveQ.push('queen');
  for (let i = 0; i < Math.min(n, 16); i++) waveQ.push(wave > 2 && i % 5 === 4 ? 'heavy' : wave > 1 && i % 3 === 2 ? 'dart' : 'scout');
  FX.setCalm(Math.max(.8, 2.1 - wave * .16));
  spawnT = 0; banner(wave % 5 === 0 ? 'המלכה הגיעה' : 'גל ' + wave, wave === 1 ? 'סובבו את הטלפון ומצאו אותם. אפשר להפיל גם את הכדורים שהם יורים.' : ''); snd('wave');
  if (wave > 1) { const p = G.players.host; p.hp = Math.min(100, p.hp + 25); ammo.forEach((a, i) => { a.r = WEAP[i].res; }); pushState(); }
}
function tickSwarm(dt, t) {
  if (!V || V.phase !== 'play') return;
  if (waveGap > 0) { waveGap -= dt; if (waveGap <= 0) nextWave(); }
  spawnT -= dt; const cap = Math.min(6, 3 + Math.floor(wave / 3));
  if (waveQ.length && spawnT <= 0 && FX.alive() < cap) { FX.spawn(waveQ.shift(), Math.min(1.5, .35 + wave * .16)); spawnT = 1; }
  if (wave && !waveQ.length && !FX.alive() && waveGap <= 0) { waveGap = 2.6; score += 250 * wave; banner('הגל חוסל', '+' + 250 * wave); snd('kill'); }
  if (comboT > 0 && (comboT -= dt) <= 0) combo = 0;
  FX.stepSwarm(dt, t / 1000, (dmg, b) => {
    const p = G.players.host; if (!p.al) return; p.hp = Math.max(0, p.hp - dmg); combo = 0; hurtDirs.push({ b, t: now() }); hurtFx();
    if (p.hp <= 0) { p.al = false; G.phase = 'end'; bestWave = wave; } pushState();
  });
}
function hitSwarm(px, py, dmg) {
  const h = FX.pick(px, py); if (!h) return;
  addSparks(px, py);
  if (h.orb) { FX.hitOrb(h.orb); score += 25; snd('hit'); hitMarks.push({ t: now(), head: false }); return; }
  const d = Math.round(dmg * (h.core ? HEAD_X : 1)); floats.push({ x: px, y: py, n: d, head: h.core, t: now() }); hitConfirm(0, h.core); score += d;
  if (FX.hitFoe(h.foe, d)) { combo++; comboT = 4; const pts = h.foe.T.pts * Math.min(5, combo); score += pts; G.players.host.k++; floats.push({ x: px, y: py - 34, n: '+' + pts, head: true, t: now() }); snd('boom'); buzz([25, 20, 60]); pushState(); }
}
let floats = [], hurtDirs = [];
let banT = 0;
function banner(a, b) { $('banner').innerHTML = `<b>${esc(a)}</b><span>${esc(b || '')}</span>`; show('banner'); $('banner').style.animation = 'none'; void $('banner').offsetWidth; $('banner').style.animation = ''; clearTimeout(banT); banT = setTimeout(() => show('banner', false), 2600); }
function sendProfile() {
  const prof = { t: 'hello', n: me.name || 'שחקן', c: me.color, sig: me.sig };
  if (mode === 'client') pub('/h', { f: me.id, ...prof });
  else if ((mode === 'host' || mode === 'solo') && G) { addPlayer('host', me); pushState(); }
}
function send(msg) {
  if (mode === 'client') pub('/h', { f: me.id, ...msg });
  else if (G) onHostMsg('host', msg);
}

/* ---- host authority ---- */
function newGame() { return { phase: 'lobby', players: {}, kw: 10, mins: 5, endsAt: 0, winner: null, solo: false }; }
function addPlayer(id, prof) {
  const old = G.players[id];
  const sig = Array.isArray(prof.sig) && prof.sig.length === 3 && prof.sig.every(Number.isFinite) ? prof.sig.map(Number) : null;
  G.players[id] = Object.assign(old || { id, hp: 100, al: true, k: 0, d: 0, dmg: 0, respawnAt: 0, hits: [] },
    { n: String(prof.n || prof.name || 'שחקן').slice(0, 14), c: okC(prof.c || prof.color), sig });
}
function onHostMsg(from, m) {
  if (!G || !m || typeof m !== 'object') return;
  if (m.t === 'hello') { addPlayer(from, m); pushState(); return; }
  const P = G.players[from]; if (!P) return;
  if (m.t === 'shot') { bcast({ t: 'fx', k: 'shot', by: from }); return; }
  if (m.t === 'hit') {
    if (G.phase !== 'play' || !P.al) return;
    const tN = now(); P.hits = P.hits.filter(t => tN - t < 1000); if (P.hits.length > 20) return; P.hits.push(tN);
    let T = G.players[m.to];
    if (!T && G.solo && /^d[0-3]$/.test(m.to)) { T = G.players[m.to] = { id: m.to, n: 'מטרה ' + (+m.to[1] + 1), c: '#9aa3ad', dummy: true, hp: 100, al: true, k: 0, d: 0, dmg: 0, respawnAt: 0, hits: [] }; }
    if (!T || T === P || !T.al) return;
    const dmg = Math.max(1, Math.min(130, Math.round(+m.dmg || 0)));
    T.hp = Math.max(0, T.hp - dmg); P.dmg += dmg;
    bcast({ t: 'fx', k: 'hit', by: from, to: T.id, dmg, head: !!m.head });
    if (T.hp <= 0) {
      T.al = false; T.d++; T.respawnAt = Date.now() + (T.dummy ? 3000 : RESPAWN); P.k++;
      bcast({ t: 'fx', k: 'kill', by: from, to: T.id, head: !!m.head });
      if (P.k >= G.kw) endMatch();
    }
    pushState();
  }
}
function startMatch() {
  for (const id in G.players) { const p = G.players[id]; if (p.dummy) { delete G.players[id]; continue; } Object.assign(p, { hp: 100, al: true, k: 0, d: 0, dmg: 0, respawnAt: 0 }); }
  G.phase = 'play'; G.endsAt = Date.now() + G.mins * 60000; G.winner = null; pushState();
}
function endMatch() {
  if (G.phase !== 'play') return;
  const b = board(Object.values(G.players).filter(p => !p.dummy));
  G.phase = 'end'; G.winner = b[0] ? b[0].id : null; pushState();
}
function hostTick() {
  if (!G) return;
  const t = Date.now(); let ch = false;
  if (G.phase === 'play') {
    for (const p of Object.values(G.players)) if (!p.al && t > p.respawnAt) { p.al = true; p.hp = 100; ch = true; }
    if (!G.swarm && t > G.endsAt) endMatch();
  }
  for (const [id, seen] of clients) if (t - seen > 12000) { clients.delete(id); if (G.players[id]) { delete G.players[id]; ch = true; } }
  if (ch) pushState(); else if (mode === 'host') pushState(true);
}
setInterval(hostTick, 250);
function snapshot() {
  return { t: 'state', phase: G.phase, kw: G.kw, mins: G.mins, left: Math.max(0, G.endsAt - Date.now()), winner: G.winner, solo: G.solo, swarm: !!G.swarm,
    players: Object.values(G.players).map(p => ({ id: p.id, n: p.n, c: p.c, sig: p.sig, hp: p.hp, al: p.al, k: p.k, d: p.d, dmg: p.dmg, dummy: !!p.dummy, rs: p.al ? 0 : Math.max(0, p.respawnAt - Date.now()) })) };
}
let lastPush = 0;
function pushState(quiet) { if (!G) return; const s = snapshot(); if (mode === 'host' && (!quiet || Date.now() - lastPush > 900)) { pub('/s', s); lastPush = Date.now(); } onClientMsg(s); }
function bcast(m) { if (mode === 'host') pub('/s', m); onClientMsg(m); }

/* ---- every client (host included) ---- */
let leftBase = 0, leftAt = 0;
function onClientMsg(m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'state') {
    if (!Array.isArray(m.players)) return;
    const prev = V; V = m; leftBase = +m.left || 0; leftAt = now();
    if (screen === 'lobby' && mode) showRoom();
    if (screen === 'room') renderRoom();
    if (m.phase === 'play' && screen !== 'game') enterGame();
    if (m.phase === 'end' && screen === 'game' && (!prev || prev.phase !== 'end')) showEnd();
    if (m.phase === 'lobby' && screen === 'game') { exitGame(); showRoom(); }
    const mine = myP();
    if (mine && prev) { const pm = prev.players.find(p => p.id === me.id); if (pm && pm.al && !mine.al) onDied(); if (pm && !pm.al && mine.al) onRespawn(); }
    return;
  }
  if (m.t === 'fx') {
    if (m.k === 'shot' && m.by !== me.id) snd('far');
    if (m.k === 'hit') {
      if (m.to === me.id) { hurtFx(m.by); }
      if (m.by === me.id) hitConfirm(m.to, m.head);
    }
    if (m.k === 'kill') {
      addFeed(pn(m.by), pn(m.to), m.by === me.id || m.to === me.id, m.head);
      if (m.by === me.id) { snd('kill'); toast(m.head ? 'הריגה בראש!' : 'הריגה!'); buzz([40, 30, 80]); }
      if (m.to === me.id) $('dBy').textContent = 'ע״י ' + pn(m.by);
    }
  }
}
const myP = () => V && V.players.find(p => p.id === me.id);
const pn = id => { const p = V && V.players.find(p => p.id === id); return p ? p.n : 'מישהו'; };
function board(list) { return list.map(p => ({ ...p, s: p.k * 100 + Math.round(p.dmg) - p.d * 25 })).sort((a, b) => b.k - a.k || b.s - a.s); }

/* ================= camera + detection ================= */
let stream = null, facing = 'environment', landmarker = null, lmBusy = null;
const CAM_HELP = {
  NotAllowedError: ['הגישה למצלמה חסומה לאתר הזה.', ['לוחצים על הסמל שמשמאל לכתובת האתר (מנעול או הגדרות).', 'בוחרים "הרשאות" ואז "מצלמה", ומסמנים "אישור".', 'חוזרים לכאן ולוחצים "הפעל מצלמה".', 'אם אין שם הרשאות: הגדרות Chrome ← הגדרות אתרים ← מצלמה, ומאשרים את האתר. בהגדרות הטלפון בודקים שגם ל־Chrome יש הרשאת מצלמה.']],
  NotReadableError: ['המצלמה תפוסה על ידי אפליקציה אחרת.', ['סוגרים אפליקציות שמשתמשות במצלמה (מצלמה, וואטסאפ, אינסטגרם).', 'לוחצים "הפעל מצלמה".']],
  NotFoundError: ['לא נמצאה מצלמה במכשיר.', ['בודקים שהמכשיר עם מצלמה ושאף אפליקציה לא חוסמת אותה.']],
  NoAPI: ['הדפדפן הזה לא מאפשר גישה למצלמה.', ['אם הקישור נפתח מתוך וואטסאפ או אינסטגרם: לוחצים על שלוש הנקודות ובוחרים "פתח ב־Chrome".', 'הכתובת חייבת להתחיל ב־https.']],
  Other: ['לא הצלחנו לפתוח את המצלמה.', ['לוחצים "הפעל מצלמה" כדי לנסות שוב.', 'אם זה לא עוזר: סוגרים את הלשונית ופותחים את הקישור מחדש ב־Chrome.']],
};
if (APP) CAM_HELP.NotAllowedError = ['לאפליקציה אין הרשאה למצלמה.', ['לוחצים "הפעל מצלמה" ומאשרים.', 'אם לא מופיעה שאלה: הגדרות הטלפון ← אפליקציות ← קו אש ← הרשאות ← מצלמה, ומאשרים.']];
function camHelp(name) {
  const [msg, steps] = CAM_HELP[name] || CAM_HELP.Other;
  $('camMsg').textContent = msg; $('camSteps').innerHTML = steps.map(t => `<li>${esc(t)}</li>`).join('');
  $('camCode').textContent = 'קוד שגיאה: ' + (name || 'unknown'); show('camHelp');
}
let camPending = false;
async function cam(f, quiet) {
  if (camPending) return false;
  camPending = true;
  try { return await camOpen(f, quiet); } finally { camPending = false; }
}
async function camOpen(f, quiet) {
  if (stream && facing === f && camHealthy()) { attach(); return true; }
  stopCam(); facing = f; aiming = false; setZoom(1); $('bAim').classList.remove('on');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { if (!quiet) camHelp('NoAPI'); return false; }
  const tries = [
    { video: { facingMode: { ideal: f }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60, min: 50 } }, audio: false },
    { video: { facingMode: { ideal: f }, width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 60, min: 50 } }, audio: false },
    { video: { facingMode: { ideal: f }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } }, audio: false },
    { video: { facingMode: f }, audio: false },
    { video: true, audio: false },
  ];
  let lastE = null;
  for (const c of tries) {
    try { stream = await navigator.mediaDevices.getUserMedia(c); break; }
    catch (e) { lastE = e; if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) break; }
  }
  if (!stream) { if (quiet) return false; camHelp(lastE && lastE.name === 'SecurityError' ? 'NotAllowedError' : lastE && lastE.name); return false; }
  show('camHelp', false); attach(); return true;
}
function attach() {
  if (vid.srcObject !== stream) vid.srcObject = stream;
  vid.classList.toggle('mir', facing === 'user'); vid.classList.add('on');
  const p = vid.play(); if (p && p.catch) p.catch(() => {});
}
// Ask for camera permission while the tap is still fresh, then release the camera right away.
// Chrome remembers the permission; the game opens a fresh camera when it starts. Keeping the camera
// open in the lobby broke it: opening the share sheet sends the page to the background and Chrome mutes the camera.
function primeCam() {
  if (stream || !navigator.mediaDevices?.getUserMedia) return;
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    .then(s => s.getTracks().forEach(t => t.stop())).catch(() => {});
}
function camHealthy() {
  const t = stream && stream.getVideoTracks()[0];
  return !!t && t.readyState === 'live' && !t.muted && t.enabled;
}
// Watchdog: if the camera stops delivering frames during the game, open it again.
let camBad = 0, camFixing = false;
setInterval(async () => {
  if (screen !== 'game' || scanning || document.hidden || camFixing || camPending || !$('camHelp').classList.contains('hide')) { camBad = 0; return; }
  const ok = camHealthy() && vid.readyState >= 2 && vid.videoWidth > 0 && !vid.paused;
  camBad = ok ? 0 : camBad + 1;
  if (camBad >= 2) { camBad = 0; camFixing = true; stopCam(); await cam('environment'); camFixing = false; }
}, 1500);
function stopCam() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; vid.srcObject = null; vid.classList.remove('on'); }
// Detection runs in a worker thread when the browser allows it; otherwise on the main thread.
let worker = null, wReady = false, wBusy = false, wSent = 0;
function initWorker() {
  return new Promise(res => {
    let w;
    try { w = new Worker('detector.js'); } catch { return res(false); }
    const to = setTimeout(() => { try { w.terminate(); } catch {} res(false); }, 45000);
    w.onmessage = e => {
      const m = e.data;
      if (m.t === 'ready') { clearTimeout(to); worker = w; wReady = true; wFar = !!m.far; stat.mode = m.gpu ? 'GPU' : 'CPU'; w.onmessage = onWorker; res(true); }
      else if (m.t === 'fail') { clearTimeout(to); try { w.terminate(); } catch {} res(false); }
    };
    w.onerror = () => { clearTimeout(to); try { w.terminate(); } catch {} res(false); };
    w.postMessage({ t: 'init', base: new URL('./', location.href).href });
  });
}
function onWorker(e) {
  const m = e.data; if (m.t !== 'res') return;
  wBusy = false; stat.det++;
  if (!stream) return;
  // points come back relative to the cut-out; put them back in whole-picture coordinates
  const c = m.crop || { x: 0, y: 0, w: 1, h: 1 };
  onRaw(m.poses.map((P, i) => { const L = P.map(([x, y, v]) => ({ x: c.x + x * c.w, y: c.y + y * c.h, visibility: v })); return { L, S: L.map(toScreen), lab: m.labs[i] || null, k: c.w }; }), !!m.crop);
}
// Which part of the camera picture to search next. null = all of it.
// A person 10 m away is only ~175 px tall in a 720p picture, so shrinking the whole picture loses them.
let wFar = false, turn = 0;
function nextCrop(vw, vh) {
  turn++;
  const base = Math.min(vw, vh), sq = (cx, cy, side) => { side = Math.min(base, side); const w = side / vw, h = side / vh, cl = (v, s) => Math.max(0, Math.min(1 - s, v - s / 2)); return { x: cl(cx, w), y: cl(cy, h), w, h }; };
  const known = persons.filter(p => p.n), away = known.filter(p => p.n.sh < base * .11);
  if (away.length) { // follow the distant people, and look at the rest of the picture now and then
    if (turn % 8 === 0) return null;
    if (turn % 8 === 4) return sq(.5, .5, base * .5);
    const p = away[turn % away.length]; return sq(p.n.x, p.n.y, Math.max(base * .3, p.n.sh * 11) * (1 + (p.miss || 0) * .8));
  }
  if (known.length) return turn % 5 === 0 ? sq(.5, .5, base * .5) : null;
  return [null, sq(.5, .5, base * .5), sq(.5, .5, base)][turn % 3];
}
function pump() {
  if (!wReady || wBusy || !stream || vid.readyState < 2 || !vid.videoWidth) return;
  if (!(screen === 'game' || scanning)) return;
  wBusy = true; wSent = now();
  const vw = vid.videoWidth, vh = vid.videoHeight, crop = wFar && !scanning ? nextCrop(vw, vh) : null;
  const job = crop ? createImageBitmap(vid, Math.round(crop.x * vw), Math.round(crop.y * vh), Math.round(crop.w * vw), Math.round(crop.h * vh), { resizeWidth: 320, resizeHeight: 320, resizeQuality: 'low' })
    : createImageBitmap(vid, { resizeWidth: 256, resizeHeight: Math.round(256 * vh / vw), resizeQuality: 'low' });
  job
    .then(bmp => worker.postMessage({ t: 'frame', bmp, ts: now(), crop }, [bmp]))
    .catch(() => { wBusy = false; });
}
async function initDetector() {
  if (wReady || landmarker) return true;
  if (lmBusy) return lmBusy;
  show('boot');
  lmBusy = (async () => {
    if (Q.get('det') !== 'main' && await initWorker()) return true;
    const fs = await FilesetResolver.forVisionTasks(new URL('vendor/wasm', location.href).href.replace(/\/$/, ''));
    const opts = d => ({ baseOptions: { modelAssetPath: 'models/pose_landmarker_lite.task', delegate: d }, runningMode: 'VIDEO', numPoses: 3, minPoseDetectionConfidence: .6, minPosePresenceConfidence: .6, minTrackingConfidence: .5 });
    try { landmarker = await PoseLandmarker.createFromOptions(fs, opts('GPU')); }
    catch { landmarker = await PoseLandmarker.createFromOptions(fs, opts('CPU')); }
    return true;
  })();
  try { await lmBusy; } catch (e) { toast('זיהוי האנשים לא נטען'); }
  show('boot', false);
  return wReady || !!landmarker;
}
function onRaw(r, crop) { if (scanning) scanStep(r); else if (screen === 'game') track(r, crop); }

/* torso colour -> Lab */
const sc = document.createElement('canvas'), sctx = sc.getContext('2d', { willReadFrequently: true });
function lab(r, g, b) {
  [r, g, b] = [r, g, b].map(v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; });
  let x = (r * .4124 + g * .3576 + b * .1805) / .95047, y = r * .2126 + g * .7152 + b * .0722, z = (r * .0193 + g * .1192 + b * .9505) / 1.08883;
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  x = f(x); y = f(y); z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
function torsoLab(L, img, w, h) {
  const s1 = L[11], s2 = L[12], h1 = L[23], h2 = L[24];
  if (!s1 || !s2 || !h1 || !h2) return null;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 1; i <= 5; i++) for (let j = 1; j <= 5; j++) {
    const u = .2 + .6 * i / 6, v = .15 + .6 * j / 6;
    const tx = s1.x + (s2.x - s1.x) * u, ty = s1.y + (s2.y - s1.y) * u, bx = h1.x + (h2.x - h1.x) * u, by = h1.y + (h2.y - h1.y) * u;
    const x = Math.round((tx + (bx - tx) * v) * w), y = Math.round((ty + (by - ty) * v) * h);
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const k = (y * w + x) * 4; r += img[k]; g += img[k + 1]; b += img[k + 2]; n++;
  }
  return n > 6 ? lab(r / n, g / n, b / n) : null;
}
const dE = (a, b) => Math.hypot((a[0] - b[0]) * .5, a[1] - b[1], a[2] - b[2]);

/* detection -> screen-space persons */
let persons = [], lastDet = 0, W = 0, H = 0, zoom = 1, aiming = false;
function setZoom(z) {
  if (Math.abs(z - zoom) < .001) return; const k = z / zoom, mv = q => ({ ...q, x: W / 2 + (q.x - W / 2) * k, y: H / 2 + (q.y - H / 2) * k }); zoom = z;
  for (const p of persons) { p.S = p.S.map(mv); p.c = mv(p.c); p.unit *= k; if (p.vel) p.vel = p.vel.map(v => ({ x: v.x * k, y: v.y * k })); }
  vid.style.transform = z > 1 ? `scale(${z})` : '';
}
function setAiming(on) { aiming = on; $('bAim').classList.toggle('on', on); $('cross').classList.toggle('aim', on); if (gl3) FX.setAim(on); snd('click'); }
function resize() { const d = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; if (gl3) FX.resize(W, H); ctx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', resize); resize();
function toScreen(p) {
  const vw = vid.videoWidth || 1280, vh = vid.videoHeight || 720, s = Math.max(W / vw, H / vh);
  let x = p.x * vw * s + (W - vw * s) / 2; const y = p.y * vh * s + (H - vh * s) / 2;
  if (facing === 'user') x = W - x;
  return { x: W / 2 + (x - W / 2) * zoom, y: H / 2 + (y - H / 2) * zoom, v: p.visibility ?? 1 };
}
function detect(t) {
  if (!landmarker || !stream || vid.readyState < 2 || t - lastDet < 33) return null;
  stat.det++;
  lastDet = t;
  let res; try { res = landmarker.detectForVideo(vid, t); } catch { return null; }
  const poses = res.landmarks || [];
  const vw = vid.videoWidth, vh = vid.videoHeight;
  sc.width = 128; sc.height = Math.max(1, Math.round(128 * vh / vw));
  let img = null;
  if (poses.length) { sctx.drawImage(vid, 0, 0, sc.width, sc.height); img = sctx.getImageData(0, 0, sc.width, sc.height).data; }
  return poses.map(L => ({ L, S: L.map(toScreen), lab: img ? torsoLab(L, img, sc.width, sc.height) : null }));
}
// Reject things that are not a real person (bags, chairs, shadows): the head, both shoulders and
// at least one hip must be clearly visible, with human proportions.
function validPose(L, k = 1) {
  const v = i => (L[i] && (L[i].visibility ?? 1)) || 0;
  if (v(0) < .6 || v(11) < .6 || v(12) < .6 || Math.max(v(23), v(24)) < .5) return false;
  const vw = vid.videoWidth || 1280, vh = vid.videoHeight || 720, q = i => ({ x: L[i].x * vw, y: L[i].y * vh }); // real proportions
  const a = q(11), b = q(12), n = q(0), sw = dist(a, b), hp = v(23) >= v(24) ? q(23) : q(24), sm = mid(a, b);
  if (sw < k * vw * .03) return false;             // too small for the picture that was searched
  const torso = dist(hp, sm), neck = dist(n, sm);
  if (n.y > sm.y) return false;                    // head must be above the shoulders
  if (torso < sw * .45 || torso > sw * 4.5) return false; // torso length vs shoulder width
  if (neck < sw * .2 || neck > sw * 2.2) return false;    // head distance vs shoulder width
  return true;
}
const CONFIRM = 3; // detections in a row before armor is drawn
let lastTrack = 0, every = 150;
function track(raw, crop = false) {
  raw = raw.filter(r => validPose(r.L, r.k));
  const vw = vid.videoWidth || 1280, vh = vid.videoHeight || 720;
  const out = [];
  for (const r of raw) {
    const c = mid(r.S[11], r.S[12]), unit = Math.max(9, dist(r.S[11], r.S[12]));
    const a = r.L[11], b = r.L[12], n = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + Math.abs((r.L[23].y + r.L[24].y) / 2 - (a.y + b.y) / 2) * .6, sh: Math.max(Math.hypot((a.x - b.x) * vw, (a.y - b.y) * vh), Math.abs((r.L[23].y + r.L[24].y) - (a.y + b.y)) / 2 * vh * .6) };
    // how far could this person (or my own phone) have moved since the last look? more time, more distance
    const big = Math.max(W, H); let best = null, bs = 1;
    for (const p of persons) { const reach = Math.max(unit * 1.2, big * Math.min(.25, .06 + (now() - p.seen) * .0003)), k = dist(p.c, c) / reach; if (k < bs && !out.includes(p)) { bs = k; best = p; } }
    const tn = now();
    if (best) {
      const dt = Math.max(16, tn - best.seen);
      const S = best.S.map((q, i) => ({ x: q.x + (r.S[i].x - q.x) * .8, y: q.y + (r.S[i].y - q.y) * .8, v: r.S[i].v }));
      // velocity in px/ms, lightly smoothed, used to predict positions between detections
      best.vel = S.map((q, i) => { const o = best.vel ? best.vel[i] : { x: 0, y: 0 }; return { x: o.x * .4 + (q.x - best.S[i].x) / dt * .6, y: o.y * .4 + (q.y - best.S[i].y) / dt * .6 }; });
      best.S = S; best.c = c; best.unit = best.unit * .6 + unit * .4;
      if (r.lab) best.lab = best.lab ? best.lab.map((v, i) => v * .8 + r.lab[i] * .2) : r.lab;
      best.seen = tn; best.n = n; best.crop = crop; best.miss = 0; best.hits = (best.hits || 1) + 1; out.push(best);
    }
    else out.push({ S: r.S, c, unit, lab: r.lab, seen: tn, flash: 0, id: null, vel: null, hits: 1, n, crop, miss: 0 });
  }
  // someone not found this time is dropped after 3 misses by the same kind of search, or after
  // about three searches' worth of time (0.45 s on a fast phone, longer on a slow one)
  const tr = now(); if (lastTrack && tr - lastTrack < 2000) every = every * .8 + (tr - lastTrack) * .2; lastTrack = tr;
  const keep = Math.max(450, Math.min(1600, every * 3.2));
  persons = out.concat(persons.filter(p => { if (out.includes(p)) return false; if (!!p.crop === crop) p.miss = (p.miss || 0) + 1; return (p.miss || 0) < 3 && tr - p.seen < keep; }));
  identify();
}
function identify() {
  if (!V) return;
  if (V.solo) { [...persons].sort((a, b) => a.c.x - b.c.x).forEach((p, i) => p.id = 'd' + Math.min(3, i)); return; }
  const opp = V.players.filter(p => p.id !== me.id && !p.dummy);
  const pairs = [];
  persons.forEach(pp => { pp.id = null; opp.forEach(o => { if (pp.lab && o.sig) pairs.push({ pp, o, d: dE(pp.lab, o.sig) }); }); });
  pairs.sort((a, b) => a.d - b.d);
  const usedO = new Set();
  for (const { pp, o, d } of pairs) if (!pp.id && !usedO.has(o.id) && d < 32) { pp.id = o.id; usedO.add(o.id); }
  const freeO = opp.filter(o => !usedO.has(o.id)), freeP = persons.filter(p => !p.id);
  if (freeO.length === 1 && freeP.length >= 1) freeP.sort((a, b) => b.unit - a.unit)[0].id = freeO[0].id;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/* ================= drawing ================= */
// Predicted points: last detection moved forward by its velocity, up to 120 ms ahead.
function predict(p, t) {
  if (!p.vel) { p.D = p.S; return; }
  const a = Math.min(120, Math.max(0, t - p.seen));
  p.D = p.S.map((q, i) => ({ x: q.x + p.vel[i].x * a, y: q.y + p.vel[i].y * a, v: q.v }));
}
const PT = p => p.D || p.S;
const LIMBS = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];
function head(p) {
  const S = PT(p), e1 = S[7], e2 = S[8], n = S[0];
  const c = (e1.v > .3 && e2.v > .3) ? mid(e1, e2) : n;
  const r = Math.max(p.unit * .36, dist(e1, e2) * .75, 5);
  return { x: c.x, y: c.y - r * .1, r, a: Math.atan2(S[8].y - S[7].y, S[8].x - S[7].x) };
}
function bodyBox(p) {
  const vis = PT(p).filter((q, i) => i > 10 && q.v > .35);
  if (!vis.length) return null;
  let x0 = Math.min(...vis.map(q => q.x)), x1 = Math.max(...vis.map(q => q.x)), y0 = Math.min(...vis.map(q => q.y)), y1 = Math.max(...vis.map(q => q.y));
  const pad = p.unit * .25; return { x0: x0 - pad, x1: x1 + pad, y0: y0 - pad, y1: y1 + pad * .5 };
}
const poly = pts => { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); };
const lerpP = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const SHELL = ['#8f897c', '#f6f1e6', '#c9c2b3'], GRAPH = ['#1b1e23', '#59616d', '#2a2e35'];
// a tapered plate from a to b, shaded across its width like a rounded shell
function plate(a, b, k0, k1, w0, w1, cols, edge) {
  const A = lerpP(a, b, k0), B = lerpP(a, b, k1), L = Math.hypot(B.x - A.x, B.y - A.y) || 1, nx = -(B.y - A.y) / L, ny = (B.x - A.x) / L, sgn = nx > 0 ? 1 : -1;
  const wm = Math.max(w0, w1), g = ctx.createLinearGradient(A.x - nx * wm * sgn, A.y - ny * wm * sgn, A.x + nx * wm * sgn, A.y + ny * wm * sgn);
  g.addColorStop(0, cols[0]); g.addColorStop(.38, cols[1]); g.addColorStop(1, cols[2]);
  const at = (q, w) => ({ x: q.x + nx * w, y: q.y + ny * w }), m = lerpP(A, B, .3);
  poly([at(A, w0 * .72), at(m, w0), at(B, w1), at(B, -w1), at(m, -w0), at(A, -w0 * .72)]); ctx.fillStyle = g; ctx.fill(); if (edge) { ctx.strokeStyle = 'rgba(12,14,17,.85)'; ctx.lineWidth = edge; ctx.stroke(); }
}
function joint(q, r, col) { ctx.fillStyle = '#20242a'; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, r * .28); ctx.beginPath(); ctx.arc(q.x, q.y, r * .55, 0, 7); ctx.stroke(); }
function drawArmor(p, t) {
  const pl = V && V.players.find(q => q.id === p.id);
  const col = pl ? okC(pl.c) : '#9aa3ad', dead = pl && !pl.al, u = p.unit, S = PT(p), e = Math.max(1, u * .018);
  ctx.save(); ctx.globalAlpha = dead ? .4 : 1; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const vis = (...i) => i.every(k => S[k].v > .4);
  // legs
  for (const [h, k, a] of [[23, 25, 27], [24, 26, 28]]) {
    if (vis(h, k)) { plate(S[h], S[k], .02, 1, u * .23, u * .15, GRAPH, e); plate(S[h], S[k], .16, .8, u * .2, u * .14, SHELL, e); plate(S[h], S[k], .3, .66, u * .035, u * .025, [col, col, col]); }
    if (vis(k, a)) { plate(S[k], S[a], 0, 1, u * .16, u * .1, GRAPH, e); plate(S[k], S[a], .16, .86, u * .155, u * .1, SHELL, e); plate(S[k], S[a], 1, 1.16, u * .13, u * .15, GRAPH, e); }
    if (vis(k)) joint(S[k], u * .15, col);
  }
  // torso: graphite body, two chest plates, three abdominal plates
  const ex = (a, b, k) => lerpP(a, b, -k), A1 = ex(S[11], S[12], .2), A2 = ex(S[12], S[11], .2), B1 = ex(S[23], S[24], .16), B2 = ex(S[24], S[23], .16);
  const at = (x, y) => { const l = lerpP(A1, B1, y), r = lerpP(A2, B2, y); return lerpP(l, r, x); };
  const fill = (cols, y0, y1) => { const a = at(.5, y0), b = at(.5, y1), g = ctx.createLinearGradient(a.x, a.y, b.x, b.y); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(12,14,17,.85)'; ctx.lineWidth = e; ctx.stroke(); };
  poly([at(.16, -.1), at(.84, -.1), at(1, .04), at(.94, .55), at(1, 1.06), at(.62, 1.16), at(.38, 1.16), at(0, 1.06), at(.06, .55), at(0, .04)]); fill(['#4b525d', '#1c1f24'], 0, 1);
  for (const f of [x => x, x => 1 - x]) {
    poly([at(f(.1), 0), at(f(.36), -.04), at(f(.47), .08), at(f(.47), .4), at(f(.3), .47), at(f(.09), .34)]); fill(['#fbf7ee', '#d8d1c2', '#a49d8f'], 0, .47);
    poly([at(f(.14), .3), at(f(.3), .4), at(f(.42), .35), at(f(.42), .385), at(f(.3), .44), at(f(.14), .335)]); ctx.fillStyle = col; ctx.fill();
    for (let i = 0; i < 3; i++) { const y = .5 + i * .16; poly([at(f(.16 + i * .015), y), at(f(.46), y + .03), at(f(.46), y + .14), at(f(.2 + i * .01), y + .1)]); fill(['#d9d2c4', '#8d877a'], y, y + .14); }
  }
  const core = at(.5, .24); ctx.fillStyle = col; ctx.globalAlpha *= .35; ctx.beginPath(); ctx.arc(core.x, core.y, u * (.15 + Math.sin(t / 240) * .015), 0, 7); ctx.fill(); ctx.globalAlpha = dead ? .4 : 1; joint(core, u * .085, '#fff');
  // arms
  for (const [s, el, wr] of [[11, 13, 15], [12, 14, 16]]) {
    if (vis(s, el)) { plate(S[s], S[el], 0, 1, u * .15, u * .11, GRAPH, e); plate(S[s], S[el], .3, .84, u * .145, u * .11, SHELL, e); }
    if (vis(el, wr)) { plate(S[el], S[wr], 0, 1.05, u * .12, u * .085, GRAPH, e); plate(S[el], S[wr], .14, .9, u * .13, u * .09, SHELL, e); plate(S[el], S[wr], .26, .76, u * .028, u * .02, [col, col, col]); plate(S[el], S[wr], 1, 1.3, u * .09, u * .08, GRAPH, e); }
    if (vis(el)) joint(S[el], u * .1, col);
  }
  // shoulder guards: angular, tilted away from the neck
  for (const [s, o] of [[A1, A2], [A2, A1]]) {
    const d = Math.hypot(s.x - o.x, s.y - o.y) || 1, ax = { x: (s.x - o.x) / d, y: (s.y - o.y) / d }, dn = lerpP(B1, B2, .5), L = Math.hypot(dn.x - core.x, dn.y - core.y) || 1, ay = { x: (dn.x - core.x) / L, y: (dn.y - core.y) / L };
    const q = (x, y) => ({ x: s.x + (ax.x * x + ay.x * y) * u, y: s.y + (ax.y * x + ay.y * y) * u });
    poly([q(-.24, -.12), q(.02, -.2), q(.2, -.06), q(.22, .24), q(.0, .2), q(-.2, .06)]); const a = q(0, -.2), b = q(.1, .24), g = ctx.createLinearGradient(a.x, a.y, b.x, b.y); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#a59e90'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(12,14,17,.85)'; ctx.lineWidth = e; ctx.stroke();
    poly([q(.0, .13), q(.21, .17), q(.22, .24), q(.0, .2)]); ctx.fillStyle = col; ctx.fill();
  }
  // helmet
  const hd = head(p), r = hd.r * 1.12;
  ctx.save(); ctx.translate(hd.x, hd.y); ctx.rotate(hd.a > Math.PI / 2 ? hd.a - Math.PI : hd.a < -Math.PI / 2 ? hd.a + Math.PI : hd.a); ctx.scale(r, r); ctx.lineWidth = e / r;
  const P2 = a => poly(a.map(([x, y]) => ({ x, y }))), ed = () => { ctx.strokeStyle = 'rgba(12,14,17,.9)'; ctx.stroke(); };
  P2([[-.62, .3], [.62, .3], [.46, 1.02], [.2, 1.2], [-.2, 1.2], [-.46, 1.02]]); ctx.fillStyle = '#2b2f36'; ctx.fill(); ed();
  const dome = ctx.createRadialGradient(-.35, -.65, .1, 0, 0, 1.35); dome.addColorStop(0, '#fffaf0'); dome.addColorStop(.55, '#d5cebf'); dome.addColorStop(1, '#857f73');
  ctx.beginPath(); ctx.moveTo(-.98, .2); ctx.bezierCurveTo(-1.02, -.72, -.6, -1.14, 0, -1.14); ctx.bezierCurveTo(.6, -1.14, 1.02, -.72, .98, .2); ctx.lineTo(.8, .62); ctx.lineTo(.52, .4); ctx.lineTo(-.52, .4); ctx.lineTo(-.8, .62); ctx.closePath(); ctx.fillStyle = dome; ctx.fill(); ed();
  P2([[-.1, -1.13], [.1, -1.13], [.08, -.42], [-.08, -.42]]); ctx.fillStyle = col; ctx.fill();
  const vz = ctx.createLinearGradient(0, -.4, 0, .4); vz.addColorStop(0, '#0c0e12'); vz.addColorStop(1, '#30353e'); P2([[-.82, -.28], [0, -.38], [.82, -.28], [.72, .2], [.3, .36], [-.3, .36], [-.72, .2]]); ctx.fillStyle = vz; ctx.fill(); ed();
  ctx.fillStyle = col; ctx.globalAlpha *= .4; P2([[-.72, -.2], [0, -.28], [.72, -.2], [.66, .12], [0, .08], [-.66, .12]]); ctx.fill(); ctx.globalAlpha = dead ? .4 : 1; P2([[-.66, -.1], [0, -.17], [.66, -.1], [.62, .0], [0, -.05], [-.62, .0]]); ctx.fill();
  P2([[-.6, -.22], [-.25, -.27], [-.38, .2], [-.6, .12]]); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fill();
  P2([[-.24, .58], [.24, .58], [.17, .96], [-.17, .96]]); ctx.fillStyle = '#c9c2b3'; ctx.fill(); ed();
  ctx.restore();
  // hit flash
  if (p.flash && t - p.flash < 140) { ctx.globalAlpha = .55 * (1 - (t - p.flash) / 140); ctx.fillStyle = '#fff'; const bb = bodyBox(p); if (bb) ctx.fillRect(bb.x0, hd.y - hd.r, bb.x1 - bb.x0, bb.y1 - hd.y + hd.r); }
  ctx.restore();
  // label: big hp number above head, like a game tag
  const fs = Math.max(16, Math.min(44, u * .42)), ly = hd.y - hd.r * 1.3 - fs * .5;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  if (pl) {
    ctx.font = `900 ${fs}px Rubik,system-ui,sans-serif`; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.fillStyle = dead ? '#ff5a5a' : (pl.hp > 35 ? '#fff' : '#ff6a4a');
    const txt = dead ? '✕' : String(pl.hp); ctx.strokeText(txt, hd.x, ly); ctx.fillText(txt, hd.x, ly);
    const bw = Math.max(46, u * .9), by = ly + fs * .18;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(hd.x - bw / 2, by, bw, 5); ctx.fillStyle = col; ctx.fillRect(hd.x - bw / 2, by, bw * pl.hp / 100, 5);
    ctx.font = `700 ${Math.max(12, fs * .38)}px Rubik,system-ui,sans-serif`; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3;
    ctx.strokeText(pl.n, hd.x, ly - fs * .95); ctx.fillText(pl.n, hd.x, ly - fs * .95);
  } else if (!(V && V.solo)) {
    ctx.font = `800 ${fs * .6}px Rubik,system-ui,sans-serif`; ctx.fillStyle = '#cfd5db'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3; ctx.strokeText('?', hd.x, ly); ctx.fillText('?', hd.x, ly);
  }
}
function rrect(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }

/* ================= gameplay ================= */
const ammo = WEAP.map(w => ({ m: w.mag, r: w.res }));
let wi = 0, lastShot = 0, firing = false, reloadUntil = 0, bloom = 0, sparks = [], hitMarks = [], aimed = null;
function aimTarget(px, py) {
  let best = null;
  for (const p of persons) {
    if (!p.id || (p.hits || 0) < CONFIRM || !p.D) continue;
    const hd = head(p), bb = bodyBox(p);
    // distant people are tiny on screen: never make the hit area smaller than a fingertip-sized box
    if (bb) { const gx = Math.max(0, 26 - (bb.x1 - bb.x0) / 2), gy = Math.max(0, 34 - (bb.y1 - bb.y0) / 2); bb.x0 -= gx; bb.x1 += gx; bb.y0 -= gy; bb.y1 += gy; }
    let hitHead = Math.hypot(px - hd.x, py - hd.y) < Math.max(8, hd.r * 1.05), hitBody = bb && px > bb.x0 && px < bb.x1 && py > bb.y0 && py < bb.y1;
    if ((hitHead || hitBody) && (!best || p.unit > best.p.unit)) best = { p, head: hitHead };
  }
  return best;
}
function canFire() { const m = myP(); return screen === 'game' && V && V.phase === 'play' && m && m.al && now() > reloadUntil && $('menu').classList.contains('hide'); }
function shoot() {
  const w = WEAP[wi], a = ammo[wi], t = now();
  if (!canFire() || t - lastShot < w.rate) return;
  if (a.m <= 0) { snd('click'); if (a.r > 0) reload(); return; }
  lastShot = t; a.m--; fight = Math.min(1, fight + (w.auto ? .05 : .12)); snd('shot'); buzz(15); bloom = Math.min(1, bloom + .3); if (gl3) FX.fire(wi);
  send({ t: 'shot' });
  const pellets = w.pellets || 1, hits = {};
  for (let i = 0; i < pellets; i++) {
    const sp = w.spread * (.4 + bloom) * (aiming ? .6 : 1), ang = Math.random() * 6.283, r = Math.random() * sp;
    const px = W / 2 + Math.cos(ang) * r, py = H / 2 + Math.sin(ang) * r;
    if (V.swarm) { hitSwarm(px, py, w.dmg); continue; }
    const tg = aimTarget(px, py);
    if (tg) { const pl = V.players.find(q => q.id === tg.p.id); if (pl && !pl.al) continue; const k = tg.p.id; hits[k] = hits[k] || { dmg: 0, head: false, p: tg.p }; hits[k].dmg += w.dmg * (tg.head ? HEAD_X : 1); hits[k].head ||= tg.head; addSparks(px, py); }
  }
  for (const [id, h] of Object.entries(hits)) { h.p.flash = t; send({ t: 'hit', to: id, dmg: Math.round(h.dmg), head: h.head }); }
  if (a.m === 0 && a.r > 0) setTimeout(reload, 200);
  hud();
}
function reload() {
  const w = WEAP[wi], a = ammo[wi];
  if (now() < reloadUntil || a.m >= w.mag || a.r <= 0 || !myP()?.al) return;
  reloadUntil = now() + w.rl; snd('rel'); show('relBar'); if (gl3) FX.reload(w.rl); if (aiming) setAiming(false);
  const bar = $('relBar').querySelector('i'); bar.style.transition = 'none'; bar.style.width = '0'; requestAnimationFrame(() => { bar.style.transition = `width ${w.rl}ms linear`; bar.style.width = '100%'; });
  const my = wi;
  setTimeout(() => { const t = Math.min(w.mag - ammo[my].m, ammo[my].r); ammo[my].m += t; if (ammo[my].r !== Infinity) ammo[my].r -= t; show('relBar', false); snd('rel'); hud(); }, w.rl);
}
function switchW() { if (now() < reloadUntil) return; wi = (wi + 1) % WEAP.length; snd('click'); hud(); if (gl3) FX.setWeapon(wi); if (aiming) setAiming(false); }
function addSparks(x, y) { for (let i = 0; i < 10; i++) sparks.push({ x, y, vx: (Math.random() - .5) * 9, vy: (Math.random() - .8) * 9, l: 1 }); }
function hitConfirm(to, headshot) { hitMarks.push({ t: now(), head: headshot }); snd(headshot ? 'head' : 'hit'); }
function hurtFx(by) { fight = Math.min(1, fight + .3); snd('hurt'); buzz(70); document.body.classList.remove('flash'); void document.body.offsetWidth; document.body.classList.add('flash'); }
function onDied() { firing = false; if (V.swarm) return buzz([100, 50, 200]); show('dead'); snd('hurt'); buzz([100, 50, 200]); firing = false; }
function onRespawn() { show('dead', false); ammo.forEach((a, i) => { a.m = WEAP[i].mag; a.r = WEAP[i].res; }); hud(); toast('חזרת למשחק'); }

async function enterGame() {
  screen = 'game';
  show('lobby', false); show('hud'); show('end', false); show('dead', false); show('menu', false);
  ammo.forEach((a, i) => { a.m = WEAP[i].mag; a.r = WEAP[i].res; }); wi = 0; reloadUntil = 0; persons = []; floats = []; hurtDirs = []; show('banner', false);
  if (gl3) { FX.setWeapon(0, true); FX.setAccent(okC(me.color)); } $('hud').classList.toggle('swarm', !!V.swarm);
  try { await document.documentElement.requestFullscreen?.(); } catch {}
  try { await screen_orientation_lock(); } catch {}
  try { wake = await navigator.wakeLock?.request('screen'); } catch {}
  if (screen === 'game') await cam('environment');
  hud();
  if (!V || !V.swarm) await initDetector();
  if (V && V.swarm && !FX.hasGyro()) setTimeout(() => { if (screen === 'game' && !FX.hasGyro()) toast('אין חיישן תנועה. גררו את המסך כדי להסתובב'); }, 3500);
  hud();
}
async function screen_orientation_lock() { if (APP) return APP.landscape(true); if (screen && window.screen.orientation?.lock) await window.screen.orientation.lock('landscape'); }
let wake = null;
function exitGame() { if (APP) APP.landscape(false); if (gl3) FX.clearSwarm(); aiming = false; setZoom(1); lastShow = 0; if (screen === 'game') screen = 'room'; show('hud', false); stopCam(); persons = []; try { wake?.release(); } catch {} try { document.fullscreenElement && document.exitFullscreen(); } catch {} }
let lastShow = 0;
function showEnd() {
  if (V.swarm) {
    const rec = score > best; if (rec) { best = score; ls('ka_best', score); }
    $('eT').textContent = rec ? 'שיא חדש!' : 'הנחיל ניצח'; $('eS').innerHTML = `<b>${score.toLocaleString()}</b><span>נקודות</span><p>הגעת לגל ${wave} · השיא שלך ${best.toLocaleString()}</p>`; show('eS'); show('eTb', false); show('bRetry');
    $('eB').innerHTML = ''; show('end'); firing = false; return;
  }
  show('eS', false); show('eTb'); show('bRetry', false);
  const b = board(V.players.filter(p => !p.dummy));
  const w = V.players.find(p => p.id === V.winner);
  $('eT').textContent = V.solo ? `סיום אימון · ${b[0] ? b[0].k : 0} הריגות` : w ? (w.id === me.id ? 'ניצחת! 🏆' : `${w.n} ניצח`) : 'המשחק נגמר';
  $('eB').innerHTML = rows(V.solo ? V.players : b);
  show('end'); snd('kill'); firing = false;
}
function rows(list) { return board(list).map(p => `<tr${p.id === me.id ? ' style="color:var(--acc2)"' : ''}><td class="n"><span class="dot" style="background:${okC(p.c)}"></span>${esc(p.n)}</td><td>${p.k}</td><td>${p.d}</td><td>${p.s}</td></tr>`).join(''); }
$('bRetry').onclick = () => { show('end', false); screen = 'room'; startSwarm(); };
$('bAgain').onclick = () => {
  show('end', false); if (V && V.swarm) return leave();
  if (mode === 'host' || mode === 'solo') { G.phase = 'lobby'; pushState(); }
  exitGame(); showRoom();
  if (mode === 'solo') { $('bStart').textContent = 'התחל אימון'; show('bStart'); }
};

/* ================= hud ================= */
function hud() {
  const m = myP(); if (!m || !V) return;
  $('hpv').textContent = m.hp; const hb = $('hpb'); hb.style.width = m.hp + '%'; hb.style.background = m.hp > 60 ? '#f4efe4' : m.hp > 30 ? '#ffb020' : '#ff3b30'; $('hud').classList.toggle('low', m.hp <= 30 && m.al && V.phase === 'play');
  const a = ammo[wi], w = WEAP[wi];
  $('wn').textContent = w.n; $('av').textContent = a.m; $('ar').textContent = '/ ' + (a.r === Infinity ? '∞' : a.r);
  $('av').style.color = a.m <= Math.ceil(w.mag * .25) ? '#ff6a5a' : ''; $('bRel').classList.toggle('need', a.m <= Math.ceil(w.mag * .25));
  setOnce('mag', wi + ':' + a.m, () => $('mag').innerHTML = Array.from({ length: w.mag }, (_, i) => `<i${i >= a.m ? ' class="e"' : ''}></i>`).join(''));
  $('kv').textContent = V.swarm ? `גל ${wave || 1}${combo > 1 ? ' · רצף ×' + Math.min(5, combo) : ''}` : `${m.k} / ${V.kw} הריגות`;
  const left = Math.max(0, leftBase - (now() - leftAt)), s = Math.ceil(left / 1000);
  $('tm').textContent = V.swarm ? score.toLocaleString() : V.phase === 'play' ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '0:00';
  const top = board(V.players.filter(p => !p.dummy)).slice(0, 3);
  $('mini').innerHTML = V.solo ? '' : top.map(p => `<li><span class="dot" style="background:${okC(p.c)}"></span>${esc(p.n)}<b>${p.k}</b></li>`).join('');
  if (!m.al) $('dT').textContent = Math.ceil((m.rs - (now() - leftAt)) / 1000) > 0 ? Math.ceil((m.rs - (now() - leftAt)) / 1000) : '';
  if (!$('menu').classList.contains('hide')) $('mB').innerHTML = rows(V.players.filter(p => V.solo || !p.dummy));
}
setInterval(() => { if (screen === 'game') hud(); }, 250);
let toastT = 0;
function toast(t) { $('toast').textContent = t; clearTimeout(toastT); toastT = setTimeout(() => $('toast').textContent = '', 1600); }
function addFeed(a, b, mine, hs) { const d = document.createElement('div'); d.textContent = `${a} ${hs ? '◎' : '✕'} ${b}`; if (mine) d.className = 'me'; $('feed').prepend(d); while ($('feed').children.length > 5) $('feed').lastChild.remove(); setTimeout(() => d.remove(), 5000); }

/* ================= render loop ================= */
const last = {};
function setOnce(k, v, fn) { if (last[k] !== v) { last[k] = v; fn(v); } }
// frame-rate counters: screen draws, camera frames, detections per second
const stat = { f: 0, det: 0, cam: 0, show: ls('ka_fps') === '1' };
if (vid.requestVideoFrameCallback) { const vf = () => { stat.cam++; vid.requestVideoFrameCallback(vf); }; vid.requestVideoFrameCallback(vf); }
setInterval(() => {
  const el = $('fps');
  if (el) { el.classList.toggle('hide', !(stat.show && screen === 'game')); el.textContent = `מסך ${stat.f} · מצלמה ${vid.requestVideoFrameCallback ? stat.cam : '?'} · זיהוי ${stat.det} ${stat.mode || ''}`; }
  fpsNow = stat.f; stat.f = stat.det = stat.cam = 0;
}, 1000);
// if the phone cannot keep up, lower the 3D resolution step by step
let slow = 0, q3 = 1.5, prevT = 0;
setInterval(() => { if (screen !== 'game' || !gl3 || document.hidden) { slow = 0; return; } slow = fpsNow && fpsNow < 45 ? slow + 1 : 0; if (slow >= 3 && q3 > .75) { q3 -= .25; slow = 0; FX.resize(W, H, q3); } }, 1000);
let fpsNow = 0, showW = 0;
function frame(t) {
  requestAnimationFrame(frame);
  stat.f++; const dt = Math.min(.05, (t - prevT) / 1000 || .016); prevT = t;
  if (gl3) {
    if (screen === 'game' && !scanning) {
      if (V && V.swarm && $('menu').classList.contains('hide')) tickSwarm(dt, t);
      const want = aiming ? WEAP[wi].zoom : 1; setZoom(Math.abs(want - zoom) < .01 ? want : zoom + (want - zoom) * (1 - Math.exp(-14 * dt)));
      const m = myP(); FX.render(dt, t / 1000, { swarm: !!(V && V.swarm), zoom, hidden: !m || !m.al });
    } else if (!$('lobby').classList.contains('hide')) { const s = Math.floor(t / 6000) % 3; FX.showcase($('stage').getBoundingClientRect(), s, t / 1000); lastShow = 1; }
    else if (lastShow !== 2) { FX.showcase({ left: 0, top: 0, bottom: 0, right: 0, width: 0, height: 0 }, 0, 0); lastShow = 2; }
  }
  if (screen === 'game' || scanning) { if (V && V.swarm && !scanning) {} else if (wReady) pump(); else { const r = detect(t); if (r) onRaw(r); } }
  ctx.clearRect(0, 0, W, H);
  if (screen !== 'game') return;
  if (firing && WEAP[wi].auto) shoot();
  for (const p of persons) { if ((p.hits || 0) < CONFIRM) continue; predict(p, t); drawArmor(p, t); }
  aimed = aimTarget(W / 2, H / 2);
  const an = aimed && (V.players.find(q => q.id === aimed.p.id) || (V.solo ? { n: 'מטרה ' + (+aimed.p.id.slice(1) + 1) } : null));
  if (!V.swarm) setOnce('crossOn', !!aimed, v => $('cross').classList.toggle('on', v));
  setOnce('tgt', an ? an.n + (aimed.head ? ' · ראש' : '') : '', v => $('tgt').textContent = v);
  bloom = Math.max(0, bloom - .03);
  setOnce('gap', Math.round(10 + bloom * 18), v => $('cross').style.setProperty('--g', v + 'px'));
  // sparks
  sparks = sparks.filter(s => (s.l -= .06) > 0);
  for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += .5; ctx.fillStyle = `rgba(255,${180 + s.l * 70 | 0},90,${s.l})`; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); }
  // hit markers
  hitMarks = hitMarks.filter(h => t - h.t < 300);
  for (const h of hitMarks) { const a = 1 - (t - h.t) / 300; ctx.strokeStyle = h.head ? `rgba(255,70,50,${a})` : `rgba(255,255,255,${a})`; ctx.lineWidth = 3; ctx.beginPath(); for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(W / 2 + sx * 12, H / 2 + sy * 12); ctx.lineTo(W / 2 + sx * 24, H / 2 + sy * 24); } ctx.stroke(); }
  // rising damage numbers
  floats = floats.filter(f => t - f.t < 800); ctx.textAlign = 'center';
  for (const f of floats) { const a = (t - f.t) / 800; ctx.globalAlpha = 1 - a * a; ctx.font = `800 ${f.head ? 26 : 19}px Rubik,system-ui,sans-serif`; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.fillStyle = f.head ? '#ffd45a' : '#fff'; ctx.strokeText(f.n, f.x + 26, f.y - 16 - a * 46); ctx.fillText(f.n, f.x + 26, f.y - 16 - a * 46); } ctx.globalAlpha = 1;
  // where damage came from
  hurtDirs = hurtDirs.filter(h => t - h.t < 1100);
  for (const h of hurtDirs) { ctx.strokeStyle = `rgba(255,60,50,${1 - (t - h.t) / 1100})`; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.min(W, H) * .33, h.b - Math.PI / 2 - .3, h.b - Math.PI / 2 + .3); ctx.stroke(); }
  if (V && V.swarm) {
    const R0 = Math.min(W, H) * .4;
    for (const o of FX.hud3d()) {
      const on = o.s && o.s.x > -10 && o.s.x < W + 10 && o.s.y > -10 && o.s.y < H + 10;
      if (on) {
        if (o.orb) { ctx.strokeStyle = 'rgba(255,210,120,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.s.x, o.s.y, o.s.r * 1.5 + 11, t / 150, t / 150 + 4.4); ctx.stroke(); }
        else if (o.hp < 1 || o.big) { const w = Math.max(38, o.s.r * 1.5), y = o.s.y - o.s.r * 1.35 - 10; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(o.s.x - w / 2, y, w, 5); ctx.fillStyle = '#ff4a50'; ctx.fillRect(o.s.x - w / 2, y, w * o.hp, 5); }
      } else { const a = o.b - Math.PI / 2; ctx.save(); ctx.translate(W / 2 + Math.cos(a) * R0 * 1.15, H / 2 + Math.sin(a) * R0 * .82); ctx.rotate(a); ctx.fillStyle = o.orb ? '#ffc65a' : '#ff4a50'; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-7, -10); ctx.lineTo(-2, 0); ctx.lineTo(-7, 10); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); }
    }
    const h = FX.pick(W / 2, H / 2); setOnce('crossOn', !!h, v => $('cross').classList.toggle('on', v));
  }
}
requestAnimationFrame(frame);

/* ================= shirt scan ================= */
let scanning = false, scanSamples = [], scanBack = null;
async function scanShirt() {
  A(); scanBack = screen === 'game' ? 'game' : null;
  if (!(await initDetector())) return;
  if (!(await cam('user'))) return;
  scanning = true; scanSamples = []; show('scanS'); show('lobby', false); show('hud', false);
}
function scanStep(raw) {
  const big = raw.filter(r => r.lab && validPose(r.L)).sort((a, b) => dist(b.S[11], b.S[12]) - dist(a.S[11], a.S[12]))[0];
  if (big) scanSamples.push(big.lab);
  $('scanP').style.width = Math.min(100, scanSamples.length / 25 * 100) + '%';
  if (scanSamples.length >= 25) {
    const avg = [0, 1, 2].map(i => scanSamples.reduce((s, l) => s + l[i], 0) / scanSamples.length);
    me.sig = avg.map(v => Math.round(v * 10) / 10); ls('ka_sig', JSON.stringify(me.sig));
    drawSig(); sendProfile(); toast('החולצה נסרקה'); endScan();
  }
}
async function endScan() {
  scanning = false; show('scanS', false); stopCam();
  if (scanBack === 'game') { show('hud'); await cam('environment'); } else { show('lobby'); }
}
$('bScanX').onclick = endScan;
function drawSig() {
  const el = $('sig'); if (!me.sig) { el.classList.remove('ok'); el.style.background = ''; return; }
  const [L, a, b] = me.sig; // Lab -> approx rgb for display
  let y = (L + 16) / 116, x = a / 500 + y, z = y - b / 200;
  [x, y, z] = [x, y, z].map(v => v ** 3 > .008856 ? v ** 3 : (v - 16 / 116) / 7.787); x *= .95047; z *= 1.08883;
  const rgb = [x * 3.2406 + y * -1.5372 + z * -.4986, x * -.9689 + y * 1.8758 + z * .0415, x * .0557 + y * -.204 + z * 1.057].map(v => Math.round(255 * Math.max(0, Math.min(1, v > .0031308 ? 1.055 * v ** (1 / 2.4) - .055 : 12.92 * v))));
  el.style.background = `rgb(${rgb})`; el.classList.add('ok');
}

/* ================= input ================= */
for (const id of ['fireR', 'fireL']) {
  const b = $(id);
  b.addEventListener('pointerdown', e => { e.preventDefault(); A(); firing = true; b.classList.add('on'); shoot(); });
  const up = () => { firing = false; b.classList.remove('on'); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  b.addEventListener('contextmenu', e => e.preventDefault());
}
$('bRel').onclick = reload; $('bW').onclick = switchW; $('bAim').onclick = () => { if (now() > reloadUntil) setAiming(!aiming); };
let dg = null; // drag to look around when the phone has no motion sensor
$('hud').addEventListener('pointerdown', e => { if (V && V.swarm && !e.target.closest('button,.ov')) dg = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (dg && dg.id === e.pointerId) { FX.drag(e.clientX - dg.x, e.clientY - dg.y); dg.x = e.clientX; dg.y = e.clientY; } });
addEventListener('pointerup', e => { if (dg && dg.id === e.pointerId) dg = null; });
if (gl3) FX.onFoeShot(() => snd('orb'));
$('bMenu').onclick = () => { show('menu'); hud(); };
$('bCam').onclick = () => { A(); cam(scanning ? 'user' : 'environment'); };
$('bCamQuit').onclick = () => { show('camHelp', false); leave(); };
$('bFps').onclick = () => { stat.show = !stat.show; ls('ka_fps', stat.show ? '1' : '0'); $('bFps').textContent = 'מונה FPS: ' + (stat.show ? 'מוצג' : 'מוסתר'); };
$('bFps').textContent = 'מונה FPS: ' + (stat.show ? 'מוצג' : 'מוסתר');
const lefty = on => { document.body.classList.toggle('lefty', on); $('bLefty').textContent = 'אש גם בשמאל: ' + (on ? 'כן' : 'לא'); };
lefty(ls('ka_left') === '1'); $('bLefty').onclick = () => { const on = !document.body.classList.contains('lefty'); ls('ka_left', on ? '1' : '0'); lefty(on); };
let musicOn = ls('ka_mus') !== '0'; MUS.enable(musicOn);
const musicUI = () => { for (const id of ['bMus', 'bMusL']) { $(id).textContent = 'מוזיקה: ' + (musicOn ? 'פועלת' : 'כבויה'); } };
musicUI(); for (const id of ['bMus', 'bMusL']) $(id).onclick = () => { musicOn = !musicOn; ls('ka_mus', musicOn ? '1' : '0'); musicUI(); MUS.enable(musicOn); if (musicOn) startMusic(); };
$('bBack').onclick = () => show('menu', false);
$('bQuit').onclick = () => { show('menu', false); leave(); };
$('bRescan').onclick = () => { show('menu', false); scanShirt(); };
$('bSnd').onclick = () => { soundOn = !soundOn; ls('ka_snd', soundOn ? '1' : '0'); $('bSnd').textContent = 'צליל: ' + (soundOn ? 'פועל' : 'כבוי'); };
$('bSnd').textContent = 'צליל: ' + (soundOn ? 'פועל' : 'כבוי');
addEventListener('keydown', e => {
  if (screen !== 'game' || e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); if (!firing) { firing = true; shoot(); } }
  if (e.code === 'KeyR') reload(); if (e.code === 'KeyE') $('bAim').click(); if (e.code === 'KeyQ') switchW();
});
addEventListener('keyup', e => { if (e.code === 'Space') firing = false; });
document.addEventListener('visibilitychange', async () => { if (!document.hidden && screen === 'game' && !scanning && !camHealthy()) { stopCam(); await cam('environment'); } if (!document.hidden && screen === 'game') { try { wake = await navigator.wakeLock?.request('screen'); } catch {} } });

/* ================= audio ================= */
let ac = null, nb = null;
function A() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate * .4, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch { ac = null; } }
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
function snd(type) {
  if (!soundOn) return; const a = A(); if (!a) return;
  const t = a.currentTime, g = a.createGain(); g.connect(a.destination);
  if (type === 'shot' || type === 'far') {
    const s = a.createBufferSource(); s.buffer = nb; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = type === 'far' ? 800 : (wi === 2 ? 1300 : 2600);
    s.connect(f); f.connect(g); const v = type === 'far' ? .1 : .45; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + (wi === 2 ? .35 : .15)); s.start(t); s.stop(t + .4);
    const o = a.createOscillator(), g2 = a.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + .12); g2.gain.setValueAtTime(type === 'far' ? .08 : .35, t); g2.gain.exponentialRampToValueAtTime(.001, t + .14); o.connect(g2); g2.connect(a.destination); o.start(t); o.stop(t + .15);
    return;
  }
  if (type === 'boom') {
    const s = a.createBufferSource(), f = a.createBiquadFilter(); s.buffer = nb; s.playbackRate.value = .6; f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(90, t + .5); s.connect(f); f.connect(g); g.gain.setValueAtTime(.7, t); g.gain.exponentialRampToValueAtTime(.001, t + .55); s.start(t); s.stop(t + .6); return;
  }
  const m = { orb: [620, .28, .07, 'sine'], wave: [220, .7, .22, 'sawtooth'], hit: [1400, .05, .15, 'square'], head: [2100, .09, .2, 'square'], rel: [320, .06, .15, 'triangle'], click: [180, .03, .2, 'square'], hurt: [90, .25, .4, 'sawtooth'], kill: [880, .3, .25, 'triangle'] }[type];
  const o = a.createOscillator(); o.type = m[3]; o.frequency.setValueAtTime(m[0], t); if (type === 'kill') o.frequency.setValueAtTime(1320, t + .12); if (type === 'orb') o.frequency.exponentialRampToValueAtTime(200, t + .26); if (type === 'wave') o.frequency.linearRampToValueAtTime(440, t + .6);
  o.connect(g); g.gain.setValueAtTime(m[2], t); g.gain.exponentialRampToValueAtTime(.001, t + m[1]); o.start(t); o.stop(t + m[1] + .02);
}
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };

if (!window.isSecureContext) err('המשחק צריך כתובת https כדי לפתוח את המצלמה.');
if (typeof mqtt === 'undefined') err('ספריית החיבור לא נטענה. רענן את הדף.');

/* ================= installable app ================= */
if (!APP && 'serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
const installed = () => !!APP || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches && !document.fullscreenElement || navigator.standalone === true;
let instEv = null;
show('bInst', !installed());
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEv = e; });
addEventListener('appinstalled', () => { instEv = null; show('bInst', false); });
$('bInst').onclick = async () => {
  if (instEv) { const e = instEv; instEv = null; e.prompt(); try { await e.userChoice; } catch {} return; }
  $('instT').textContent = /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'ב־Safari: כפתור השיתוף, ואז "הוספה למסך הבית"' : 'בתפריט ⋮ של Chrome בוחרים "הוספה למסך הבית" או "התקנת האפליקציה"';
};
// Android back button: true = handled here, false = close the app
window.kaBack = () => {
  if (scanning) { endScan(); return true; }
  if (qrOn) { stopQR(); return true; }
  if (screen === 'game') { if (!$('end').classList.contains('hide')) $('bAgain').click(); else { show('menu', $('menu').classList.contains('hide')); hud(); } return true; }
  if (screen === 'room') { leave(); return true; }
  return false;
};

/* ================= music ================= */
// Browsers allow sound only after a touch, so the music starts with the first one.
function startMusic() { if (musicOn && !document.hidden && A()) MUS.start(ac); }
for (const ev of ['pointerup', 'touchend', 'keydown']) addEventListener(ev, startMusic, { passive: true });
if (APP) startMusic(); // the Android app may play right away
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); });
let fight = 0; // 0-1: how intense the last seconds were
setInterval(() => {
  fight *= .955; const m = myP(), playing = screen === 'game' && V && V.phase === 'play';
  if (!playing) { fight = 0; MUS.set('lobby'); return; }
  let h = fight; if (V.swarm) h += Math.min(.6, FX.alive() * .13); if (m && m.al && m.hp <= 35) h += .4;
  MUS.set(m && !m.al ? 'down' : 'game', h < .12 ? 0 : h);
}, 250);
