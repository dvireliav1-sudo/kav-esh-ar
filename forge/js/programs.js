/* FORGE — ready-made home programs: 30-day challenges and body-part workouts in 3 levels.
 * A workout here is a list of items { id, mode: 'time' | 'reps', val } played back to back with short rests
 * (the "flow" player). Calories are an estimate: MET × body weight × hours. */
(function () {
  'use strict';
  const X = () => FORGE.ex;
  const LV = ['', 'מתחיל', 'בינוני', 'מתקדם'];

  // MET values per category (Compendium of Physical Activities, rounded)
  const MET = { cardio: 8, legs: 5.5, push: 4.5, pull: 4.5, core: 3.8 };
  const met = (id) => (id === 'cobra_stretch' ? 2.3 : MET[(X().byId[id] || {}).cat] || 4);

  const t = (id, s) => ({ id, mode: 'time', val: s });
  const r = (id, n) => ({ id, mode: 'reps', val: n });

  // ---------------------------------------------------------------------------
  // Body-part workouts
  // ---------------------------------------------------------------------------
  const BODY = [
    { id: 'abs', he: 'בטן', sub: 'קוביות, ליבה חזקה', icon: 'crunch', hue: 18,
      lv: {
        1: [t('jumping_jacks', 20), r('crunch', 12), t('flutter_kicks', 20), r('heel_touch', 16), r('reverse_crunch', 10), t('mountain_climber', 20), r('crunch', 10), t('plank', 20), r('heel_touch', 14), t('cobra_stretch', 30)],
        2: [t('jumping_jacks', 30), r('bicycle_crunch', 16), r('russian_twist', 16), t('flutter_kicks', 30), r('leg_raise', 12), t('mountain_climber', 30), r('heel_touch', 20), r('reverse_crunch', 14), t('plank', 40), r('dead_bug', 12), r('russian_twist', 20), t('cobra_stretch', 30)],
        3: [t('jumping_jacks', 40), r('v_up', 12), r('bicycle_crunch', 24), r('russian_twist', 24), r('leg_raise', 16), t('mountain_climber', 40), t('flutter_kicks', 40), r('v_up', 12), r('reverse_crunch', 16), r('heel_touch', 24), t('plank', 60), t('mountain_climber', 40), t('plank', 45), t('cobra_stretch', 30)],
      } },
    { id: 'chest', he: 'חזה', sub: 'חזה רחב ומלא', icon: 'push_up', hue: 8,
      lv: {
        1: [t('arm_circles', 30), t('jumping_jacks', 30), r('knee_pushup', 8), r('push_up', 6), r('knee_pushup', 10), r('wide_pushup', 6), r('knee_pushup', 8), t('plank', 20), t('cobra_stretch', 30)],
        2: [t('arm_circles', 30), t('jumping_jacks', 30), r('push_up', 12), r('wide_pushup', 10), r('diamond_pushup', 8), r('knee_pushup', 12), r('push_up', 10), r('bench_dips', 12), r('wide_pushup', 10), t('plank', 30), t('cobra_stretch', 30)],
        3: [t('jumping_jacks', 40), t('arm_circles', 30), r('push_up', 16), r('wide_pushup', 14), r('diamond_pushup', 12), r('pike_pushup', 10), r('push_up', 14), t('mountain_climber', 40), r('wide_pushup', 12), r('diamond_pushup', 10), r('bench_dips', 15), r('push_up', 12), t('cobra_stretch', 30)],
      } },
    { id: 'arms', he: 'ידיים', sub: 'יד קדמית ואחורית', icon: 'bench_dips', hue: 28,
      lv: {
        1: [t('arm_circles', 30), t('jumping_jacks', 30), r('bench_dips', 8), r('knee_pushup', 8), r('inverted_row', 6), r('bench_dips', 8), r('knee_pushup', 8), r('inverted_row', 6), t('plank', 20), t('arm_circles', 30)],
        2: [t('arm_circles', 30), t('jumping_jacks', 30), r('bench_dips', 12), r('diamond_pushup', 8), r('inverted_row', 10), r('push_up', 10), r('bench_dips', 12), r('inverted_row', 10), r('diamond_pushup', 8), t('plank', 40)],
        3: [t('jumping_jacks', 40), t('arm_circles', 30), r('diamond_pushup', 14), r('bench_dips', 18), r('inverted_row', 14), r('pike_pushup', 10), r('diamond_pushup', 12), r('bench_dips', 16), r('inverted_row', 12), r('push_up', 15), t('plank', 60)],
      } },
    { id: 'legs', he: 'רגליים', sub: 'ירכיים, ישבן ותאומים', icon: 'bw_squat', hue: 34,
      lv: {
        1: [t('jumping_jacks', 30), r('bw_squat', 12), r('glute_bridge', 12), r('lunge', 8), r('calf_raise', 15), r('donkey_kick', 10), r('sumo_squat', 10), t('wall_sit', 20), r('glute_bridge', 12)],
        2: [t('jumping_jacks', 30), t('butt_kicks', 30), r('bw_squat', 16), r('lunge', 12), r('sumo_squat', 14), r('jump_squat', 10), r('glute_bridge', 16), r('donkey_kick', 14), r('calf_raise', 20), t('wall_sit', 40), r('bw_squat', 15)],
        3: [t('high_knees', 40), t('butt_kicks', 40), r('jump_squat', 16), r('bulgarian_split', 10), r('sumo_squat', 20), r('lunge', 14), r('jump_squat', 14), r('glute_bridge', 20), r('donkey_kick', 18), r('calf_raise', 25), t('wall_sit', 60), r('bw_squat', 20)],
      } },
    { id: 'back', he: 'כתפיים וגב', sub: 'גב רחב, כתפיים עגולות', icon: 'superman', hue: 12,
      lv: {
        1: [t('arm_circles', 30), t('jumping_jacks', 30), r('superman', 10), r('knee_pushup', 8), r('inverted_row', 6), r('superman', 10), t('plank', 20), t('cobra_stretch', 30), t('arm_circles', 30)],
        2: [t('arm_circles', 30), t('jumping_jacks', 30), r('pike_pushup', 8), r('inverted_row', 10), r('superman', 14), r('push_up', 10), r('pike_pushup', 8), r('inverted_row', 10), r('superman', 14), t('plank', 40), t('cobra_stretch', 30)],
        3: [t('jumping_jacks', 40), t('arm_circles', 30), r('pike_pushup', 12), r('inverted_row', 14), r('superman', 18), r('wide_pushup', 14), r('pike_pushup', 10), r('inverted_row', 12), r('superman', 16), t('mountain_climber', 40), t('plank', 60), t('cobra_stretch', 30)],
      } },
  ];
  const REST = { 1: 30, 2: 20, 3: 15 };

  // ---------------------------------------------------------------------------
  // 30-day challenges (full body). Every 4th day is a rest day; volume grows day by day.
  // ---------------------------------------------------------------------------
  const CHALLENGES = [
    { id: 'c1', level: 1, he: 'FORGE 30 · מתחיל', sub: 'מאפס לגוף חזק ב-30 יום' },
    { id: 'c2', level: 2, he: 'FORGE 30 · בינוני', sub: 'שורפים שומן ובונים שריר' },
    { id: 'c3', level: 3, he: 'FORGE 30 · מתקדם', sub: '30 יום של אש. רק לחזקים' },
  ];
  const DAYS = 30;
  const isRest = (n) => n % 4 === 0;
  const POOL = {
    upper: [['knee_pushup', 1, 1, 1], ['push_up', 1, 0.7], ['wide_pushup', 2, 0.7], ['inverted_row', 2, 0.7], ['bench_dips', 2, 0.9], ['diamond_pushup', 2, 0.6], ['pike_pushup', 2, 0.6], ['superman', 1, 1]],
    lower: [['bw_squat', 1, 1.3], ['glute_bridge', 1, 1.3], ['lunge', 1, 0.8], ['sumo_squat', 1, 1.2], ['calf_raise', 1, 1.6], ['donkey_kick', 1, 1.1], ['jump_squat', 2, 0.8], ['bulgarian_split', 3, 0.6], ['wall_sit', 1, 1]],
    core: [['crunch', 1, 1.3, 2], ['heel_touch', 1, 1.6], ['flutter_kicks', 1, 1], ['reverse_crunch', 1, 1], ['bicycle_crunch', 2, 1.6], ['russian_twist', 2, 1.6], ['leg_raise', 2, 1], ['dead_bug', 1, 1], ['v_up', 3, 0.7]],
  };
  const FOCUS = [['upper', 'core'], ['lower', 'core'], ['upper', 'lower']];
  const FOCUS_HE = { upper: 'פלג גוף עליון', lower: 'רגליים וישבן', core: 'בטן' };
  function challengeDay(ch, n) {
    if (isRest(n)) return { off: true, n, name: `יום ${n} · מנוחה` };
    const lvl = ch.level, f = 1 + (0.6 * (n - 1)) / (DAYS - 1);
    const baseR = { 1: 9, 2: 13, 3: 17 }[lvl], baseT = { 1: 20, 2: 30, 3: 40 }[lvl];
    const wd = n - Math.floor(n / 4);                       // index among workout days
    const focus = FOCUS[(wd - 1) % FOCUS.length];
    const count = { 1: 4, 2: 5, 3: 6 }[lvl] + Math.floor((n - 1) / 10);
    const items = [t('jumping_jacks', Math.round((baseT * f) / 5) * 5), t(lvl === 1 ? 'arm_circles' : 'high_knees', baseT)];
    const used = new Set();
    const pick = (key, k) => {
      const pool = POOL[key].filter(([, l, , max]) => l <= lvl && (!max || lvl <= max));
      let j = wd * 3 + key.length;
      for (let i = 0; i < k && used.size < 40; i++) {
        let tries = 0;
        while (used.has(pool[j % pool.length][0]) && tries++ < pool.length) j++;
        if (tries > pool.length) break;
        const [id, , m] = pool[j % pool.length]; used.add(id); j += 2;
        const ex = X().byId[id];
        items.push(ex && ex.timed ? t(id, Math.round((baseT * f * m) / 5) * 5) : r(id, Math.max(4, Math.round(baseR * f * m))));
      }
    };
    pick(focus[0], Math.ceil(count / 2) + 1);
    pick(focus[1], Math.floor(count / 2) + 1);
    if (lvl >= 2) items.push(t('mountain_climber', Math.round((baseT * f) / 5) * 5));
    items.push(t('plank', Math.round((baseT * f * 1.2) / 5) * 5), t('cobra_stretch', 30));
    // never the same exercise twice in a row
    for (let i = 1; i < items.length; i++) if (items[i].id === items[i - 1].id) items.splice(i--, 1);
    return { n, name: `יום ${n} · ${FOCUS_HE[focus[0]]} + ${FOCUS_HE[focus[1]]}`, items, rest: REST[lvl] };
  }

  /** Apply the rating level (−2…2): more or fewer reps/seconds, shorter or longer rests. */
  function tune(w, level = 0) {
    if (!level) return Object.assign({}, w, { level: 0 });
    const k = { 2: 1.2, 1: 1.1, '-1': 0.85, '-2': 0.72 }[level];
    const items = w.items.map((it) => Object.assign({}, it, { val: it.id === 'cobra_stretch' ? it.val : it.mode === 'time' ? Math.max(15, Math.round((it.val * k) / 5) * 5) : Math.max(4, Math.round(it.val * k)) }));
    const rest = Math.max(10, Math.round((w.rest * ({ 2: 0.8, 1: 0.9, '-1': 1.2, '-2': 1.4 }[level])) / 5) * 5);
    return Object.assign({}, w, { items, rest, level });
  }

  function bodyWorkout(id, level) {
    const b = BODY.find((x) => x.id === id); if (!b) return null;
    return { kind: 'body', key: `body:${id}`, progId: id, name: `${b.he} · ${LV[level]}`, items: b.lv[level].slice(), rest: REST[level], lvl: level };
  }
  function challengeWorkout(cid, n) {
    const ch = CHALLENGES.find((x) => x.id === cid); if (!ch) return null;
    const d = challengeDay(ch, n); if (d.off) return null;
    return { kind: 'challenge', key: `ch:${cid}`, progId: cid, day: n, name: `${ch.he} · ${d.name}`, items: d.items, rest: d.rest, lvl: ch.level };
  }

  // Seconds a rep takes, for time and calorie estimates
  const repSec = (id) => ({ jump_squat: 2.5, push_up: 2.5, lunge: 3, bulgarian_split: 3.5, v_up: 3, pike_pushup: 3, inverted_row: 2.8 }[id] || 2.2);
  const itemSec = (it) => (it.mode === 'time' ? it.val : it.val * repSec(it.id) * (/לכל/.test((X().byId[it.id] || {}).reps || '') ? 2 : 1));
  function estimate(w, kg = 75) {
    const work = w.items.reduce((a, it) => a + itemSec(it), 0);
    const rest = (w.items.length - 1) * w.rest + 10;
    const kcal = w.items.reduce((a, it) => a + (met(it.id) * kg * itemSec(it)) / 3600, 0) + (2 * kg * rest) / 3600;
    return { min: Math.max(1, Math.round((work + rest) / 60)), kcal: Math.round(kcal) };
  }
  const kcalFor = (id, sec, kg = 75) => (met(id) * kg * sec) / 3600;

  // ---------------------------------------------------------------------------
  // Progress
  // ---------------------------------------------------------------------------
  /** Days of a challenge done since it was (re)started. */
  function challengeDone(logs, cid, since = 0) {
    const s = new Set();
    for (const l of logs) if (l.prog && l.prog.kind === 'challenge' && l.prog.id === cid && l.at >= since) s.add(l.prog.day);
    return s;
  }
  /** The day to do next: the first workout day not done yet (rest days are shown, not logged). */
  function nextDay(done) {
    for (let n = 1; n <= DAYS; n++) if (!isRest(n) && !done.has(n)) return n;
    return null;
  }
  const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };
  /** Current and best streak of consecutive days with at least one workout. */
  function streak(logs) {
    const days = new Set(logs.map((l) => dayKey(l.at)));
    let cur = 0; const d = new Date();
    if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);      // today not trained yet: the streak is still alive
    while (days.has(dayKey(d))) { cur++; d.setDate(d.getDate() - 1); }
    const sorted = [...days].map((k) => { const [y, m, dd] = k.split('-').map(Number); return new Date(y, m - 1, dd).getTime(); }).sort((a, b) => a - b);
    let best = 0, run = 0, prev = null;
    for (const ts of sorted) { run = prev != null && Math.round((ts - prev) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = ts; }
    return { cur, best: Math.max(best, cur), days };
  }
  /** Calories for any log: flow workouts carry their own estimate; set-based ones ≈ 5 kcal/min × weight factor. */
  const logKcal = (l, kg = 75) => (l.kcal != null ? l.kcal : Math.round(((l.dur || 0) / 60000) * (l.home ? 4.5 : 5) * (kg / 75)));

  window.FORGE = window.FORGE || {};
  window.FORGE.programs = { BODY, CHALLENGES, DAYS, LV, isRest, challengeDay, bodyWorkout, challengeWorkout, tune, estimate, itemSec, kcalFor, challengeDone, nextDay, streak, dayKey, logKcal };
})();
