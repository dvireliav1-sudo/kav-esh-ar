import { FilesetResolver, PoseLandmarker } from './vendor/vision_bundle.mjs';

const $ = id => document.getElementById(id);
const vid = $('vid'), cv = $('cv'), ctx = cv.getContext('2d');
const Q = new URLSearchParams(location.search);

const COLORS = ['#ff4a1c', '#ffb020', '#2ec4ff', '#ff3d9a', '#8f6bff', '#3ddc97'];
const WEAP = [
  { n: 'רובה סער', mag: 30, res: 120, dmg: 12, rate: 110, auto: true, rl: 1700, spread: 14 },
  { n: 'אקדח', mag: 12, res: Infinity, dmg: 22, rate: 240, auto: false, rl: 1100, spread: 6 },
  { n: 'רובה ציד', mag: 6, res: 24, dmg: 9, pellets: 6, rate: 750, auto: false, rl: 2200, spread: 34 },
];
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
function drawSw() { $('sw').innerHTML = COLORS.map(c => `<button style="background:${c}" aria-label="צבע" aria-pressed="${c === me.color}" data-c="${c}"></button>`).join(''); }
drawSw();
$('sw').onclick = e => { const c = e.target.dataset.c; if (!c) return; me.color = c; ls('ka_c', c); drawSw(); sendProfile(); };
$('nm').oninput = () => { me.name = $('nm').value.trim().slice(0, 14); ls('ka_n', me.name); };
$('nm').onchange = sendProfile;
drawSig();
const err = t => { $('err').textContent = t || ''; };
function needName() { me.name = $('nm').value.trim().slice(0, 14); if (!me.name) { err('צריך לבחור כינוי'); $('nm').focus(); return false; } ls('ka_n', me.name); err(''); return true; }

// Relay through a public MQTT broker over secure WebSocket: works between any two networks (no direct phone-to-phone link needed).
const BROKERS = Q.get('mq') ? [Q.get('mq')] : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
let bIdx = Math.max(0, Math.min(BROKERS.length - 1, +Q.get('b') || 0));
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 5 }, () => ALPH[Math.floor(Math.random() * ALPH.length)]).join('');
const topic = c => 'kavesh-ar/v1/' + c.toLowerCase();
const rid = () => Math.random().toString(36).slice(2, 10);

$('bHost').onclick = () => { if (!needName()) return; A(); primeCam(); startHost(); };
$('bJoin').onclick = () => { if (!needName()) return; A(); const c = $('jc').value.trim().toUpperCase(); if (!/^[A-Z0-9]{4,6}$/.test(c)) return err('קוד לא תקין'); primeCam(); startClient(c); };
$('bSolo').onclick = () => { if (!needName()) return; A(); primeCam(); startSolo(); };
$('bLeave').onclick = leave;
$('bShare').onclick = async () => {
  const url = shareUrl();
  try { if (navigator.share) { await navigator.share({ title: 'קו אש AR', text: `בוא לשחק איתי! קוד: ${code}`, url }); return; } } catch {}
  try { await navigator.clipboard.writeText(url); toast('הקישור הועתק'); } catch { toast('העתק את הקישור שמתחת לקוד'); }
};
const extra = () => (bIdx ? '&b=' + bIdx : '') + (Q.get('mq') ? '&mq=' + encodeURIComponent(Q.get('mq')) : '');
const shareUrl = () => location.origin + location.pathname + '?r=' + code + extra();
$('bStart').onclick = () => { if (mode !== 'host') return; A(); G.kw = +$('kills').value; G.mins = +$('mins').value; startMatch(); };
$('bScan').onclick = () => scanShirt();
$('kills').onchange = $('mins').onchange = () => { if (G) { G.kw = +$('kills').value; G.mins = +$('mins').value; pushState(); } };

if (Q.get('r')) { $('jc').value = Q.get('r').toUpperCase().slice(0, 6); if (me.name) setTimeout(() => $('bJoin').click(), 50); else err('בחר כינוי ולחץ "הצטרף"'); }

