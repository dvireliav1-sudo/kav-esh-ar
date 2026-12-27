/* FORGE — the AI coach chat. Answers any question, and (where this view allows page tools) changes the weekly plan,
 * saves injuries / limitations and today's energy level. Every change is listed under the answer and can be undone. */
(function () {
  'use strict';
  const store = FORGE.store, ai = FORGE.ai, X = () => FORGE.ex;
  const A = () => FORGE.appApi;
  const S = () => store.state;
  const $ = (s, r = document) => r.querySelector(s);

  const int = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : NaN; };
  const clamp = (v, lo, hi, d) => { const n = int(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const today = () => FORGE.programs.dayKey(Date.now());

  const SUGGEST = [
    'כואבת לי הברך – תתאים לי את האימונים',
    'אני עייף היום',
    'תחליף לי תרגיל ביום 1',
    'תקצר לי את האימונים ל-30 דקות',
    'כמה חלבון אני צריך ביום?',
    'מה לאכול לפני אימון?',
  ];

  // ---------- what Claude knows ----------
  function planText() {
    const pl = S().plan;
    if (!pl) return 'אין עדיין תוכנית שבועית.';
    const homeOnly = pl.days[0] && pl.days[0].place === 'home';
    const fmt = (arr, key) => arr.map((d, i) => `[${key}] יום ${i + 1}: ${d.name}${d.focus ? ` (${d.focus})` : ''}\n` +
      d.ex.map((e, j) => `  ${j + 1}. ${e.name}${e.id ? ` [${e.id}]` : ''} – ${e.sets}×${e.reps}, מנוחה ${e.rest} שנ׳`).join('\n')).join('\n');
    return `"${pl.title}"\n` + fmt(pl.days, homeOnly ? 'home' : 'gym') + (pl.homeDays && pl.homeDays.length ? '\n' + fmt(pl.homeDays, 'home') : '');
  }

  function instructions(tools) {
    const p = S().profile;
    const tf = S().settings.todayFeel;
    const feelNow = tf && tf.date === today() ? { tired: 'עייף', normal: 'רגיל', high: 'מלא אנרגיה' }[tf.feel] : '';
    const ch = S().settings.challenge;
    const d = new Date();
    return `אתה "המאמן של FORGE" – מאמן כושר אישי בתוך אפליקציית האימונים FORGE. אתה מדבר עם המשתמש בצ'אט בתוך האפליקציה.
היום: ${d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })}.

איך לענות:
- עברית בלבד, בגובה העיניים, חם וישיר. קצר ומעשי: בדרך כלל עד 120 מילים. אפשר רשימה קצרה עם "- " והדגשה עם **כוכביות**. בלי כותרות ובלי טבלאות.
- אפשר לענות על כל שאלה: אימונים, טכניקה, תזונה, שינה, התאוששות, מוטיבציה, וגם שאלות כלליות.
- בריאות: אינך רופא ואל תאבחן. בכאב חד, נפיחות, נימול, כאב בחזה, קוצר נשימה, סחרחורת או פציעה שלא משתפרת – אמור לעצור ולפנות לרופא או לפיזיותרפיסט. בכל פציעה התאם את האימון בזהירות.
- אל תסיק מסקנות רגישות על המשתמש ואל תמציא נתונים שאין לך. אם חסר מידע – שאל.
${tools ? `
שינויים באפליקציה – יש לך כלי אחד, apply_changes, שמבצע שינויים אמיתיים:
- כשהמשתמש מבקש לשנות אימון או תרגיל, או מספר על פציעה, כאב או עייפות – בצע את השינוי עם הכלי (כל השינויים בקריאה אחת), ואז ספר בקצרה מה שינית.
- פציעה או כאב: שמור מגבלה (op "limitations", עם הטקסט המלא של כל המגבלות הידועות) והחלף או הסר תרגילים שמעמיסים על האזור – בכל הימים הרלוונטיים, גם ב-gym וגם ב-home אם קיימים.
- עייפות היום: op "feel" עם "tired" (האימון של היום יוקל אוטומטית). עייפות שנמשכת כמה ימים – גם הפחת סטים.
- שינוי גדול (מטרה חדשה, מספר ימים אחר, רמה) – עדכן פרופיל (op "profile") והצע בנייה מחדש של התוכנית (op "suggest_rebuild"). המשתמש יאשר בעצמו.
- day ו-index הם המספרים כפי שהם מופיעים בתוכנית למטה (מ-1), גם אם באותה קריאה הוספת או הסרת תרגילים.
- העדף תרגילים מהספרייה (exercise_id). מתאים לבית – רק תרגילים שמסומנים home או both.
- אתגרי 30 יום ואימוני איבר הם תוכניות קבועות – אי אפשר לשנות אותן; אפשר לשנות רק את התוכנית השבועית.
- אם לא ברור מה לשנות (איזה יום? איזה תרגיל?) – שאל קודם. לעולם אל תגיד ששינית משהו שהכלי לא אישר.` : `
בתצוגה הזו אין לך אפשרות לשנות את התוכנית בעצמך. אם המשתמש מבקש שינוי – הסבר בדיוק מה לשנות, והוא יוכל לבנות תוכנית מחדש במסך "תוכנית".`}

פרופיל המשתמש: ${ai.profileText(p)}${feelNow ? `\nהרגשה שדווחה להיום: ${feelNow}.` : ''}${ch ? `\nהמשתמש עושה עכשיו אתגר 30 יום (${ch.id}).` : ''}

התוכנית השבועית:
${planText()}

אימונים אחרונים (מהחדש לישן):
${A().historyText() || 'אין עדיין.'}

ספריית התרגילים (id = שם, מקום, ציוד):
${ai.library()}`;
  }

  // ---------- changes Claude may make ----------
  const OPS = ['update', 'replace', 'add', 'remove', 'limitations', 'feel', 'profile', 'suggest_rebuild'];
  const TOOL = {
    name: 'apply_changes',
    description: 'Change the user\'s weekly workout plan, saved limitations/injuries, today\'s energy level or profile. Pass every change in one call. Returns which changes were done and which failed (with the reason). Only report changes listed in "done".',
    inputSchema: {
      type: 'object',
      properties: {
        ops: {
          type: 'array',
          description: 'Changes, applied in order.',
          items: {
            type: 'object',
            properties: {
              op: { type: 'string', enum: OPS, description: 'update = change sets/reps/rest/note of an exercise; replace = swap an exercise; add = add an exercise (after index, or at the end); remove = delete an exercise; limitations = save the FULL injuries/limitations text (empty clears); feel = today\'s energy; profile = change training settings; suggest_rebuild = offer the user to rebuild the whole plan with AI.' },
              plan: { type: 'string', enum: ['gym', 'home'], description: 'Which version of the plan (as labelled in the plan text).' },
              day: { type: 'integer', description: 'Day number, from 1.' },
              index: { type: 'integer', description: 'Exercise number in that day, from 1.' },
              exercise_id: { type: 'string', description: 'Library id for replace/add (preferred).' },
              name: { type: 'string', description: 'Hebrew name, only when the exercise is not in the library.' },
              sets: { type: 'integer' }, reps: { type: 'string', description: 'e.g. "8-12" or "30 שנ׳"' }, rest: { type: 'integer', description: 'Seconds.' },
              note: { type: 'string', description: 'Short technique note.' },
              text: { type: 'string', description: 'For limitations.' },
              feel: { type: 'string', enum: ['tired', 'normal', 'high'] },
              minutes: { type: 'integer' }, days: { type: 'integer', description: 'Workouts per week.' },
              goal: { type: 'string', enum: ['muscle', 'lean', 'strength', 'fit', 'athletic'] },
              level: { type: 'integer', description: '1 beginner, 2 intermediate, 3 advanced.' },
            },
            required: ['op'],
          },
        },
      },
      required: ['ops'],
    },
  };

  /** Apply Claude's changes to copies, then save once. Returns what happened, for Claude and for the user. */
  function applyOps(ops, turn) {
    const lib = X().byId;
    const pl0 = S().plan, p0 = S().profile;
    const plan = pl0 ? JSON.parse(JSON.stringify(pl0)) : null;
    const prof = p0 ? Object.assign({}, p0) : null;
    const done = [], failed = [];
    let planCh = false, profCh = false, feel = null;
    if (plan) for (const arr of [plan.days, plan.homeDays || []]) for (const d of arr) d.ex.forEach((e, i) => { e._k = i; });
    const hasHome = !!(plan && plan.homeDays && plan.homeDays.length);
    const homeOnly = !!(plan && plan.days[0] && plan.days[0].place === 'home');
    const daysOf = (k) => (k === 'home' && hasHome ? plan.homeDays : plan.days);
    const where = (k, i) => `יום ${i + 1}${hasHome ? (k === 'home' ? ' (בית)' : ' (מכון)') : ''}`;
    const makeEx = (o, old) => {
      const id = str(o.exercise_id, 40), L = id && lib[id];
      const name = L ? L.he : str(o.name, 80);
      if (!name) throw new Error(`exercise_id "${id}" is not in the library and no name was given`);
      return {
        id: L ? id : null, name, name_en: L ? L.en : '',
        sets: clamp(o.sets, 1, 8, old ? old.sets : 3),
        reps: str(String(o.reps == null ? '' : o.reps), 20) || (L && L.reps) || (old && old.reps) || '10-12',
        rest: clamp(o.rest, 15, 300, old ? old.rest : 60),
        weight_hint: L && (L.equip === 'body') ? 'משקל גוף' : (old && old.weight_hint) || '',
        note: str(o.note) || (L && L.tips && L.tips[0]) || '',
      };
    };
    for (const o of (Array.isArray(ops) ? ops : []).slice(0, 40)) {
      try {
        const op = String((o && o.op) || '');
        if (['update', 'replace', 'add', 'remove'].includes(op)) {
          if (!plan) throw new Error('there is no weekly plan yet');
          const k = o.plan === 'home' || (homeOnly && !hasHome) ? 'home' : 'gym';
          const days = daysOf(k), di = int(o.day) - 1, d = days[di];
          if (!d) throw new Error(`day ${o.day} does not exist (the plan has ${days.length} days)`);
          const find = () => { const j = d.ex.findIndex((e) => e._k === int(o.index) - 1); if (j < 0) throw new Error(`exercise ${o.index} does not exist in day ${di + 1}`); return j; };
          const w = where(k, di);
          if (op === 'remove') {
            const j = find();
            if (d.ex.length <= 1) throw new Error('a day must keep at least one exercise');
            const [x] = d.ex.splice(j, 1);
            done.push(`${w}: הוסר "${x.name}"`);
          } else if (op === 'update') {
            const e = d.ex[find()], parts = [];
            if (o.sets != null) { const v = clamp(o.sets, 1, 8, e.sets); if (v !== e.sets) parts.push(`${v} סטים במקום ${e.sets}`); e.sets = v; }
            if (o.reps != null && str(String(o.reps), 20)) { const v = str(String(o.reps), 20); if (v !== e.reps) parts.push(`${v} חזרות במקום ${e.reps}`); e.reps = v; }
            if (o.rest != null) { const v = clamp(o.rest, 15, 300, e.rest); if (v !== e.rest) parts.push(`מנוחה ${v} שנ׳ במקום ${e.rest}`); e.rest = v; }
            if (str(o.note)) { e.note = str(o.note); parts.push('דגש חדש'); }
            done.push(`${w}: "${e.name}" – ${parts.join(', ') || 'בלי שינוי'}`);
          } else if (op === 'replace') {
            const j = find(), old = d.ex[j], ne = makeEx(o, old);
            ne._k = old._k; d.ex[j] = ne;
            done.push(`${w}: "${old.name}" הוחלף ב"${ne.name}"`);
          } else {
            if (d.ex.length >= 12) throw new Error('a day can have at most 12 exercises');
            const pos = o.index != null ? find() + 1 : d.ex.length;
            const ne = makeEx(o, null);
            d.ex.splice(pos, 0, ne);
            done.push(`${w}: נוסף "${ne.name}" – ${ne.sets} סטים, ${ne.reps} חזרות`);
          }
          planCh = true;
        } else if (op === 'limitations') {
          if (!prof) throw new Error('there is no profile');
          prof.injuries = str(o.text, 300); profCh = true;
          done.push(prof.injuries ? `נשמרו מגבלות: ${prof.injuries}` : 'המגבלות נמחקו');
        } else if (op === 'feel') {
          if (!['tired', 'normal', 'high'].includes(o.feel)) throw new Error('feel must be tired, normal or high');
          feel = o.feel;
          done.push({ tired: 'האימון של היום יוקל (עייפות)', normal: 'האימון של היום ברמה רגילה', high: 'האימון של היום יהיה מאתגר יותר' }[feel]);
        } else if (op === 'profile') {
          if (!prof) throw new Error('there is no profile');
          const parts = [];
          if (o.minutes != null) { prof.minutes = clamp(o.minutes, 15, 120, prof.minutes); parts.push(`${prof.minutes} דק׳ לאימון`); }
          if (o.days != null) { prof.days = clamp(o.days, 1, 7, prof.days); parts.push(`${prof.days} אימונים בשבוע`); }
          if (o.level != null) { prof.level = clamp(o.level, 1, 3, prof.level); parts.push(`רמה ${['', 'מתחיל', 'בינוני', 'מתקדם'][prof.level]}`); }
          if (o.goal && ['muscle', 'lean', 'strength', 'fit', 'athletic'].includes(o.goal)) { prof.goal = o.goal; parts.push('מטרה חדשה'); }
          if (!parts.length) throw new Error('no profile field given');
          profCh = true; done.push(`הפרופיל עודכן: ${parts.join(', ')}`);
        } else if (op === 'suggest_rebuild') {
          turn.rebuild = true;
        } else throw new Error(`unknown op "${op}"`);
      } catch (e) { failed.push(String((e && e.message) || e)); }
    }
    if (plan) for (const arr of [plan.days, plan.homeDays || []]) for (const d of arr) for (const e of d.ex) delete e._k;
    if ((planCh || profCh || feel) && !turn.undo) turn.undo = { plan: pl0, profile: p0, todayFeel: S().settings.todayFeel || null };
    if (planCh) store.setPlan(Object.assign(plan, { editedAt: Date.now() }));
    if (profCh) store.setProfile(prof);
    if (feel) store.setSettings({ todayFeel: { feel, date: today() } });
    turn.changes = (turn.changes || []).concat(done);
    return { done, failed };
  }

  // ---------- UI ----------
  let el = null, caps, ctl = null, busy = false;
  const undos = new Map(); // message time → snapshot (this session only)
  const msgs = () => (S().chat && S().chat.list) || [];

  function fmt(text) {
    // Claude's text is never markup: escape, then only **bold** and "- " list lines
    return String(text).split('\n').map((line) => {
      const li = /^\s*(?:[-*•]|\d+[.)])\s+/.test(line);
      const h = A().esc(li ? line.replace(/^\s*(?:[-*•])\s+/, '') : line).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
      return !line.trim() ? '<div class="gap"></div>' : `<div${li && /^\s*[-*•]/.test(line) ? ' class="li"' : ''}>${h}</div>`;
    }).join('');
  }

  function bubble(m) {
    const I = A().I;
    if (m.role === 'user') return `<div class="cm me"><div class="bb">${fmt(m.text)}</div></div>`;
    const ch = m.changes && m.changes.length ? `<div class="cchg${m.undone ? ' undone' : ''}"><b>${m.undone ? 'השינויים בוטלו' : I.check + ' עדכנתי'}</b><ul>${m.changes.map((c) => `<li>${A().esc(c)}</li>`).join('')}</ul>
      ${m.undone ? '' : `<div class="row"><button class="btn small" data-seeplan>לתוכנית</button>${undos.has(m.at) ? `<button class="btn small ghost" data-undo="${m.at}">בטל שינויים</button>` : ''}</div>`}</div>` : '';
    const rb = m.rebuild ? `<button class="btn fire small" data-rebuild style="margin-top:8px">${I.spark} בנה תוכנית חדשה עם AI</button>` : '';
    return `<div class="cm ai${m.err ? ' err' : ''}"><span class="cav">${I.chat}</span><div class="grow"><div class="bb">${fmt(m.text)}</div>${ch}${rb}</div></div>`;
  }

  function draw() {
    if (!el) return;
    const p = S().profile || {}, I = A().I, list = msgs();
    const log = el.querySelector('.clog');
    const off = caps === null;
    log.innerHTML = `<div class="cm ai"><span class="cav">${I.chat}</span><div class="grow"><div class="bb">היי${p.name ? ' ' + A().esc(p.name) : ''}! אני המאמן שלך 💪
אפשר לשאול אותי כל שאלה – על אימונים, תזונה או כל דבר אחר.${caps && caps.tools ? '\nאפשר גם לבקש שאשנה לך אימונים, או לספר לי על כאב, פציעה או עייפות – ואני אתאים את התוכנית בעצמי.' : ''}</div></div></div>` +
      (off ? `<div class="note warn">${I.warn}<span>${A().esc(ai.offText())} הצ'אט עם המאמן צריך AI – כל שאר האפליקציה עובדת כרגיל.</span></div>` : '') +
      (caps && !caps.tools ? `<div class="note">${I.spark}<span>בתצוגה הזו המאמן יכול לענות ולייעץ, אבל לא לשנות את התוכנית בעצמו.</span></div>` : '') +
      list.map(bubble).join('');
    el.querySelector('.csug').innerHTML = !list.length && !off ? SUGGEST.map((t) => `<button class="chip" data-sug>${A().esc(t)}</button>`).join('') : '';
    const ta = el.querySelector('textarea'), send = el.querySelector('[data-send]');
    ta.disabled = off || caps === undefined;
    ta.placeholder = caps === undefined ? 'מתחבר…' : off ? 'ה-AI לא מחובר כאן' : 'כתוב למאמן…';
    send.disabled = off || caps === undefined;
    send.innerHTML = busy ? '<i class="stopsq"></i>' : I.send;
    send.setAttribute('aria-label', busy ? 'עצור' : 'שלח');
    el.querySelector('[data-clear]').hidden = !list.length || busy;
    el.querySelector('.cpriv').hidden = off;
    scrollEnd();
  }
  const scrollEnd = () => { const log = el && el.querySelector('.clog'); if (log) log.scrollTop = log.scrollHeight; };

  async function open() {
    if (el) return;
    const I = A().I;
    if (!I.send) I.send = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4L3 11l7 2 2 7z"/><path d="M20 4l-10 9"/></svg>';
    el = document.createElement('div'); el.className = 'chat'; el.id = 'chat';
    el.innerHTML = `<div class="ctop"><button class="iconbtn" data-close aria-label="סגור">${I.x}</button>
      <span class="cav big">${I.chat}</span><div class="grow"><b>המאמן · AI</b><div class="mu2 xs">שאלות, שינויים באימונים, כאבים ועייפות</div></div>
      <button class="btn small ghost" data-clear>נקה שיחה</button></div>
      <div class="clog"></div>
      <div class="cfoot"><div class="csug"></div>
      <form class="cin"><textarea rows="1" maxlength="1500" aria-label="הודעה למאמן"></textarea><button class="btn fire" data-send type="submit"></button></form>
      <div class="mu2 xs cpriv">כששולחים הודעה, היא נשלחת ל-Claude יחד עם הפרופיל, התוכנית והאימונים האחרונים שלך (בלי תמונות), כדי שהמאמן יכיר אותך. השיחה נשמרת רק אצלך.</div></div>`;
    document.body.append(el);
    document.body.style.overflow = 'hidden';
    const ta = el.querySelector('textarea');
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); submit(); } });
    el.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    el.addEventListener('click', onClick);
    caps = undefined; draw();
    caps = await ai.chatCaps();
    draw();
    if (caps) ta.focus();
  }

  function close() {
    if (!el) return;
    if (ctl) ctl.abort();
    el.remove(); el = null;
    document.body.style.overflow = '';
    A().refresh();
  }

  async function onClick(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-close')) close();
    else if (b.hasAttribute('data-sug')) { el.querySelector('textarea').value = b.textContent; submit(); }
    else if (b.hasAttribute('data-seeplan')) { close(); A().showPlan(); }
    else if (b.hasAttribute('data-clear')) {
      if (await A().confirmSheet('לנקות את השיחה?', 'ההודעות יימחקו. השינויים שהמאמן עשה בתוכנית נשארים.', 'כן, נקה')) { undos.clear(); store.setChat([]); draw(); }
    } else if (b.dataset.undo) {
      const at = Number(b.dataset.undo), snap = undos.get(at); if (!snap) return;
      if (snap.plan) store.setPlan(snap.plan);
      if (snap.profile) store.setProfile(snap.profile);
      store.setSettings({ todayFeel: snap.todayFeel });
      undos.delete(at);
      const list = msgs().map((m) => (m.at === at && m.role === 'assistant' ? Object.assign({}, m, { undone: true }) : m));
      list.push({ role: 'assistant', text: 'ביטלתי את השינויים – התוכנית חזרה למה שהייתה.', at: Date.now(), local: true });
      store.setChat(list); draw(); A().toast('השינויים בוטלו');
    } else if (b.hasAttribute('data-rebuild')) {
      if (await A().confirmSheet('לבנות תוכנית חדשה?', 'התוכנית הנוכחית תוחלף בתוכנית חדשה לפי הפרופיל והמגבלות שלך. ההיסטוריה נשמרת.', 'כן, בנה')) { close(); A().buildPlanAI(); }
    }
  }

  async function submit() {
    if (busy) { if (ctl) ctl.abort(); return; }
    if (!caps) return;
    const ta = el.querySelector('textarea');
    const text = ta.value.trim(); if (!text) return;
    ta.value = ''; ta.style.height = 'auto';
    const list = msgs().concat([{ role: 'user', text, at: Date.now() }]);
    store.setChat(list);
    busy = true; draw();

    // the answer bubble, live
    const log = el.querySelector('.clog');
    const live = document.createElement('div'); live.className = 'cm ai';
    live.innerHTML = `<span class="cav">${A().I.chat}</span><div class="grow"><div class="bb"><span class="dots"><i></i><i></i><i></i></span> <span class="mu sm" data-st>חושב…</span></div></div>`;
    log.append(live); scrollEnd();
    const bb = live.querySelector('.bb');
    const status = (t) => { const s = live.querySelector('[data-st]'); if (s) s.textContent = t; };

    // what Claude reads: standing instructions + the recent conversation (sent turns only), ending on the new message
    const hist = list.filter((m) => !m.err && !m.local).slice(-16).map((m) => ({ role: m.role, content: m.text }));
    const turns = [{ role: 'user', content: instructions(caps.tools) }].concat(hist);
    const turn = { role: 'assistant', text: '', at: Date.now() };
    const myCtl = ctl = new AbortController();
    const tools = caps.tools ? [Object.assign({}, TOOL, {
      execute: (input, cx) => {
        if (myCtl.signal.aborted || (cx && cx.signal && cx.signal.aborted)) throw new Error('stopped by the user');
        status('מעדכן את התוכנית…');
        return applyOps(input && input.ops, turn);
      },
    })] : null;
    let shown = '';
    try {
      const r = await ai.chat(turns, { tools, signal: myCtl.signal, onText: ({ text: t }) => { shown = t; bb.innerHTML = fmt(t); scrollEnd(); } });
      turn.text = r.text + (r.truncated ? '\n…(התשובה נקטעה)' : '');
    } catch (err) {
      const code = err && err.code;
      const kept = (code !== 'refused' && err && err.text) || (code === 'cancelled' ? shown : '');
      if (code === 'cancelled') turn.text = (kept ? kept + '\n' : '') + '(נעצר)';
      else { turn.text = (kept ? kept + '\n\n' : '') + ai.errorText(err); turn.err = !kept; }
      if (code === 'not_granted' || code === 'sampling_disabled') caps = null;
    }
    if (!turn.text.trim()) { turn.text = 'לא התקבלה תשובה. נסה שוב.'; turn.err = true; }
    if (turn.undo) { undos.set(turn.at, turn.undo); delete turn.undo; }
    if (ctl === myCtl) ctl = null;
    busy = false;
    store.setChat(msgs().concat([turn]));
    if (turn.changes && turn.changes.length) A().toast('התוכנית עודכנה ✓');
    if (el) draw();
  }

  window.FORGE.coachChat = { open, close, applyOps, instructions };
})();
