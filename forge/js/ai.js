/* FORGE — AI coach through the Claude "sample" capability (runs inside the Claude app, no API key on the page). */
(function () {
  'use strict';
  let samplePromise = null;
  const get = () => (samplePromise ||= (window.claude && claude.use ? claude.use('sample') : Promise.resolve(null)).catch(() => null));

  const MUSCLE_IDS = 'chest, shoulders, biceps, triceps, forearms, abs, obliques, lats, traps, lowerback, glutes, quads, hamstrings, calves';
  const RULES = `כללים מחייבים:
- ענה בעברית בלבד (חוץ משדות *_en).
- אל תמציא. אם משהו לא ברור בתמונה – אמור זאת בשדה uncertain והורד את רמת הביטחון.
- אל תזהה אנשים ואל תתייחס לזהות של מי שמופיע בתמונה.
- בטיחות קודמת לכול: ציין סיכונים, ובכאב חד – להפסיק ולהתייעץ עם איש מקצוע.
- אל תיתן אבחנות רפואיות.
- החזר JSON תקין בלבד, בלי טקסט נוסף.`;

  function profileText(p) {
    if (!p) return 'אין פרופיל.';
    const goals = { muscle: 'בניית מסת שריר', lean: 'חיטוב ושריפת שומן', strength: 'כוח', fit: 'כושר כללי ובריאות', athletic: 'גוף אתלטי' };
    const lv = ['', 'מתחיל', 'בינוני', 'מתקדם'][p.level] || 'מתחיל';
    const place = { gym: 'מכון כושר', home: 'בית', both: 'מכון ובית' }[p.place] || 'מכון';
    return `מין: ${p.sex === 'f' ? 'אישה' : 'גבר'}, גיל: ${p.age || '?'}, גובה: ${p.height || '?'} ס"מ, משקל: ${p.weight || '?'} ק"ג` +
      (p.targetWeight ? `, משקל יעד: ${p.targetWeight}` : '') +
      `. מטרה: ${goals[p.goal] || p.goal}. רמה: ${lv}. מקום אימון: ${place}. ${p.days} אימונים בשבוע, ${p.minutes} דקות כל אחד.` +
      (p.equip && p.equip.length ? ` ציוד בבית: ${p.equip.join(', ')}.` : '') +
      (p.injuries ? ` מגבלות/פציעות: ${p.injuries}.` : '');
  }

  const exCount = (m) => (m <= 30 ? '5-6' : m <= 45 ? '6-7' : m <= 60 ? '7-9' : m <= 75 ? '8-10' : '9-11');
  function library(filterPlace) {
    return FORGE.ex.list
      .filter((e) => !filterPlace || filterPlace === 'both' || e.place === 'both' || e.place === filterPlace)
      .map((e) => `${e.id} = ${e.he} (${e.place}, ${e.equip})`).join('\n');
  }

  async function call(prompt, opts = {}) {
    const s = await get();
    if (!s) throw { code: 'unavailable' };
    return s.json(prompt, Object.assign({ modelTier: 'default' }, opts));
  }

  async function available() { return !!(await get()); }
  async function canImages() {
    const s = await get();
    if (!s) return false;
    try { return !!(await s.limits()).images; } catch (_) { return false; }
  }

  /** Identify a gym machine / equipment from a photo and explain it. */
  function scanMachine(blob, profile, signal) {
    const prompt = `אתה מאמן כושר מוסמך ומנוסה. המשתמש צילם מתקן או ציוד בחדר כושר (או בבית).
זהה מה זה והסבר איך משתמשים בו נכון, בהתאמה אישית לפרופיל:
${profileText(profile)}

ספריית התרגילים באפליקציה (אם המתקן מתאים לאחד מהם – החזר את ה-id שלו ב-matchId, אחרת null):
${library()}

מזהי שרירים מותרים: ${MUSCLE_IDS}

${RULES}

החזר JSON במבנה:
{"isEquipment": true/false (false אם בתמונה אין ציוד כושר),
 "name_he": "שם המתקן", "name_en": "English name", "confidence": 0-100, "uncertain": "מה לא ברור, או ריק",
 "matchId": "id או null", "type": "machine|free_weight|cable|cardio|bodyweight|other",
 "muscles": {"primary": [ids], "secondary": [ids]},
 "what": "משפט-שניים: מה המתקן עושה",
 "setup": ["כיוון המתקן לפני התחלה", ...], "steps": ["שלב 1", ...], "tips": [...], "mistakes": [...],
 "variations": ["וריאציה", ...],
 "recommendation": {"sets": מספר, "reps": "טווח", "rest_sec": מספר, "weight_hint": "איך לבחור משקל למשתמש הזה"},
 "safety": "אזהרת בטיחות קצרה",
 "youtube_query": "English search query for a proper-form video"}`;
    return call(prompt, { images: [blob], signal });
  }

  /** Build a full weekly plan. */
  function buildPlan(profile, gym, signal, feedback) {
    const machines = (gym || []).map((m) => `- ${m.name_he}${m.matchId ? ` (id: ${m.matchId})` : ''}`).join('\n');
    const prompt = `אתה מאמן כושר ובונה תוכניות אימון מקצועי. בנה תוכנית אימונים שבועית מלאה ומדויקת למשתמש:
${profileText(profile)}

${machines ? `מתקנים שהמשתמש צילם במכון שלו (העדף אותם):\n${machines}\n` : ''}
ספריית התרגילים (השתמש ב-id מהספרייה כשאפשר; תרגיל שלא בספרייה – id: null עם name ו-name_en):
${library()}

${feedback ? `דירוגי הקושי שהמשתמש נתן לאימונים האחרונים שלו (מהחדש לישן):\n${feedback}\nהתאם את הנפח והעצימות לדירוגים: אם רובם "קל" – תוכנית מאתגרת יותר (יותר סטים, פחות מנוחה, תרגילים קשים יותר); אם רובם "קשה" – הפחת נפח והוסף מנוחה; "סביר" – רמה דומה עם עומס מתקדם.\nכתוב ב-summary משפט אחד על איך התחשבת בדירוגים.\n\n` : ''}עקרונות: חלוקה הגיונית לפי מספר הימים, איזון בין דחיפה/משיכה/רגליים/ליבה, נפח מתאים לרמה, התחשבות במגבלות ועקרון עומס מתקדם.
אורך האימון: ${profile.minutes} דקות = ${exCount(profile.minutes)} תרגילים בכל יום (כולל תרגיל ליבה אחד לפחות). אל תבנה אימונים קצרים מזה.
${profile.place === 'home' ? 'המשתמש מתאמן רק בבית: "days" הם אימוני בית, ו-"home_days" ריק.' : 'בנה שתי גרסאות לכל יום: "days" לחדר הכושר, ו-"home_days" – גרסה ביתית של אותו יום בדיוק (אותם שרירים ואותו מספר תרגילים), באותו סדר, למקרה שהמשתמש לא מגיע למכון.'}
באימוני בית השתמש רק במשקל גוף ובציוד שיש למשתמש בבית${profile.equip && profile.equip.length ? '' : ' (אין לו ציוד – רק משקל גוף, כיסא ושולחן)'}; בתרגילי משקל גוף תן יותר חזרות.

${RULES}

החזר JSON במבנה:
{"title": "שם התוכנית", "summary": "2-3 משפטים על ההיגיון של התוכנית",
 "days": [{"name": "אימון A – חזה וכתפיים", "focus": "תיאור קצר",
   "ex": [{"id": "id או null", "name": "שם בעברית", "name_en": "English", "sets": 3, "reps": "8-12", "rest": 90, "weight_hint": "הנחיה למשקל", "note": "דגש טכני קצר"}]}],
 "home_days": [אותו מבנה כמו days],
 "warmup": "חימום מומלץ", "cooldown": "שחרור ומתיחות",
 "progression": "איך להתקדם משבוע לשבוע", "nutrition_tip": "טיפ תזונה כללי אחד"}`;
    return call(prompt, { signal });
  }

  /** Today's home workout, built from the planned day and the user's recent history. */
  function homeWorkout(profile, day, history, signal) {
    const prompt = `אתה מאמן כושר אישי. המשתמש החליט היום להתאמן בבית במקום במכון. בנה לו אימון בית מלא להיום.
${profileText(profile)}

${day ? `האימון שהיה מתוכנן היום במכון: ${day.name} (${day.focus || ''}). תרגילים: ${day.ex.map((e) => e.name).join(', ')}.
עבוד על אותם שרירים, בגרסה ביתית.` : 'אין תוכנית – בנה אימון גוף מלא.'}

היסטוריית האימונים האחרונה של המשתמש (מהחדש לישן):
${history || 'אין עדיין היסטוריה.'}

אם יש דירוג קושי לאימונים (קל/סביר/קשה) – התחשב בו: אחרי "קל" העלה אתגר, אחרי "קשה" הפחת נפח.
עקרונות: התבסס על ההתקדמות – בתרגילים שהמשתמש כבר עשה, קבע יעד חזרות גבוה מעט מהפעם הקודמת (עומס מתקדם).
אם קבוצת שרירים עבדה קשה ביומיים האחרונים – הפחת בה עומס. ${exCount(profile.minutes)} תרגילים, כ-${profile.minutes} דקות.
ציוד בבית: ${profile.equip && profile.equip.length ? profile.equip.join(', ') : 'אין – רק משקל גוף, כיסא ושולחן'}.

ספריית התרגילים (העדף id מהספרייה; אחרת id: null עם name ו-name_en):
${library('home')}

${RULES}

החזר JSON במבנה:
{"name": "שם האימון", "focus": "על מה עובדים היום", "coach_note": "משפט-שניים: למה האימון בנוי כך ומה היעד היום לפי ההתקדמות",
 "ex": [{"id": "id או null", "name": "שם בעברית", "name_en": "English", "sets": 3, "reps": "12-15", "rest": 45, "weight_hint": "", "note": "דגש או יעד מההתקדמות"}]}`;
    return call(prompt, { signal });
  }

  /** Respectful general body assessment — only when the user explicitly asks. */
  function analyzeBody(blobs, profile, signal) {
    const prompt = `אתה מאמן כושר מקצועי ומכבד. המשתמש ביקש במפורש ניתוח כללי של מבנה הגוף שלו כדי לכוון את האימונים.
${blobs.length > 1 ? 'התמונה הראשונה היא "לפני" והאחרונה היא העדכנית – השווה ביניהן.' : ''}
${profileText(profile)}

הנחיות: היה ענייני, חיובי ולא שיפוטי. אל תעיר על מראה במונחים של יופי. אל תיתן אבחנה רפואית.
אחוז שומן – רק טווח הערכה גס עם הסתייגות, או השמט אם לא ניתן להעריך. התמקד במה שאפשר לשפר באימון.

${RULES}

החזר JSON במבנה:
{"overview": "תיאור כללי קצר ומכבד", "bodyfat_range": "טווח משוער או ריק", "strengths": ["..."], "focus": ["אזורים לחיזוק בהתאם למטרה"],
 "posture": "הערה על יציבה אם נראית, או ריק", "changes": "אם יש שתי תמונות – מה השתנה, אחרת ריק",
 "advice": ["המלצה מעשית", ...], "disclaimer": "הסתייגות קצרה"}`;
    return call(prompt, { images: blobs, signal });
  }

  /** Short free-text question to the coach about an exercise or the plan. */
  async function ask(question, context, signal) {
    const s = await get();
    if (!s) throw { code: 'unavailable' };
    const r = await s(`אתה מאמן כושר מקצועי. ענה בעברית, קצר ומעשי (עד 120 מילים), בלי אבחנות רפואיות.
הקשר: ${context}
שאלה: ${question}`, { modelTier: 'default', cache: false, signal });
    return r.text;
  }

  /** What the coach chat can do in this view: null = no Claude here; tools = it may change the plan itself. */
  async function chatCaps() {
    const s = await get();
    if (!s) return null;
    let lim = null;
    try { lim = await s.limits(); } catch (_) { /* treat as no tools */ }
    return { tools: !!(lim && lim.tools) };
  }
  /** One chat turn: the page keeps the conversation (turns end on the user's new message). */
  async function chat(turns, opts = {}) {
    const s = await get();
    if (!s) throw { code: 'unavailable' };
    const o = { modelTier: 'default', cache: false, signal: opts.signal, onText: opts.onText };
    if (opts.tools && opts.tools.length) o.tools = opts.tools;
    return s(turns, o);
  }

  /** Why there is no AI in this copy of the app (honest, per version). */
  function offText() {
    return window.ForgeAndroid ? 'ה-AI עדיין לא מחובר בגרסה הזו של האפליקציה.' : 'ה-AI זמין רק כשהאפליקציה פתוחה בתוך Claude.';
  }

  function errorText(err) {
    const c = err && err.code;
    return ({
      unavailable: offText(),
      not_granted: 'לא אושרה גישה ל-Claude. אפשר לאשר בפעם הבאה שתתבקש.',
      rate_limited: 'הגעת למגבלת השימוש כרגע. נסה שוב בעוד כמה דקות.',
      refused: 'Claude סירב לבקשה הזו.',
      image_rejected: 'התמונה לא התקבלה. נסה תמונה אחרת (JPG/PNG, לא גדולה מדי).',
      session_expired: 'החיבור פג. רענן את הדף ונסה שוב.',
      invalid_json: 'התשובה לא התקבלה בצורה תקינה. נסה שוב.',
      cancelled: 'בוטל.',
      tools_unavailable: 'בתצוגה הזו המאמן לא יכול לשנות את התוכנית בעצמו.',
      prompt_too_large: 'השיחה ארוכה מדי. נקה את השיחה ונסה שוב.',
      empty_completion: 'לא התקבלה תשובה. נסה לנסח אחרת.',
      sampling_disabled: 'Claude לא זמין בחשבון הזה.',
    })[c] || 'משהו השתבש בחיבור ל-AI. נסה שוב.';
  }

  window.FORGE = window.FORGE || {};
  window.FORGE.ai = { available, canImages, scanMachine, buildPlan, homeWorkout, analyzeBody, ask, chat, chatCaps, profileText, library, errorText, offText };
})();
