/* FORGE — the website version: offline copy (service worker) and "install as an app" (Android Chrome). Not loaded inside Claude. */
(function () {
  'use strict';
  let ev = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  if ('serviceWorker' in navigator && window.isSecureContext && !window.claude && !window.ForgeAndroid) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ev = e; FORGE.appApi && FORGE.appApi.refresh(); });
  addEventListener('appinstalled', () => { ev = null; FORGE.appApi && FORGE.appApi.toast('FORGE הותקנה במסך הבית 🔥'); FORGE.appApi && FORGE.appApi.refresh(); });
  window.FORGE = window.FORGE || {};
  window.FORGE.install = {
    /** 'prompt' = Chrome can install now; 'ios' = iPhone (Share → Add to Home Screen); 'menu' = use the browser menu; null = already an app. */
    mode() {
      if (standalone() || window.claude || window.ForgeAndroid) return null;
      if (ev) return 'prompt';
      return /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'ios' : 'menu';
    },
    async run() {
      if (!ev) return false;
      ev.prompt();
      const r = await ev.userChoice.catch(() => null);
      ev = null;
      return !!(r && r.outcome === 'accepted');
    },
  };
})();