function showRoom() {
  screen = 'room';
  show('lobby'); show('cJoin', false); show('cRoom'); show('hud', false);
  $('rc').textContent = code || 'אימון';
  $('link').textContent = mode === 'solo' ? '' : shareUrl();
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
    if (c && u.origin === location.origin && u.pathname === location.pathname) { stopQR(); buzz(40); location.href = u.href; return true; }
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
function pub(sub, m) { if (mq && mq.connected) mq.publish(topic(code) + sub, JSON.stringify(m), { qos: 0 }); }
function parse(buf) { try { const m = JSON.parse(buf.toString()); return m && typeof m === 'object' ? m : null; } catch { return null; } }
function wireStatus(c) {
  c.on('offline', () => { if (mode) toast('החיבור נפל, מתחבר מחדש…'); });
  c.on('reconnect', () => {});
  c.on('connect', () => { if (mode === 'client') sendProfile(); });
}

async function startHost() {
  mode = 'host'; code = newCode(); me.id = 'host';
  err('יוצר חדר…'); $('bHost').disabled = true;
  let c = null;
  for (let i = 0; i < BROKERS.length && !c; i++) { try { c = await connectBroker(i); bIdx = i; } catch {} }
  $('bHost').disabled = false;
  if (!c || mode !== 'host') { mode = null; return err('אין חיבור לשרת המשחק. בדוק את האינטרנט ונסה שוב, או שחק "אימון לבד".'); }
  mq = c; wireStatus(c);
  c.subscribe(topic(code) + '/h', { qos: 0 });
  c.on('message', (t, buf) => {
    const m = parse(buf); if (!m || typeof m.f !== 'string' || m.f.length > 20 || m.f === 'host') return;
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
  const order = Q.get('b') || Q.get('mq') ? [bIdx] : BROKERS.map((_, i) => i);
  for (const i of order) {
    if (mode !== 'client') break;
    let cl; try { cl = await connectBroker(i); } catch { continue; }
    mq = cl; bIdx = i;
    cl.subscribe(topic(code) + '/s', { qos: 0 });
    cl.on('message', (t, buf) => {
      const m = parse(buf); if (!m) return;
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
  if (!V) { if (mode === 'client') { mode = null; err('לא נמצא משחק עם הקוד הזה. ודא שהמארח עדיין בחדר ושהקוד נכון.'); } return; }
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
  $('bStart').onclick = () => { A(); startMatch(); };
}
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
    if (t > G.endsAt) endMatch();
  }
  for (const [id, seen] of clients) if (t - seen > 12000) { clients.delete(id); if (G.players[id]) { delete G.players[id]; ch = true; } }
  if (ch) pushState(); else if (mode === 'host') pushState(true);
}
setInterval(hostTick, 250);
function snapshot() {
  return { t: 'state', phase: G.phase, kw: G.kw, mins: G.mins, left: Math.max(0, G.endsAt - Date.now()), winner: G.winner, solo: G.solo,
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
  stopCam(); facing = f;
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
      if (m.t === 'ready') { clearTimeout(to); worker = w; wReady = true; stat.mode = m.gpu ? 'GPU' : 'CPU'; w.onmessage = onWorker; res(true); }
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
  onRaw(m.poses.map((P, i) => { const L = P.map(([x, y, v]) => ({ x, y, visibility: v })); return { L, S: L.map(toScreen), lab: m.labs[i] || null }; }));
}
function pump() {
  if (!wReady || wBusy || !stream || vid.readyState < 2 || !vid.videoWidth) return;
  if (!(screen === 'game' || scanning)) return;
  wBusy = true; wSent = now();
  const w = 256, h = Math.round(256 * vid.videoHeight / vid.videoWidth);
  createImageBitmap(vid, { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' })
    .then(bmp => worker.postMessage({ t: 'frame', bmp, ts: now() }, [bmp]))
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
function onRaw(r) { if (scanning) scanStep(r); else if (screen === 'game') track(r); }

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
let persons = [], lastDet = 0, W = 0, H = 0;
function resize() { const d = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', resize); resize();
function toScreen(p) {
  const vw = vid.videoWidth || 1280, vh = vid.videoHeight || 720, s = Math.max(W / vw, H / vh);
  let x = p.x * vw * s + (W - vw * s) / 2; const y = p.y * vh * s + (H - vh * s) / 2;
  if (facing === 'user') x = W - x;
  return { x, y, v: p.visibility ?? 1 };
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
function validPose(L) {
  const v = i => (L[i] && (L[i].visibility ?? 1)) || 0;
  if (v(0) < .6 || v(11) < .6 || v(12) < .6 || Math.max(v(23), v(24)) < .5) return false;
  const sw = Math.hypot(L[11].x - L[12].x, L[11].y - L[12].y);
  if (sw < .03) return false;
  const sm = { x: (L[11].x + L[12].x) / 2, y: (L[11].y + L[12].y) / 2 };
  const hp = v(23) >= v(24) ? L[23] : L[24];
  const torso = Math.hypot(hp.x - sm.x, hp.y - sm.y), neck = Math.hypot(L[0].x - sm.x, L[0].y - sm.y);
  if (L[0].y > sm.y) return false;                     // head must be above the shoulders
  if (torso < sw * .6 || torso > sw * 4) return false; // torso length vs shoulder width
  if (neck < sw * .2 || neck > sw * 2.2) return false; // head distance vs shoulder width
  return true;
}
const CONFIRM = 3; // detections in a row before armor is drawn
function track(raw) {
  raw = raw.filter(r => validPose(r.L));
  const out = [];
  for (const r of raw) {
    const c = mid(r.S[11], r.S[12]), unit = Math.max(30, dist(r.S[11], r.S[12]));
    let best = null, bd = unit * 1.2;
    for (const p of persons) { const d = dist(p.c, c); if (d < bd && !out.includes(p)) { bd = d; best = p; } }
    const tn = now();
    if (best) {
      const dt = Math.max(16, tn - best.seen);
      const S = best.S.map((q, i) => ({ x: q.x + (r.S[i].x - q.x) * .8, y: q.y + (r.S[i].y - q.y) * .8, v: r.S[i].v }));
      // velocity in px/ms, lightly smoothed, used to predict positions between detections
      best.vel = S.map((q, i) => { const o = best.vel ? best.vel[i] : { x: 0, y: 0 }; return { x: o.x * .4 + (q.x - best.S[i].x) / dt * .6, y: o.y * .4 + (q.y - best.S[i].y) / dt * .6 }; });
      best.S = S; best.c = c; best.unit = best.unit * .6 + unit * .4;
      if (r.lab) best.lab = best.lab ? best.lab.map((v, i) => v * .8 + r.lab[i] * .2) : r.lab;
      best.seen = tn; best.hits = (best.hits || 1) + 1; out.push(best);
    }
    else out.push({ S: r.S, c, unit, lab: r.lab, seen: tn, flash: 0, id: null, vel: null, hits: 1 });
  }
  persons = out.concat(persons.filter(p => !out.includes(p) && now() - p.seen < 300));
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
  const r = Math.max(p.unit * .36, dist(e1, e2) * .75, 10);
  return { x: c.x, y: c.y - r * .1, r, a: Math.atan2(S[8].y - S[7].y, S[8].x - S[7].x) };
}
function bodyBox(p) {
  const vis = PT(p).filter((q, i) => i > 10 && q.v > .35);
  if (!vis.length) return null;
  let x0 = Math.min(...vis.map(q => q.x)), x1 = Math.max(...vis.map(q => q.x)), y0 = Math.min(...vis.map(q => q.y)), y1 = Math.max(...vis.map(q => q.y));
  const pad = p.unit * .25; return { x0: x0 - pad, x1: x1 + pad, y0: y0 - pad, y1: y1 + pad * .5 };
}
function drawArmor(p, t) {
  const pl = V && V.players.find(q => q.id === p.id);
  const col = pl ? okC(pl.c) : '#7c8590', dead = pl && !pl.al, u = p.unit, S = PT(p);
  ctx.save(); ctx.globalAlpha = dead ? .45 : .93; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // limbs
  for (const [a, b] of LIMBS) {
    if (S[a].v < .35 || S[b].v < .35) continue;
    ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = u * .34 + 4; ctx.beginPath(); ctx.moveTo(S[a].x, S[a].y); ctx.lineTo(S[b].x, S[b].y); ctx.stroke();
    ctx.strokeStyle = '#2b3139'; ctx.lineWidth = u * .34; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, u * .05); ctx.globalAlpha *= .9; ctx.stroke(); ctx.globalAlpha = dead ? .45 : .93;
  }
  for (const j of [13, 14, 25, 26]) if (S[j].v > .35) { ctx.fillStyle = '#15181d'; ctx.beginPath(); ctx.arc(S[j].x, S[j].y, u * .14, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(S[j].x, S[j].y, u * .06, 0, 7); ctx.fill(); }
  // torso plate
  const s1 = S[11], s2 = S[12], h1 = S[23], h2 = S[24];
  const ex = (a, b, k) => ({ x: a.x + (a.x - b.x) * k, y: a.y + (a.y - b.y) * k });
  const A1 = ex(s1, s2, .18), A2 = ex(s2, s1, .18), B1 = ex(h1, h2, .08), B2 = ex(h2, h1, .08);
  const top = mid(A1, A2), bot = mid(B1, B2);
  const gr = ctx.createLinearGradient(top.x, top.y, bot.x, bot.y); gr.addColorStop(0, '#39414b'); gr.addColorStop(1, '#14171b');
  ctx.fillStyle = gr; ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(A1.x, A1.y); ctx.lineTo(A2.x, A2.y); ctx.lineTo(B2.x, B2.y); ctx.lineTo(B1.x, B1.y); ctx.closePath(); ctx.fill(); ctx.stroke();
  // chest chevron + core
  const ch = (k, a, b) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  const c1 = ch(.15, A1, B1), c2 = ch(.15, A2, B2), cm = ch(.42, top, bot);
  ctx.beginPath(); ctx.moveTo(c1.x, c1.y); ctx.lineTo(cm.x, cm.y); ctx.lineTo(c2.x, c2.y);
  ctx.strokeStyle = col; ctx.globalAlpha = .3; ctx.lineWidth = Math.max(8, u * .2); ctx.stroke();
  ctx.globalAlpha = dead ? .45 : .93; ctx.lineWidth = Math.max(3, u * .07); ctx.stroke();
  const core = ch(.62, top, bot); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(core.x, core.y, u * .08, 0, 7); ctx.fill();
  // belt
  ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = u * .09; ctx.beginPath(); ctx.moveTo(B1.x, B1.y); ctx.lineTo(B2.x, B2.y); ctx.stroke();
  // shoulder pads
  for (const s of [A1, A2]) { const g = ctx.createRadialGradient(s.x - u * .05, s.y - u * .07, 1, s.x, s.y, u * .24); g.addColorStop(0, '#4a535e'); g.addColorStop(1, '#171a1f'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(s.x, s.y, u * .24, u * .18, 0, 0, 7); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); }
  // helmet
  const hd = head(p);
  ctx.save(); ctx.translate(hd.x, hd.y); ctx.rotate(hd.a > Math.PI / 2 || hd.a < -Math.PI / 2 ? hd.a + Math.PI : hd.a);
  const hg = ctx.createRadialGradient(-hd.r * .3, -hd.r * .4, 2, 0, 0, hd.r * 1.1); hg.addColorStop(0, '#525c68'); hg.addColorStop(1, '#14171b');
  ctx.fillStyle = hg; ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, hd.r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.globalAlpha = .3; rrect(-hd.r * .9, -hd.r * .38, hd.r * 1.8, hd.r * .62, hd.r * .3); ctx.fill(); ctx.globalAlpha = dead ? .45 : .93; rrect(-hd.r * .78, -hd.r * .28, hd.r * 1.56, hd.r * .42, hd.r * .2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; rrect(-hd.r * .55, -hd.r * .2, hd.r * .45, hd.r * .1, 3); ctx.fill();
  ctx.fillStyle = '#0b0d10'; ctx.fillRect(-hd.r * .12, hd.r * .3, hd.r * .24, hd.r * .45);
  ctx.restore();
  // hit flash
  if (p.flash && t - p.flash < 140) { ctx.globalAlpha = .55 * (1 - (t - p.flash) / 140); ctx.fillStyle = '#fff'; const bb = bodyBox(p); if (bb) ctx.fillRect(bb.x0, hd.y - hd.r, bb.x1 - bb.x0, bb.y1 - hd.y + hd.r); }
  ctx.restore();
  // label: big hp number above head, like a game tag
  const fs = Math.max(16, Math.min(44, u * .42)), ly = hd.y - hd.r - fs * .5;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  if (pl) {
    ctx.font = `900 ${fs}px system-ui,sans-serif`; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.fillStyle = dead ? '#ff5a5a' : (pl.hp > 35 ? '#fff' : '#ff6a4a');
    const txt = dead ? '✕' : String(pl.hp); ctx.strokeText(txt, hd.x, ly); ctx.fillText(txt, hd.x, ly);
    const bw = Math.max(46, u * .9), by = ly + fs * .18;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(hd.x - bw / 2, by, bw, 5); ctx.fillStyle = col; ctx.fillRect(hd.x - bw / 2, by, bw * pl.hp / 100, 5);
    ctx.font = `700 ${Math.max(12, fs * .38)}px system-ui,sans-serif`; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3;
    ctx.strokeText(pl.n, hd.x, ly - fs * .95); ctx.fillText(pl.n, hd.x, ly - fs * .95);
  } else if (!(V && V.solo)) {
    ctx.font = `800 ${fs * .6}px system-ui,sans-serif`; ctx.fillStyle = '#cfd5db'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3; ctx.strokeText('?', hd.x, ly); ctx.fillText('?', hd.x, ly);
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
    let hitHead = Math.hypot(px - hd.x, py - hd.y) < hd.r * 1.05, hitBody = bb && px > bb.x0 && px < bb.x1 && py > bb.y0 && py < bb.y1;
    if ((hitHead || hitBody) && (!best || p.unit > best.p.unit)) best = { p, head: hitHead };
  }
  return best;
}
function canFire() { const m = myP(); return screen === 'game' && V && V.phase === 'play' && m && m.al && now() > reloadUntil && $('menu').classList.contains('hide'); }
function shoot() {
  const w = WEAP[wi], a = ammo[wi], t = now();
  if (!canFire() || t - lastShot < w.rate) return;
  if (a.m <= 0) { snd('click'); if (a.r > 0) reload(); return; }
  lastShot = t; a.m--; snd('shot'); buzz(15); bloom = Math.min(1, bloom + .3); muzzle = t;
  send({ t: 'shot' });
  const pellets = w.pellets || 1, hits = {};
  for (let i = 0; i < pellets; i++) {
    const sp = w.spread * (.4 + bloom), ang = Math.random() * 6.283, r = Math.random() * sp;
    const px = W / 2 + Math.cos(ang) * r, py = H / 2 + Math.sin(ang) * r;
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
  reloadUntil = now() + w.rl; snd('rel'); show('relBar');
  const bar = $('relBar').querySelector('i'); bar.style.transition = 'none'; bar.style.width = '0'; requestAnimationFrame(() => { bar.style.transition = `width ${w.rl}ms linear`; bar.style.width = '100%'; });
  const my = wi;
  setTimeout(() => { const t = Math.min(w.mag - ammo[my].m, ammo[my].r); ammo[my].m += t; if (ammo[my].r !== Infinity) ammo[my].r -= t; show('relBar', false); snd('rel'); hud(); }, w.rl);
}
function switchW() { if (now() < reloadUntil) return; wi = (wi + 1) % WEAP.length; snd('click'); hud(); toast(WEAP[wi].n); }
function addSparks(x, y) { for (let i = 0; i < 10; i++) sparks.push({ x, y, vx: (Math.random() - .5) * 9, vy: (Math.random() - .8) * 9, l: 1 }); }
function hitConfirm(to, headshot) { hitMarks.push({ t: now(), head: headshot }); snd(headshot ? 'head' : 'hit'); }
function hurtFx(by) { snd('hurt'); buzz(70); document.body.classList.remove('flash'); void document.body.offsetWidth; document.body.classList.add('flash'); }
function onDied() { show('dead'); snd('hurt'); buzz([100, 50, 200]); firing = false; }
function onRespawn() { show('dead', false); ammo.forEach((a, i) => { a.m = WEAP[i].mag; a.r = WEAP[i].res; }); hud(); toast('חזרת למשחק'); }
let muzzle = 0;

async function enterGame() {
  screen = 'game';
  show('lobby', false); show('hud'); show('end', false); show('dead', false); show('menu', false);
  ammo.forEach((a, i) => { a.m = WEAP[i].mag; a.r = WEAP[i].res; }); wi = 0;
  try { await document.documentElement.requestFullscreen?.(); } catch {}
  try { await screen_orientation_lock(); } catch {}
  try { wake = await navigator.wakeLock?.request('screen'); } catch {}
  if (screen === 'game') await cam('environment');
  hud();
  await initDetector();
  hud();
}
async function screen_orientation_lock() { if (screen && window.screen.orientation?.lock) await window.screen.orientation.lock('landscape'); }
let wake = null;
function exitGame() { if (screen === 'game') screen = 'room'; show('hud', false); stopCam(); persons = []; try { wake?.release(); } catch {} try { document.fullscreenElement && document.exitFullscreen(); } catch {} }
function showEnd() {
  const b = board(V.players.filter(p => !p.dummy));
  const w = V.players.find(p => p.id === V.winner);
  $('eT').textContent = V.solo ? `סיום אימון · ${b[0] ? b[0].k : 0} הריגות` : w ? (w.id === me.id ? 'ניצחת! 🏆' : `${w.n} ניצח`) : 'המשחק נגמר';
  $('eB').innerHTML = rows(V.solo ? V.players : b);
  show('end'); snd('kill'); firing = false;
}
function rows(list) { return board(list).map(p => `<tr${p.id === me.id ? ' style="color:var(--acc2)"' : ''}><td class="n"><span class="dot" style="background:${okC(p.c)}"></span>${esc(p.n)}</td><td>${p.k}</td><td>${p.d}</td><td>${p.s}</td></tr>`).join(''); }
$('bAgain').onclick = () => {
  show('end', false);
  if (mode === 'host' || mode === 'solo') { G.phase = 'lobby'; pushState(); }
  exitGame(); showRoom();
  if (mode === 'solo') { $('bStart').textContent = 'התחל אימון'; show('bStart'); }
};

/* ================= hud ================= */
function hud() {
  const m = myP(); if (!m || !V) return;
  $('hpv').textContent = m.hp; const hb = $('hpb'); hb.style.width = m.hp + '%'; hb.style.background = m.hp > 60 ? '#fff' : m.hp > 30 ? '#ffb020' : '#ff4a1c';
  const a = ammo[wi], w = WEAP[wi];
  $('wn').textContent = w.n; $('av').textContent = a.m; $('ar').textContent = '/ ' + (a.r === Infinity ? '∞' : a.r);
  $('av').style.color = a.m <= Math.ceil(w.mag * .25) ? '#ff4a1c' : '';
  setOnce('mag', wi + ':' + a.m, () => $('mag').innerHTML = Array.from({ length: w.mag }, (_, i) => `<i${i >= a.m ? ' class="e"' : ''}></i>`).join(''));
  $('kv').textContent = `${m.k} / ${V.kw} הריגות`;
  const left = Math.max(0, leftBase - (now() - leftAt)), s = Math.ceil(left / 1000);
  $('tm').textContent = V.phase === 'play' ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '0:00';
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
const stat = { f: 0, det: 0, cam: 0, show: ls('ka_fps') !== '0' };
if (vid.requestVideoFrameCallback) { const vf = () => { stat.cam++; vid.requestVideoFrameCallback(vf); }; vid.requestVideoFrameCallback(vf); }
setInterval(() => {
  const el = $('fps');
  if (el) { el.classList.toggle('hide', !(stat.show && screen === 'game')); el.textContent = `מסך ${stat.f} · מצלמה ${vid.requestVideoFrameCallback ? stat.cam : '?'} · זיהוי ${stat.det} ${stat.mode || ''}`; }
  stat.f = stat.det = stat.cam = 0;
}, 1000);
function frame(t) {
  requestAnimationFrame(frame);
  stat.f++;
  if (screen === 'game' || scanning) { if (wReady) pump(); else { const r = detect(t); if (r) onRaw(r); } }
  ctx.clearRect(0, 0, W, H);
  if (screen !== 'game') return;
  if (firing && WEAP[wi].auto) shoot();
  for (const p of persons) { if ((p.hits || 0) < CONFIRM) continue; predict(p, t); drawArmor(p, t); }
  aimed = aimTarget(W / 2, H / 2);
  const an = aimed && (V.players.find(q => q.id === aimed.p.id) || (V.solo ? { n: 'מטרה ' + (+aimed.p.id.slice(1) + 1) } : null));
  setOnce('crossOn', !!aimed, v => $('cross').classList.toggle('on', v));
  setOnce('tgt', an ? an.n + (aimed.head ? ' · ראש' : '') : '', v => $('tgt').textContent = v);
  bloom = Math.max(0, bloom - .03);
  setOnce('gap', Math.round(10 + bloom * 18), v => $('cross').style.setProperty('--g', v + 'px'));
  // sparks
  sparks = sparks.filter(s => (s.l -= .06) > 0);
  for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += .5; ctx.fillStyle = `rgba(255,${180 + s.l * 70 | 0},90,${s.l})`; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); }
  // hit markers
  hitMarks = hitMarks.filter(h => t - h.t < 300);
  for (const h of hitMarks) { const a = 1 - (t - h.t) / 300; ctx.strokeStyle = h.head ? `rgba(255,70,50,${a})` : `rgba(255,255,255,${a})`; ctx.lineWidth = 3; ctx.beginPath(); for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(W / 2 + sx * 12, H / 2 + sy * 12); ctx.lineTo(W / 2 + sx * 24, H / 2 + sy * 24); } ctx.stroke(); }
  // muzzle glow + tracer
  if (t - muzzle < 70) {
    const g = ctx.createRadialGradient(W / 2, H, 0, W / 2, H, H * .35); g.addColorStop(0, 'rgba(255,220,140,.55)'); g.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = g; ctx.fillRect(0, H * .55, W, H * .45);
    ctx.strokeStyle = 'rgba(255,230,160,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2 + W * .12, H); ctx.lineTo(W / 2, H / 2); ctx.stroke();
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
$('bRel').onclick = reload; $('bW').onclick = switchW;
$('bMenu').onclick = () => { show('menu'); hud(); };
$('bCam').onclick = () => { A(); cam(scanning ? 'user' : 'environment'); };
$('bCamQuit').onclick = () => { show('camHelp', false); leave(); };
$('bFps').onclick = () => { stat.show = !stat.show; ls('ka_fps', stat.show ? '1' : '0'); $('bFps').textContent = 'מונה FPS: ' + (stat.show ? 'מוצג' : 'מוסתר'); };
$('bFps').textContent = 'מונה FPS: ' + (stat.show ? 'מוצג' : 'מוסתר');
$('bBack').onclick = () => show('menu', false);
$('bQuit').onclick = () => { show('menu', false); leave(); };
$('bRescan').onclick = () => { show('menu', false); scanShirt(); };
$('bSnd').onclick = () => { soundOn = !soundOn; ls('ka_snd', soundOn ? '1' : '0'); $('bSnd').textContent = 'צליל: ' + (soundOn ? 'פועל' : 'כבוי'); };
$('bSnd').textContent = 'צליל: ' + (soundOn ? 'פועל' : 'כבוי');
addEventListener('keydown', e => {
  if (screen !== 'game' || e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); if (!firing) { firing = true; shoot(); } }
  if (e.code === 'KeyR') reload(); if (e.code === 'KeyQ') switchW();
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
  const m = { hit: [1400, .05, .15, 'square'], head: [2100, .09, .2, 'square'], rel: [320, .06, .15, 'triangle'], click: [180, .03, .2, 'square'], hurt: [90, .25, .4, 'sawtooth'], kill: [880, .3, .25, 'triangle'] }[type];
  const o = a.createOscillator(); o.type = m[3]; o.frequency.setValueAtTime(m[0], t); if (type === 'kill') o.frequency.setValueAtTime(1320, t + .12);
  o.connect(g); g.gain.setValueAtTime(m[2], t); g.gain.exponentialRampToValueAtTime(.001, t + m[1]); o.start(t); o.stop(t + m[1] + .02);
}
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };

if (!window.isSecureContext) err('המשחק צריך כתובת https כדי לפתוח את המצלמה.');
if (typeof mqtt === 'undefined') err('ספריית החיבור לא נטענה. רענן את הדף.');
