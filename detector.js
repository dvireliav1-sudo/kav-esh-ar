// Person detection in its own thread, so the game can draw at the screen's full frame rate.
// Classic worker (not a module): MediaPipe's loader needs importScripts, which module workers lack.
let lm = null, far = null, // lm: whole picture, tracks people nearby. far: cut-outs at full camera resolution, for people 5-10 m away
   oc = null, octx = null;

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

self.onmessage = async e => {
  const m = e.data;
  if (m.t === 'init') {
    try {
      const { FilesetResolver, PoseLandmarker } = await import(m.base + 'vendor/vision_bundle.mjs');
      const fs = await FilesetResolver.forVisionTasks(m.base + 'vendor/wasm');
      const opts = d => ({ baseOptions: { modelAssetPath: m.base + 'models/pose_landmarker_lite.task', delegate: d }, runningMode: 'VIDEO', numPoses: 3, minPoseDetectionConfidence: .6, minPosePresenceConfidence: .6, minTrackingConfidence: .5 });
      let gpu = true;
      try { lm = await PoseLandmarker.createFromOptions(fs, opts('GPU')); }
      catch { gpu = false; lm = await PoseLandmarker.createFromOptions(fs, opts('CPU')); }
      try { far = await PoseLandmarker.createFromOptions(fs, { ...opts(gpu ? 'GPU' : 'CPU'), runningMode: 'IMAGE', numPoses: 2, minPoseDetectionConfidence: .5 }); } catch { far = null; }
      // first run is slow (the graphics programs get built), so do it before the match and not during it
      try { const c = new OffscreenCanvas(256, 144); c.getContext('2d').fillRect(0, 0, 256, 144); lm.detectForVideo(c, 1); if (far) { const q = new OffscreenCanvas(320, 320); q.getContext('2d').fillRect(0, 0, 320, 320); far.detect(q); } } catch {}
      postMessage({ t: 'ready', gpu, far: !!far });
    } catch (err) { postMessage({ t: 'fail', e: String(err && err.message || err) }); }
    return;
  }
  if (m.t === 'frame') {
    const bmp = m.bmp;
    let poses = [], labs = [];
    try {
      const r = m.crop && far ? far.detect(bmp) : lm.detectForVideo(bmp, m.ts);
      poses = r.landmarks || [];
      if (poses.length) {
        const w = 128, h = Math.max(1, Math.round(128 * bmp.height / bmp.width));
        if (!oc) { oc = new OffscreenCanvas(w, h); octx = oc.getContext('2d', { willReadFrequently: true }); }
        if (oc.width !== w || oc.height !== h) { oc.width = w; oc.height = h; }
        octx.drawImage(bmp, 0, 0, w, h);
        const img = octx.getImageData(0, 0, w, h).data;
        labs = poses.map(L => torsoLab(L, img, w, h));
      }
    } catch {}
    try { bmp.close(); } catch {}
    postMessage({ t: 'res', ts: m.ts, crop: m.crop || null, poses: poses.map(L => L.map(p => [p.x, p.y, p.visibility ?? 1])), labs });
  }
};
