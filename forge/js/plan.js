/* FORGE — rule-based plan generator (works without AI), progression from history, and normalizer for AI plans.
 * A plan has gym days (plan.days) and a home version of each day (plan.homeDays). For home-only trainees, days are home days. */
(function () {
  'use strict';
  const X = () => FORGE.ex;

  const SCHEMES = {
    muscle:   { sets: 3, reps: '8-12', rest: 75, cSets: 4, cReps: '6-10', cRest: 120 },
    lean:     { sets: 3, reps: '12-15', rest: 45, cSets: 3, cReps: '10-12', cRest: 60 },
    strength: { sets: 3, reps: '8-10', rest: 90, cSets: 4, cReps: '5', cRest: 150 },
    fit:      { sets: 3, reps: '10-12', rest: 60, cSets: 3, cReps: '10', cRest: 75 },
    athletic: { sets: 3, reps: '8-12', rest: 60, cSets: 4, cReps: '6-8', cRest: 120 },
  };
  const COMPOUND = new Set(['bench_press', 'squat', 'deadlift', 'pull_up', 'leg_press', 'chest_press', 'lat_pulldown', 'shoulder_press', 'push_up', 'incline_db_press', 'romanian_deadlift', 'dips', 'bulgarian_split', 'goblet_squat', 'inverted_row', 'pike_pushup']);
  const TIME_BASED = new Set();
  const timed = (e) => !!(e && (e.timed || TIME_BASED.has(e.id)));

  // Preferred exercises per slot, best first. The first available one not used yet that day is taken.
  const SLOTS = {
    gym: {
      chest: ['bench_press', 'chest_press', 'push_up'], chest2: ['incline_db_press', 'chest_press', 'push_up'], chest3: ['pec_deck', 'db_fly'],
      back: ['lat_pulldown', 'pull_up'], back2: ['seated_row', 'db_row'], back3: ['db_row', 'seated_row', 'pull_up'],
      shoulders: ['shoulder_press'], shoulders2: ['lateral_raise'], rear: ['face_pull', 'rear_delt_fly'],
      legs: ['squat', 'leg_press'], legs2: ['leg_press', 'bulgarian_split', 'lunge'], legs3: ['goblet_squat', 'lunge', 'bulgarian_split'],
      quads: ['leg_extension'], hams: ['leg_curl', 'romanian_deadlift'], hinge: ['deadlift', 'romanian_deadlift'], glutes: ['hip_abduction', 'glute_bridge'],
      calves: ['calf_raise'], biceps: ['biceps_curl'], biceps2: ['hammer_curl'], triceps: ['triceps_pushdown', 'dips'], triceps2: ['overhead_triceps', 'dips'],
      core: ['cable_crunch', 'plank'], core2: ['hanging_knee_raise', 'leg_raise'], core3: ['plank', 'crunch', 'dead_bug'], cardio: ['rower', 'treadmill', 'bike'],
    },
    home: {
      chest: ['push_up'], chest2: ['diamond_pushup', 'push_up'], chest3: ['db_fly', 'diamond_pushup'],
      back: ['pull_up', 'inverted_row', 'db_row'], back2: ['db_row', 'inverted_row', 'superman'], back3: ['superman', 'inverted_row'],
      shoulders: ['pike_pushup', 'shoulder_press'], shoulders2: ['lateral_raise', 'pike_pushup'], rear: ['rear_delt_fly', 'superman'],
      legs: ['bw_squat', 'goblet_squat'], legs2: ['lunge', 'bulgarian_split'], legs3: ['jump_squat', 'wall_sit', 'bulgarian_split'],
      quads: ['wall_sit', 'bw_squat'], hams: ['glute_bridge', 'donkey_kick'], hinge: ['glute_bridge', 'donkey_kick'], glutes: ['donkey_kick', 'glute_bridge'],
      calves: ['calf_raise'], biceps: ['biceps_curl', 'hammer_curl'], biceps2: ['hammer_curl'], triceps: ['bench_dips', 'diamond_pushup'], triceps2: ['overhead_triceps', 'bench_dips'],
      core: ['plank', 'dead_bug'], core2: ['bicycle_crunch', 'leg_raise', 'crunch'], core3: ['mountain_climber', 'dead_bug', 'hanging_knee_raise'], cardio: ['jumping_jacks', 'high_knees', 'mountain_climber'],
    },
  };
  const SPLITS = {
    full: [
      { name: 'אימון A – גוף מלא', focus: 'דגש על רגליים וחזה', slots: ['legs', 'chest', 'back', 'shoulders', 'hams', 'chest3', 'biceps', 'triceps', 'calves', 'core'] },
      { name: 'אימון B – גוף מלא', focus: 'דגש על גב וישבן', slots: ['hinge', 'back2', 'chest2', 'legs2', 'shoulders2', 'rear', 'triceps2', 'biceps2', 'core2', 'cardio'] },
      { name: 'אימון C – גוף מלא', focus: 'נפח וסיבולת', slots: ['legs3', 'chest', 'back', 'glutes', 'shoulders', 'chest3', 'rear', 'calves', 'core3', 'cardio'] },
    ],
    ul: [
      { name: 'עליון A – חזה וגב', focus: 'פלג גוף עליון, כוח', slots: ['chest', 'back', 'shoulders', 'back2', 'chest3', 'shoulders2', 'triceps', 'biceps', 'rear', 'core'] },
      { name: 'תחתון A – רגליים', focus: 'ארבע-ראשי וישבן', slots: ['legs', 'hams', 'quads', 'legs2', 'glutes', 'calves', 'core2', 'cardio', 'core3'] },
      { name: 'עליון B – כתפיים וידיים', focus: 'פלג גוף עליון, נפח', slots: ['shoulders', 'chest2', 'back2', 'back', 'rear', 'shoulders2', 'chest3', 'biceps2', 'triceps2', 'core3'] },
      { name: 'תחתון B – ישבן וליבה', focus: 'ירך אחורית וליבה', slots: ['hinge', 'legs2', 'legs3', 'hams', 'glutes', 'calves', 'core', 'cardio', 'core2'] },
    ],
    ppl: [
      { name: 'דחיפה – חזה, כתפיים, יד אחורית', focus: 'Push', slots: ['chest', 'shoulders', 'chest2', 'chest3', 'shoulders2', 'triceps', 'triceps2', 'core', 'cardio'] },
      { name: 'משיכה – גב ויד קדמית', focus: 'Pull', slots: ['back', 'back2', 'hinge', 'rear', 'back3', 'biceps', 'biceps2', 'core2', 'cardio'] },
      { name: 'רגליים', focus: 'Legs', slots: ['legs', 'legs2', 'quads', 'hams', 'glutes', 'calves', 'legs3', 'core3', 'cardio'] },
    ],
  };
  const maxFor = (min) => (min <= 30 ? 5 : min <= 45 ? 6 : min <= 60 ? 8 : min <= 75 ? 9 : 10);

  function available(ex, place, equip) {
    if (place === 'gym') return ex.place === 'gym' || ex.place === 'both';
    if (!(ex.place === 'home' || ex.place === 'both')) return false;
    if (ex.homeBody) return true;
    if (ex.equip === 'dumbbell') return equip.includes('db');
    if (ex.equip === 'bar') return equip.includes('bar');
    if (ex.equip === 'barbell' || ex.equip === 'machine' || ex.equip === 'cable') return false;
    return true;
  }

  function item(e, sch, lvl, place, minutes) {
    const c = COMPOUND.has(e.id);
    let sets = c ? sch.cSets : sch.sets;
    if (lvl === 1 && (minutes || 60) <= 45) sets = Math.max(2, sets - 1); // short sessions for beginners: fewer sets, same exercises
    if (lvl === 3 && !c) sets += 1;
    const body = e.equip === 'body' || (place === 'home' && e.homeBody);
    let reps = timed(e) ? e.reps : c ? sch.cReps : sch.reps;
    if (body && !timed(e) && place === 'home') reps = lvl === 1 ? '8-12' : lvl === 2 ? '12-15' : '15-20'; // bodyweight: more reps
    return { id: e.id, name: e.he, name_en: e.en, sets: e.cat === 'cardio' && e.equip === 'cardio' ? 1 : sets, reps, rest: c ? sch.cRest : sch.rest,
      weight_hint: body ? 'משקל גוף' : lvl === 1 ? 'משקל שמאפשר את כל החזרות בטכניקה מושלמת, עם 2-3 חזרות "ברזרבה"' : 'משקל שהחזרה האחרונה בו קשה אך נקייה',
      note: e.tips[0] };
  }

  const setMin = (it) => it.sets * (0.8 + (it.rest || 60) / 60);        // ~45 s per set + rest
  function buildDay(d, place, p) {
    const sch = SCHEMES[p.goal] || SCHEMES.fit;
    const used = new Set(), ex = [];
    const budget = p.minutes || 60, equip = p.equip || [];
    let mins = 8;                                                         // warm-up
    const tryAdd = (slot) => {
      for (const id of SLOTS[place][slot] || []) {
        const e = X().byId[id];
        if (!e || used.has(id) || !available(e, place, equip)) continue;
        const it = item(e, sch, p.level || 1, place, budget);
        if (ex.length >= 5 && mins + setMin(it) > budget + 4) return false; // would overrun the session
        used.add(id); ex.push(it); mins += setMin(it); return true;
      }
      return null;
    };
    for (const s of d.slots) { if (ex.length >= 11 || tryAdd(s) === false) break; }
    // Fill remaining time with core / conditioning so the session matches the time chosen.
    for (const s of ['core3', 'core2', 'calves', 'glutes', 'cardio', 'legs3', 'back3', 'rear', 'shoulders2']) {
      if (ex.length >= 11 || mins >= budget - 4) break;
      tryAdd(s);
    }
    return { name: place === 'home' ? d.name.replace(/^אימון /, 'אימון בית ') : d.name, focus: d.focus, place, ex };
  }

  function generate(p) {
    const days = Math.max(2, Math.min(6, p.days || 3));
    const split = days <= 3 ? SPLITS.full.slice(0, days) : days === 4 ? SPLITS.ul : SPLITS.ppl.concat(SPLITS.ppl).slice(0, days);
    const homeOnly = p.place === 'home';
    const gymDays = homeOnly ? null : split.map((d) => buildDay(d, 'gym', p));
    const homeDays = split.map((d) => buildDay(d, 'home', p));
    const sch = SCHEMES[p.goal] || SCHEMES.fit;
    const goalTxt = { muscle: 'בניית שריר', lean: 'חיטוב', strength: 'כוח', fit: 'כושר כללי', athletic: 'גוף אתלטי' }[p.goal] || 'כושר';
    return {
      title: `תוכנית ${goalTxt} – ${days} ימים`,
      summary: `תוכנית שנבנתה אוטומטית לפי הפרופיל שלך: חלוקת ${days <= 3 ? 'גוף מלא' : days === 4 ? 'עליון/תחתון' : 'דחיפה/משיכה/רגליים'}, ${sch.cReps} חזרות בתרגילים המרכזיים ו-${sch.reps} בתרגילי העזר.${homeOnly ? '' : ' לכל יום יש גם גרסה ביתית – לימים שלא מגיעים למכון.'}`,
      days: gymDays || homeDays,
      homeDays: homeOnly ? null : homeDays,
      warmup: '5 דקות הליכה מהירה, אופניים או קפיצות פיסוק, סיבובי כתפיים וירכיים, וסט חימום קל לפני התרגיל הראשון.',
      cooldown: '3-5 דקות מתיחות קלות לשרירים שעבדו, נשימות איטיות.',
      progression: 'כשאתה מצליח לבצע את הגבול העליון של טווח החזרות בכל הסטים – הוסף 2.5-5% משקל בשבוע הבא. בתרגילי משקל גוף – הוסף 1-2 חזרות לכל סט.',
      nutrition_tip: p.goal === 'lean' ? 'גירעון קלורי מתון וחלבון גבוה (כ-1.6-2 גרם לק"ג) ישמרו על השריר בזמן החיטוב.' : 'חלבון בכל ארוחה (כ-1.6-2 גרם לק"ג גוף ביום) תומך בבניית שריר.',
      source: 'auto', createdAt: Date.now(),
    };
  }

  // ---------- progression from history ----------
  function lastSession(logs, key) {
    for (const l of logs) { const s = l.sets.filter((x) => x.key === key); if (s.length) return { at: l.at, sets: s }; }
    return null;
  }
  const topOf = (reps) => { const m = String(reps).match(/(\d+)\s*-\s*(\d+)/); return m ? +m[2] : parseInt(reps, 10) || 0; };
  /** Return a copy of the day with each exercise annotated from the last time it was done (prev, target, progress note). */
  function progress(day, logs) {
    return Object.assign({}, day, {
      ex: day.ex.map((e) => {
        const last = lastSession(logs, e.id || e.name);
        if (!last || timed(X().byId[e.id])) return Object.assign({}, e);
        const best = last.sets.reduce((a, s) => (s.reps * (s.kg || 1) > a.reps * (a.kg || 1) ? s : a), last.sets[0]);
        const top = topOf(e.reps);
        const allTop = top && last.sets.length >= Math.min(e.sets, 2) && last.sets.every((s) => s.reps >= top);
        const o = Object.assign({}, e, { prev: { reps: best.reps, kg: best.kg || 0 } });
        if (best.kg > 0) {
          if (allTop) { o.targetKg = Math.round((best.kg + (best.kg >= 40 ? 5 : 2.5)) * 2) / 2; o.progress = `עמדת בכל החזרות! היום: ${o.targetKg} ק"ג`; }
          else { o.targetKg = best.kg; o.progress = `בפעם הקודמת ${best.reps}×${best.kg} ק"ג – נסה חזרה אחת יותר`; }
        } else {
          o.targetReps = best.reps + (allTop ? 2 : 1);
          o.progress = `בפעם הקודמת ${best.reps} חזרות – היעד היום ${o.targetReps}`;
        }
        return o;
      }),
    });
  }


  // ---------------------------------------------------------------------------
  // Difficulty from the user's ratings. Each finished workout can be rated easy / ok / hard; the next session of the
  // same plan day starts from the level that workout was done at, moved one step by its rating (ok keeps it).
  // A "how do you feel today" check-in shifts only today's session.
  // ---------------------------------------------------------------------------
  const RATE = { easy: 1, ok: 0, hard: -1 };
  const FEEL = { high: 1, normal: 0, tired: -1 };
  const clampL = (n) => Math.max(-2, Math.min(2, n));
  function levelFor(logs, sel = {}) {
    const rated = (logs || []).filter((l) => l && RATE[l.rating] !== undefined);
    const same = sel.dayIdx != null ? rated.find((l) => l.dayIdx === sel.dayIdx && l.planAt === sel.planAt && !!l.home === !!sel.home) : null;
    const ref = same || rated[0];
    if (!ref) return { level: 0, from: null };
    return { level: clampL((ref.level || 0) + RATE[ref.rating]), from: ref };
  }
  /** The last few ratings all point the same way: suggest rebuilding the whole plan. */
  function ratingTrend(logs) {
    const r = (logs || []).filter((l) => l && RATE[l.rating] !== undefined).slice(0, 3).map((l) => l.rating);
    if (r.length === 3 && r.every((x) => x === 'easy')) return 'easy';
    if (r.length === 3 && r.every((x) => x === 'hard')) return 'hard';
    return null;
  }
  const NOTE = {
    2: 'דירגת את האימונים האחרונים כקלים – הוספתי סטים, קיצרתי מנוחות והעליתי יעדים.',
    1: 'האימון הקודם היה קל לך – הוספתי סט לתרגילים המרכזיים וקיצרתי מעט את המנוחות.',
    '-1': 'האימון הקודם היה קשה לך – פחות סטים בתרגילי העזר ויותר מנוחה.',
    '-2': 'האימונים האחרונים היו קשים – הורדתי נפח ויעדים כדי שתתאושש ותמשיך להתקדם בבטחה.',
  };
  const FEEL_NOTE = { high: 'מלא אנרגיה היום – קצת יותר עבודה.', tired: 'עייף היום – גרסה קלה יותר.' };
  /** Apply a difficulty level (and today's feeling) to a day that already went through progress(). */
  function tuneDay(day, level = 0, feel = 'normal') {
    const eff = clampL(level + (FEEL[feel] || 0));
    const n = day.ex.length;
    const restF = { 2: 0.85, 1: 0.92, 0: 1, '-1': 1.12, '-2': 1.25 }[eff];
    let ex = day.ex.map((e, i) => {
      const o = Object.assign({}, e);
      const lib = X().byId[e.id];
      const isT = timed(lib) || /שנ|דק/.test(String(e.reps));
      if (eff >= 1 && (eff >= 2 || i < Math.ceil(n / 2))) o.sets = Math.min(6, e.sets + 1);
      if (eff <= -1 && (eff <= -2 || i >= Math.floor(n / 2))) o.sets = Math.max(2, e.sets - 1);
      o.rest = Math.max(15, Math.min(300, Math.round(((e.rest || 60) * restF) / 5) * 5));
      if (isT) {
        if (eff !== 0 && /שנ/.test(e.reps)) o.reps = String(e.reps).replace(/\d+/g, (n) => String(Math.max(15, Number(n) + eff * 10)));
      } else if (e.prev) {
        if (e.targetKg != null && e.prev.kg > 0) {
          const step = e.prev.kg >= 40 ? 5 : 2.5;
          if (eff >= 2 && e.targetKg <= e.prev.kg) { o.targetKg = e.prev.kg + step; o.progress = `האימון היה קל – היום ${o.targetKg} ק"ג`; }
          else if (eff === -1 && e.targetKg > e.prev.kg) { o.targetKg = e.prev.kg; o.progress = `נשארים על ${o.targetKg} ק"ג ומחזקים את הטכניקה`; }
          else if (eff <= -2) { o.targetKg = Math.max(0, Math.round(e.prev.kg * 0.9 / 2.5) * 2.5); o.progress = `הורדנו קצת: ${o.targetKg} ק"ג, טכניקה מושלמת`; }
        } else if (e.targetReps != null) {
          if (eff >= 2) { o.targetReps = e.targetReps + 1; o.progress = `האימון היה קל – היעד היום ${o.targetReps} חזרות`; }
          else if (eff <= -1) { o.targetReps = Math.max(1, e.prev.reps - (eff <= -2 ? 1 : 0)); o.progress = `היעד היום ${o.targetReps} חזרות – בלי לשבור את הטכניקה`; }
        }
      }
      return o;
    });
    if (eff <= -2 && n > 5) ex = ex.slice(0, n - 1);
    const note = [NOTE[level] || '', FEEL_NOTE[feel] || ''].filter(Boolean).join(' ');
    return Object.assign({}, day, { ex, tune: { level, feel, eff, note } });
  }

  /** Today's home workout: the home version of the next planned day, with progression applied. */
  function homeToday(profile, plan, dayIdx, logs) {
    let base = null;
    if (plan) base = (plan.homeDays && plan.homeDays[dayIdx]) || (profile.place === 'home' ? plan.days[dayIdx] : null);
    if (!base && plan && plan.days[dayIdx]) {
      // Plan without home versions (older or AI plan): rebuild the day's focus at home from the slots of a matching split.
      base = generate(Object.assign({}, profile, { place: 'both' })).homeDays[dayIdx % (profile.days || 3)];
    }
    if (!base) base = quickHome(profile);
    const d = progress(base, logs);
    return Object.assign(d, { name: base.name.includes('בית') ? base.name : 'אימון בית · ' + base.name, place: 'home', home: true });
  }

  /** Clean an AI plan: keep only valid ids, clamp numbers, fill names. */
  function normalize(ai, profile) {
    const byId = X().byId;
    const num = (v, d, lo, hi) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
    const str = (v, max = 400) => (typeof v === 'string' ? v.slice(0, max) : '');
    const cleanDays = (arr, place) => (Array.isArray(arr) ? arr : []).slice(0, 7).map((d) => ({
      name: str(d.name, 80) || 'אימון', focus: str(d.focus, 120), place,
      ex: (Array.isArray(d.ex) ? d.ex : []).slice(0, 12).map((e) => {
        const lib = e.id && byId[e.id];
        return { id: lib ? e.id : null, name: str(e.name, 80) || (lib ? lib.he : 'תרגיל'), name_en: str(e.name_en, 80) || (lib ? lib.en : ''),
          sets: num(e.sets, 3, 1, 8), reps: str(String(e.reps || ''), 20) || '10', rest: num(e.rest, 60, 15, 300),
          weight_hint: str(e.weight_hint, 200), note: str(e.note, 200) };
      }).filter((e) => e.name),
    })).filter((d) => d.ex.length);
    const homeOnly = profile && profile.place === 'home';
    const days = cleanDays(ai && ai.days, homeOnly ? 'home' : 'gym');
    if (!days.length) throw { code: 'invalid_json' };
    let homeDays = homeOnly ? null : cleanDays(ai && ai.home_days, 'home');
    if (homeDays && homeDays.length !== days.length) homeDays = homeDays.length ? homeDays : null;
    return { title: str(ai.title, 80) || 'התוכנית שלי', summary: str(ai.summary, 600), days, homeDays, warmup: str(ai.warmup), cooldown: str(ai.cooldown),
      progression: str(ai.progression), nutrition_tip: str(ai.nutrition_tip), source: 'ai', createdAt: Date.now() };
  }
  function normalizeDay(d) {
    const n = normalize({ days: [d] }, { place: 'home' });
    return Object.assign(n.days[0], { place: 'home', home: true, coach_note: typeof d.coach_note === 'string' ? d.coach_note.slice(0, 400) : '' });
  }

  // A full-body home circuit when there is no plan.
  function quickHome(p) {
    const eq = (p && p.equip) || [];
    const lvl = (p && p.level) || 1;
    const ids = ['jumping_jacks', 'push_up', 'bw_squat', 'superman', 'lunge', 'pike_pushup', 'glute_bridge', 'bicycle_crunch', 'plank']
      .concat(eq.includes('db') ? ['db_row', 'lateral_raise'] : eq.includes('bar') ? ['pull_up'] : ['inverted_row']);
    const sch = SCHEMES[(p && p.goal) || 'fit'] || SCHEMES.fit;
    return { name: 'אימון בית – גוף מלא', focus: 'מעגל גוף מלא', place: 'home',
      ex: ids.slice(0, lvl === 1 ? 8 : 10).map((id) => Object.assign(item(X().byId[id], sch, lvl, 'home', 60), { rest: 45 })) };
  }

  window.FORGE = window.FORGE || {};
  window.FORGE.plan = { generate, normalize, normalizeDay, quickHome, homeToday, progress, timed, TIME_BASED, maxFor, levelFor, tuneDay, ratingTrend, RATE };
})();
