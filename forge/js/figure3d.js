/* FORGE — 3D exercise simulation (three.js, bundled in vendor/). One shared WebGL renderer; the canvas moves to whichever stage is shown.
 * Uses the same poses as figure.js (side-plane angles + optional abduction), solved in 3D with left/right limbs.
 * The fixed point of each exercise (feet on the floor, hands on the bar…) stays put; the camera never moves on its own.
 * Falls back to the 2D figure when WebGL or the module can't load. */
(function () {
  'use strict';
  const F = FORGE.figure, L = F.L, FLOOR = F.FLOOR;
  const SW = 19, HW = 9;              // shoulder / hip half-width, in pose units (100 units = 1 m)
  const rad = (d) => (d * Math.PI) / 180;
  let threeP = null;
  // three.js: from vendor/, or — in the single-file version — from the source embedded in the page
  const threeUrl = () => {
    const src = document.getElementById('three-src');
    return src ? URL.createObjectURL(new Blob([src.textContent], { type: 'text/javascript' })) : new URL('vendor/three.module.min.js', document.baseURI).href;
  };
  const loadThree = () => (threeP ||= import(threeUrl()));
  let T = null, R = null;             // three module, renderer context
  let cur = null;                     // active stage
  let last = null;                    // last built scene, reused when the same exercise is shown again (no flicker between sets)

  // ---------- 3D pose solver (pose units, screen-style y down; converted to meters at the end) ----------
  function solve3(p) {
    const dir = (len, th, ab, side) => [len * Math.sin(rad(th)) * Math.cos(rad(ab || 0)), len * Math.cos(rad(th)) * Math.cos(rad(ab || 0)), len * Math.sin(rad(ab || 0)) * side];
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const hip = [0, 0, 0];
    const up = 180 - p.t;
    const sh = add(hip, dir(L.torso, up, 0, 1));
    const neck = add(sh, dir(L.neck * 0.9, up, 0, 1));
    const head = add(sh, dir(L.neck + L.head, up, 0, 1));
    const a1 = p.a, a2 = p.a2 || p.a, l1 = p.l, l2 = p.l2 || p.l;
    const arm = (v, side) => {
      const s = [sh[0], sh[1], SW * side];
      const e = add(s, dir(L.ua, v[0], v[2], side));
      return [s, e, add(e, dir(L.fa, v[0] + v[1], v[3] ?? v[2], side))];
    };
    const leg = (v, side) => {
      const h = [0, 0, HW * side];
      const k = add(h, dir(L.th, v[0], v[2], side));
      const an = add(k, dir(L.sh, v[0] - v[1], v[2], side));
      const ft = add(an, dir(L.foot, v[0] - v[1] + 90 - (p.toe || 0), 0, side));
      return [h, k, an, ft];
    };
    const [s1, e1, h1] = arm(a1, 1), [s2, e2, h2] = arm(a2, -1);
    const [hp1, k1, an1, t1] = leg(l1, 1), [hp2, k2, an2, t2] = leg(l2, -1);
    const J = { hip, sh, neck, head, s1, e1, h1, s2, e2, h2, hp1, k1, an1, t1, hp2, k2, an2, t2 };
    let dy = 0;
    const anc = p.anchor || { floor: ['feet'] };
    if (anc.hip !== undefined) dy = anc.hip;
    else if (anc.hands !== undefined) dy = anc.hands - Math.min(h1[1], h2[1]);
    else {
      const ys = [];
      for (const c of anc.floor) {
        if (c === 'feet') ys.push(an1[1] + 4, an2[1] + 4, t1[1] + 2, t2[1] + 2);
        if (c === 'hands') ys.push(h1[1] + 3, h2[1] + 3);
        if (c === 'shoulder') ys.push(sh[1] + 8);
        if (c === 'hip') ys.push(hip[1] + 9);
        if (c === 'knees') ys.push(k1[1] + 6, k2[1] + 6);
      }
      dy = FLOOR - Math.max(...ys);
    }
    let dx = p.x || 0;
    const r = F.refX(anc, J);
    if (p.refX != null && r != null) dx = p.refX - r;
    const out = {};
    for (const k in J) out[k] = [(J[k][0] + dx) / 100, (FLOOR - (J[k][1] + dy)) / 100, J[k][2] / 100];
    out._ref = r != null ? r + dx : null;
    return out;
  }
  const P2 = (x, y) => [(x - F.CX) / 100, (FLOOR - y) / 100];

  // ---------- renderer (created once) ----------
  function initRenderer() {
    const canvas = document.createElement('canvas');
    canvas.className = 'fig3d';
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default', preserveDrawingBuffer: false });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(30, 1.2, 0.1, 20);
    scene.add(new T.HemisphereLight(0xfff4ec, 0x2a1a12, 0.9));
    const key = new T.DirectionalLight(0xfff5ea, 2.1);
    key.position.set(2.0, 4.5, 3.0); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 2.3, bottom: -0.6, near: 1, far: 10 });
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
    scene.add(key, key.target);
    const rim = new T.DirectionalLight(0xff7a2a, 1.6); rim.position.set(-3, 2.6, -2.5); scene.add(rim);
    const fill = new T.DirectionalLight(0xb8c4ff, 0.45); fill.position.set(-2.5, 1.2, 3); scene.add(fill);
    const disc = new T.Mesh(new T.CircleGeometry(1.5, 72), new T.MeshStandardMaterial({ color: 0x0e0e11, roughness: 1 }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = -0.002; disc.receiveShadow = true; scene.add(disc);
    const ring = new T.Mesh(new T.RingGeometry(1.46, 1.5, 96), new T.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.35, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.004; scene.add(ring);
    const M = {
      skin: new T.MeshStandardMaterial({ color: 0xc8906e, roughness: 0.52, metalness: 0 }),
      skinP: new T.MeshStandardMaterial({ color: 0xff7a3a, roughness: 0.45, emissive: 0xff4a00, emissiveIntensity: 0.5 }),
      skinS: new T.MeshStandardMaterial({ color: 0xd88a60, roughness: 0.5, emissive: 0x8a2c00, emissiveIntensity: 0.3 }),
      cloth: new T.MeshStandardMaterial({ color: 0x18181c, roughness: 0.85 }),
      clothP: new T.MeshStandardMaterial({ color: 0x5a1c06, roughness: 0.8, emissive: 0xff4a00, emissiveIntensity: 0.4 }),
      clothS: new T.MeshStandardMaterial({ color: 0x3a160a, roughness: 0.8, emissive: 0x8a2c00, emissiveIntensity: 0.3 }),
      hair: new T.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.75 }),
      eye: new T.MeshStandardMaterial({ color: 0x120c0a, roughness: 0.25 }),
      brow: new T.MeshStandardMaterial({ color: 0x24170f, roughness: 0.9 }),
      lip: new T.MeshStandardMaterial({ color: 0xa8604c, roughness: 0.6 }),
      shoe: new T.MeshStandardMaterial({ color: 0x232327, roughness: 0.6 }),
      sole: new T.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.6 }),
      metal: new T.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.28, metalness: 0.85 }),
      plate: new T.MeshStandardMaterial({ color: 0x1c1c21, roughness: 0.55, metalness: 0.3 }),
      plateRim: new T.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.5, metalness: 0.2 }),
      pad: new T.MeshStandardMaterial({ color: 0x2c2c33, roughness: 0.7 }),
      frame: new T.MeshStandardMaterial({ color: 0x43434d, roughness: 0.45, metalness: 0.6 }),
      mat: new T.MeshStandardMaterial({ color: 0x3b1a0b, roughness: 0.95 }),
      cable: new T.MeshStandardMaterial({ color: 0x8d8d98, roughness: 0.5, metalness: 0.5 }),
    };
    R = { renderer, canvas, scene, camera, key, M, root: null, raf: 0, ro: null, w: 0, h: 0 };
    // drag to rotate (only when the user drags; the view never moves by itself)
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { if (!cur) return; drag = { x: e.clientX, az: cur.az }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!drag || !cur) return; cur.az = drag.az - (e.clientX - drag.x) * 0.012; if (last) last.az = cur.az; });
    const end = () => { drag = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  }

  // ---------- geometry helpers ----------
  const lathe = (pts, seg = 32) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
  const GEO = {};
  function geos() {
    if (GEO.uarm) return GEO;
    GEO.uarm = lathe([[0.001, -0.03], [0.044, 0.0], [0.05, 0.18], [0.055, 0.45], [0.047, 0.78], [0.038, 0.97], [0.001, 1.03]]);
    GEO.farm = lathe([[0.001, -0.03], [0.037, 0.0], [0.045, 0.2], [0.041, 0.5], [0.03, 0.88], [0.026, 0.98], [0.001, 1.0]]);
    GEO.thigh = lathe([[0.001, -0.05], [0.074, 0.0], [0.08, 0.16], [0.074, 0.5], [0.058, 0.86], [0.05, 0.98], [0.001, 1.05]]);
    GEO.shin = lathe([[0.001, -0.03], [0.049, 0.0], [0.057, 0.22], [0.05, 0.5], [0.034, 0.86], [0.029, 0.98], [0.001, 1.02]]);
    GEO.sleeve = lathe([[0.08, -0.05], [0.086, 0.12], [0.082, 0.33], [0.001, 0.34]]);
    // torso: y 0 = hip line, 1 = shoulder line; radius in meters (scaled by depth x / width z)
    GEO.lower = lathe([[0.001, -0.15], [0.1, -0.14], [0.142, -0.06], [0.146, 0.04], [0.134, 0.2], [0.124, 0.36], [0.128, 0.5], [0.001, 0.52]], 40);
    GEO.upper = lathe([[0.001, 0.4], [0.112, 0.42], [0.13, 0.5], [0.148, 0.58], [0.164, 0.7], [0.171, 0.82], [0.166, 0.9], [0.138, 0.97], [0.086, 1.03], [0.056, 1.07], [0.001, 1.085]], 40);
    GEO.shorts = lathe([[0.001, -0.17], [0.108, -0.16], [0.148, -0.05], [0.15, 0.06], [0.138, 0.17], [0.132, 0.22], [0.001, 0.23]], 40);
    GEO.sphere = new T.SphereGeometry(1, 32, 24);
    GEO.neck = new T.CylinderGeometry(0.05, 0.058, 1, 24).translate(0, 0.5, 0);
    GEO.foot = new T.CapsuleGeometry(0.038, 0.13, 8, 16).translate(0, 0.065, 0);
    GEO.soleG = new T.BoxGeometry(0.085, 0.2, 0.012).translate(0, 0.07, 0);
    GEO.box = new T.BoxGeometry(1, 1, 1);
    GEO.cyl = new T.CylinderGeometry(1, 1, 1, 24);
    GEO.cylY = new T.CylinderGeometry(1, 1, 1, 24).translate(0, 0.5, 0);
    GEO.hex = new T.CylinderGeometry(1, 1, 1, 6);
    return GEO;
  }
  const V = (a) => new T.Vector3(a[0], a[1], a[2]);
  const ZREF = () => new T.Vector3(0, 0, 1);
  const _m = () => new T.Matrix4();
  /** Orient an object so its local +y runs from a to b (local +x = "front" in the side plane). */
  function along(obj, a, b, scaleLen = true) {
    const A = V(a), B = V(b);
    const y = B.clone().sub(A); const len = y.length() || 1e-6; y.divideScalar(len);
    let x = new T.Vector3().crossVectors(y, ZREF());
    if (x.lengthSq() < 1e-6) x = new T.Vector3(1, 0, 0);
    x.normalize();
    const z = new T.Vector3().crossVectors(x, y).normalize();
    obj.quaternion.setFromRotationMatrix(_m().makeBasis(x, y, z));
    obj.position.copy(A);
    if (scaleLen) obj.scale.y = len;
    return len;
  }
  function mesh(geo, mat, shadow = true) { const m = new T.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
  const ell = (mat, sx, sy, sz, x = 0, y = 0, z = 0) => { const m = mesh(GEO.sphere, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m; };

  // ---------- body ----------
  const PART_OF = { chest: 'upper', lats: 'upper', traps: 'neck', shoulders: 'delt', biceps: 'uarm', triceps: 'uarm', forearms: 'farm', abs: 'lower', obliques: 'lower', lowerback: 'lower', glutes: 'shorts', quads: 'thigh', hamstrings: 'thigh', calves: 'shin' };
  function partMats(ex) {
    const lvl = {};
    for (const m of ex.secondary || []) if (PART_OF[m]) lvl[PART_OF[m]] = 1;
    for (const m of ex.primary || []) if (PART_OF[m]) lvl[PART_OF[m]] = 2;
    if ((ex.primary || []).includes('traps') || (ex.secondary || []).includes('traps')) lvl.upper = Math.max(lvl.upper || 0, 1);
    const { M } = R;
    return (part) => {
      const l = lvl[part] || 0;
      if (part === 'shorts') return l === 2 ? M.clothP : l === 1 ? M.clothS : M.cloth;
      return l === 2 ? M.skinP : l === 1 ? M.skinS : M.skin;
    };
  }
  function buildBody(ex, sex) {
    const G = geos(), M = R.M, mat = partMats(ex), f = sex === 'f';
    const g = new T.Group();
    const b = {};
    const add = (k, m) => { b[k] = m; g.add(m); return m; };
    // torso (oriented hip -> shoulders); width along z, depth along local x
    b.torso = new T.Group(); g.add(b.torso);
    b.tin = new T.Group(); b.torso.add(b.tin);           // stretched along the spine each frame
    const tz = f ? 0.9 : 1;
    const lower = mesh(G.lower, mat('lower')); lower.scale.set(0.66, 1, tz * (f ? 1.0 : 0.94)); b.tin.add(lower);
    const upper = mesh(G.upper, mat('upper')); upper.scale.set(0.6, 1, tz * (f ? 0.98 : 1.1)); b.tin.add(upper);
    if (f) { const top = mesh(G.upper, M.cloth); top.scale.set(0.64, 0.4, 1.0); top.position.y = 0.55; b.tin.add(top); }
    const shorts = mesh(G.shorts, mat('shorts')); shorts.scale.set(0.7, 1, tz * (f ? 1.05 : 1)); b.tin.add(shorts);
    // chest, glutes, shoulder caps: in meters, placed each frame relative to the torso length
    b.pecs = [];
    b.glutes = [1, -1].map((s) => { const m = ell(mat('shorts'), 0.066, 0.078, 0.066); m.userData.z = 0.058 * s; b.torso.add(m); return m; });
    add('neck', mesh(G.neck, mat('neck')));
    // head: skull, jaw, face
    b.head = new T.Group(); g.add(b.head);
    b.head.add(ell(M.skin, 0.084, 0.1, 0.08));
    b.head.add(ell(M.skin, 0.066, 0.055, 0.066, 0.016, -0.05, 0));                     // jaw
    b.head.add(ell(M.skin, 0.018, 0.026, 0.015, 0.083, -0.012, 0));                    // nose
    for (const s of [1, -1]) {
      b.head.add(ell(M.eye, 0.008, 0.011, 0.011, 0.077, 0.012, 0.03 * s));            // eyes
      const brow = mesh(G.box, M.brow); brow.scale.set(0.01, 0.007, 0.03); brow.position.set(0.079, 0.032, 0.031 * s); b.head.add(brow);
      b.head.add(ell(M.skin, 0.013, 0.025, 0.01, -0.004, -0.008, 0.08 * s));           // ears
    }
    const lips = mesh(G.box, M.lip); lips.scale.set(0.01, 0.007, 0.032); lips.position.set(0.075, -0.06, 0); b.head.add(lips);
    if (f) {
      b.head.add(ell(M.hair, 0.09, 0.09, 0.086, -0.012, 0.03, 0));
      b.head.add(ell(M.hair, 0.032, 0.075, 0.03, -0.1, -0.03, 0));                     // ponytail
    } else {
      b.head.add(ell(M.hair, 0.088, 0.066, 0.085, -0.01, 0.045, 0));                   // short hair
    }
    for (const side of ['1', '2']) {
      add('delt' + side, ell(mat('delt'), 0.056, 0.082, 0.06));
      add('uarm' + side, mesh(G.uarm, mat('uarm')));
      add('elbow' + side, mesh(G.sphere, mat('farm'))).scale.setScalar(0.038);
      add('farm' + side, mesh(G.farm, mat('farm')));
      const hand = new T.Group();
      hand.add(ell(M.skin, 0.036, 0.05, 0.02, 0, 0.035, 0));                            // palm + fingers
      hand.add(ell(M.skin, 0.012, 0.024, 0.012, 0.03, 0.02, 0));                        // thumb
      add('hand' + side, hand);
      add('thigh' + side, mesh(G.thigh, mat('thigh')));
      add('sleeve' + side, mesh(G.sleeve, mat('shorts')));
      add('knee' + side, mesh(G.sphere, mat('shin'))).scale.setScalar(0.049);
      add('shin' + side, mesh(G.shin, mat('shin')));
      const ft = new T.Group(); ft.add(mesh(G.foot, M.shoe)); const so = mesh(G.soleG, M.sole); so.position.set(-0.035, 0, 0); ft.add(so);
      add('foot' + side, ft);
    }
    return { g, b };
  }
  function poseBody(B, J) {
    const b = B.b;
    const tl = along(b.torso, J.hip, J.sh, false);
    b.tin.scale.y = tl;
    for (const m of b.pecs) m.position.set(0.066, 0.77 * tl, m.userData.z);
    for (const m of b.glutes) m.position.set(-0.058, -0.03 * tl, m.userData.z);
    along(b.neck, J.sh, J.neck, false); b.neck.scale.set(1, V(J.neck).sub(V(J.sh)).length() + 0.02, 1);
    along(b.head, J.head, [2 * J.head[0] - J.sh[0], 2 * J.head[1] - J.sh[1], J.head[2]], false);
    for (const s of ['1', '2']) {
      const S = J['s' + s], E = J['e' + s], H = J['h' + s], HP = J['hp' + s], K = J['k' + s], A = J['an' + s], TO = J['t' + s];
      // shoulder cap follows the upper arm and sits a little down it, so it reads as a muscle, not a ball joint
      along(b['delt' + s], S, E, false);
      const dv = V(E).sub(V(S)).normalize();
      b['delt' + s].position.set(S[0] + dv.x * 0.03, S[1] + dv.y * 0.03 + 0.006, S[2] + dv.z * 0.03);
      along(b['uarm' + s], S, E);
      b['elbow' + s].position.set(E[0], E[1], E[2]);
      along(b['farm' + s], E, H);
      along(b['hand' + s], H, [H[0] + (H[0] - E[0]), H[1] + (H[1] - E[1]), H[2] + (H[2] - E[2])], false);
      along(b['thigh' + s], HP, K);
      along(b['sleeve' + s], HP, K);
      b['knee' + s].position.set(K[0], K[1], K[2]);
      along(b['shin' + s], K, A);
      along(b['foot' + s], [A[0], A[1] - 0.025, A[2]], [TO[0], TO[1] - 0.02, TO[2]], false);
    }
  }

  // ---------- props ----------
  function buildProps(ex, J0) {
    const G = geos(), M = R.M, items = [];
    const stat = (obj) => { items.push({ obj }); return obj; };
    const dyn = (obj, update) => { items.push({ obj, update }); return obj; };
    const box = (mat, w, h, d, x, y, z = 0) => { const m = mesh(G.box, mat); m.scale.set(w, h, d); m.position.set(x, y, z); return m; };
    const handsMid = (J) => [(J.h1[0] + J.h2[0]) / 2, (J.h1[1] + J.h2[1]) / 2, (J.h1[2] + J.h2[2]) / 2];
    const barAlongZ = (mat, r, len) => { const m = mesh(G.cyl, mat); m.rotation.x = Math.PI / 2; m.scale.set(r, len, r); return m; };
    for (const pr of ex.props || []) {
      switch (pr.type) {
        case 'bench': {
          const g = new T.Group();
          const [x0, y0] = P2(pr.x, pr.y), [x1] = P2(pr.x + pr.w, pr.y);
          g.add(box(M.pad, x1 - x0, 0.08, 0.3, (x0 + x1) / 2, y0 - 0.04));
          for (const x of [x0 + 0.1, x1 - 0.1]) g.add(box(M.frame, 0.05, y0 - 0.08, 0.26, x, (y0 - 0.08) / 2));
          stat(g); break;
        }
        case 'seat': {
          const g = new T.Group(); const w = pr.w || 44;
          const [x0, y0] = P2(pr.x, pr.y), [x1] = P2(pr.x + w, pr.y);
          g.add(box(M.pad, x1 - x0, 0.08, 0.36, (x0 + x1) / 2, y0 - 0.04));
          g.add(box(M.frame, 0.06, y0 - 0.08, 0.06, (x0 + x1) / 2, (y0 - 0.08) / 2));
          g.add(box(M.frame, 0.5, 0.04, 0.4, (x0 + x1) / 2, 0.02));
          if (pr.back) {
            const a = P2(pr.back[0], pr.back[1]), b2 = P2(pr.back[2], pr.back[3]);
            const bk = mesh(G.box, M.pad); const o = new T.Group(); o.add(bk);
            const len = along(o, [a[0] - 0.04, a[1], 0], [b2[0] - 0.04, b2[1], 0], false);
            bk.scale.set(0.07, len, 0.36); bk.position.y = len / 2; g.add(o);
          }
          stat(g); break;
        }
        case 'bar': {
          const g = new T.Group(); const y = P2(0, pr.y)[1]; const x = (J0.h1[0] + J0.h2[0]) / 2;
          const bar = barAlongZ(M.metal, 0.016, 1.3); bar.position.set(x, y, 0); g.add(bar);
          for (const z of [-0.65, 0.65]) g.add(box(M.frame, 0.06, y + 0.15, 0.06, x, (y + 0.15) / 2, z));
          stat(g); break;
        }
        case 'cable': {
          const [x, y] = P2(pr.x, pr.y);
          const g = new T.Group();
          const pul = mesh(new T.TorusGeometry(0.06, 0.018, 10, 24), M.frame); pul.position.set(x, y, 0); g.add(pul);
          const colTop = pr.y < 100 ? P2(0, 14)[1] : y + 0.05;
          g.add(box(M.frame, 0.08, colTop, 0.08, x + (pr.y < 100 ? 0.05 : 0.08), colTop / 2));
          stat(g);
          const line = mesh(G.cylY, M.cable, false);
          dyn(line, (J) => { const l = along(line, [x, y, 0], handsMid(J), false); line.scale.set(0.006, l, 0.006); });
          break;
        }
        case 'barbell': case 'barbellBack': {
          const g = new T.Group();
          const bar = barAlongZ(M.metal, 0.014, 1.75); g.add(bar);
          for (const s of [-1, 1]) {
            const pl = barAlongZ(M.plate, 0.16, 0.05); pl.position.z = 0.6 * s; g.add(pl);
            const rim = mesh(new T.TorusGeometry(0.155, 0.012, 8, 40), M.plateRim); rim.position.z = 0.6 * s + 0.026 * s; g.add(rim);
            const col = barAlongZ(M.metal, 0.03, 0.04); col.position.z = 0.55 * s; g.add(col);
          }
          if (pr.type === 'barbell') dyn(g, (J) => { const m = handsMid(J); g.position.set(m[0], m[1], 0); });
          else dyn(g, (J) => { g.position.set(J.sh[0] - 0.03, J.sh[1] + 0.02, 0); });
          break;
        }
        case 'dumbbell': {
          for (const s of ['1', '2']) {
            if (s === '2' && ex.oneHand) continue;
            const g = new T.Group();
            g.add(barAlongZ(M.metal, 0.014, 0.16));
            for (const k of [-1, 1]) { const h = mesh(G.hex, M.plate); h.rotation.x = Math.PI / 2; h.scale.set(0.05, 0.07, 0.05); h.position.z = 0.1 * k; g.add(h); }
            dyn(g, (J) => { const H = J['h' + s], E = J['e' + s]; g.position.set(H[0] + (H[0] - E[0]) * 0.12, H[1] + (H[1] - E[1]) * 0.12, H[2]); });
          }
          break;
        }
        case 'handle': {
          const bar = mesh(G.cylY, M.metal);
          dyn(bar, (J) => {
            const a = V(J.h1), c = V(J.h2), d = c.clone().sub(a).normalize();
            const s = a.clone().addScaledVector(d, -0.12), e = c.clone().addScaledVector(d, 0.12);
            const l = along(bar, s.toArray(), e.toArray(), false); bar.scale.set(0.014, l, 0.014);
          });
          break;
        }
        case 'platform': {
          const pl = mesh(G.box, M.frame);
          dyn(pl, (J) => {
            const A = J.an1, Tt = J.t1; const fx = Tt[0] - A[0], fy = Tt[1] - A[1];
            const n = Math.hypot(fx, fy) || 1; const nx = -fy / n, ny = fx / n; // sole side
            const c = [A[0] + fx * 0.4 - nx * 0.04, A[1] + fy * 0.4 - ny * 0.04, 0];
            along(pl, [c[0] - fx * 1.2, c[1] - fy * 1.2, 0], [c[0] + fx * 1.2, c[1] + fy * 1.2, 0], false);
            pl.position.set(c[0], c[1], 0); pl.scale.set(0.04, n * 2.6 + 0.1, 0.62);
          });
          break;
        }
        case 'pad': {
          const r = barAlongZ(M.pad, 0.055, 0.42);
          dyn(r, (J) => { const A = J.an1, K = J.k1; r.position.set(A[0] + (A[0] - K[0]) * -0.15 + 0.05, A[1] + 0.05, 0); });
          break;
        }
        case 'mat': stat(box(M.mat, 1.7, 0.012, 0.66, 0, 0.006)); break;
        case 'step': { const [x0, y0] = P2(pr.x, pr.y), [x1] = P2(pr.x + pr.w, pr.y); stat(box(M.pad, x1 - x0, y0, 0.4, (x0 + x1) / 2, y0 / 2)); break; }
        case 'wall': { const [x0] = P2(pr.x, 0); stat(box(M.pad, 0.08, 2.0, 1.4, x0 - 0.04, 1.0)); break; }
        case 'table': {
          const g = new T.Group(); const y = P2(0, pr.y)[1]; const x0 = P2(pr.x, 0)[0], x1 = P2(pr.x + 96, 0)[0];
          g.add(box(M.pad, x1 - x0, 0.05, 0.9, (x0 + x1) / 2, y + 0.025));
          for (const x of [x0 + 0.05, x1 - 0.05]) for (const dz of [-0.4, 0.4]) g.add(box(M.frame, 0.04, y, 0.04, x, y / 2, dz));
          stat(g); break;
        }
        case 'pbars': {
          const g = new T.Group(); const y = P2(0, pr.y)[1]; const xa = P2(pr.x1, 0)[0], xb = P2(pr.x2, 0)[0];
          for (const z of [-0.26, 0.26]) {
            const bar = mesh(G.cyl, M.metal); bar.rotation.z = Math.PI / 2; bar.scale.set(0.02, xb - xa, 0.02); bar.position.set((xa + xb) / 2, y, z); g.add(bar);
            for (const x of [xa + 0.08, xb - 0.08]) g.add(box(M.frame, 0.05, y, 0.05, x, y / 2, z));
          }
          stat(g); break;
        }
        case 'incline': {
          const a = P2(pr.x, pr.y), b2 = P2(pr.x2, pr.y2);
          const o = new T.Group(); const pd = mesh(G.box, M.pad); o.add(pd);
          const len = along(o, [a[0], a[1], 0], [b2[0], b2[1], 0], false); pd.scale.set(0.08, len, 0.32); pd.position.y = len / 2;
          const g = new T.Group(); g.add(o); g.add(box(M.frame, 0.05, b2[1], 0.05, b2[0] + 0.05, b2[1] / 2)); g.add(box(M.frame, 0.05, a[1], 0.05, a[0], a[1] / 2));
          stat(g); break;
        }
      }
    }
    return items;
  }

  // ---------- stage ----------
  function posed(ex, k, ref, sp) { const p = F.mix(ex.A, ex.B || ex.A, k); p.refX = ref; p.span = sp; return solve3(F.brace(p)); }
  // Framing: a bounding sphere around everything that moves during the rep (and the equipment), so the view never
  // clips the head or the bar and stays the same size whatever angle the user rotates to.
  function fit(ex, ref, sp) {
    const pts = [];
    const bb = ((ex.props || []).find((p) => p.type === 'barbell' || p.type === 'barbellBack') || {}).type;
    for (const k of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      const J = posed(ex, k, ref, sp);
      for (const key in J) if (key[0] !== '_') pts.push(J[key]);
      pts.push([J.head[0], J.head[1] + 0.13, 0]);
      const tx = J.sh[0] - J.hip[0], ty = J.sh[1] - J.hip[1], tl = Math.hypot(tx, ty) || 1;
      pts.push([J.hip[0] - (tx / tl) * 0.17, J.hip[1] - (ty / tl) * 0.17, 0]);          // pelvis / glutes
      if (bb) { const c = bb === 'barbellBack' ? J.sh : [(J.h1[0] + J.h2[0]) / 2, (J.h1[1] + J.h2[1]) / 2]; pts.push([c[0], c[1] + 0.17, 0], [c[0], c[1] - 0.17, 0]); }
    }
    const wide = (ex.props || []).some((p) => p.type === 'barbell' || p.type === 'barbellBack' || p.type === 'bar' || p.type === 'pbars');
    for (const pr of ex.props || []) {
      if (pr.type === 'cable' || pr.type === 'bar' || pr.type === 'table' || pr.type === 'pbars') pts.push([P2(pr.x || pr.x1 || 0, 0)[0], P2(0, pr.y)[1] + 0.06, 0]);
      if (pr.type === 'bench' || pr.type === 'seat' || pr.type === 'step') pts.push(P2(pr.x, pr.y).concat(0), P2(pr.x + (pr.w || 44), pr.y).concat(0));
    }
    let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
    for (const p of pts) for (let i = 0; i < 2; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
    lo[1] = Math.min(lo[1], 0);
    const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, zr = wide ? 0.5 : 0.24;
    let r = 0;
    for (const p of pts.concat([[lo[0], lo[1], 0], [hi[0], lo[1], 0]])) r = Math.max(r, Math.hypot(p[0] - cx, p[1] - cy, zr));
    return { cx, cy, r: Math.max(r + 0.08, 0.6) };            // + body thickness around the joint skeleton
  }
  function draw(now) {
    const ex = cur.ex;
    const k = cur.still ? 0.5 : F.phaseK(now - cur.t0, ex);
    const J = posed(ex, k, cur.ref, cur.span);
    poseBody(cur.body, J);
    for (const it of cur.props) it.update && it.update(J);
    const { camera } = R, f = cur.fit;
    const half = Math.min(rad(camera.fov / 2), Math.atan(Math.tan(rad(camera.fov / 2)) * camera.aspect));
    const d = (f.r / Math.sin(half)) * 1.02;
    camera.position.set(f.cx + Math.sin(cur.az) * d * Math.cos(cur.el), f.cy + d * Math.sin(cur.el), Math.cos(cur.az) * d * Math.cos(cur.el));
    camera.lookAt(f.cx, f.cy, 0);
    R.renderer.render(R.scene, camera);
  }
  function frame(now) {
    R.raf = 0;
    if (!cur) return;
    if (!cur.container.isConnected) { stop(); return; }
    draw(now);
    R.raf = requestAnimationFrame(frame);
  }
  function resize(force) {
    if (!cur) return;
    const w = Math.round(cur.container.clientWidth) || 300, h = Math.round(cur.container.clientHeight) || Math.round(w * 0.92);
    if (!force && w === R.w && h === R.h) return;        // resizing clears the canvas: only when the size really changed
    R.w = w; R.h = h;
    R.renderer.setSize(w, h, false);
    R.camera.aspect = w / h; R.camera.updateProjectionMatrix();
    draw(performance.now());                             // repaint at once, so there is never a blank frame
  }
  function stop() {
    if (R && R.raf) cancelAnimationFrame(R.raf);
    if (R) { R.raf = 0; R.ro && R.ro.disconnect(); }
    cur = null;
  }

  /** Mount the 3D simulation of an exercise into a container. Falls back to the 2D figure. */
  async function mount(container, ex, opts = {}) {
    const fallback = () => { if (container.isConnected && !container.querySelector('svg.fig')) { container.innerHTML = ''; container.append(F.create(ex, 'fig-fb')); } };
    if (!ex || !ex.A) return;
    container.classList.add('stage3d');
    if (!T || !R) container.innerHTML = `<div class="s3d-load"><i></i></div>`;
    try {
      if (!T) T = await loadThree();
      if (!R) initRenderer();
    } catch (_) { fallback(); return; }
    if (!container.isConnected) return;
    const gl = R.renderer.getContext();
    if (!gl || gl.isContextLost()) { fallback(); return; }
    stop();
    const sex = opts.sex === 'f' ? 'f' : 'm';
    if (!last || last.ex !== ex || last.sex !== sex) {
      if (R.root) R.scene.remove(R.root);
      const root = new T.Group();
      const body = buildBody(ex, sex);
      root.add(body.g);
      const J0 = solve3(ex.A), ref = J0._ref, sp = F.braced(ex) ? F.span(F.solve(ex.A), F.kneeling(ex.A.anchor)) : null;
      const props = buildProps(ex, solve3(Object.assign({}, ex.A, { refX: ref })));
      for (const it of props) root.add(it.obj);
      R.scene.add(root); R.root = root;
      last = { ex, sex, body, props, ref, sp, fit: fit(ex, ref, sp), t0: performance.now(), az: ex.view != null ? rad(ex.view) : rad(38) };
    }
    container.innerHTML = '';
    container.append(R.canvas);
    const hint = document.createElement('span'); hint.className = 's3d-hint'; hint.textContent = '↔ גררו לסיבוב'; container.append(hint);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    cur = { container, ex, body: last.body, props: last.props, fit: last.fit, ref: last.ref, span: last.sp, t0: last.t0, az: last.az, el: rad(ex.elev ?? 10), still: reduce };
    R.ro = new ResizeObserver(() => resize(false)); R.ro.observe(container);
    resize(true);
    R.raf = requestAnimationFrame(frame);
  }
  const supported = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) { return false; } })();

  window.FORGE.figure3d = { mount, supported, stop, solve3 };
})();
