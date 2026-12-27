/* FORGE — app controller: views, onboarding, scanner, plan, library, workout player, progress, settings. */
(function () {
  'use strict';
  const { store, ai, coach, figure, musclemap, plan: PG, ex: EXL } = FORGE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const main = $('#main');
  const S = () => store.state;

  const I = {
    chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    yt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15V9l5.8 3z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg>',
    music: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    flame: '<svg class="flame" viewBox="0 0 32 32"><path fill="url(#fireg)" d="M16 2c1.6 4.2-1.8 6.4-1.8 9.6 0 1.7 1.2 3 2.8 3 1.9 0 2.8-1.7 2.4-4.1C23 13 26 16.6 26 21a10 10 0 0 1-20 0c0-5.6 4.4-8.3 6.4-12.3.6 2.1 0 3.6 1.4 4.5C13.9 8.8 13 5.7 16 2z"/></svg>',
    house: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    dumb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>',
  };
  const GOALS = [
    { id: 'muscle', t: 'מסה ושריר', d: 'להגדיל שריר ונפח' },
    { id: 'lean', t: 'חיטוב', d: 'לשרוף שומן ולהבליט שריר' },
    { id: 'strength', t: 'כוח', d: 'להרים יותר משקל' },
    { id: 'athletic', t: 'גוף אתלטי', d: 'חזק, מהיר וחטוב' },
    { id: 'fit', t: 'כושר ובריאות', d: 'להרגיש טוב ולהיות בכושר' },
  ];
  const LEVELS = [{ v: 1, t: 'מתחיל', d: 'פחות מ-6 חודשי אימון, או חוזר אחרי הפסקה' }, { v: 2, t: 'בינוני', d: 'מתאמן באופן קבוע חצי שנה עד שנתיים' }, { v: 3, t: 'מתקדם', d: 'מעל שנתיים, מכיר טכניקה היטב' }];
  const PLACES = [{ id: 'gym', t: 'מכון כושר', d: 'גישה למכונות ומשקולות' }, { id: 'home', t: 'בבית', d: 'משקל גוף וציוד בסיסי' }, { id: 'both', t: 'גם וגם', d: 'משלב מכון ובית' }];
  const EQUIP = [{ id: 'db', t: 'משקולות יד' }, { id: 'bar', t: 'מוט מתח' }, { id: 'bands', t: 'גומיות' }, { id: 'bench', t: 'ספסל / כיסא יציב' }, { id: 'mat', t: 'מזרן' }];
  const PLACE_TXT = { gym: 'מכון', home: 'בית', both: 'מכון ובית' };
  const LVL_TXT = ['', 'מתחיל', 'בינוני', 'מתקדם'];
  const MUS = EXL.MUSCLES;

  // ---------- helpers ----------
  function toast(msg, ms = 2600) {
    $$('.toast').forEach((t) => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t);
    setTimeout(() => t.remove(), ms);
  }
  function sheet(html, mount) {
    const bg = document.createElement('div'); bg.className = 'sheet-bg';
    bg.innerHTML = `<div class="sheet" role="dialog">${html}</div>`;
    const close = () => bg.remove();
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    document.body.append(bg);
    mount && mount(bg.firstElementChild, close);
    return close;
  }
  function confirmSheet(title, text, okText, danger) {
    return new Promise((res) => {
      sheet(`<h3>${esc(title)}</h3><p class="mu">${esc(text)}</p><div class="row" style="margin-top:16px"><button class="btn ${danger ? '' : 'fire'} grow" data-ok style="${danger ? 'background:#3a1212;border-color:#6b1f1f;color:#ffb4b4' : ''}">${esc(okText)}</button><button class="btn ghost grow" data-no>ביטול</button></div>`,
        (el, close) => { el.querySelector('[data-ok]').onclick = () => { close(); res(true); }; el.querySelector('[data-no]').onclick = () => { close(); res(false); }; });
    });
  }
  const fmtDate = (t) => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'short' });
  const fmtDur = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} דק׳` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} שע׳`; };
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const list = (arr, cls = '') => (arr && arr.length ? `<ul class="bul ${cls}">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  const musNames = (ids) => (ids || []).filter((m) => MUS[m]).map((m) => MUS[m]).join(' · ');
  const validMus = (ids) => (Array.isArray(ids) ? ids.filter((m) => MUS[m]) : []);
  const figSlot = (id, cls = '') => `<span class="figslot" data-ex="${esc(id || '')}" data-cls="${cls}"></span>`;
  function mountFigs(root = main) {
    for (const s of $$('.figslot', root)) {
      const ex = EXL.byId[s.dataset.ex];
      if (ex) s.replaceWith(figure.create(ex, s.dataset.cls));
      else { s.outerHTML = `<span style="color:var(--fire2);display:grid;place-items:center;width:100%;height:100%">${I.dumb.replace('<svg', '<svg width="30" height="30"')}</span>`; }
    }
  }
  const stage3 = (id, style = '') => `<div class="stage s3" data-3d="${esc(id)}" style="${style}"></div>`;
  function mount3d(root) {
    const el = root.querySelector('[data-3d]'); if (!el) return;
    const ex = EXL.byId[el.dataset['3d']]; if (!ex) return;
    if (FORGE.figure3d && FORGE.figure3d.supported) FORGE.figure3d.mount(el, ex, { sex: S().profile && S().profile.sex });
    else el.append(figure.create(ex));
  }
  const ytLink = (en, label = 'צפייה בסרטון הדגמה ביוטיוב') => `<a class="btn block" href="${esc(coach.videoUrl(en))}" target="_blank" rel="noopener"><span style="color:#ff3b3b;display:flex">${I.yt}</span>${label}</a>`;
  const mapBlock = (p, s) => `${musclemap.svg(p, s)}<div class="legend"><span><i style="background:var(--fire)"></i>שריר עיקרי</span><span><i style="background:#8a3a14"></i>שריר משני</span></div>`;

  // ---------- images ----------
  const fileIn = $('#fileIn');
  async function pickImage(camera) {
    if (camera && FORGE.camera) {
      const r = await FORGE.camera.live();
      if (r instanceof Blob) return r;
      if (r === null) return null;      // closed the viewfinder
    }                                   // 'unavailable' → the phone's camera app through the file input
    return new Promise((res) => {
      if (camera) fileIn.setAttribute('capture', 'environment'); else fileIn.removeAttribute('capture');
      fileIn.value = '';
      fileIn.onchange = () => res(fileIn.files && fileIn.files[0] ? fileIn.files[0] : null);
      fileIn.click();
    });
  }
  async function loadImg(src) {
    const img = new Image(); img.src = src;
    await img.decode();
    return img;
  }
  function draw(img, max) {
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  const toBlob = (c, q = 0.85) => new Promise((r) => c.toBlob(r, 'image/jpeg', q));
  async function prepImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImg(url);
      const big = draw(img, 1280);
      return { blob: await toBlob(big), view: big.toDataURL('image/jpeg', 0.85), small: draw(img, 520).toDataURL('image/jpeg', 0.72), thumb: draw(img, 140).toDataURL('image/jpeg', 0.7) };
    } finally { URL.revokeObjectURL(url); }
  }
  function dataUrlToBlob(d) {
    const [h, b] = d.split(',');
    const bin = atob(b); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type: (h.match(/data:([^;]+)/) || [])[1] || 'image/jpeg' });
  }

  const AI_HERE = !!(window.claude && window.claude.use);
  /** Website version: offer to install FORGE as an app (js/pwa.js). */
  function installCard() {
    const m = FORGE.install && FORGE.install.mode();
    if (!m || S().settings.installSeen === 'never') return '';
    const how = m === 'prompt' ? 'לחיצה אחת – ו-FORGE במסך הבית שלך, נפתחת במסך מלא וגם בלי אינטרנט.'
      : m === 'ios' ? 'ב-Safari: כפתור השיתוף ⬆️ ואז "הוספה למסך הבית".'
      : 'בתפריט של Chrome (⋮ למעלה) בוחרים "התקנת האפליקציה" או "הוספה למסך הבית".';
    return `<div class="card install" style="margin-top:12px"><div class="row" style="align-items:flex-start;gap:12px"><span class="cav big">${I.plus}</span><div class="grow"><b>התקנת FORGE כאפליקציה</b><p class="mu sm" style="margin:4px 0 10px">${how}</p>
      <div class="row">${m === 'prompt' ? `<button class="btn fire small" data-install>התקנה</button>` : ''}<button class="btn ghost small" data-install-no>לא עכשיו</button></div></div></div></div>`;
  }
  /** Android app: keep the screen on during a workout (the web Wake Lock is not there). */
  const awake = (on) => { try { window.ForgeAndroid && window.ForgeAndroid.keepAwake(!!on); } catch (_) { /* ignore */ } };
  // ---------- routing ----------
  let view = 'home', params = {};
  const views = {};
  function go(v, p = {}) { view = v; params = p; render(); window.scrollTo(0, 0); }
  function render() {
    if (!S().profile && view !== 'onboard') view = 'onboard';
    $('#tabs').classList.toggle('hidden', view === 'onboard');
    $('.top').classList.toggle('hidden', view === 'onboard' && wiz.step === 0);
    const tab = { exercise: 'workouts', library: 'workouts', challenge: 'workouts', program: 'workouts', machine: 'scan', building: 'plan', profile: '', hometoday: 'home' }[view] ?? view;
    $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    main.innerHTML = '';
    const el = document.createElement('div'); el.className = 'view';
    main.append(el);
    views[view](el, params);
    mountFigs(el);
    mount3d(el);
  }
  function syncBadge() {
    const b = $('#sync');
    const st = store.sync;
    b.className = 'sync ' + st;
    b.lastElementChild.textContent = { local: '', syncing: 'מסנכרן…', synced: 'שמור בחשבון', offline: 'לא מחובר' }[st] || '';
    b.firstElementChild.style.display = st === 'local' ? 'none' : '';
  }

  // =====================================================================
  // ONBOARDING
  // =====================================================================
  const wiz = { step: 0, d: null, photo: null };
  const WSTEPS = 7;
  views.onboard = (el) => {
    const p = wiz.d ||= { name: '', sex: 'm', age: 25, height: 175, weight: 75, targetWeight: '', goal: 'muscle', level: 1, place: 'gym', days: 3, minutes: 60, equip: [], injuries: '' };
    const st = wiz.step;
    const head = st ? `<div class="wiz-top"><button class="iconbtn" data-prev aria-label="חזרה">${I.back}</button><div class="prog"><i style="width:${(st / WSTEPS) * 100}%"></i></div><span class="mu2 sm">${st}/${WSTEPS}</span></div>` : '';
    let body = '';
    if (st === 0) {
      body = `<div style="padding-top:28px;text-align:center">${I.flame.replace('class="flame"', 'class="flame" style="width:84px;height:84px"')}
        <h1 style="font-size:40px;font-weight:900;letter-spacing:.18em;margin-top:10px">FORGE</h1>
        <p class="mu" style="font-size:17px;margin:6px 0 26px">תבנה את הגוף שאתה רוצה. בחכמה.</p></div>
        <div class="stack">
          ${[['cam', 'צלמו כל מתקן במכון', 'ה-AI מזהה אותו ומסביר איך להשתמש, על איזה שריר הוא עובד ומה הטעויות הנפוצות.'],
             ['spark', 'תוכנית אימונים אישית', 'סטים, חזרות, מנוחה ורמה – מותאם לגוף, למטרה ולזמן שלכם.'],
             ['dumb', 'מכון או בית', 'אין זמן למכון? אימון בית מלא עם משקל גוף.'],
             ['mic', 'מאמן קולי ומוזיקה', 'טיימר מנוחה, קול מדרבן וחיבור מהיר ל-YouTube Music.']]
            .map(([ic, t, d]) => `<div class="card row" style="align-items:flex-start"><span style="color:var(--fire2);width:26px;flex:none">${I[ic]}</span><div><b>${t}</b><div class="mu sm">${d}</div></div></div>`).join('')}
        </div>
        <div class="wiz-foot"><button class="btn fire block" data-next>בואו נתחיל</button></div>`;
    } else if (st === 1) {
      body = `<h2>קצת עליך</h2><p class="lead">כדי להתאים עומס, נפח ומשקלים.</p>
        <div class="stack">
          <div><label class="f">שם (לא חובה)</label><input class="in" data-k="name" value="${esc(p.name)}" maxlength="30" placeholder="איך לקרוא לך?"></div>
          <div><label class="f">מין</label><div class="opts c2">${[['m', 'גבר'], ['f', 'אישה']].map(([v, t]) => `<button class="opt center ${p.sex === v ? 'on' : ''}" data-set="sex" data-v="${v}"><b>${t}</b></button>`).join('')}</div></div>
          <div class="grid3">
            <div><label class="f">גיל</label><input class="in" type="number" inputmode="numeric" data-k="age" value="${esc(p.age)}" min="12" max="90"></div>
            <div><label class="f">גובה (ס"מ)</label><input class="in" type="number" inputmode="numeric" data-k="height" value="${esc(p.height)}" min="120" max="230"></div>
            <div><label class="f">משקל (ק"ג)</label><input class="in" type="number" inputmode="decimal" data-k="weight" value="${esc(p.weight)}" min="30" max="250"></div>
          </div>
        </div>`;
    } else if (st === 2) {
      body = `<h2>איזה גוף אתה רוצה לבנות?</h2><p class="lead">המטרה קובעת את מספר החזרות, המנוחות וסוג התרגילים.</p>
        <div class="opts c2">${GOALS.map((g) => `<button class="opt goal ${p.goal === g.id ? 'on' : ''}" data-set="goal" data-v="${g.id}"><b>${g.t}</b><span>${g.d}</span>${goalIcon(g.id)}</button>`).join('')}</div>
        <div style="margin-top:14px"><label class="f">משקל יעד (לא חובה)</label><input class="in" type="number" inputmode="decimal" data-k="targetWeight" value="${esc(p.targetWeight)}" placeholder="למשל 80"></div>`;
    } else if (st === 3) {
      body = `<h2>מה הרמה שלך?</h2><p class="lead">היו כנים – זה מה ששומר עליכם מפציעות.</p>
        <div class="opts">${LEVELS.map((l) => `<button class="opt ${p.level === l.v ? 'on' : ''}" data-set="level" data-v="${l.v}"><b>${l.t}</b><span>${l.d}</span></button>`).join('')}</div>`;
    } else if (st === 4) {
      body = `<h2>איפה ומתי?</h2><p class="lead">התוכנית תיבנה סביב הזמן שיש לך.</p>
        <div class="stack">
          <div class="opts c3">${PLACES.map((x) => `<button class="opt center ${p.place === x.id ? 'on' : ''}" data-set="place" data-v="${x.id}"><b>${x.t}</b></button>`).join('')}</div>
          <div><label class="f">אימונים בשבוע</label><div class="stepper"><button data-step="-1">−</button><output>${p.days}</output><button data-step="1">+</button></div></div>
          <div><label class="f">משך אימון</label><div class="chips">${[30, 45, 60, 75, 90].map((m) => `<button class="chip ${p.minutes === m ? 'on' : ''}" data-set="minutes" data-v="${m}">${m} דק׳</button>`).join('')}</div></div>
          ${p.place !== 'gym' ? `<div><label class="f">ציוד שיש לך בבית</label><div class="chips" style="flex-wrap:wrap">${EQUIP.map((e) => `<button class="chip ${p.equip.includes(e.id) ? 'on' : ''}" data-eq="${e.id}">${e.t}</button>`).join('')}</div></div>` : ''}
        </div>`;
    } else if (st === 5) {
      body = `<h2>פציעות או מגבלות?</h2><p class="lead">גב, ברכיים, כתפיים… ה-AI יתאים את התרגילים בהתאם.</p>
        <textarea class="in" data-k="injuries" maxlength="300" placeholder="למשל: כאבים בברך שמאל, פריצת דיסק בעבר. אפשר להשאיר ריק.">${esc(p.injuries)}</textarea>
        <div class="note" style="margin-top:12px">${I.info}<span>FORGE לא מחליפה רופא או פיזיותרפיסט. בכאב חד או חריג – הפסיקו ופנו לאיש מקצוע.</span></div>`;
    } else if (st === 6) {
      body = `<h2>תמונת "לפני"</h2><p class="lead">לא חובה – אבל אין דבר שמדרבן יותר מלראות את ההבדל.</p>
        ${wiz.photo ? `<img class="preview" src="${wiz.photo.small}" alt="תמונת לפני"><div class="row" style="margin-top:10px"><button class="btn small" data-photo>החלפה</button><button class="btn small ghost" data-nophoto>הסרה</button></div>`
          : `<button class="drop" data-photo style="width:100%">${I.img}<b>בחירת תמונה</b><span class="sm">עמידה זקופה, תאורה טובה, צילום מלא של הגוף</span></button>`}
        <div class="note" style="margin-top:12px">${I.lock}<span>התמונה נשמרת באופן פרטי ורק לך יש גישה אליה. היא לא נשלחת ל-AI אלא אם תבקשו במפורש ניתוח גוף במסך ההתקדמות.</span></div>`;
    } else {
      body = `<h2>${p.name ? esc(p.name) + ', ' : ''}הכול מוכן 🔥</h2><p class="lead">סיכום הפרופיל שלך:</p>
        <div class="card stack sm">
          <div class="row"><span class="mu grow">מטרה</span><b>${GOALS.find((g) => g.id === p.goal).t}</b></div>
          <div class="row"><span class="mu grow">רמה</span><b>${LVL_TXT[p.level]}</b></div>
          <div class="row"><span class="mu grow">מקום</span><b>${PLACE_TXT[p.place]}</b></div>
          <div class="row"><span class="mu grow">תדירות</span><b>${p.days} × ${p.minutes} דק׳ בשבוע</b></div>
          <div class="row"><span class="mu grow">גובה / משקל</span><b>${esc(p.height)} ס"מ · ${esc(p.weight)} ק"ג</b></div>
        </div>
        ${AI_HERE ? `<div class="note" style="margin-top:12px">${I.spark}<span>בלחיצה על "בנה תוכנית עם AI" הפרופיל שלך (בלי תמונה) נשלח ל-Claude לבניית תוכנית. אפשר גם תוכנית בסיסית אוטומטית שנבנית במכשיר.</span></div>` : ''}
        <div class="wiz-foot" style="flex-direction:column">${AI_HERE ? `<button class="btn fire block" data-finish="ai">${I.spark} בנה תוכנית עם AI</button><button class="btn block" data-finish="auto">תוכנית בסיסית (בלי AI)</button>`
          : `<button class="btn fire block" data-finish="auto">בנה תוכנית</button><div class="note warn">${I.warn}<span>${ai.offText()} תיבנה תוכנית אוטומטית לפי הפרופיל, ואפשר לשנות אותה בכל רגע.</span></div>`}</div>`;
    }
    const foot = st > 0 && st < WSTEPS ? `<div class="wiz-foot"><button class="btn fire block" data-next>המשך</button></div>` : '';
    el.innerHTML = `<div class="wiz">${head}${body}${foot}</div>`;

    el.addEventListener('input', (e) => {
      const k = e.target.dataset.k; if (!k) return;
      const v = e.target.value;
      p[k] = ['age', 'height', 'weight', 'targetWeight'].includes(k) ? (v === '' ? '' : Number(v)) : v;
    });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.set) { const k = b.dataset.set; p[k] = ['level', 'minutes'].includes(k) ? Number(b.dataset.v) : b.dataset.v; render(); }
      else if (b.dataset.eq) { const i = p.equip.indexOf(b.dataset.eq); i >= 0 ? p.equip.splice(i, 1) : p.equip.push(b.dataset.eq); render(); }
      else if (b.dataset.step) { p.days = Math.max(2, Math.min(6, p.days + Number(b.dataset.step))); render(); }
      else if (b.hasAttribute('data-next')) {
        if (st === 1) {
          const bad = !(p.age >= 12 && p.age <= 90) ? 'גיל' : !(p.height >= 120 && p.height <= 230) ? 'גובה' : !(p.weight >= 30 && p.weight <= 250) ? 'משקל' : '';
          if (bad) { toast(`נא לבדוק את ה${bad}`); return; }
        }
        wiz.step++; render();
      } else if (b.hasAttribute('data-prev')) { wiz.step--; render(); }
      else if (b.hasAttribute('data-photo')) {
        const f = await pickImage(false); if (!f) return;
        try { wiz.photo = await prepImage(f); render(); } catch (_) { toast('לא הצלחתי לקרוא את התמונה'); }
      } else if (b.hasAttribute('data-nophoto')) { wiz.photo = null; render(); }
      else if (b.dataset.finish) finishOnboarding(b.dataset.finish);
    });
  };
  function goalIcon(id) {
    const ex = { muscle: 'biceps_curl', lean: 'high_knees', strength: 'deadlift', athletic: 'lunge', fit: 'treadmill' }[id];
    return `<span class="gi">${figSlot(ex)}</span>`;
  }
  function finishOnboarding(mode) {
    const p = Object.assign({}, wiz.d, { created: Date.now() });
    store.setProfile(p);
    store.addWeight(Number(p.weight));
    if (wiz.photo) store.addPhoto('before', wiz.photo.small);
    wiz.photo = null;
    if (mode === 'ai') buildPlanAI();
    else { store.setPlan(PG.generate(p)); go('plan'); toast('התוכנית מוכנה!'); }
  }

  // =====================================================================
  // PLAN BUILD (AI)
  // =====================================================================
  let buildCtl = null;
  /** The user's difficulty ratings, for the AI (no photos, no personal details beyond the workouts). */
  function ratingsText() {
    return store.allLogs().filter((l) => l.rating).slice(0, 12).map((l) => `${new Date(l.at).toLocaleDateString('he-IL')} – ${l.name}${l.home ? ' (בית)' : ''}: ${RATE_HE[l.rating]}`).join('\n');
  }
  function buildPlanAI() {
    buildCtl && buildCtl.abort();
    buildCtl = new AbortController();
    const ctl = buildCtl;
    go('building');
    ai.buildPlan(S().profile, S().gym.list, ctl.signal, ratingsText())
      .then((res) => { if (ctl.signal.aborted) return; store.setPlan(PG.normalize(res, S().profile)); planMode = 'gym'; go('plan'); toast('התוכנית שלך מוכנה 🔥'); })
      .catch((err) => {
        if (ctl.signal.aborted || (err && err.code === 'cancelled')) return;
        if (!S().plan) store.setPlan(PG.generate(S().profile));
        go('plan');
        toast(ai.errorText(err) + (S().plan.source === 'auto' ? ' נבנתה תוכנית בסיסית במקום.' : ''), 4500);
      });
  }
  views.building = (el) => {
    el.innerHTML = `<div class="loading">${I.flame}<h2 style="font-size:22px">בונה לך תוכנית אישית…</h2>
      <p class="mu">Claude מנתח את הפרופיל, המטרה והמתקנים שצילמת ובונה חלוקה שבועית, סטים, חזרות ומנוחות.</p>
      <div style="width:100%" class="stack"><div class="skel"></div><div class="skel" style="width:80%"></div><div class="skel" style="width:60%"></div></div>
      <button class="btn ghost" data-cancel>ביטול</button></div>`;
    el.querySelector('[data-cancel]').onclick = () => {
      buildCtl && buildCtl.abort();
      if (!S().plan) store.setPlan(PG.generate(S().profile));
      go('plan');
    };
  };

  // =====================================================================
  // HOME
  // =====================================================================
  function nextDayIndex() {
    const pl = S().plan; if (!pl) return 0;
    const last = store.allLogs().find((l) => l.planAt === pl.createdAt && Number.isInteger(l.dayIdx));
    return last ? (last.dayIdx + 1) % pl.days.length : 0;
  }
  function weekInfo() {
    const now = new Date(); const start = new Date(now); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - start.getDay());
    const logs = store.allLogs();
    const days = Array.from({ length: 7 }, (_, i) => {
      const d0 = new Date(start); d0.setDate(start.getDate() + i); const d1 = new Date(d0); d1.setDate(d0.getDate() + 1);
      return { label: 'אבגדהוש'[i], done: logs.some((l) => l.at >= d0 && l.at < d1), today: i === now.getDay() };
    });
    return { days, count: days.filter((d) => d.done).length };
  }
  const estMin = (day) => Math.round(day.ex.reduce((a, e) => a + e.sets * (0.8 + (e.rest || 60) / 60), 0) + 8); // ~45 s per set + rest + warm-up

  views.home = (el) => {
    const p = S().profile, pl = S().plan, logs = store.allLogs();
    const wk = weekInfo();
    const hour = new Date().getHours();
    const hi = hour < 5 ? 'לילה טוב' : hour < 12 ? 'בוקר טוב' : hour < 18 ? 'צהריים טובים' : 'ערב טוב';
    const month = new Date().toISOString().slice(0, 7);
    const monthLogs = logs.filter((l) => new Date(l.at).toISOString().slice(0, 7) === month);
    const vol = monthLogs.reduce((a, l) => a + (l.volume || 0), 0);
    let hero;
    if (pl) {
      const di = nextDayIndex(), day = preview(pl.days[di], di, pl.days[di].place === 'home');
      hero = `<div class="hero">${figSlot(day.ex[0] && day.ex[0].id)}<div class="txt">
        <div class="pill">האימון הבא · ${di + 1}/${pl.days.length}</div><h2 style="margin-top:4px">${esc(day.name)}</h2>
        <div class="mu sm" style="margin-top:4px">${day.ex.length} תרגילים · כ-${estMin(day)} דק׳</div>
        ${day.tune ? `<div class="tag fire" style="margin-top:6px">מותאם לדירוג שלך · ${LEVEL_TAG[day.tune.eff]}</div>` : ''}
        <button class="btn fire" data-start="${di}">${I.play} התחל אימון</button></div></div>
        ${p.place === 'home' ? '' : `<button class="homecard" data-hometoday><span class="hc-ic">${I.house}</span><span class="grow"><b>לא מגיע היום למכון?</b><span>אימון בית להיום – על אותם שרירים, לפי ההתקדמות שלך</span></span>${I.chev}</button>`}`;
    } else {
      hero = `<div class="hero"><div class="txt"><h2>בוא נבנה לך תוכנית</h2><p class="mu sm">תוכנית אימונים אישית לפי המטרה שלך.</p>
        <button class="btn fire" data-build>${I.spark} בנה תוכנית</button></div></div>`;
    }
    const lastLog = logs[0];
    const hst = PR.streak(logs);
    const act = chState() && PR.CHALLENGES.find((c) => c.id === chState().id), ai1 = act && chInfo(act.id);
    const chCard = act ? `<button class="chero sm lv${act.level}" data-ch="${act.id}" style="margin-top:12px"><div class="grow"><div class="pill">אתגר 30 יום</div><b style="font-size:18px">${ai1.next ? `יום ${ai1.next} מחכה לך` : 'האתגר הושלם 🏆'}</b><div class="sm" style="opacity:.85">${esc(act.he)} · ${ai1.done.size}/${ai1.total}</div></div>${progRing(ai1.pct, 70)}</button>`
      : `<button class="chero sm lv2 promo" data-go="workouts" style="margin-top:12px"><div class="grow"><div class="pill">חדש · אתגר 30 יום 🔥</div><b style="font-size:18px">30 יום. בלי ציוד. גוף חדש.</b><div class="sm" style="opacity:.85">אתגרים, אימוני בטן, חזה, ידיים ורגליים</div></div><span class="big30">30</span></button>`;
    const trend = PG.ratingTrend(logs);
    const trendCard = trend && pl && S().settings.trendSeen !== logs[0].id ? `<div class="card trend" style="margin-top:12px"><b>${trend === 'easy' ? '3 אימונים ברצף דירגת "קל" 💪' : '3 אימונים ברצף דירגת "קשה" 🥵'}</b>
        <p class="mu sm" style="margin:4px 0 10px">${trend === 'easy' ? 'האימונים כבר מותאמים אוטומטית, אבל אולי הגיע הזמן לתוכנית חדשה ומאתגרת יותר.' : 'האימונים כבר הוקלו אוטומטית. אפשר גם לבנות תוכנית חדשה שמתאימה יותר לקצב שלך.'}</p>
        <div class="row"><button class="btn fire small" data-rebuild>${I.spark} בנה מחדש עם AI לפי הדירוגים</button><button class="btn ghost small" data-trendok>לא עכשיו</button></div></div>` : '';
    el.innerHTML = `
      <div class="row" style="margin:2px 0 14px;align-items:center"><div class="grow"><div class="mu sm">${hi}${p.name ? ', ' + esc(p.name) : ''}</div><h1 style="font-size:26px;font-weight:900">מוכן להבעיר את זה? 🔥</h1></div><button class="streak" data-go="progress" aria-label="רצף ימים">${I.flame}<b>${hst.cur}</b><small>ימים<br>ברצף</small></button></div>
      ${hero}
      ${chCard}
      ${trendCard}
${installCard()}
      <button class="coachcard" data-chat style="margin-top:12px"><span class="cav">${I.chat}</span><div class="grow"><b>המאמן האישי שלך · AI</b><div class="mu sm">שאל כל דבר, בקש שינוי באימון, או ספר על כאב ועייפות</div></div><span class="go">‹</span></button>
      <div class="card" style="margin-top:12px"><div class="row"><b class="grow">השבוע שלך</b><span class="mu sm">${wk.count} מתוך ${p.days} אימונים</span></div>
        <div class="week">${wk.days.map((d) => `<div class="${d.done ? 'done' : ''} ${d.today ? 'today' : ''}"><i></i>${d.label}</div>`).join('')}</div></div>
      <div class="stats"><div class="stat"><b>${logs.length}</b><span>אימונים</span></div><div class="stat"><b>${monthLogs.length}</b><span>החודש</span></div><div class="stat"><b>${vol >= 1000 ? (vol / 1000).toFixed(1) + 't' : Math.round(vol)}</b><span>נפח החודש (ק"ג)</span></div></div>
      <div class="sec"><h3>פעולות מהירות</h3></div>
      <div class="grid2">
        <button class="card" data-quick style="text-align:start"><span style="color:var(--fire2);display:block;width:26px">${I.dumb}</span><b>אימון בית חופשי</b><div class="mu xs">גוף מלא · בלי ציוד</div></button>
        <button class="card" data-go="scan" style="text-align:start;margin-top:0"><span style="color:var(--fire2);display:block;width:26px">${I.cam}</span><b>סריקת מתקן</b><div class="mu xs">צלם ותבין איך עובדים</div></button>
      </div>
      <div class="sec"><h3>מצב אימון</h3></div>
      <div class="card">
        <div class="set-row"><div class="grow"><b>מאמן קולי</b><div class="mu xs">ספירת סטים, מנוחה והכוונה בעברית</div></div><button class="switch ${S().settings.coach ? 'on' : ''}" data-toggle="coach" aria-label="מאמן קולי"></button></div>
        <div class="set-row"><div class="grow"><b>קולות מוטיבציה ברקע</b><div class="mu xs">משפטים מדרבנים במהלך האימון</div></div><button class="switch ${S().settings.hype ? 'on' : ''}" data-toggle="hype" aria-label="קולות מוטיבציה"></button></div>
        <div class="set-row"><div class="grow"><b>שאלה לפני אימון</b><div class="mu xs">"איך אתה מרגיש היום?" – מתאים את האימון להרגשה</div></div><button class="switch ${S().settings.checkin !== false ? 'on' : ''}" data-checkin aria-label="שאלה לפני אימון"></button></div>
        <div class="set-row"><div class="grow"><b>מוזיקה</b><div class="mu xs">פתיחת פלייליסט ב-YouTube Music</div></div><button class="btn small" data-music>${I.music} בחירה</button></div>
      </div>
      ${lastLog ? `<div class="sec"><h3>אימון אחרון</h3><button class="link" data-go="progress">היסטוריה</button></div>
        <div class="item"><div class="th" style="color:var(--fire2)">${lastLog.home ? I.house : I.check}</div><div class="grow"><h4>${esc(lastLog.name)} ${rateEmoji(lastLog.rating)}</h4><div class="meta">${fmtDate(lastLog.at)} · ${fmtDur(lastLog.dur)} · ${lastLog.sets.length} סטים</div></div></div>
        ${lastLog.rating ? '' : `<div class="card" style="margin-top:8px"><b>איך היה האימון הזה?</b><div class="mu xs" style="margin-bottom:8px">הדירוג קובע את הקושי של האימון הבא</div>${rateBoxes(null, 'data-lrate')}</div>`}` : ''}
      <div style="height:10px"></div>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.start !== undefined) { const i = Number(b.dataset.start); begin(PG.progress(S().plan.days[i], store.allLogs()), i); }
      else if (b.hasAttribute('data-hometoday')) { ht = null; go('hometoday'); }
      else if (b.dataset.ch) go('challenge', { id: b.dataset.ch });
      else if (b.hasAttribute('data-build')) buildPlanAI();
      else if (b.dataset.lrate) { store.updateLog(lastLog.id, { rating: b.dataset.lrate }); toast(RATE_MSG[b.dataset.lrate], 3500); render(); }
      else if (b.hasAttribute('data-rebuild')) { store.setSettings({ trendSeen: logs[0].id }); buildPlanAI(); }
      else if (b.hasAttribute('data-trendok')) { store.setSettings({ trendSeen: logs[0].id }); render(); }
      else if (b.hasAttribute('data-quick')) begin(PG.progress(PG.quickHome(S().profile), store.allLogs()), null, true);
      else if (b.dataset.go) go(b.dataset.go);
      else if (b.dataset.toggle) { const k = b.dataset.toggle; store.setSettings({ [k]: !S().settings[k] }); b.classList.toggle('on', S().settings[k]); if (k === 'hype' && S().settings.hype) coach.say(coach.hype(), { force: true }); }
      else if (b.hasAttribute('data-music')) musicSheet();
      else if (b.hasAttribute('data-checkin')) { const on = S().settings.checkin === false; store.setSettings({ checkin: on }); b.classList.toggle('on', on); }
    });
  };

  // =====================================================================
  // HOME TODAY — a home workout for a day the user skips the gym
  // =====================================================================
  let ht = null;
  function historyText() {
    return store.allLogs().slice(0, 8).map((l) => {
      const g = {};
      for (const s of l.sets) (g[s.name] ||= []).push(s.kg ? `${s.reps}×${s.kg}ק"ג` : s.timed ? `${s.reps}שנ׳` : `${s.reps}`);
      return `${new Date(l.at).toLocaleDateString('he-IL')}${l.home ? ' (בית)' : ' (מכון)'}${l.rating ? ` [דירוג: ${RATE_HE[l.rating]}]` : ''} – ${l.name}: ${Object.entries(g).map(([n, v]) => `${n} ${v.join('/')}`).join('; ')}`;
    }).join('\n');
  }
  async function buildHomeToday(h, useAI) {
    const p = S().profile, pl = S().plan, di = nextDayIndex(), logs = store.allLogs();
    const local = PG.homeToday(p, pl, di, logs);
    if (useAI && await ai.available()) {
      h.loading = true; if (view === 'hometoday') render();
      try {
        const res = await ai.homeWorkout(p, pl ? pl.days[di] : null, historyText(), h.ctl.signal);
        if (h.ctl.signal.aborted || ht !== h) return;
        h.day = Object.assign(PG.progress(PG.normalizeDay(res), logs), { home: true }); h.source = 'ai';
      } catch (err) {
        if (h.ctl.signal.aborted || ht !== h) return;
        h.day = local; h.source = 'auto';
        if (!(err && err.code === 'cancelled')) toast(ai.errorText(err) + ' בניתי אימון בית אוטומטי במקום.', 4500);
      }
    } else { h.day = local; h.source = 'auto'; }
    h.loading = false; h.dayIdx = pl ? di : null;
    if (view === 'hometoday' && ht === h) render();
  }
  views.hometoday = (el) => {
    if (!ht) { ht = { ctl: new AbortController(), loading: true }; buildHomeToday(ht, true); }
    if (ht.loading || !ht.day) {
      el.innerHTML = `<div class="loading">${I.flame}<h2 style="font-size:22px">בונה לך אימון בית…</h2>
        <p class="mu">לפי האימון שתוכנן להיום, הציוד שיש לך בבית וההתקדמות שלך באימונים האחרונים.</p>
        <div style="width:100%" class="stack"><div class="skel"></div><div class="skel" style="width:75%"></div></div>
        <button class="btn ghost" data-local>ביטול – תן לי גרסה מהירה</button></div>`;
      el.querySelector('[data-local]').onclick = () => { ht.ctl.abort(); const h = ht = { ctl: new AbortController() }; buildHomeToday(h, false); };
      return;
    }
    const d = preview(ht.day, ht.dayIdx, true);
    el.innerHTML = `<button class="back" data-back>${I.back} חזרה</button>
      <div class="row" style="margin-bottom:6px"><span class="tag fire">${I.house.replace('<svg', '<svg width="13" height="13"')} אימון בית</span><span class="tag">${ht.source === 'ai' ? '✦ נבנה ע״י AI' : 'נבנה אוטומטית'}</span></div>
      <h1 class="title-xl">${esc(d.name)}</h1>
      <div class="mu sm" style="margin-top:4px">${esc(d.focus || '')}${d.focus ? ' · ' : ''}${d.ex.length} תרגילים · כ-${estMin(d)} דק׳</div>
      ${d.coach_note ? `<div class="note" style="margin-top:12px">${I.spark}<span>${esc(d.coach_note)}</span></div>` : ''}
      ${tuneBanner(d)}
      <button class="btn fire block" data-go style="margin-top:14px;min-height:56px">${I.play} התחל אימון בית</button>
      <div class="list" style="margin-top:12px">${d.ex.map((e, i) => `<button class="item" data-ex="${i}"><div class="th">${figSlot(e.id)}</div><div class="grow"><h4>${esc(e.name)}</h4>
        <div class="meta">${e.progress ? `<span style="color:var(--ember)">↑ ${esc(e.progress)}</span>` : e.id && EXL.byId[e.id] ? esc(musNames(EXL.byId[e.id].primary)) : esc(e.note || '')}</div></div>
        <div class="num">${e.sets}×${esc(e.targetReps || e.reps)}<div class="mu2 xs" style="font-weight:600">מנוחה ${e.rest} שנ׳</div></div></button>`).join('')}</div>
      <div class="stack" style="margin-top:14px">${ht.source === 'ai' ? `<button class="btn block ghost" data-auto>גרסה אוטומטית (בלי AI)</button>` : `<button class="btn block" data-ai>${I.spark} התאם עם AI לפי ההתקדמות שלי</button>`}</div>
      <p class="mu2 xs" style="margin-top:8px">${ht.source === 'ai' ? 'ה-AI קיבל את הפרופיל, האימון המתוכנן והיסטוריית האימונים שלך (בלי תמונות).' : 'היעדים לכל תרגיל מחושבים מהפעם האחרונה שעשית אותו.'} אחרי האימון, התוכנית ממשיכה ליום הבא.</p>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-back')) go('home');
      else if (b.hasAttribute('data-go')) begin(ht.day, ht.dayIdx, true);
      else if (b.dataset.ex) { const it = d.ex[Number(b.dataset.ex)]; go('exercise', { id: it.id, item: it, from: 'hometoday' }); }
      else if (b.hasAttribute('data-ai')) { const h = ht = { ctl: new AbortController(), loading: true }; buildHomeToday(h, true); render(); }
      else if (b.hasAttribute('data-auto')) { const h = ht = { ctl: new AbortController() }; buildHomeToday(h, false); }
    });
  };

  // =====================================================================
  // MUSIC
  // =====================================================================
  function musicSheet() {
    sheet(`<h3>${I.music.replace('<svg', '<svg width="20" height="20" style="vertical-align:-3px;color:var(--fire2)"')} מוזיקה לאימון</h3>
      <p class="mu sm" style="margin-top:-6px">נפתח ב-YouTube Music וממשיך לנגן ברקע. אחר כך חוזרים ל-FORGE והטיימר ממשיך לעבוד.</p>
      <div class="music">${coach.MUSIC.map((m) => `<a href="${esc(coach.musicUrl(m.id))}" target="_blank" rel="noopener">${I.yt}${esc(m.label)}</a>`).join('')}</div>
      <div class="set-row" style="margin-top:10px"><div class="grow"><b>קולות מוטיבציה ברקע</b><div class="mu xs">במקום מוזיקה, או ביחד איתה</div></div><button class="switch ${S().settings.hype ? 'on' : ''}" data-h></button></div>`,
      (el) => { el.querySelector('[data-h]').onclick = (e) => { store.setSettings({ hype: !S().settings.hype }); e.currentTarget.classList.toggle('on', S().settings.hype); if (S().settings.hype) { coach.say(coach.hype(), { force: true }); if (player) coach.startHype(); } else coach.stopHype(); }; });
  }

  // =====================================================================
  // PLAN
  // =====================================================================
  let planDay = 0, planMode = 'gym';
  views.plan = (el) => {
    const pl = S().plan;
    if (!pl) {
      el.innerHTML = `<div class="empty-state">${I.spark}<h3 style="margin:8px 0">עוד אין תוכנית</h3><p>בואו נבנה תוכנית אימונים אישית.</p>
        <div class="stack" style="margin-top:14px"><button class="btn fire block" data-ai>${I.spark} בנה תוכנית עם AI</button><button class="btn block" data-auto>תוכנית בסיסית</button></div></div>`;
      el.querySelector('[data-ai]').onclick = buildPlanAI;
      el.querySelector('[data-auto]').onclick = () => { store.setPlan(PG.generate(S().profile)); render(); };
      return;
    }
    if (planDay >= pl.days.length) planDay = 0;
    const hasHome = !!(pl.homeDays && pl.homeDays.length);
    const mode = hasHome ? planMode : (pl.days[0] && pl.days[0].place === 'home' ? 'home' : 'gym');
    const days = mode === 'home' && hasHome ? pl.homeDays : pl.days;
    const day = days[planDay] || days[0];
    const shown = preview(day, planDay, mode === 'home' || day.place === 'home');
    el.innerHTML = `
      <div class="row" style="margin-bottom:6px"><span class="tag ${pl.source === 'ai' ? 'fire' : ''}">${pl.source === 'ai' ? '✦ נבנתה ע״י AI' : 'תוכנית בסיסית'}</span><span class="mu2 xs">${fmtDate(pl.createdAt)}</span></div>
      <h1 class="title-xl">${esc(pl.title)}</h1>
      ${pl.summary ? `<p class="mu" style="margin:6px 0 14px">${esc(pl.summary)}</p>` : ''}
      ${hasHome ? `<div class="seg"><button class="${mode === 'gym' ? 'on' : ''}" data-mode="gym">${I.dumb} חדר כושר</button><button class="${mode === 'home' ? 'on' : ''}" data-mode="home">${I.house} בבית</button></div>
        ${mode === 'home' ? `<p class="mu sm" style="margin:-2px 0 10px">גרסה ביתית לכל יום – אותם שרירים, בלי מכונות. מתאים לימים שלא מגיעים למכון.</p>` : ''}` : ''}
      <div class="chips">${days.map((d, i) => `<button class="chip ${i === planDay ? 'on' : ''}" data-day="${i}">יום ${i + 1}</button>`).join('')}</div>
      <div class="card" style="margin-top:6px"><div class="row"><div class="grow"><h3 style="font-size:18px">${esc(day.name)}</h3><div class="mu sm">${esc(day.focus || '')}${day.focus ? ' · ' : ''}כ-${estMin(shown)} דק׳</div></div>
        <button class="btn fire small" data-start>${I.play} התחל</button></div></div>
      ${tuneBanner(shown)}
      <div class="list" style="margin-top:10px">${shown.ex.map((e, i) => `<button class="item" data-ex="${i}"><div class="th">${figSlot(e.id)}</div><div class="grow"><h4>${esc(e.name)}</h4>
        <div class="meta">${e.id && EXL.byId[e.id] ? esc(musNames(EXL.byId[e.id].primary)) : esc(e.note || '')}</div></div><div class="num">${e.sets}×${esc(e.reps)}<div class="mu2 xs" style="font-weight:600">מנוחה ${e.rest} שנ׳</div></div></button>`).join('')}</div>
      ${pl.warmup ? `<div class="sec"><h3>חימום</h3></div><div class="card sm">${esc(pl.warmup)}</div>` : ''}
      ${pl.cooldown ? `<div class="sec"><h3>שחרור</h3></div><div class="card sm">${esc(pl.cooldown)}</div>` : ''}
      ${pl.progression ? `<div class="sec"><h3>איך מתקדמים</h3></div><div class="card sm">${esc(pl.progression)}</div>` : ''}
      ${pl.nutrition_tip ? `<div class="sec"><h3>טיפ תזונה</h3></div><div class="card sm">${esc(pl.nutrition_tip)}</div>` : ''}
      <div class="sec"><h3>בנייה מחדש</h3></div>
      <div class="stack"><button class="btn block" data-ai>${I.spark} בנה מחדש עם AI</button><button class="btn block ghost" data-auto>צור תוכנית בסיסית (בלי AI)</button></div>
      <button class="coachcard" data-chat style="margin-top:12px"><span class="cav">${I.chat}</span><div class="grow"><b>לשנות משהו בתוכנית?</b><div class="mu sm">בקש מהמאמן: להחליף תרגיל, לקצר, להתאים לכאב או לפציעה</div></div><span class="go">‹</span></button>
      <p class="mu2 xs" style="margin-top:8px">בבנייה עם AI הפרופיל שלך, שמות המתקנים שצילמת ודירוגי הקושי של האימונים נשלחים ל-Claude. בלי תמונות.</p>`;
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.day) { planDay = Number(b.dataset.day); render(); }
      else if (b.dataset.mode) { planMode = b.dataset.mode; render(); }
      else if (b.hasAttribute('data-start')) begin(PG.progress(day, store.allLogs()), planDay, mode === 'home');
      else if (b.dataset.ex) { const it = shown.ex[Number(b.dataset.ex)]; go('exercise', { id: it.id, item: it, from: 'plan' }); }
      else if (b.hasAttribute('data-ai')) { if (await confirmSheet('לבנות תוכנית חדשה?', 'התוכנית הנוכחית תוחלף. ההיסטוריה נשמרת.', 'כן, בנה')) buildPlanAI(); }
      else if (b.hasAttribute('data-auto')) { if (await confirmSheet('ליצור תוכנית בסיסית?', 'התוכנית הנוכחית תוחלף. ההיסטוריה נשמרת.', 'כן, צור')) { store.setPlan(PG.generate(S().profile)); planDay = 0; render(); } }
    });
  };

  // =====================================================================
  // WORKOUTS — 30-day challenges + body-part programs (home, no equipment)
  // =====================================================================
  const PR = FORGE.programs;
  const flames = (n) => '🔥'.repeat(n);
  const kgw = () => Number((S().profile || {}).weight) || 75;
  const fmtItem = (it) => (it.mode === 'time' ? clock(it.val) : `×${it.val}`);
  const chState = () => (S().settings && S().settings.challenge) || null;   // { id, since }
  const ALL_DAYS = Array.from({ length: PR.DAYS }, (_, i) => i + 1);
  function chInfo(cid) {
    const st = chState(), active = !!(st && st.id === cid);
    const done = active ? PR.challengeDone(store.allLogs(), cid, st.since) : new Set();
    const total = ALL_DAYS.filter((n) => !PR.isRest(n)).length;
    return { active, done, total, next: PR.nextDay(done), pct: Math.round((done.size / total) * 100) };
  }
  const progRing = (pct, size = 92, label) => `<div class="pring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="bg"/><circle cx="50" cy="50" r="44" class="fg" stroke-dasharray="276.5" stroke-dashoffset="${(276.5 * (1 - pct / 100)).toFixed(1)}"/></svg><b>${label ?? pct + '%'}</b></div>`;
  let bodyLvl = 0;

  views.workouts = (el) => {
    const p = S().profile, logs = store.allLogs(), st = PR.streak(logs);
    if (!bodyLvl) bodyLvl = Math.min(3, Math.max(1, Number(p.level) || 1));
    const act = chState() && PR.CHALLENGES.find((c) => c.id === chState().id);
    const ai1 = act && chInfo(act.id);
    el.innerHTML = `
      <div class="row" style="margin-bottom:12px"><h1 class="title-xl grow">אימונים בבית</h1><span class="streak">${I.flame}<b>${st.cur}</b><small>ימים<br>ברצף</small></span></div>
      ${act ? `<button class="chero lv${act.level}" data-ch="${act.id}">
          <div class="grow"><div class="pill">האתגר שלך · ${flames(act.level)}</div><h2>${esc(act.he)}</h2><div class="sm" style="opacity:.85">${ai1.next ? `הבא: יום ${ai1.next}` : 'סיימת את האתגר! 🏆'} · ${ai1.done.size}/${ai1.total} אימונים</div>
          <span class="btn small dark" style="margin-top:12px">${I.play} ${ai1.next ? `התחל יום ${ai1.next}` : 'לצפייה'}</span></div>
          ${progRing(ai1.pct)}</button>` : ''}
      <div class="sec"><h3>${act ? 'אתגרים נוספים' : 'אתגר 30 יום'}</h3><span class="mu xs">החלק לצדדים ‹›</span></div>
      <div class="hscroll">${PR.CHALLENGES.filter((c) => !act || c.id !== act.id).map((c) => `<button class="chcard lv${c.level}" data-ch="${c.id}">
          <span class="fl">${flames(c.level)}</span><span class="big30">30</span><b>${esc(c.he)}</b><small>${esc(c.sub)}</small><span class="d">${PR.LV[c.level]} · ${ALL_DAYS.filter((n) => !PR.isRest(n)).length} אימונים</span></button>`).join('')}</div>
      <div class="sec"><h3>לפי איבר</h3></div>
      <div class="seg lv">${[1, 2, 3].map((l) => `<button class="${bodyLvl === l ? 'on' : ''}" data-lv="${l}">${PR.LV[l]} <small>${flames(l)}</small></button>`).join('')}</div>
      <div class="bodylist">${PR.BODY.map((b) => { const w = PR.tune(PR.bodyWorkout(b.id, bodyLvl), levelOf(`body:${b.id}`, true)), e = PR.estimate(w, kgw()); return `<button class="bcard" data-body="${b.id}" style="--h:${b.hue}">
          <div class="txt"><b>${esc(b.he)}</b><small>${esc(b.sub)}</small><span class="meta">${e.min} דק׳ · ${w.items.length} תרגילים · ${e.kcal} קלוריות</span></div><div class="bfig">${figSlot(b.icon)}</div></button>`; }).join('')}</div>
      <div class="sec"><h3>עוד</h3></div>
      <button class="item" data-lib><div class="th" style="color:var(--fire2)">${I.dumb}</div><div class="grow"><h4>ספריית תרגילים</h4><div class="meta">${EXL.list.length} תרגילים עם הדמיה תלת-ממדית</div></div>${I.chev}</button>
      <div style="height:10px"></div>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ch) go('challenge', { id: b.dataset.ch });
      else if (b.dataset.lv) { bodyLvl = Number(b.dataset.lv); render(); }
      else if (b.dataset.body) go('program', { kind: 'body', id: b.dataset.body, lvl: bodyLvl });
      else if (b.hasAttribute('data-lib')) go('library');
    });
  };

  views.challenge = (el, { id }) => {
    const c = PR.CHALLENGES.find((x) => x.id === id); if (!c) { go('workouts'); return; }
    const inf = chInfo(id);
    const cells = ALL_DAYS.map((n) => {
      const rest = PR.isRest(n), done = inf.done.has(n), next = inf.active && n === inf.next;
      const cls = done ? 'done' : next ? 'next' : rest ? 'rest' : 'lock';
      return `<button class="dcell ${cls}" data-n="${n}" aria-label="יום ${n}${done ? ' – הושלם' : rest ? ' – מנוחה' : ''}">${done ? I.check : rest ? '<span>💤</span>' : n}</button>`;
    });
    const weeks = []; for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    el.innerHTML = `<button class="back" data-back>${I.back} חזרה</button>
      <div class="chhead lv${c.level}"><div class="grow"><div class="pill">${flames(c.level)} FORGE 30 · אתגר 30 יום</div><h1 class="title-xl">רמת ${PR.LV[c.level]}</h1><p class="sm" style="margin:4px 0 0;opacity:.85">${esc(c.sub)}</p>
        <div class="sm" style="margin-top:8px;font-weight:800">${inf.done.size}/${inf.total} אימונים · ${inf.total - inf.done.size} נותרו</div></div>${progRing(inf.pct, 96)}</div>
      <div class="card" style="margin-top:12px">${weeks.map((w, i) => `<div class="wkrow"><div class="wkl">שבוע ${i + 1}</div><div class="cells">${w.join('')}</div></div>`).join('')}</div>
      <p class="mu2 xs" style="margin-top:8px">כל יום רביעי הוא יום מנוחה 💤 – השרירים גדלים במנוחה. הקושי עולה בהדרגה מיום ליום.</p>
      ${inf.active ? (inf.next ? `<button class="btn fire block big" data-day="${inf.next}">${I.play} התחל יום ${inf.next}</button>` : `<div class="card" style="text-align:center"><b style="font-size:20px">🏆 סיימת את האתגר!</b><p class="mu sm">אלוף. אפשר לעבור לרמה הבאה או להתחיל מחדש.</p></div>`)
        : `<button class="btn fire block big" data-start>${I.flame} התחל את האתגר</button>${chState() ? `<p class="mu2 xs" style="text-align:center">יש לך אתגר אחר פעיל – הוא יוחלף. ההיסטוריה נשמרת.</p>` : ''}`}
      ${inf.active ? `<button class="link sm" data-restart style="margin-top:12px;color:var(--mu)">התחל את האתגר מחדש</button>` : ''}`;
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-back')) go('workouts');
      else if (b.hasAttribute('data-start')) { store.setSettings({ challenge: { id, since: Date.now() } }); toast('האתגר התחיל! 🔥 יום 1 מחכה לך'); render(); }
      else if (b.hasAttribute('data-restart')) { if (await confirmSheet('להתחיל מחדש?', 'ההתקדמות באתגר תתאפס. האימונים שעשית נשארים בהיסטוריה.', 'כן, מההתחלה')) { store.setSettings({ challenge: { id, since: Date.now() } }); render(); } }
      else if (b.dataset.day) go('program', { kind: 'challenge', id, n: Number(b.dataset.day) });
      else if (b.dataset.n) {
        const n = Number(b.dataset.n);
        if (PR.isRest(n)) toast('יום מנוחה – תנו לשרירים להתאושש 💤');
        else if (!inf.active) toast('התחילו את האתגר כדי לפתוח את הימים');
        else if (inf.done.has(n) || n === inf.next) go('program', { kind: 'challenge', id, n });
        else toast(`קודם מסיימים את יום ${inf.next}`);
      }
    });
  };

  const workoutFor = (p) => (p.kind === 'challenge' ? PR.challengeWorkout(p.id, p.n) : PR.bodyWorkout(p.id, p.lvl));
  views.program = (el, prm) => {
    const base = workoutFor(prm); if (!base) { go('workouts'); return; }
    const lv = levelOf(base.key, true), w = PR.tune(base, lv), est = PR.estimate(w, kgw());
    const b = prm.kind === 'body' && PR.BODY.find((x) => x.id === prm.id);
    const title = prm.kind === 'challenge' ? base.name.split(' · ').slice(2).join(' · ') : b.he;
    el.innerHTML = `<button class="back" data-back>${I.back} חזרה</button>
      <div class="phero lv${w.lvl}"><div class="pill">${prm.kind === 'challenge' ? `אתגר 30 יום · ${PR.LV[w.lvl]}` : `${PR.LV[w.lvl]} ${flames(w.lvl)}`}</div>
        <h1 class="title-xl">${esc(title)}</h1>
        <div class="pstats"><div><b>${est.min}</b><span>דקות</span></div><div><b>${w.items.length}</b><span>תרגילים</span></div><div><b>~${est.kcal}</b><span>קלוריות</span></div></div>
        <div class="phfig">${figSlot(prm.kind === 'body' ? b.icon : w.items[2].id)}</div></div>
      ${lv ? `<div class="note tune" style="margin-top:10px">${I.spark}<span><b>מותאם לדירוג שלך · ${LEVEL_TAG[lv]}</b><br>${lv > 0 ? 'יותר חזרות וזמן, ומנוחות קצרות יותר.' : 'פחות חזרות וזמן, ומנוחות ארוכות יותר.'}</span></div>` : ''}
      ${prm.kind === 'body' ? `<div class="seg lv" style="margin-top:12px">${[1, 2, 3].map((l) => `<button class="${prm.lvl === l ? 'on' : ''}" data-lv="${l}">${PR.LV[l]} <small>${flames(l)}</small></button>`).join('')}</div>` : ''}
      <div class="row" style="margin:14px 0 8px"><b class="grow">${w.items.length} תרגילים</b><span class="mu xs">${w.rest} שנ׳ מנוחה בין תרגילים</span></div>
      <div class="list">${w.items.map((it, i) => { const x = EXL.byId[it.id]; return `<button class="item" data-i="${i}"><div class="th">${figSlot(it.id)}</div><div class="grow"><h4>${esc(x.he)}</h4><div class="meta">${esc(musNames(x.primary))}</div></div><div class="num big">${fmtItem(it)}</div></button>`; }).join('')}</div>
      <div class="sticky-go"><button class="btn fire block big" data-go>${I.play} התחל</button></div>`;
    el.addEventListener('click', (e) => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-back')) { if (prm.kind === 'challenge') go('challenge', { id: prm.id }); else go('workouts'); }
      else if (t.dataset.lv) { bodyLvl = Number(t.dataset.lv); go('program', Object.assign({}, prm, { lvl: bodyLvl })); }
      else if (t.dataset.i) go('exercise', { id: w.items[Number(t.dataset.i)].id, from: { v: 'program', p: prm } });
      else if (t.hasAttribute('data-go')) beginFlow(base);
    });
  };

  // ---------- flow player: exercises back to back, timers run by themselves ----------
  const FI = {
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 5v14l-9-7zM7 5h-2v14h2z" transform="scale(-1,1) translate(-24,0)"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 5v14l-9-7zM7 5h-2v14h2z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
  };
  let flow = null;
  async function beginFlow(base) {
    if (flow || player) return;
    const lv = levelOf(base.key, true);
    const feel = S().settings.checkin === false ? 'normal' : await feelSheet('');
    if (!feel) return;
    const eff = Math.max(-2, Math.min(2, lv + ({ high: 1, tired: -1 }[feel] || 0)));
    const w = PR.tune(base, eff);
    flow = { w, base, level: lv, feel, i: 0, phase: 'ready', t0: Date.now(), done: [], kcal: 0, paused: false, left: 0, end: 0, total: 0, tick: 0, workStart: 0 };
    const el = document.createElement('div'); el.className = 'player flow'; el.id = 'flow'; document.body.append(el);
    document.body.style.overflow = 'hidden';
    try { navigator.wakeLock && navigator.wakeLock.request('screen').then((x) => { flow && (flow.wake = x); }).catch(() => {}); } catch (_) { /* ignore */ }
    awake(true);
    el.addEventListener('click', flowClick);
    flow.tick = setInterval(flowTick, 200);
    if (S().settings.hype) coach.startHype();
    setPhase('ready', 10);
  }
  const fItem = () => flow.w.items[flow.i];
  const fEx = (it = fItem()) => EXL.byId[it.id];
  const sayItem = (it) => `${fEx(it).he}. ${it.mode === 'time' ? `${it.val} שניות` : `${it.val} חזרות`}`;
  function setPhase(ph, sec) {
    const F = flow; F.phase = ph; F.paused = false; F.lastBeep = null; F.half = false;
    F.total = sec || 0; F.end = sec ? Date.now() + sec * 1000 : 0;
    if (ph === 'ready') coach.say(`התכוננו. ${sayItem(fItem())}`);
    else if (ph === 'work') { F.workStart = Date.now(); coach.say(fItem().mode === 'time' ? 'קדימה!' : `${fItem().val} חזרות. קדימה!`); }
    else if (ph === 'rest') coach.say(`מנוחה. הבא: ${sayItem(fItem())}`);
    drawFlow();
  }
  const flowLeft = () => (flow.paused ? flow.left : Math.max(0, (flow.end - Date.now()) / 1000));
  function flowTick() {
    const F = flow; if (!F) return; const el = $('#flow'); if (!el) return;
    const c = el.querySelector('[data-clock]'); if (c) c.textContent = clock((Date.now() - F.t0) / 1000);
    if (F.paused || !F.end || F.phase === 'done') return;
    const left = flowLeft();
    const lb = el.querySelector('[data-left]'); if (lb) lb.textContent = F.phase === 'work' ? clock(Math.ceil(left)) : Math.ceil(left);
    const fg = el.querySelector('.ring .fg'); if (fg) fg.style.strokeDashoffset = String(691 * (1 - left / F.total));
    const bar = el.querySelector('[data-fbar]'); if (bar) bar.style.width = `${(1 - left / F.total) * 100}%`;
    const sec = Math.ceil(left);
    if (sec <= 3 && sec >= 1 && F.lastBeep !== sec) { F.lastBeep = sec; coach.beep(660, 120); }
    if (F.phase === 'work' && !F.half && F.total >= 20 && left <= F.total / 2) { F.half = true; coach.say('חצי הדרך!'); }
    if (left <= 0) { coach.beep(990, 260, 2); flowAdvance(); }
  }
  function flowAdvance() {
    const F = flow;
    if (F.phase === 'ready' || F.phase === 'rest') { setPhase('work', fItem().mode === 'time' ? fItem().val : 0); return; }
    if (F.phase === 'work') {
      const it = fItem();
      const sec = it.mode === 'time' ? Math.min(it.val, Math.max(1, Math.round((Date.now() - F.workStart) / 1000))) : PR.itemSec(it);
      F.done.push({ id: it.id, mode: it.mode, val: it.mode === 'time' ? sec : it.val });
      F.kcal += PR.kcalFor(it.id, sec, kgw());
      flowNext();
    }
  }
  function flowNext() {
    const F = flow;
    if (F.i >= F.w.items.length - 1) { flowFinish(); return; }
    F.i++; setPhase('rest', F.w.rest);
  }
  function flowFinish() {
    const F = flow;
    F.dur = Date.now() - F.t0; F.end = 0;
    if (F.done.length) {
      const restSec = Math.max(0, F.dur / 1000 - F.done.reduce((a, d) => a + (d.mode === 'time' ? d.val : PR.itemSec(d)), 0));
      F.kcal += (2 * kgw() * restSec) / 3600;      // light activity between exercises
      F.kcal = Math.max(1, Math.round(F.kcal));
      F.logId = Date.now().toString(36);
      store.addLog({ id: F.logId, at: Date.now(), name: F.w.name, home: true, dayIdx: F.base.key, planAt: null, dur: F.dur, volume: 0, kcal: F.kcal,
        sets: F.done.map((d) => ({ key: d.id, id: d.id, name: EXL.byId[d.id].he, reps: d.val, kg: 0, timed: d.mode === 'time' })),
        prog: { kind: F.base.kind, id: F.base.progId, day: F.base.day || null, lvl: F.base.lvl }, level: F.level, feel: F.feel });
    }
    F.phase = 'done';
    coach.stopHype();
    coach.say(F.base.kind === 'challenge' ? `כל הכבוד! יום ${F.base.day} הושלם.` : coach.lines.done());
    drawFlow();
  }
  function closeFlow() {
    if (!flow) return;
    clearInterval(flow.tick);
    try { flow.wake && flow.wake.release(); } catch (_) { /* ignore */ }
    awake(false);
    coach.stopHype(); coach.stop();
    const F = flow;
    flow = null;
    $('#flow') && $('#flow').remove();
    document.body.style.overflow = '';
    if (F.logId && F.base.kind === 'challenge') go('challenge', { id: F.base.progId });
    else render();
  }
  function pauseFlow(on) {
    const F = flow; if (!F.end || F.paused === on) return;
    if (on) { F.left = flowLeft(); F.paused = true; F.pausedAt = Date.now(); coach.stop(); }
    else { F.paused = false; F.end = Date.now() + F.left * 1000; F.workStart += Date.now() - (F.pausedAt || Date.now()); }
    drawFlow();
  }
  function exInfo(id) {
    const x = EXL.byId[id]; if (!x) return;
    const wasPaused = flow && flow.paused;
    if (flow && !wasPaused) pauseFlow(true);
    const close = sheet(`<h3>${esc(x.he)}</h3><ol class="steps">${x.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${list(x.tips, 'ok')}
      <div style="margin-top:10px">${ytLink(x.en)}</div><button class="btn fire block" data-ok style="margin-top:10px">${flow && !wasPaused ? 'המשך באימון' : 'הבנתי'}</button>`,
      (el, cl) => { el.querySelector('[data-ok]').onclick = cl; });
    const obs = new MutationObserver(() => { if (!document.querySelector('.sheet-bg')) { obs.disconnect(); if (flow && !wasPaused && flow.paused) pauseFlow(false); } });
    obs.observe(document.body, { childList: true });
    return close;
  }
  function drawFlow() {
    const F = flow, el = $('#flow'); if (!el || !F) return;
    const n = F.w.items.length, it = fItem(), x = fEx(it);
    const segs = `<div class="fsegs">${F.w.items.map((_, k) => `<i class="${k < F.i || F.phase === 'done' ? 'done' : k === F.i ? 'cur' : ''}"></i>`).join('')}</div>`;
    const top = `<div class="ptop"><button class="iconbtn" data-fclose aria-label="סגירה">${I.x}</button><span class="clock" data-clock>${clock((Date.now() - F.t0) / 1000)}</span><span class="grow"></span>
      <button class="iconbtn ${S().settings.coach ? 'on' : ''}" data-fcoach aria-label="מאמן קולי">${I.mic}</button><button class="iconbtn" data-fmusic aria-label="מוזיקה">${I.music}</button></div>${segs}`;
    let body;
    if (F.phase === 'done') {
      const mins = Math.max(1, Math.round(F.dur / 60000)), st = PR.streak(store.allLogs());
      body = F.done.length ? `<div class="summary">${I.flame.replace('class="flame"', 'class="flame" style="width:90px;height:90px"')}<h1 style="font-size:30px;font-weight:900;margin-top:8px">כל הכבוד!</h1><p class="mu" style="margin:2px 0 8px">${esc(F.w.name)}</p>
        ${F.base.kind === 'challenge' ? `<div class="tag fire" style="font-size:14px;padding:6px 14px">יום ${F.base.day} הושלם 🔥</div>` : ''}
        <div class="stats"><div class="stat"><b>${mins}</b><span>דקות</span></div><div class="stat"><b>${F.kcal}</b><span>קלוריות*</span></div><div class="stat"><b>${F.done.length}</b><span>תרגילים</span></div></div>
        <div class="streakbig">${I.flame}<div><b>${st.cur} ${st.cur === 1 ? 'יום' : 'ימים'} ברצף</b><small>השיא שלך: ${st.best}</small></div></div>
        <div class="card ratecard" style="margin-top:14px;text-align:start"><b style="font-size:17px">איך היה האימון?</b><div class="mu xs" style="margin-bottom:10px">הדירוג קובע את הקושי של הפעם הבאה</div>
          ${rateBoxes(F.rating)}${F.rating ? `<div class="note" style="margin-top:10px">${I.check}<span>${esc(RATE_MSG[F.rating])}</span></div>` : ''}</div>
        <p class="mu2 xs" style="margin-top:10px">* הערכה לפי משקל הגוף וסוג התרגיל</p>
        <button class="btn fire block" data-fclose style="margin-top:8px">סיום</button></div>`
        : `<div class="summary"><h2>האימון נסגר</h2><p class="mu">לא נשמר כלום כי לא בוצע אף תרגיל.</p><button class="btn fire block" data-fclose>סגירה</button></div>`;
    } else if (F.phase === 'rest' || F.phase === 'ready') {
      const rd = F.phase === 'ready';
      body = `<div class="pill" style="text-align:center;margin-top:6px">${rd ? 'התכוננו' : 'מנוחה'}</div>
        <div class="rest">${ring(Math.ceil(flowLeft()), F.paused ? 'מושהה' : 'שניות')}</div>
        <div class="row" style="justify-content:center">${rd ? '' : `<button class="btn small" data-fadd>+20 שנ׳</button>`}<button class="btn small fire" data-fskip>${rd ? 'התחל עכשיו' : 'דלג על המנוחה'}</button></div>
        <div class="fnext"><div class="row"><div class="grow"><div class="mu xs">${rd ? 'תרגיל ראשון' : 'הבא בתור'} · ${F.i + 1}/${n}</div><h3>${esc(x.he)}</h3></div><b class="fval">${fmtItem(it)}</b><button class="iconbtn" data-finfo aria-label="הסבר">${I.info}</button></div>${stage3(it.id, 'margin-top:10px')}</div>`;
    } else {
      body = `<div class="row" style="align-items:flex-end;margin-top:6px"><div class="grow"><div class="mu xs">תרגיל ${F.i + 1} מתוך ${n}</div><h2 class="fname">${esc(x.he)}</h2></div><button class="iconbtn" data-finfo aria-label="הסבר">${I.info}</button></div>
        ${stage3(it.id, 'margin-top:10px')}
        ${it.mode === 'time' ? `<div class="ftime"><b data-left>${clock(Math.ceil(flowLeft()))}</b><div class="fbar"><i data-fbar style="width:${F.total ? (1 - flowLeft() / F.total) * 100 : 0}%"></i></div></div>`
          : `<div class="freps">×${it.val}<small>חזרות${/לכל/.test(x.reps) ? ' לכל צד' : ''}</small></div>`}
        <div class="fctl"><button class="iconbtn lg" data-fprev ${F.i === 0 ? 'disabled' : ''} aria-label="התרגיל הקודם">${FI.prev}</button>
          ${it.mode === 'time' ? `<button class="fbig" data-fpause aria-label="${F.paused ? 'המשך' : 'השהה'}">${F.paused ? I.play : FI.pause}</button>` : `<button class="fbig done" data-fdone aria-label="סיימתי">${I.check}</button>`}
          <button class="iconbtn lg" data-fnext aria-label="דלג על התרגיל">${FI.next}</button></div>
        <div class="mu2 xs" style="text-align:center;margin-top:6px">${it.mode === 'time' ? (F.paused ? 'מושהה – לחצו להמשך' : 'הטיימר רץ לבד') : 'לחצו ✓ כשסיימתם את החזרות'}</div>`;
    }
    el.innerHTML = `<div class="wrap">${top}${body}</div>`;
    mount3d(el);
  }
  async function flowClick(ev) {
    const b = ev.target.closest('button'); if (!b || !flow) return;
    const F = flow;
    if (b.hasAttribute('data-fclose')) {
      if (F.phase === 'done' || !F.done.length) { if (F.phase !== 'done' && !F.done.length && !(await confirmSheet('לצאת מהאימון?', 'עוד לא בוצע אף תרגיל, אז לא יישמר כלום.', 'יציאה'))) return; closeFlow(); return; }
      pauseFlow(true);
      if (await confirmSheet('לסיים את האימון?', `ביצעת ${F.done.length} מתוך ${F.w.items.length} תרגילים. הם יישמרו בהיסטוריה.`, 'סיום ושמירה')) flowFinish(); else pauseFlow(false);
    } else if (b.hasAttribute('data-fcoach')) { store.setSettings({ coach: !S().settings.coach }); b.classList.toggle('on', S().settings.coach); if (!S().settings.coach) coach.stop(); }
    else if (b.hasAttribute('data-fmusic')) musicSheet();
    else if (b.hasAttribute('data-fskip')) setPhase('work', fItem().mode === 'time' ? fItem().val : 0);
    else if (b.hasAttribute('data-fadd')) { F.end += 20000; F.total += 20; if (F.paused) F.left += 20; }
    else if (b.hasAttribute('data-fdone')) flowAdvance();
    else if (b.hasAttribute('data-fpause')) pauseFlow(!F.paused);
    else if (b.hasAttribute('data-fnext')) flowNext();
    else if (b.hasAttribute('data-fprev')) { if (F.i > 0) { F.i--; setPhase('ready', 5); } }
    else if (b.hasAttribute('data-finfo')) exInfo(fItem().id);
    else if (b.dataset.rate && F.logId) { F.rating = b.dataset.rate; store.updateLog(F.logId, { rating: F.rating }); drawFlow(); }
  }

  // ---------- reports: month calendar ----------
  let calOff = 0;
  function calendar(logs) {
    const d0 = new Date(); d0.setDate(1); d0.setMonth(d0.getMonth() + calOff);
    const y = d0.getFullYear(), m = d0.getMonth(), days = new Date(y, m + 1, 0).getDate(), start = d0.getDay();
    const map = {}; for (const l of logs) (map[PR.dayKey(l.at)] ||= []).push(l);
    const today = PR.dayKey(Date.now());
    let cells = ''; for (let i = 0; i < start; i++) cells += '<i></i>';
    let cnt = 0, mins = 0;
    for (let dd = 1; dd <= days; dd++) {
      const k = `${y}-${m + 1}-${dd}`, has = map[k];
      if (has) { cnt++; mins += has.reduce((a, l) => a + (l.dur || 0), 0) / 60000; }
      cells += `<span class="${has ? 'on' : ''} ${k === today ? 'today' : ''}">${dd}</span>`;
    }
    return `<div class="card cal"><div class="row"><button class="iconbtn" data-cal="-1" aria-label="החודש הקודם">${I.back}</button><b class="grow" style="text-align:center">${d0.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' })}</b>
        <button class="iconbtn" data-cal="1" ${calOff >= 0 ? 'disabled' : ''} aria-label="החודש הבא" style="transform:scaleX(-1)">${I.back}</button></div>
      <div class="calg hd">${'אבגדהוש'.split('').map((c) => `<i>${c}</i>`).join('')}</div><div class="calg">${cells}</div>
      <div class="mu xs" style="text-align:center;margin-top:8px">${cnt} ימי אימון · ${Math.round(mins)} דקות החודש</div></div>`;
  }

  // =====================================================================
  // LIBRARY + EXERCISE
  // =====================================================================
  const libF = { m: '', place: '', q: '' };
  views.library = (el) => {
    el.innerHTML = `<button class="back" data-back>${I.back} אימונים</button><h1 class="title-xl" style="margin-bottom:10px">ספריית תרגילים</h1>
      <input class="in" type="search" placeholder="חיפוש תרגיל…" value="${esc(libF.q)}" data-q style="margin-bottom:10px">
      <div class="chips">${[['', 'הכול'], ['gym', 'מכון'], ['home', 'בית']].map(([v, t]) => `<button class="chip ${libF.place === v ? 'on' : ''}" data-pl="${v}">${t}</button>`).join('')}</div>
      <div class="chips">${[['', 'כל השרירים']].concat(Object.entries(MUS)).map(([v, t]) => `<button class="chip ${libF.m === v ? 'on' : ''}" data-m="${v}">${t}</button>`).join('')}</div>
      <div class="lib" style="margin-top:8px" data-grid></div>`;
    const grid = el.querySelector('[data-grid]');
    const fill = () => {
      const q = libF.q.trim();
      const items = EXL.list.filter((x) => (!libF.place || x.place === libF.place || x.place === 'both') && (!libF.m || x.primary.includes(libF.m) || x.secondary.includes(libF.m)) && (!q || x.he.includes(q) || x.en.includes(q.toLowerCase())));
      grid.innerHTML = items.length ? items.map((x) => `<button class="lcard" data-id="${x.id}"><div class="figwrap">${figSlot(x.id)}</div><div class="b"><h4>${esc(x.he)}</h4><div class="meta">${esc(musNames(x.primary))}</div></div></button>`).join('')
        : '<div class="empty-state" style="grid-column:1/-1">לא נמצאו תרגילים</div>';
      mountFigs(grid);
    };
    fill();
    el.querySelector('[data-q]').addEventListener('input', (e) => { libF.q = e.target.value; fill(); });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-back')) go('workouts');
      else if (b.dataset.pl !== undefined) { libF.place = b.dataset.pl; render(); }
      else if (b.dataset.m !== undefined) { libF.m = b.dataset.m; render(); }
      else if (b.dataset.id) go('exercise', { id: b.dataset.id, from: 'library' });
    });
  };

  views.exercise = (el, { id, item, from }) => {
    const x = id && EXL.byId[id];
    const name = x ? x.he : item ? item.name : 'תרגיל';
    const en = x ? x.en : item ? item.name_en : '';
    el.innerHTML = `<button class="back" data-back>${I.back} חזרה</button>
      <h1 class="title-xl">${esc(name)}</h1><div class="mu2 sm" dir="ltr" style="text-align:right">${esc(en)}</div>
      ${x ? `<div class="row wrap" style="margin:10px 0"><span class="tag fire">${PLACE_TXT[x.place]}</span><span class="tag">${EXL.EQUIP[x.equip]}</span><span class="tag">${LVL_TXT[x.level]}</span></div>` : ''}
      ${x ? stage3(x.id) : ''}
      ${item ? `<div class="card" style="margin-top:12px"><div class="grid3" style="text-align:center"><div><b style="font-size:22px">${item.sets}</b><div class="mu xs">סטים</div></div><div><b style="font-size:22px">${esc(item.reps)}</b><div class="mu xs">חזרות</div></div><div><b style="font-size:22px">${item.rest}</b><div class="mu xs">שנ׳ מנוחה</div></div></div>
        ${item.weight_hint ? `<div class="note" style="margin-top:12px">${I.dumb}<span>${esc(item.weight_hint)}</span></div>` : ''}${item.note ? `<p class="sm" style="margin:10px 0 0">${esc(item.note)}</p>` : ''}${item.progress ? `<div class="tag fire" style="margin-top:10px">↑ ${esc(item.progress)}</div>` : ''}</div>` : ''}
      ${x ? `<div class="sec"><h3>שרירים עובדים</h3></div><div class="card">${mapBlock(x.primary, x.secondary)}
          <p class="sm" style="margin:10px 0 0"><b>עיקרי:</b> ${esc(musNames(x.primary))}${x.secondary.length ? `<br><b>משני:</b> ${esc(musNames(x.secondary))}` : ''}</p></div>
        <div class="sec"><h3>איך מבצעים</h3></div><div class="card"><ol class="steps">${x.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
        <div class="sec"><h3>דגשים</h3></div><div class="card">${list(x.tips, 'ok')}</div>
        <div class="sec"><h3>טעויות נפוצות</h3></div><div class="card">${list(x.mistakes, 'bad')}</div>` : ''}
      <div style="margin-top:14px">${en ? ytLink(en) : ''}</div>
      <div class="sec"><h3>שאל את המאמן</h3></div>
      <div class="card"><div class="row"><input class="in grow" data-askq placeholder="למשל: מה לעשות אם כואב לי בכתף?" maxlength="200"><button class="btn fire small" data-ask style="min-height:50px">${I.spark}</button></div><div data-ans class="sm" style="margin-top:10px;white-space:pre-line"></div></div>`;
    el.querySelector('[data-back]').onclick = () => (from && typeof from === 'object' ? go(from.v, from.p) : go(from || 'library'));
    const ask = async () => {
      const q = el.querySelector('[data-askq]').value.trim(); if (!q) return;
      const out = el.querySelector('[data-ans]'); out.innerHTML = '<div class="skel"></div>';
      try { out.textContent = await ai.ask(q, `תרגיל: ${name} (${en}). פרופיל: ${LVL_TXT[S().profile.level]}, מטרה ${S().profile.goal}${S().profile.injuries ? ', מגבלות: ' + S().profile.injuries : ''}.`); }
      catch (err) { out.textContent = ai.errorText(err); }
    };
    el.querySelector('[data-ask]').onclick = ask;
    el.querySelector('[data-askq]').addEventListener('keydown', (e) => { if (e.key === 'Enter') ask(); });
  };

  // =====================================================================
  // SCAN
  // =====================================================================
  const scan = { img: null, ctl: null, busy: false };
  views.scan = (el) => {
    const gym = S().gym.list;
    if (scan.busy) {
      el.innerHTML = `<div class="loading"><img class="preview" src="${scan.img.view}" alt="" style="max-height:220px;opacity:.6">${I.flame}<h2 style="font-size:20px">מזהה את המתקן…</h2><p class="mu sm">Claude מנתח את התמונה ומכין הסבר מותאם לך</p><button class="btn ghost" data-cancel>ביטול</button></div>`;
      el.querySelector('[data-cancel]').onclick = () => { scan.ctl && scan.ctl.abort(); scan.busy = false; render(); };
      return;
    }
    el.innerHTML = `<h1 class="title-xl">סריקת מתקן</h1><p class="mu" style="margin:4px 0 14px">צלמו מכונה, מוט, משקולת או כל ציוד – ותקבלו הסבר מלא: איך משתמשים, אילו שרירים עובדים, טעויות נפוצות והמלצה אישית לסטים ולמשקל.</p>
      ${scan.img ? `<img class="preview" src="${scan.img.view}" alt="התמונה שנבחרה">
          <div class="stack" style="margin-top:12px"><button class="btn fire block" data-analyze>${I.spark} זהה והסבר</button><div class="row"><button class="btn grow" data-cam>${I.cam} צילום אחר</button><button class="btn ghost grow" data-clear>ביטול</button></div></div>`
        : `<div class="grid2"><button class="drop" data-cam>${I.cam}<b>צילום</b><span class="xs">פתיחת המצלמה</span></button><button class="drop" data-gal>${I.img}<b>מהגלריה</b><span class="xs">תמונה קיימת</span></button></div>`}
      <div class="note" style="margin-top:12px">${I.info}<span>בלחיצה על "זהה והסבר" התמונה נשלחת ל-Claude לניתוח בלבד. הקפידו שלא יופיעו אנשים אחרים בתמונה.</span></div>
      <div class="sec"><h3>המכון שלי</h3><span class="mu2 sm">${gym.length} מתקנים</span></div>
      ${gym.length ? `<div class="list">${gym.map((m) => `<div class="item"><button class="row grow" data-open="${esc(m.id)}" style="text-align:start"><div class="th">${m.thumb ? `<img src="${esc(m.thumb)}" alt="">` : figSlot(m.matchId)}</div><div class="grow"><h4>${esc(m.name_he)}</h4><div class="meta">${esc(musNames(m.primary))}</div></div></button><button class="iconbtn" data-del="${esc(m.id)}" aria-label="מחיקה">${I.trash}</button></div>`).join('')}</div>`
        : `<div class="card mu sm">כל מתקן שתסרקו ותשמרו יופיע כאן – וה-AI ישתמש בו כשהוא בונה לך תוכנית.</div>`}`;
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-cam') || b.hasAttribute('data-gal')) {
        const f = await pickImage(b.hasAttribute('data-cam')); if (!f) return;
        try { scan.img = await prepImage(f); render(); } catch (_) { toast('לא הצלחתי לקרוא את התמונה'); }
      } else if (b.hasAttribute('data-clear')) { scan.img = null; render(); }
      else if (b.hasAttribute('data-analyze')) runScan();
      else if (b.dataset.open) { const m = gym.find((x) => x.id === b.dataset.open); if (m) go('machine', { m, saved: true }); }
      else if (b.dataset.del) { if (await confirmSheet('למחוק את המתקן?', 'הוא יוסר מהרשימה "המכון שלי".', 'מחיקה', true)) { store.removeMachine(b.dataset.del); render(); } }
    });
  };
  async function runScan() {
    scan.ctl && scan.ctl.abort();
    scan.ctl = new AbortController(); const ctl = scan.ctl;
    scan.busy = true; render();
    try {
      const r = await ai.scanMachine(scan.img.blob, S().profile, ctl.signal);
      if (ctl.signal.aborted) return;
      scan.busy = false;
      if (!r || r.isEquipment === false) { render(); toast('לא זיהיתי ציוד כושר בתמונה. נסו לצלם את המתקן כולו, מקרוב ובתאורה טובה.', 4500); return; }
      const m = cleanMachine(r);
      m.thumb = scan.img.thumb;
      scan.img = null;
      go('machine', { m, saved: false });
    } catch (err) {
      if (ctl.signal.aborted) return;
      scan.busy = false; render();
      toast(ai.errorText(err), 4500);
    }
  }
  function cleanMachine(r) {
    const s = (v, n = 300) => (typeof v === 'string' ? v.slice(0, n) : '');
    const arr = (v, n = 8) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, n).map((x) => x.slice(0, 240)) : []);
    const rec = r.recommendation || {};
    const matchId = r.matchId && EXL.byId[r.matchId] ? r.matchId : null;
    return {
      id: Date.now().toString(36), at: Date.now(), name_he: s(r.name_he, 80) || 'מתקן', name_en: s(r.name_en, 80), confidence: Math.max(0, Math.min(100, Number(r.confidence) || 0)),
      uncertain: s(r.uncertain), matchId, type: s(r.type, 20), primary: validMus(r.muscles && r.muscles.primary), secondary: validMus(r.muscles && r.muscles.secondary),
      what: s(r.what, 500), setup: arr(r.setup), steps: arr(r.steps, 10), tips: arr(r.tips), mistakes: arr(r.mistakes), variations: arr(r.variations, 6),
      rec: { sets: Math.max(1, Math.min(8, parseInt(rec.sets, 10) || 3)), reps: s(String(rec.reps || '10-12'), 20), rest: Math.max(15, Math.min(300, parseInt(rec.rest_sec, 10) || 60)), weight: s(rec.weight_hint) },
      safety: s(r.safety), yt: s(r.youtube_query, 120) || s(r.name_en, 80),
    };
  }
  views.machine = (el, { m, saved }) => {
    el.innerHTML = `<button class="back" data-back>${I.back} חזרה</button>
      <div class="row" style="align-items:flex-start;gap:12px">${m.thumb ? `<img src="${esc(m.thumb)}" alt="" style="width:72px;height:72px;border-radius:16px;object-fit:cover;flex:none">` : ''}
        <div class="grow"><h1 class="title-xl" style="font-size:24px">${esc(m.name_he)}</h1><div class="mu2 sm" dir="ltr" style="text-align:right">${esc(m.name_en)}</div>
        <div class="row" style="margin-top:6px"><div class="conf grow"><i style="width:${m.confidence}%"></i></div><span class="mu xs">ביטחון ${m.confidence}%</span></div></div></div>
      ${m.uncertain ? `<div class="note" style="margin-top:12px">${I.info}<span>${esc(m.uncertain)}</span></div>` : ''}
      ${m.what ? `<p style="margin:12px 0 0">${esc(m.what)}</p>` : ''}
      ${m.matchId ? `${stage3(m.matchId, 'margin-top:12px')}<p class="mu2 xs" style="text-align:center;margin:6px 0 0">הדגמת תנועה: ${esc(EXL.byId[m.matchId].he)}</p>` : ''}
      <div class="card" style="margin-top:12px"><div class="pill" style="margin-bottom:8px">ההמלצה שלך</div><div class="grid3" style="text-align:center"><div><b style="font-size:22px">${m.rec.sets}</b><div class="mu xs">סטים</div></div><div><b style="font-size:22px">${esc(m.rec.reps)}</b><div class="mu xs">חזרות</div></div><div><b style="font-size:22px">${m.rec.rest}</b><div class="mu xs">שנ׳ מנוחה</div></div></div>
        ${m.rec.weight ? `<div class="note" style="margin-top:12px">${I.dumb}<span>${esc(m.rec.weight)}</span></div>` : ''}</div>
      ${m.primary.length ? `<div class="sec"><h3>שרירים עובדים</h3></div><div class="card">${mapBlock(m.primary, m.secondary)}<p class="sm" style="margin:10px 0 0"><b>עיקרי:</b> ${esc(musNames(m.primary))}${m.secondary.length ? `<br><b>משני:</b> ${esc(musNames(m.secondary))}` : ''}</p></div>` : ''}
      ${m.setup.length ? `<div class="sec"><h3>כיוון המתקן</h3></div><div class="card">${list(m.setup)}</div>` : ''}
      ${m.steps.length ? `<div class="sec"><h3>איך מבצעים</h3></div><div class="card"><ol class="steps">${m.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}
      ${m.tips.length ? `<div class="sec"><h3>דגשים</h3></div><div class="card">${list(m.tips, 'ok')}</div>` : ''}
      ${m.mistakes.length ? `<div class="sec"><h3>טעויות נפוצות</h3></div><div class="card">${list(m.mistakes, 'bad')}</div>` : ''}
      ${m.variations.length ? `<div class="sec"><h3>וריאציות</h3></div><div class="card">${list(m.variations)}</div>` : ''}
      ${m.safety ? `<div class="note warn" style="margin-top:12px">${I.warn}<span>${esc(m.safety)}</span></div>` : ''}
      <div class="stack" style="margin-top:14px">
        ${m.yt ? `<a class="btn block" href="${esc('https://www.youtube.com/results?search_query=' + encodeURIComponent(m.yt))}" target="_blank" rel="noopener"><span style="color:#ff3b3b;display:flex">${I.yt}</span>צפייה בסרטון הדגמה ביוטיוב</a>` : ''}
        ${saved ? '' : `<button class="btn fire block" data-save>${I.plus} שמור ל"מכון שלי"</button>`}
        ${S().plan ? `<button class="btn block" data-addplan>הוסף לתוכנית</button>` : ''}
      </div>
      <p class="mu2 xs" style="margin-top:10px">ההסבר נוצר על ידי AI ועלול לטעות. אם משהו לא מרגיש נכון – שאלו מדריך במכון.</p>`;
    el.querySelector('[data-back]').onclick = () => go('scan');
    const sv = el.querySelector('[data-save]');
    if (sv) sv.onclick = () => { store.saveMachine(m); toast('נשמר ל"מכון שלי" ✓'); go('machine', { m, saved: true }); };
    const ap = el.querySelector('[data-addplan]');
    if (ap) ap.onclick = () => {
      const pl = S().plan;
      sheet(`<h3>להוסיף לאיזה יום?</h3><div class="list">${pl.days.map((d, i) => `<button class="item" data-d="${i}"><div class="grow"><h4>יום ${i + 1}</h4><div class="meta">${esc(d.name)}</div></div>${I.chev}</button>`).join('')}</div>`,
        (sh, close) => sh.addEventListener('click', (e) => {
          const b = e.target.closest('[data-d]'); if (!b) return;
          const days = pl.days.map((d) => Object.assign({}, d, { ex: d.ex.slice() }));
          days[Number(b.dataset.d)].ex.push({ id: m.matchId, name: m.name_he, name_en: m.name_en, sets: m.rec.sets, reps: m.rec.reps, rest: m.rec.rest, weight_hint: m.rec.weight, note: m.tips[0] || '' });
          store.setPlan(Object.assign({}, pl, { days, createdAt: pl.createdAt }));
          if (!saved) store.saveMachine(m);
          close(); toast('נוסף לתוכנית ✓');
        }));
    };
  };

  // =====================================================================
  // WORKOUT PLAYER
  // =====================================================================
  let player = null;
  function lastSetFor(key) {
    for (const l of store.allLogs()) { const s = l.sets.filter((x) => x.key === key); if (s.length) return s[s.length - 1]; }
    return null;
  }
  const exKey = (e) => e.id || e.name;
  const parseSec = (reps) => { const n = parseInt(String(reps), 10) || 30; return /דק/.test(reps) ? n * 60 : n; };
  const isTimed = (e) => PG.TIME_BASED.has(e.id) || /שנ|דק/.test(String(e.reps));

  // ---------- difficulty rating (after the workout) and check-in (before it) ----------
  const RATES = [['easy', '😌', 'קל', 'אפשר יותר'], ['ok', '💪', 'סביר', 'בדיוק טוב'], ['hard', '🥵', 'קשה', 'היה יותר מדי']];
  const RATE_HE = { easy: 'קל', ok: 'סביר', hard: 'קשה' };
  const RATE_MSG = {
    easy: 'קיבלתי! בפעם הבאה של האימון הזה: יותר סטים, פחות מנוחה ויעדים גבוהים יותר.',
    ok: 'מצוין – נשארים באותה רמה, עם עומס מתקדם רגיל.',
    hard: 'קיבלתי. בפעם הבאה: פחות סטים ויותר מנוחה, כדי שתתאושש ותמשיך להתקדם.',
  };
  const rateEmoji = (r) => ({ easy: '😌', ok: '💪', hard: '🥵' }[r] || '');
  const rateBoxes = (sel, attr = 'data-rate') => `<div class="rate" role="group" aria-label="דירוג האימון">${RATES.map(([k, em, t, sub]) =>
    `<button class="${sel === k ? 'on' : ''}" ${attr}="${k}" aria-pressed="${sel === k}"><span class="em">${em}</span><b>${t}</b><small>${sub}</small></button>`).join('')}</div>`;
  const FEELS = [['high', '⚡', 'מלא אנרגיה'], ['normal', '🙂', 'רגיל'], ['tired', '😴', 'עייף']];
  function feelSheet(note) {
    return new Promise((res) => {
      let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
      sheet(`<h3>איך אתה מרגיש היום?</h3><p class="mu" style="margin-top:-6px">האימון יותאם להרגשה שלך – רק להיום.</p>
        <div class="rate">${FEELS.map(([k, em, t]) => `<button data-feel="${k}"><span class="em">${em}</span><b>${t}</b></button>`).join('')}</div>
        ${note ? `<div class="note" style="margin-top:12px">${I.spark}<span>${esc(note)}</span></div>` : ''}
        <button class="btn ghost block" data-feel="normal" style="margin-top:12px">דלג – התחל כרגיל</button>
        <div class="set-row" style="margin-top:4px"><div class="grow mu xs">לשאול אותי לפני כל אימון</div><button class="switch on" data-ask aria-label="לשאול לפני כל אימון"></button></div>`,
      (el, close) => {
        el.parentElement.addEventListener('click', (e) => { if (e.target === el.parentElement) fin(null); });
        for (const b of el.querySelectorAll('[data-feel]')) b.onclick = () => { close(); fin(b.dataset.feel); };
        el.querySelector('[data-ask]').onclick = (e) => { const on = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', on); store.setSettings({ checkin: on }); };
      });
    });
  }
  const levelOf = (dayIdx, home) => PG.levelFor(store.allLogs(), { dayIdx, planAt: typeof dayIdx === 'number' && S().plan ? S().plan.createdAt : null, home: !!home }).level;
  const LEVEL_TAG = { 2: 'מאתגר יותר ↑↑', 1: 'מאתגר יותר ↑', '-1': 'קל יותר ↓', '-2': 'קל יותר ↓↓' };
  /** A preview of a day at the level the ratings set (what the next session will look like). */
  const preview = (day, dayIdx, home) => { const lv = levelOf(dayIdx, home); return lv ? PG.tuneDay(day, lv) : day; };
  const tuneBanner = (d) => (d.tune && d.tune.note ? `<div class="note tune" style="margin-top:10px">${I.spark}<span><b>מותאם לדירוג שלך · ${LEVEL_TAG[d.tune.eff] || 'אותה רמה'}</b><br>${esc(d.tune.note)}</span></div>` : '');
  /** Start a day (already with progression targets): apply the level from past ratings and today's check-in. */
  async function begin(day, dayIdx, home) {
    if (!day || !day.ex || !day.ex.length) { toast('אין תרגילים ביום הזה'); return; }
    const isHome = !!(home || day.home || day.place === 'home');
    const lv = levelOf(dayIdx, isHome);
    const tf = S().settings.todayFeel, told = tf && tf.date === PR.dayKey(Date.now()) ? tf.feel : null;
    const feel = told || (S().settings.checkin === false ? 'normal' : await feelSheet(lv ? PG.tuneDay(day, lv).tune.note : ''));
    if (!feel) return;
    if (told && told !== 'normal') toast(told === 'tired' ? 'האימון הוקל לפי מה שסיפרת למאמן 😴' : 'האימון מאתגר יותר לפי מה שסיפרת למאמן ⚡');
    startWorkout(Object.assign(PG.tuneDay(day, lv, feel), isHome ? { home: true } : {}), dayIdx);
  }

  function startWorkout(day, dayIdx) {
    if (!day || !day.ex.length) { toast('אין תרגילים ביום הזה'); return; }
    player = { day: JSON.parse(JSON.stringify(day)), dayIdx, ex: 0, set: 0, phase: 'work', t0: Date.now(), sets: [], restEnd: 0, restTotal: 0, timerEnd: 0, tick: 0, said10: false };
    const el = document.createElement('div'); el.className = 'player'; el.id = 'player';
    document.body.append(el);
    document.body.style.overflow = 'hidden';
    try { navigator.wakeLock && navigator.wakeLock.request('screen').then((w) => { player && (player.wake = w); }).catch(() => {}); } catch (_) { /* ignore */ }
    awake(true);
    player.tick = setInterval(tick, 250);
    if (S().settings.hype) coach.startHype();
    const e0 = player.day.ex[0];
    coach.say(coach.lines.start(e0.name, e0.sets, e0.reps));
    drawPlayer();
  }
  function closePlayer() {
    if (!player) return;
    clearInterval(player.tick);
    try { player.wake && player.wake.release(); } catch (_) { /* ignore */ }
    awake(false);
    coach.stopHype(); coach.stop();
    player = null;
    $('#player') && $('#player').remove();
    document.body.style.overflow = '';
    render();
  }
  function tick() {
    if (!player) return;
    const el = $('#player'); if (!el) return;
    const c = el.querySelector('[data-clock]'); if (c) c.textContent = clock((Date.now() - player.t0) / 1000);
    if (player.phase === 'rest') {
      const left = Math.max(0, (player.restEnd - Date.now()) / 1000);
      const b = el.querySelector('[data-left]'); if (b) b.textContent = Math.ceil(left);
      const fg = el.querySelector('.ring .fg'); if (fg) fg.style.strokeDashoffset = String(691 * (1 - left / player.restTotal));
      if (left <= 10.2 && !player.said10 && player.restTotal > 15) { player.said10 = true; coach.say(coach.lines.ten()); }
      const sec = Math.ceil(left);
      if (sec <= 3 && sec >= 1 && player.lastBeep !== sec) { player.lastBeep = sec; coach.beep(660, 120); }
      if (left <= 0) { coach.beep(990, 260, 2); player.phase = 'work'; const e = player.day.ex[player.ex]; coach.say(player.set === 0 ? coach.lines.start(e.name, e.sets, e.reps) : coach.lines.set(player.set + 1, e.sets)); drawPlayer(); }
    } else if (player.phase === 'timer') {
      const left = Math.max(0, (player.timerEnd - Date.now()) / 1000);
      const b = el.querySelector('[data-left]'); if (b) b.textContent = clock(Math.ceil(left));
      const fg = el.querySelector('.ring .fg'); if (fg) fg.style.strokeDashoffset = String(691 * (1 - left / player.timerTotal));
      const sec = Math.ceil(left);
      if (sec <= 3 && sec >= 1 && player.lastBeep !== sec) { player.lastBeep = sec; coach.beep(660, 120); }
      if (left <= 0) { coach.beep(990, 260, 2); completeSet(player.timerTotal, 0); }
    }
  }
  function totalSets() { return player.day.ex.reduce((a, e) => a + e.sets, 0); }
  function ring(label, sub) {
    return `<div class="ring"><svg viewBox="0 0 240 240"><circle cx="120" cy="120" r="110" fill="none" stroke-width="12" class="bg"/><circle cx="120" cy="120" r="110" fill="none" stroke-width="12" class="fg" stroke-dasharray="691" stroke-dashoffset="0"/></svg>
      <div class="c"><div><b data-left>${label}</b><span>${sub}</span></div></div></div>`;
  }
  function drawPlayer() {
    const el = $('#player'); if (!el || !player) return;
    const P = player, e = P.day.ex[P.ex], done = P.sets.length, tot = totalSets();
    const top = `<div class="ptop"><button class="iconbtn" data-close aria-label="סגירה">${I.x}</button><span class="clock" data-clock>${clock((Date.now() - P.t0) / 1000)}</span><span class="grow"></span>
      <button class="iconbtn ${S().settings.coach ? 'on' : ''}" data-coach aria-label="מאמן קולי">${I.mic}</button><button class="iconbtn" data-music aria-label="מוזיקה">${I.music}</button></div>
      <div class="pbar"><i style="width:${(done / tot) * 100}%"></i></div>`;
    let body = '';
    if (P.phase === 'done') {
      const vol = P.sets.reduce((a, s) => a + (s.kg || 0) * (s.reps || 0), 0);
      body = `<div class="summary">${I.flame.replace('class="flame"', 'class="flame" style="width:90px;height:90px"')}<h1 style="font-size:30px;font-weight:900;margin-top:8px">אימון הושלם!</h1><p class="mu">${esc(P.day.name)}</p>
        <div class="stats"><div class="stat"><b>${fmtDur(P.dur)}</b><span>משך</span></div><div class="stat"><b>${P.sets.length}</b><span>סטים</span></div><div class="stat"><b>${Math.round(vol)}</b><span>נפח (ק"ג)</span></div></div>
        <div class="card" style="margin-top:12px;text-align:start">${Object.values(P.sets.reduce((a, s) => { (a[s.key] ||= { name: s.name, list: [] }).list.push(s); return a; }, {})).map((g) => `<div class="set-row"><b class="grow">${esc(g.name)}</b><span class="mu sm">${g.list.map((s) => s.kg ? `${s.reps}×${s.kg}` : s.timed ? `${s.reps}שנ׳` : s.reps).join(' · ')}</span></div>`).join('')}</div>
        ${P.logId ? `<div class="card ratecard" style="margin-top:14px;text-align:start"><b style="font-size:17px">איך היה האימון?</b><div class="mu xs" style="margin-bottom:10px">הדירוג קובע את הקושי של הפעם הבאה</div>
          ${rateBoxes(P.rating)}${P.rating ? `<div class="note" style="margin-top:10px">${I.check}<span>${esc(RATE_MSG[P.rating])}</span></div>` : ''}</div>` : ''}
        <button class="btn fire block" data-close style="margin-top:16px">סיום</button></div>`;
    } else if (P.phase === 'rest') {
      const nextE = P.day.ex[P.ex];
      body = `<div class="pill" style="text-align:center">מנוחה</div><div class="rest">${ring(Math.ceil((P.restEnd - Date.now()) / 1000), 'שניות')}</div>
        <div class="row" style="justify-content:center"><button class="btn small" data-add>+15 שנ׳</button><button class="btn small fire" data-skip>דלג על המנוחה</button></div>
        <div class="hypeline">${esc(P.hypeLine)}</div>
        <div class="item"><div class="th">${figSlot(nextE.id)}</div><div class="grow"><div class="mu xs">הבא בתור</div><h4>${esc(nextE.name)}</h4><div class="meta">סט ${P.set + 1} מתוך ${nextE.sets} · ${esc(nextE.reps)}${isTimed(nextE) ? '' : ' חזרות'}</div></div></div>`;
    } else if (P.phase === 'timer') {
      body = `<h2 style="text-align:center;font-size:22px;font-weight:900">${esc(e.name)}</h2><div class="rest">${ring(clock(Math.ceil((P.timerEnd - Date.now()) / 1000)), `סט ${P.set + 1} מתוך ${e.sets}`)}</div>
        <div class="row" style="justify-content:center"><button class="btn fire" data-timerdone>${I.check} סיימתי</button></div>`;
    } else {
      const last = lastSetFor(exKey(e));
      const timed = isTimed(e);
      const repsDef = P.draftReps ?? e.targetReps ?? (last && last.reps) ?? (parseInt(e.reps, 10) || 10);
      const kgDef = P.draftKg ?? e.targetKg ?? (last && last.kg) ?? '';
      body = `<div class="row"><div class="grow"><div class="mu xs">תרגיל ${P.ex + 1} מתוך ${P.day.ex.length}</div><h2 style="font-size:22px;font-weight:900">${esc(e.name)}</h2></div>
          <button class="btn small" data-info>הסבר</button></div>
        ${e.id && EXL.byId[e.id] ? stage3(e.id, 'margin-top:10px') : `<div class="stage" style="margin-top:10px"><div style="padding:40px;text-align:center;color:var(--fire2)">${I.dumb.replace('<svg', '<svg width="60" height="60"')}</div></div>`}
        <div class="setdots">${Array.from({ length: e.sets }, (_, i) => `<i class="${i < P.set ? 'done' : i === P.set ? 'cur' : ''}"></i>`).join('')}</div>
        <div style="text-align:center"><b style="font-size:20px">סט ${P.set + 1} מתוך ${e.sets}</b><div class="mu">${esc(e.reps)} ${timed ? '' : 'חזרות'} · מנוחה ${e.rest} שנ׳</div>
          ${e.progress && !timed ? `<div class="tag fire" style="margin-top:6px">↑ ${esc(e.progress)}</div>` : last && !timed ? `<div class="mu2 xs">בפעם הקודמת: ${last.reps} חזרות${last.kg ? ` × ${last.kg} ק"ג` : ''}</div>` : ''}</div>
        ${e.weight_hint && !timed ? `<div class="note" style="margin-top:10px">${I.dumb}<span>${esc(e.weight_hint)}</span></div>` : ''}
        ${timed ? `<button class="btn fire block" data-timer style="margin-top:14px;min-height:58px;font-size:17px">${I.play} התחל טיימר (${clock(parseSec(e.reps))})</button>
            <button class="btn block ghost" data-done style="margin-top:8px">סמן כבוצע בלי טיימר</button>`
          : `<div class="logrow"><div><div class="num-in"><button data-inc="reps:1">+</button><input type="number" inputmode="numeric" data-reps value="${esc(repsDef)}"><button data-inc="reps:-1">−</button></div><div class="num-cap">חזרות</div></div>
            <div><div class="num-in"><button data-inc="kg:2.5">+</button><input type="number" inputmode="decimal" data-kg value="${esc(kgDef)}" placeholder="0"><button data-inc="kg:-2.5">−</button></div><div class="num-cap">משקל (ק"ג)</div></div></div>
            <button class="btn fire block" data-done style="margin-top:14px;min-height:58px;font-size:17px">${I.check} סיימתי סט</button>`}
        <div class="row" style="justify-content:space-between;margin-top:10px"><button class="btn small ghost" data-prevex ${P.ex === 0 ? 'disabled' : ''}>תרגיל קודם</button><button class="btn small ghost" data-nextex>דלג על התרגיל</button></div>`;
    }
    el.innerHTML = `<div class="wrap">${top}${body}</div>`;
    mountFigs(el);
    mount3d(el);
  }
  function completeSet(reps, kg) {
    const P = player, e = P.day.ex[P.ex];
    P.sets.push({ key: exKey(e), id: e.id, name: e.name, reps, kg, timed: P.phase === 'timer' || isTimed(e) });
    P.draftReps = null; P.draftKg = kg || null;
    P.set++;
    if (P.set >= e.sets) { P.ex++; P.set = 0; P.draftReps = null; P.draftKg = null; }
    if (P.ex >= P.day.ex.length) return finishWorkout();
    startRest(e.rest || 60);
  }
  function startRest(sec) {
    const P = player;
    P.phase = 'rest'; P.restTotal = sec; P.restEnd = Date.now() + sec * 1000; P.said10 = false; P.lastBeep = null;
    P.hypeLine = coach.hype();
    const nextE = P.day.ex[P.ex];
    coach.say(P.set === 0 ? `${coach.lines.rest(sec)} ${coach.lines.next(nextE.name)}` : coach.lines.rest(sec));
    drawPlayer();
  }
  function finishWorkout() {
    const P = player;
    P.phase = 'done'; P.dur = Date.now() - P.t0;
    const volume = P.sets.reduce((a, s) => a + (s.kg || 0) * (s.reps || 0), 0);
    if (P.sets.length) {
      P.logId = Date.now().toString(36);
      const t = P.day.tune || {};
      store.addLog({ id: P.logId, at: Date.now(), name: P.day.name, home: !!(P.day.home || P.day.place === 'home'), dayIdx: P.dayIdx, planAt: P.dayIdx !== null && S().plan ? S().plan.createdAt : null, dur: P.dur, volume, sets: P.sets, level: t.level || 0, feel: t.feel || 'normal' });
    }
    coach.stopHype();
    coach.say(coach.lines.done());
    drawPlayer();
  }
  document.addEventListener('click', async (ev) => {
    const el = $('#player'); if (!el || !player || !el.contains(ev.target)) return;
    const b = ev.target.closest('button'); if (!b) return;
    const P = player;
    if (b.hasAttribute('data-close')) {
      if (P.phase === 'done' || !P.sets.length) return closePlayer();
      const ok = await confirmSheet('לסיים את האימון?', `ביצעת ${P.sets.length} סטים. הם יישמרו בהיסטוריה.`, 'סיום ושמירה');
      if (ok) { finishWorkout(); }
    } else if (b.hasAttribute('data-coach')) { store.setSettings({ coach: !S().settings.coach }); b.classList.toggle('on', S().settings.coach); if (!S().settings.coach) coach.stop(); }
    else if (b.hasAttribute('data-music')) musicSheet();
    else if (b.dataset.rate && P.logId) { P.rating = b.dataset.rate; store.updateLog(P.logId, { rating: P.rating }); drawPlayer(); }
    else if (b.dataset.inc) {
      const [k, d] = b.dataset.inc.split(':'); const inp = el.querySelector(k === 'reps' ? '[data-reps]' : '[data-kg]');
      const v = Math.max(0, (parseFloat(inp.value) || 0) + Number(d)); inp.value = k === 'kg' ? Math.round(v * 10) / 10 : Math.round(v);
      if (k === 'reps') P.draftReps = inp.value; else P.draftKg = inp.value;
    } else if (b.hasAttribute('data-done')) {
      const e = P.day.ex[P.ex];
      if (isTimed(e)) completeSet(parseSec(e.reps), 0);
      else {
        const reps = Math.max(0, parseInt(el.querySelector('[data-reps]').value, 10) || 0);
        const kg = Math.max(0, parseFloat(el.querySelector('[data-kg]').value) || 0);
        if (!reps) { toast('כמה חזרות עשית?'); return; }
        completeSet(reps, kg);
      }
    } else if (b.hasAttribute('data-timer')) {
      const e = P.day.ex[P.ex]; P.timerTotal = parseSec(e.reps); P.timerEnd = Date.now() + P.timerTotal * 1000; P.phase = 'timer'; P.lastBeep = null;
      coach.say(coach.lines.go()); drawPlayer();
    } else if (b.hasAttribute('data-timerdone')) { completeSet(Math.round(P.timerTotal - Math.max(0, (P.timerEnd - Date.now()) / 1000)), 0); }
    else if (b.hasAttribute('data-add')) { P.restEnd += 15000; P.restTotal += 15; }
    else if (b.hasAttribute('data-skip')) { P.restEnd = Date.now(); }
    else if (b.hasAttribute('data-nextex')) { P.ex++; P.set = 0; P.draftReps = P.draftKg = null; if (P.ex >= P.day.ex.length) finishWorkout(); else { P.phase = 'work'; const e = P.day.ex[P.ex]; coach.say(coach.lines.start(e.name, e.sets, e.reps)); drawPlayer(); } }
    else if (b.hasAttribute('data-prevex')) { P.ex = Math.max(0, P.ex - 1); P.set = 0; P.phase = 'work'; drawPlayer(); }
    else if (b.hasAttribute('data-info')) {
      const e = P.day.ex[P.ex], x = e.id && EXL.byId[e.id];
      sheet(`<h3>${esc(e.name)}</h3>${x ? `<ol class="steps">${x.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${list(x.mistakes, 'bad')}` : `<p class="mu">${esc(e.note || '')}</p>`}<div style="margin-top:12px">${e.name_en ? ytLink(e.name_en) : ''}</div>`);
    }
  });
  document.addEventListener('input', (ev) => {
    if (!player) return;
    if (ev.target.matches('#player [data-reps]')) player.draftReps = ev.target.value;
    if (ev.target.matches('#player [data-kg]')) player.draftKg = ev.target.value;
  });

  // =====================================================================
  // PROGRESS
  // =====================================================================
  function weightChart(list) {
    if (list.length < 2) return `<div class="mu sm" style="text-align:center;padding:16px 0">הוסיפו שקילה נוספת כדי לראות גרף</div>`;
    const W = 320, H = 150, px = 30, py = 16;
    const xs = list.map((w) => w.at), ys = list.map((w) => w.kg);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
    const X = (t) => px + ((t - x0) / (x1 - x0 || 1)) * (W - px - 8), Y = (v) => py + (1 - (v - y0) / (y1 - y0 || 1)) * (H - py * 2);
    const pts = list.map((w) => `${X(w.at).toFixed(1)},${Y(w.kg).toFixed(1)}`);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" dir="ltr"><path class="ax" d="M${px} ${H - py}H${W - 4}"/>
      <text x="2" y="${Y(y1 - 1) + 4}">${(y1 - 1).toFixed(0)}</text><text x="2" y="${Y(y0 + 1) + 4}">${(y0 + 1).toFixed(0)}</text>
      <path class="ar" d="M${pts[0]} L${pts.join(' L')} L${X(x1)},${H - py} L${X(x0)},${H - py}Z"/><path class="ln" d="M${pts.join(' L')}"/>
      ${list.map((w) => `<circle class="pt" cx="${X(w.at)}" cy="${Y(w.kg)}" r="3.5"/>`).join('')}</svg>`;
  }
  views.progress = (el) => {
    const logs = store.allLogs(), wl = S().weights.list, p = S().profile;
    const photos = store.photos();
    const before = photos.find((x) => x.kind === 'before'), latest = photos.filter((x) => x.kind === 'progress').pop();
    const first = wl[0], cur = wl[wl.length - 1];
    const diff = first && cur ? (cur.kg - first.kg) : 0;
    const totalVol = logs.reduce((a, l) => a + (l.volume || 0), 0);
    const bmi = p.height && cur ? cur.kg / ((p.height / 100) ** 2) : null;
    const st = PR.streak(logs), mins = Math.round(logs.reduce((a, l) => a + (l.dur || 0), 0) / 60000), kcal = logs.reduce((a, l) => a + PR.logKcal(l, kgw()), 0);
    el.innerHTML = `<h1 class="title-xl" style="margin-bottom:12px">ההתקדמות שלי</h1>
      <div class="streakcard">${I.flame}<div class="grow"><b>${st.cur} ${st.cur === 1 ? 'יום' : 'ימים'} ברצף</b><small>${st.cur ? 'אל תשבור את הרצף – התאמן גם מחר' : 'אימון אחד היום מתחיל רצף חדש'} · שיא: ${st.best}</small></div></div>
      <div class="stats"><div class="stat"><b>${logs.length}</b><span>אימונים</span></div><div class="stat"><b>${mins}</b><span>דקות</span></div><div class="stat"><b>${kcal >= 10000 ? (kcal / 1000).toFixed(1) + 'k' : kcal}</b><span>קלוריות*</span></div></div>
      <div class="mu2 xs" style="margin-top:6px">${logs.reduce((a, l) => a + l.sets.length, 0)} סטים · נפח במשקולות ${totalVol >= 1000 ? (totalVol / 1000).toFixed(1) + ' טון' : Math.round(totalVol) + ' ק"ג'} · *הערכה לפי משקל הגוף וסוג האימון</div>
      <div class="sec"><h3>לוח אימונים</h3></div>
      ${calendar(logs)}
      <div class="sec"><h3>משקל</h3></div>
      <div class="card"><div class="row"><div class="grow"><b style="font-size:28px;font-weight:900">${cur ? cur.kg : '—'}</b> <span class="mu">ק"ג</span>
          <div class="mu sm">${first && wl.length > 1 ? `${diff > 0 ? '+' : ''}${diff.toFixed(1)} ק"ג מההתחלה` : 'נקודת ההתחלה'}${p.targetWeight ? ` · יעד ${esc(p.targetWeight)}` : ''}${bmi ? ` · BMI ${bmi.toFixed(1)}` : ''}</div></div></div>
        ${weightChart(wl)}
        <div class="row" style="margin-top:8px"><input class="in grow" type="number" inputmode="decimal" step="0.1" placeholder="שקילה של היום (ק״ג)" data-w><button class="btn fire" data-addw style="min-height:50px">שמור</button></div></div>
      <div class="sec"><h3>לפני ועכשיו</h3></div>
      <div class="ba"><figure>${before ? `<img src="${esc(before.data)}" alt="לפני">` : '<div class="empty">עוד אין תמונת "לפני"</div>'}<figcaption>לפני${before ? ' · ' + fmtDate(before.at) : ''}</figcaption></figure>
        <figure>${latest ? `<img src="${esc(latest.data)}" alt="עכשיו">` : '<div class="empty">צלמו תמונת התקדמות כל כמה שבועות</div>'}<figcaption>עכשיו${latest ? ' · ' + fmtDate(latest.at) : ''}</figcaption></figure></div>
      <div class="grid2" style="margin-top:10px"><button class="btn" data-ph="${before ? 'progress' : 'before'}">${I.img} ${before ? 'תמונת התקדמות' : 'תמונת לפני'}</button><button class="btn" data-body ${before || latest ? '' : 'disabled'}>${I.spark} ניתוח AI</button></div>
      ${photos.length ? `<button class="link sm" data-manage style="margin-top:8px;color:var(--mu)">ניהול תמונות (${photos.length})</button>` : ''}
      <div class="note" style="margin-top:10px">${I.lock}<span>התמונות נשמרות באופן פרטי בחשבון שלך. הן נשלחות ל-Claude רק כשלוחצים על "ניתוח AI".</span></div>
      <div data-bodyres></div>
      <div class="sec"><h3>היסטוריית אימונים</h3></div>
      ${logs.length ? `<div class="list">${logs.slice(0, 40).map((l) => `<button class="item" data-log="${esc(l.id)}"><div class="th" style="color:var(--fire2)">${l.prog ? I.flame : l.home ? I.house : I.check}</div><div class="grow"><h4>${esc(l.name)} ${rateEmoji(l.rating)}</h4><div class="meta">${fmtDate(l.at)} · ${fmtDur(l.dur)} · ${l.prog ? `${l.sets.length} תרגילים · ${l.kcal} קל׳` : `${l.sets.length} סטים`}${l.rating ? ` · ${RATE_HE[l.rating]}` : ''}${l.volume ? ` · ${Math.round(l.volume)} ק"ג` : ''}</div></div>${I.chev}</button>`).join('')}</div>`
        : `<div class="card mu sm">עוד לא נשמרו אימונים. האימון הראשון הוא הכי חשוב 💪</div>`}`;
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cal) { calOff = Math.min(0, calOff + Number(b.dataset.cal)); render(); return; }
      if (b.hasAttribute('data-addw')) {
        const v = parseFloat(el.querySelector('[data-w]').value);
        if (!(v >= 30 && v <= 250)) { toast('נא להזין משקל תקין'); return; }
        store.addWeight(Math.round(v * 10) / 10); toast('נשמר ✓'); render();
      } else if (b.dataset.ph) {
        const f = await pickImage(false); if (!f) return;
        try { const im = await prepImage(f); store.addPhoto(b.dataset.ph, im.small); toast('התמונה נשמרה ✓'); render(); } catch (_) { toast('לא הצלחתי לקרוא את התמונה'); }
      } else if (b.hasAttribute('data-body')) bodyAnalysis(el.querySelector('[data-bodyres]'), before, latest);
      else if (b.hasAttribute('data-manage')) managePhotos();
      else if (b.dataset.log) {
        const l = logs.find((x) => x.id === b.dataset.log); if (!l) return;
        const groups = Object.values(l.sets.reduce((a, s) => { (a[s.key] ||= { name: s.name, list: [] }).list.push(s); return a; }, {}));
        sheet(`<h3>${esc(l.name)}</h3><div class="mu sm" style="margin:-6px 0 10px">${new Date(l.at).toLocaleString('he-IL', { dateStyle: 'medium', timeStyle: 'short' })} · ${fmtDur(l.dur)}</div>
          ${groups.map((g) => `<div class="set-row"><b class="grow">${esc(g.name)}</b><span class="mu sm">${g.list.map((s) => (s.kg ? `${s.reps}×${s.kg}` : s.timed ? `${s.reps}שנ׳` : s.reps)).join(' · ')}</span></div>`).join('')}
          <div style="margin-top:12px"><b>דירוג</b><div class="mu xs" style="margin-bottom:8px">אפשר לשנות – משפיע על הקושי של האימון הבא</div>${rateBoxes(l.rating, 'data-srate')}</div>`,
          (el, close) => { for (const r of el.querySelectorAll('[data-srate]')) r.onclick = () => { store.updateLog(l.id, { rating: r.dataset.srate }); close(); toast(RATE_MSG[r.dataset.srate], 3500); render(); }; });
      }
    });
  };
  async function bodyAnalysis(box, before, latest) {
    const ok = await confirmSheet('ניתוח גוף עם AI', `${before && latest ? 'שתי התמונות (לפני ועכשיו)' : 'התמונה'} והפרופיל שלך יישלחו ל-Claude לניתוח כללי ומכבד, כדי לכוון את האימונים. התוצאה היא הערכה בלבד ולא חוות דעת רפואית.`, 'שלח לניתוח');
    if (!ok) return;
    box.innerHTML = `<div class="card" style="margin-top:12px"><div class="loading" style="padding:16px">${I.flame}<span class="mu">מנתח…</span></div></div>`;
    try {
      const blobs = [before, latest].filter(Boolean).map((x) => dataUrlToBlob(x.data));
      const r = await ai.analyzeBody(blobs, S().profile);
      const s = (v) => (typeof v === 'string' ? v : '');
      const a = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 8) : []);
      box.innerHTML = `<div class="card" style="margin-top:12px"><div class="pill" style="margin-bottom:6px">✦ ניתוח AI</div><p style="margin:0 0 10px">${esc(s(r.overview))}</p>
        ${s(r.bodyfat_range) ? `<div class="row sm"><span class="mu grow">טווח אחוז שומן משוער</span><b>${esc(s(r.bodyfat_range))}</b></div>` : ''}
        ${s(r.changes) ? `<div class="sec" style="margin-top:12px"><h3 style="font-size:15px">מה השתנה</h3></div><p class="sm" style="margin:0">${esc(s(r.changes))}</p>` : ''}
        ${a(r.strengths).length ? `<div class="sec" style="margin-top:12px"><h3 style="font-size:15px">נקודות חוזק</h3></div>${list(a(r.strengths), 'ok')}` : ''}
        ${a(r.focus).length ? `<div class="sec" style="margin-top:12px"><h3 style="font-size:15px">על מה להתמקד</h3></div>${list(a(r.focus))}` : ''}
        ${s(r.posture) ? `<div class="sec" style="margin-top:12px"><h3 style="font-size:15px">יציבה</h3></div><p class="sm" style="margin:0">${esc(s(r.posture))}</p>` : ''}
        ${a(r.advice).length ? `<div class="sec" style="margin-top:12px"><h3 style="font-size:15px">המלצות</h3></div>${list(a(r.advice))}` : ''}
        <p class="mu2 xs" style="margin:10px 0 0">${esc(s(r.disclaimer) || 'הערכה כללית בלבד, לא תחליף לייעוץ מקצועי.')}</p></div>`;
    } catch (err) { box.innerHTML = `<div class="note warn" style="margin-top:12px">${I.warn}<span>${esc(ai.errorText(err))}</span></div>`; }
  }
  function managePhotos() {
    const ph = store.photos();
    sheet(`<h3>התמונות שלי</h3><div class="grid3">${ph.map((x) => `<div style="position:relative"><img src="${esc(x.data)}" alt="" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px"><div class="xs mu">${x.kind === 'before' ? 'לפני' : 'התקדמות'} · ${fmtDate(x.at)}</div>
      <button class="iconbtn" data-delph="${esc(x.id)}" style="position:absolute;top:6px;left:6px;width:32px;height:32px" aria-label="מחיקה">${I.trash}</button></div>`).join('')}</div>`,
      (el, close) => el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-delph]'); if (!b) return;
        close();
        if (await confirmSheet('למחוק את התמונה?', 'המחיקה סופית.', 'מחיקה', true)) { store.removePhoto(b.dataset.delph); render(); }
      }));
  }

  // =====================================================================
  // PROFILE & SETTINGS
  // =====================================================================
  views.profile = (el) => {
    const p = Object.assign({}, S().profile), st = S().settings;
    const voices = [['', 'ברירת מחדל'], ['buttery', 'Buttery'], ['airy', 'Airy'], ['glassy', 'Glassy'], ['rounded', 'Rounded']];
    el.innerHTML = `<button class="back" data-back>${I.back} חזרה</button><h1 class="title-xl" style="margin-bottom:12px">פרופיל והגדרות</h1>
      <div class="card stack">
        <div><label class="f">שם</label><input class="in" data-k="name" value="${esc(p.name)}" maxlength="30"></div>
        <div class="grid3"><div><label class="f">גיל</label><input class="in" type="number" data-k="age" value="${esc(p.age)}"></div><div><label class="f">גובה</label><input class="in" type="number" data-k="height" value="${esc(p.height)}"></div><div><label class="f">משקל יעד</label><input class="in" type="number" data-k="targetWeight" value="${esc(p.targetWeight)}"></div></div>
        <div><label class="f">מטרה</label><div class="chips" style="flex-wrap:wrap">${GOALS.map((g) => `<button class="chip ${p.goal === g.id ? 'on' : ''}" data-set="goal" data-v="${g.id}">${g.t}</button>`).join('')}</div></div>
        <div><label class="f">רמה</label><div class="chips">${LEVELS.map((l) => `<button class="chip ${p.level === l.v ? 'on' : ''}" data-set="level" data-v="${l.v}">${l.t}</button>`).join('')}</div></div>
        <div><label class="f">מקום</label><div class="chips">${PLACES.map((x) => `<button class="chip ${p.place === x.id ? 'on' : ''}" data-set="place" data-v="${x.id}">${x.t}</button>`).join('')}</div></div>
        <div><label class="f">אימונים בשבוע</label><div class="chips">${[2, 3, 4, 5, 6].map((d) => `<button class="chip ${p.days === d ? 'on' : ''}" data-set="days" data-v="${d}">${d}</button>`).join('')}</div></div>
        <div><label class="f">משך אימון</label><div class="chips">${[30, 45, 60, 75, 90].map((m) => `<button class="chip ${p.minutes === m ? 'on' : ''}" data-set="minutes" data-v="${m}">${m} דק׳</button>`).join('')}</div></div>
        <div><label class="f">ציוד בבית</label><div class="chips" style="flex-wrap:wrap">${EQUIP.map((x) => `<button class="chip ${(p.equip || []).includes(x.id) ? 'on' : ''}" data-eq="${x.id}">${x.t}</button>`).join('')}</div></div>
        <div><label class="f">פציעות / מגבלות</label><textarea class="in" data-k="injuries" maxlength="300">${esc(p.injuries)}</textarea></div>
        <button class="btn fire block" data-save>שמור פרופיל</button>
      </div>
      <div class="sec"><h3>מאמן קולי</h3></div>
      <div class="card">
        <div class="set-row"><b class="grow">הנחיות קוליות</b><button class="switch ${st.coach ? 'on' : ''}" data-tg="coach"></button></div>
        <div class="set-row"><b class="grow">קולות מוטיבציה ברקע</b><button class="switch ${st.hype ? 'on' : ''}" data-tg="hype"></button></div>
        <div class="set-row"><span class="grow"><b>תדירות מוטיבציה</b></span><div class="chips">${[30, 60, 120].map((s) => `<button class="chip ${st.hypeEvery === s ? 'on' : ''}" data-he="${s}">${s < 60 ? s + ' שנ׳' : s / 60 + ' דק׳'}</button>`).join('')}</div></div>
        ${window.ForgeAndroid ? '<div class="mu2 xs" style="padding-top:10px">המאמן מדבר בקול העברי של הטלפון.</div>' : `<div style="padding-top:12px"><label class="f">קול</label><div class="chips">${voices.map(([v, t]) => `<button class="chip ${st.voice === v ? 'on' : ''}" data-voice="${v}">${t}</button>`).join('')}</div></div>`}
        <button class="btn small" data-test style="margin-top:8px">${I.mic} בדיקת קול</button>
      </div>
      <div class="sec"><h3>פרטיות</h3></div>
      <div class="card sm stack">
        <div class="row" style="align-items:flex-start">${I.lock.replace('<svg', '<svg width="18" height="18" style="flex:none;color:var(--fire2);margin-top:2px"')}<span>${window.claude ? 'הנתונים שלך (פרופיל, אימונים, תמונות) נשמרים במכשיר ובאזור פרטי בחשבון Claude שלך. גם יוצר האפליקציה לא יכול לראות אותם.' : 'הנתונים שלך (פרופיל, אימונים, תמונות) נשמרים רק בדפדפן במכשיר הזה. שום דבר לא נשלח לאף שרת. כדאי להוריד גיבוי מדי פעם.'}</span></div>
        <div class="row" style="align-items:flex-start">${I.spark.replace('<svg', '<svg width="18" height="18" style="flex:none;color:var(--fire2);margin-top:2px"')}<span>${window.claude ? 'מידע נשלח ל-Claude רק כשאתם לוחצים על פעולת AI: סריקת מתקן (התמונה), בניית תוכנית (הפרופיל), ניתוח גוף (התמונות, אחרי אישור) ושאלות למאמן.' : `${ai.offText()} סריקת מתקן, תוכנית AI, ניתוח גוף והמאמן בצ'אט צריכים AI. האימונים עצמם עובדים גם בלי אינטרנט.`}</span></div>
        <div class="mu2 xs">סטטוס סנכרון: ${{ local: 'מקומי בלבד', syncing: 'מסנכרן', synced: 'מסונכרן לחשבון', offline: 'לא מחובר – נשמר במכשיר' }[store.sync]}</div>
      </div>
      <div class="sec"><h3>גיבוי</h3></div>
      <div class="card stack"><p class="mu sm" style="margin:0">שמירת כל הנתונים (פרופיל, תוכנית, אימונים, משקל ותמונות) בקובץ, ושחזור מקובץ – למשל כשעוברים טלפון או בין גרסת Claude לגרסת הקובץ.</p>
        <div class="grid2"><button class="btn" data-export>הורדת גיבוי</button><button class="btn" data-import>שחזור מגיבוי</button></div>
        ${store.localOk() ? '' : `<div class="note warn">${I.warn}<span>במכשיר הזה הנתונים לא נשמרים בין פתיחות. הורידו גיבוי בסוף כל אימון.</span></div>`}</div>
      <button class="btn block ghost" data-reset style="margin-top:16px;color:#ff9b9b">מחיקת כל הנתונים</button>
      <p class="mu2 xs" style="text-align:center;margin-top:16px">FORGE · ההסברים וההמלצות נוצרים בעזרת AI ואינם תחליף לייעוץ רפואי או למאמן מוסמך.</p>`;
    el.addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) p[k] = ['age', 'height', 'targetWeight'].includes(k) ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value; });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-back')) go('home');
      else if (b.dataset.set) { const k = b.dataset.set; p[k] = ['level', 'days', 'minutes'].includes(k) ? Number(b.dataset.v) : b.dataset.v; $$(`[data-set="${k}"]`, el).forEach((x) => x.classList.toggle('on', x === b)); }
      else if (b.dataset.eq) { p.equip = (p.equip || []).slice(); const i = p.equip.indexOf(b.dataset.eq); i >= 0 ? p.equip.splice(i, 1) : p.equip.push(b.dataset.eq); b.classList.toggle('on'); }
      else if (b.hasAttribute('data-save')) {
        const changedPlanInputs = ['goal', 'level', 'place', 'days', 'minutes', 'injuries'].some((k) => JSON.stringify(p[k]) !== JSON.stringify(S().profile[k])) || JSON.stringify(p.equip) !== JSON.stringify(S().profile.equip);
        store.setProfile(p); toast('הפרופיל נשמר ✓');
        if (changedPlanInputs && await confirmSheet('לעדכן גם את התוכנית?', 'שינית פרטים שמשפיעים על התוכנית. לבנות אותה מחדש?', 'בנה מחדש עם AI')) buildPlanAI();
      } else if (b.dataset.tg) { const k = b.dataset.tg; store.setSettings({ [k]: !st[k] }); st[k] = !st[k]; b.classList.toggle('on', st[k]); }
      else if (b.dataset.he) { store.setSettings({ hypeEvery: Number(b.dataset.he) }); st.hypeEvery = Number(b.dataset.he); $$('[data-he]', el).forEach((x) => x.classList.toggle('on', x === b)); }
      else if (b.dataset.voice !== undefined) { store.setSettings({ voice: b.dataset.voice }); st.voice = b.dataset.voice; $$('[data-voice]', el).forEach((x) => x.classList.toggle('on', x === b)); }
      else if (b.hasAttribute('data-test')) coach.say('היי! אני המאמן שלך ב-FORGE. בוא נעבוד!', { force: true });
      else if (b.hasAttribute('data-export')) {
        const json = JSON.stringify(store.exportAll()), name = `forge-backup-${new Date().toISOString().slice(0, 10)}.json`;
        if (window.ForgeAndroid) { toast(window.ForgeAndroid.saveFile(name, json) ? 'הגיבוי נשמר בתיקיית ההורדות ✓' : 'לא הצלחתי לשמור את הגיבוי'); return; }
        const blob = new Blob([json], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast('קובץ הגיבוי ירד ✓');
      } else if (b.hasAttribute('data-import')) {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
        inp.onchange = async () => {
          const file = inp.files && inp.files[0]; if (!file) return;
          try {
            const obj = JSON.parse(await file.text());
            if (!(await confirmSheet('לשחזר מהגיבוי?', 'כל הנתונים הנוכחיים יוחלפו בנתונים מהקובץ.', 'כן, שחזר'))) return;
            store.importAll(obj); toast('הנתונים שוחזרו ✓'); go('home');
          } catch (_) { toast('זה לא קובץ גיבוי של FORGE'); }
        };
        inp.click();
      } else if (b.hasAttribute('data-reset')) {
        if (await confirmSheet('למחוק הכול?', 'הפרופיל, התוכנית, האימונים, השקילות והתמונות יימחקו לצמיתות – מהמכשיר ומהחשבון.', 'מחיקה סופית', true)) {
          await store.resetAll(); wiz.step = 0; wiz.d = null; go('onboard');
        }
      }
    });
  };

  // ---------- boot ----------
  $$('#tabs button').forEach((b) => (b.onclick = () => go(b.dataset.tab)));
  $('#profileBtn').onclick = () => go('profile');
  $('#musicBtn').onclick = musicSheet;
  $('#chatBtn').onclick = () => FORGE.coachChat.open();
  main.addEventListener('click', async (e) => {
    if (e.target.closest('[data-chat]')) FORGE.coachChat.open();
    else if (e.target.closest('[data-install]')) { if (await FORGE.install.run()) toast('מתקין… 🔥'); render(); }
    else if (e.target.closest('[data-install-no]')) { store.setSettings({ installSeen: 'never' }); render(); }
  });
  /** Android back button: close what is on top; returns false when there is nothing left to close (the app then exits). */
  window.forgeBack = () => {
    const bg = document.querySelector('.sheet-bg');
    if (bg) { bg.dispatchEvent(new MouseEvent('click', { bubbles: true })); if (document.querySelector('.sheet-bg')) bg.remove(); return true; }
    if (document.querySelector('.cam')) { const c = document.querySelector('.cam .cam-x'); if (c) c.click(); return true; }
    if (document.getElementById('chat')) { FORGE.coachChat.close(); return true; }
    if (flow) { const c = document.querySelector('#flow [data-fclose]'); if (c) c.click(); return true; }
    if (player) { const c = document.querySelector('#player [data-close], #player [data-quit]'); if (c) c.click(); else closePlayer(); return true; }
    if (view !== 'home' && view !== 'onboard') { go(({ exercise: params.from === 'plan' ? 'plan' : 'workouts', library: 'workouts', challenge: 'workouts', program: 'workouts', machine: 'scan', hometoday: 'home' })[view] || 'home'); return true; }
    if (view === 'onboard' && wiz.step > 0) { const b = document.querySelector('.wiz [data-prev]'); if (b) { b.click(); return true; } }
    return false;
  };
  // For the coach chat (js/coachchat.js)
  FORGE.appApi = {
    esc, toast, confirmSheet, historyText, I,
    go, buildPlanAI,
    /** Redraw the current view, unless a workout is on screen. */
    refresh() { if (!player && !flow && !document.querySelector('.sheet-bg')) render(); },
    showPlan(mode) { if (mode) planMode = mode; go('plan'); },
  };
  store.onChange(syncBadge);
  render();
  syncBadge();
  store.init().then(() => {
    // Data may have arrived from the account after first paint: refresh, but never under an open sheet, a focused field or the player.
    if (view === 'onboard') { if (S().profile) go('home'); return; }
    const typing = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (!player && !typing && !document.querySelector('.sheet-bg') && ['home', 'plan', 'progress', 'scan'].includes(view)) render();
  });
})();
