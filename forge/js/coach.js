/* FORGE — voice coach: Claude voice (tts capability) with the browser's Hebrew voice as fallback, beeps, hype lines, music links. */
(function () {
  'use strict';
  let ttsP = null;
  const tts = () => (ttsP ||= (window.claude && claude.use ? claude.use('tts') : Promise.resolve(null)).catch(() => null));
  let ttsBroken = false;

  const HYPE = [
    'עוד חזרה אחת. אתה חזק יותר ממה שאתה חושב!',
    'הכאב הזה זמני. הגאווה נשארת לתמיד.',
    'אף אחד לא יעשה את זה בשבילך. קדימה!',
    'זה הרגע שבו בונים את הגוף. אל תוותר עכשיו!',
    'נשימה עמוקה, פוקוס, ולדחוף!',
    'כל סט מקרב אותך למטרה. תמשיך!',
    'הגוף שלך יכול. הראש צריך להסכים.',
    'אתה לא מתאמן בשביל היום. אתה מתאמן בשביל מי שאתה הולך להיות.',
    'תן הכול. בלי חרטות!',
    'ממושמע היום, מנצח מחר.',
    'הזיעה הזו היא הכוח שיוצא מהגוף. יאללה!',
    'עוד קצת. הסוף הוא המקום שבו מתחילים השינויים.',
  ];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  let settings = () => (FORGE.store ? FORGE.store.state.settings : { coach: true });

  async function say(text, { force = false } = {}) {
    const s = settings();
    if (!force && !s.coach) return;
    const t = ttsBroken ? null : await tts();
    if (t) {
      try { await t.speak(text, { language: 'he', rate: s.rate || 1, ...(s.voice ? { voice: s.voice } : {}) }); return; }
      catch (e) { if (e && (e.code === 'not_granted')) ttsBroken = true; if (e && e.code !== 'not_granted' && e.code !== 'unavailable') return; }
    }
    if (window.ForgeAndroid) { try { window.ForgeAndroid.speak(String(text), Number(s.rate) || 1); } catch (_) { /* no voice */ } return; }
    if ('speechSynthesis' in window) {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'he-IL'; u.rate = s.rate || 1;
        const v = speechSynthesis.getVoices().find((x) => /^he|^iw/i.test(x.lang));
        if (v) u.voice = v;
        speechSynthesis.speak(u);
      } catch (_) { /* no voice */ }
    }
  }
  async function stop() {
    const t = await tts();
    try { t && t.stop(); } catch (_) { /* ignore */ }
    try { speechSynthesis.cancel(); } catch (_) { /* ignore */ }
    try { window.ForgeAndroid && window.ForgeAndroid.stopSpeak(); } catch (_) { /* ignore */ }
  }

  // ---- beeps (WebAudio, no files) ----
  let ac = null;
  function beep(freq = 880, ms = 140, n = 1) {
    try {
      ac ||= new (window.AudioContext || window.webkitAudioContext)();
      for (let i = 0; i < n; i++) {
        const o = ac.createOscillator(), g = ac.createGain();
        const t0 = ac.currentTime + i * (ms / 1000 + 0.08);
        o.type = 'square'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
        o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + ms / 1000 + 0.02);
      }
    } catch (_) { /* audio blocked */ }
    try { navigator.vibrate && navigator.vibrate(n > 1 ? [120, 80, 120] : 120); } catch (_) { /* ignore */ }
  }

  // ---- hype loop ----
  let hypeTimer = 0;
  function startHype() {
    stopHype();
    const s = settings();
    if (!s.hype) return;
    const every = Math.max(30, s.hypeEvery || 60) * 1000;
    hypeTimer = setInterval(() => say(pick(HYPE), { force: true }), every);
  }
  function stopHype() { clearInterval(hypeTimer); hypeTimer = 0; }

  // ---- music ----
  const MUSIC = [
    { id: 'he', label: 'מזרחית/פופ ישראלי לאימון', q: 'מוזיקה לאימון ישראלית' },
    { id: 'phonk', label: 'Phonk לחדר כושר', q: 'gym phonk' },
    { id: 'hiphop', label: 'היפ הופ לאימון', q: 'workout hip hop' },
    { id: 'rock', label: 'רוק ומטאל', q: 'rock workout' },
    { id: 'edm', label: 'EDM אנרגטי', q: 'edm workout' },
    { id: 'speech', label: 'נאומי מוטיבציה', q: 'gym motivation speech' },
  ];
  const musicUrl = (id) => 'https://music.youtube.com/search?q=' + encodeURIComponent((MUSIC.find((m) => m.id === id) || MUSIC[0]).q);
  const videoUrl = (en) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(en + ' proper form');

  const lines = {
    start: (name, sets, reps) => `${name}. ${sets} סטים של ${reps} חזרות. בהצלחה!`,
    set: (n, total) => (n === total ? 'סט אחרון! תן הכול!' : `סט ${n} מתוך ${total}. קדימה!`),
    rest: (sec) => `מנוחה. ${sec} שניות. לשתות מים ולנשום.`,
    ten: () => 'עשר שניות. להתכונן!',
    go: () => 'יאללה, לעבודה!',
    next: (name) => `התרגיל הבא: ${name}.`,
    done: () => 'סיימת את האימון! עבודה מעולה. אתה צריך להיות גאה בעצמך.',
  };

  window.FORGE = window.FORGE || {};
  window.FORGE.coach = { say, stop, beep, startHype, stopHype, hype: () => pick(HYPE), MUSIC, musicUrl, videoUrl, lines };
})();
