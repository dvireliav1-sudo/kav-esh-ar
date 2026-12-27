/* FORGE — camera: live in-app viewfinder when the page is allowed to use the camera,
 * otherwise the phone's own camera through <input capture>. */
(function () {
  'use strict';
  let denied = false;

  function liveAllowed() {
    if (denied || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.isSecureContext) return false;
    try {
      const fp = document.permissionsPolicy || document.featurePolicy;
      if (fp && fp.allowsFeature && !fp.allowsFeature('camera')) return false;
    } catch (_) { /* unknown → try */ }
    return true;
  }

  /** Opens a full-screen viewfinder. Resolves a JPEG Blob, null if the user closed it, or 'unavailable'. */
  async function live() {
    if (!liveAllowed()) return 'unavailable';
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    } catch (e) {
      denied = true; // NotAllowedError / SecurityError / NotFoundError: don't ask again this session
      return 'unavailable';
    }
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.className = 'cam';
      el.innerHTML = `<video playsinline muted autoplay></video>
        <div class="cam-frame"><i></i><i></i><i></i><i></i></div>
        <div class="cam-tip">כוונו את המתקן כולו לתוך המסגרת</div>
        <div class="cam-bar"><button class="cam-x" aria-label="סגירה">✕</button><button class="cam-shot" aria-label="צילום"><span></span></button><button class="cam-flip" aria-label="החלפת מצלמה">⟲</button></div>`;
      document.body.append(el);
      const video = el.querySelector('video');
      let facing = 'environment';
      const attach = (s) => { stream = s; video.srcObject = s; video.play().catch(() => {}); };
      attach(stream);
      const done = (v) => { try { stream.getTracks().forEach((t) => t.stop()); } catch (_) { /* ignore */ } el.remove(); resolve(v); };
      el.querySelector('.cam-x').onclick = () => done(null);
      el.querySelector('.cam-flip').onclick = async () => {
        facing = facing === 'environment' ? 'user' : 'environment';
        try { stream.getTracks().forEach((t) => t.stop()); attach(await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false })); } catch (_) { /* keep */ }
      };
      el.querySelector('.cam-shot').onclick = () => {
        const w = video.videoWidth, h = video.videoHeight;
        if (!w || !h) return;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(video, 0, 0, w, h);
        el.classList.add('flash');
        c.toBlob((b) => done(b), 'image/jpeg', 0.9);
      };
    });
  }

  window.FORGE = window.FORGE || {};
  window.FORGE.camera = { live, liveAllowed };
})();
