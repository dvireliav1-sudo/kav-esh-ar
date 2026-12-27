/* FORGE — storage. Local cache (localStorage) + private per-user sync through the Claude db capability.
 * Every document lives under data/users/<uid>/ which is private to the user (even the artifact owner can't read it).
 * Docs: profile, plan, settings, weights, gym, logs_<YYYY-MM>, ph_<id>  (each carries updatedAt for newest-wins merge).
 */
(function () {
  'use strict';
  const LS = 'forge.v1';
  const state = { profile: null, plan: null, settings: null, weights: { list: [] }, gym: { list: [] }, chat: { list: [] }, logs: {}, photos: {} };
  const DEFAULT_SETTINGS = { coach: true, hype: false, hypeEvery: 60, voice: '', rate: 1, music: 'he' };
  let db = null, base = null, syncStatus = 'local';
  const listeners = new Set();

  function loadLocal() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS) || 'null');
      if (raw) Object.assign(state, raw);
    } catch (_) { /* ignore corrupted cache */ }
    state.settings = Object.assign({}, DEFAULT_SETTINGS, state.settings || {});
    if (!state.chat || !Array.isArray(state.chat.list)) state.chat = { list: [] };
  }
  function saveLocal() {
    try { localStorage.setItem(LS, JSON.stringify(state)); }
    catch (_) {
      // Quota: drop photos from the local cache (they stay in the private db copy)
      try { const s = Object.assign({}, state, { photos: {} }); localStorage.setItem(LS, JSON.stringify(s)); } catch (__) { /* give up */ }
    }
  }
  const emit = () => listeners.forEach((f) => { try { f(); } catch (_) { /* listener error */ } });

  // ---- doc mapping ----
  function docsFromState() {
    const out = {};
    if (state.profile) out.profile = state.profile;
    if (state.plan) out.plan = state.plan;
    out.settings = state.settings;
    if (state.weights.updatedAt) out.weights = state.weights;
    if (state.gym.updatedAt) out.gym = state.gym;
    if (state.chat.updatedAt) out.chat = state.chat;
    for (const m in state.logs) out['logs_' + m] = state.logs[m];
    for (const id in state.photos) out['ph_' + id] = state.photos[id];
    return out;
  }
  function applyDoc(id, data) {
    if (id === 'profile' || id === 'plan') state[id] = data;
    else if (id === 'settings') state.settings = Object.assign({}, DEFAULT_SETTINGS, data);
    else if (id === 'weights' || id === 'gym') state[id] = data;
    else if (id === 'chat') state.chat = data && Array.isArray(data.list) ? data : { list: [] };
    else if (id.startsWith('logs_')) state.logs[id.slice(5)] = data;
    else if (id.startsWith('ph_')) state.photos[id.slice(3)] = data;
  }
  function getDoc(id) { return docsFromState()[id]; }

  const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

  async function init() {
    loadLocal();
    try {
      if (!window.claude || !window.claude.use) return;
      const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]);
      if (!d || !u) return;
      const uid = await u.id();
      if (!uid) return;
      base = 'data/users/' + uid; syncStatus = 'syncing'; emit();
      const snap = await timeout(d.collection(base).get(), 10000);
      if (snap.metadata && snap.metadata.fromCache) { syncStatus = 'offline'; emit(); return; }
      db = d; // writes start only after the server has answered
      const local = docsFromState();
      const seen = new Set();
      for (const doc of snap.docs) {
        seen.add(doc.id);
        const remote = doc.data();
        const mine = local[doc.id];
        if (!mine || (remote.updatedAt || 0) >= (mine.updatedAt || 0)) applyDoc(doc.id, JSON.parse(JSON.stringify(remote)));
        else push(doc.id);
      }
      // Local docs the server has never seen (e.g. created before signing in) get uploaded.
      for (const id in local) if (!seen.has(id) && local[id] && local[id].updatedAt) push(id);
      saveLocal();
      syncStatus = 'synced';
    } catch (_) {
      syncStatus = base ? 'offline' : 'local';
    }
    emit();
  }

  // One write at a time per doc; coalesce rapid saves.
  const pending = new Map(), writing = new Set();
  function push(id) {
    if (!db) return;
    clearTimeout(pending.get(id));
    pending.set(id, setTimeout(() => flush(id), 400));
  }
  async function flush(id) {
    if (writing.has(id)) { push(id); return; }
    const data = getDoc(id);
    if (!data) return;
    writing.add(id);
    try { await timeout(db.doc(base + '/' + id).set(JSON.parse(JSON.stringify(data))), 15000); syncStatus = 'synced'; }
    catch (_) { syncStatus = 'offline'; }
    finally { writing.delete(id); emit(); }
  }
  async function remove(id) {
    if (!db) return;
    try { await db.doc(base + '/' + id).delete(); } catch (_) { /* ignore */ }
  }

  // ---- public API ----
  const now = () => Date.now();
  const api = {
    state, init, onChange: (f) => listeners.add(f),
    get sync() { return syncStatus; },
    get cloud() { return !!db; },
    setProfile(p) { state.profile = Object.assign({}, p, { updatedAt: now() }); saveLocal(); push('profile'); emit(); },
    setPlan(p) { state.plan = Object.assign({}, p, { updatedAt: now() }); saveLocal(); push('plan'); emit(); },
    setSettings(s) { state.settings = Object.assign({}, state.settings, s, { updatedAt: now() }); saveLocal(); push('settings'); emit(); },
    addWeight(kg) {
      const list = state.weights.list.slice();
      const day = new Date().toISOString().slice(0, 10);
      const i = list.findIndex((w) => w.day === day);
      if (i >= 0) list[i] = { day, kg, at: now() }; else list.push({ day, kg, at: now() });
      list.sort((a, b) => a.at - b.at);
      state.weights = { list, updatedAt: now() };
      if (state.profile) state.profile = Object.assign({}, state.profile, { weight: kg, updatedAt: now() });
      saveLocal(); push('weights'); push('profile'); emit();
    },
    saveMachine(m) {
      const list = state.gym.list.filter((x) => x.id !== m.id);
      list.unshift(m);
      state.gym = { list: list.slice(0, 40), updatedAt: now() };
      saveLocal(); push('gym'); emit();
    },
    /** The coach chat (kept short: the newest messages only). */
    setChat(list) { state.chat = { list: list.slice(-80), updatedAt: now() }; saveLocal(); push('chat'); emit(); },
    removeMachine(id) { state.gym = { list: state.gym.list.filter((x) => x.id !== id), updatedAt: now() }; saveLocal(); push('gym'); emit(); },
    addLog(entry) {
      const m = new Date(entry.at).toISOString().slice(0, 7);
      const cur = state.logs[m] || { list: [] };
      state.logs[m] = { list: cur.list.concat([entry]), updatedAt: now() };
      saveLocal(); push('logs_' + m); emit();
    },
    /** Change fields of a saved workout (e.g. its rating). */
    updateLog(id, patch) {
      for (const m in state.logs) {
        const list = (state.logs[m] && state.logs[m].list) || [];
        const i = list.findIndex((l) => l.id === id);
        if (i < 0) continue;
        const next = list.slice(); next[i] = Object.assign({}, list[i], patch);
        state.logs[m] = { list: next, updatedAt: now() };
        saveLocal(); push('logs_' + m); emit();
        return next[i];
      }
      return null;
    },
    allLogs() { return Object.values(state.logs).flatMap((x) => x.list || []).sort((a, b) => b.at - a.at); },
    addPhoto(kind, dataUrl) {
      const id = now().toString(36);
      state.photos[id] = { id, kind, data: dataUrl, at: now(), updatedAt: now() };
      saveLocal(); push('ph_' + id); emit();
      return id;
    },
    removePhoto(id) { delete state.photos[id]; saveLocal(); remove('ph_' + id); emit(); },
    photos() { return Object.values(state.photos).sort((a, b) => a.at - b.at); },
    /** Can this device keep data between visits? (false e.g. for some locally opened files) */
    localOk() { try { const k = LS + '.t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (_) { return false; } },
    /** Everything as one JSON object, for a backup file. */
    exportAll() { return { app: 'FORGE', v: 1, at: now(), state: JSON.parse(JSON.stringify(state)) }; },
    /** Restore a backup made by exportAll (replaces the current data). */
    importAll(obj) {
      if (!obj || obj.app !== 'FORGE' || !obj.state || typeof obj.state !== 'object') throw new Error('bad backup');
      const st = obj.state;
      state.profile = st.profile || null; state.plan = st.plan || null;
      state.settings = Object.assign({}, DEFAULT_SETTINGS, st.settings || {});
      state.weights = st.weights && Array.isArray(st.weights.list) ? st.weights : { list: [] };
      state.gym = st.gym && Array.isArray(st.gym.list) ? st.gym : { list: [] };
      state.chat = st.chat && Array.isArray(st.chat.list) ? st.chat : { list: [] };
      state.logs = st.logs && typeof st.logs === 'object' ? st.logs : {};
      state.photos = st.photos && typeof st.photos === 'object' ? st.photos : {};
      const t = now();
      for (const k of ['profile', 'plan', 'settings', 'weights', 'gym']) if (state[k]) state[k].updatedAt = t;
      if (state.chat.list.length) state.chat.updatedAt = t;
      for (const m in state.logs) state.logs[m].updatedAt = t;
      saveLocal();
      for (const id of Object.keys(docsFromState())) push(id);
      emit();
    },
    async resetAll() {
      const ids = Object.keys(docsFromState());
      for (const k of ['profile', 'plan']) state[k] = null;
      state.weights = { list: [] }; state.gym = { list: [] }; state.chat = { list: [] }; state.logs = {}; state.photos = {};
      state.settings = Object.assign({}, DEFAULT_SETTINGS);
      try { localStorage.removeItem(LS); } catch (_) { /* storage unavailable */ }
      await Promise.all(ids.map(remove));
      emit();
    },
  };
  window.FORGE = window.FORGE || {};
  window.FORGE.store = api;
})();
