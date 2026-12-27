// 3D layer: first-person weapons with gloved hands, and the flying swarm enemies.
// Everything is modelled in code (no asset files). Drawn on a transparent canvas above the camera.
import * as THREE from './vendor/three.module.min.js';

const V3 = THREE.Vector3, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let R, W = 1, H = 1, ratio = 1.5;
const gun = new THREE.Scene(), world = new THREE.Scene();
const gunCam = new THREE.PerspectiveCamera(46, 1, .01, 60), cam = new THREE.PerspectiveCamera(60, 1, .05, 80);
let accent = new THREE.Color('#ff4a1c');

/* ---------- materials ---------- */
// painted look: light falls in steps, brush strokes in the colour, ink line around every part
const steps = new THREE.DataTexture(new Uint8Array([88, 150, 214, 255]), 4, 1, THREE.RedFormat); steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
const brush = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, 256, 256); x.lineCap = 'round';
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; // fixed seed: the same paint job every time
  for (let i = 0; i < 70; i++) { const px = rnd() * 256, py = rnd() * 256, L = 30 + rnd() * 90, v = rnd() > .5 ? 255 : 188; x.strokeStyle = `rgba(${v},${v},${v},.34)`; x.lineWidth = 4 + rnd() * 15; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + L, py + oy - L * .35); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
const std = color => new THREE.MeshToonMaterial({ color, gradientMap: steps, map: brush });
const M = {
  shell: std(0xff4a1c), graph: std(0x3d3f5c), dark: std(0x25243a), steel: std(0xa9adc4), paint: std(0xfff0d2),
  glove: std(0x6a5a8c), sleeve: std(0x39355a),
  glow: new THREE.MeshBasicMaterial({ color: accent }),
  lens: new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false }),
  foe: new THREE.MeshBasicMaterial({ color: 0xff2d3f }), foeShell: std(0x4a4270), foePlate: std(0xe4dcf5),
};
const ink = w => { const m = new THREE.MeshBasicMaterial({ color: 0x17141f, side: THREE.BackSide }); m.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`); }; m.customProgramCacheKey = () => 'ink' + w; return m; };
const INK = ink(.0022), INKF = ink(.022);
function outline(root, mat) { const list = []; root.traverse(o => { if (o.isMesh && o.material.isMeshToonMaterial) list.push(o); }); for (const o of list) { const l = new THREE.Mesh(o.geometry, mat); l.userData.ink = true; o.add(l); } return root; }
function radial(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
const softTex = radial([[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);
const flashTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 128);
  for (let i = 0; i < 9; i++) { x.rotate(Math.PI * 2 / 9 + (i % 2) * .12); const L = i % 2 ? 122 : 78; const g = x.createLinearGradient(0, 0, L, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -13); x.lineTo(L, 0); x.lineTo(0, 13); x.fill(); }
  return new THREE.CanvasTexture(c);
})();
const sprite = (map, color, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); s.scale.setScalar(size); return s; };

/* ---------- modelling helpers: side view in X (forward) / Y (up), thickness in Z ---------- */
function ext(pts, w, mat, b = .006) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, w - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 });
  g.translate(0, 0, -Math.max(.001, w - 2 * b) / 2); return new THREE.Mesh(g, mat);
}
function tube(r, len, x, y, mat, r2 = r, seg = 20) { const g = new THREE.CylinderGeometry(r2, r, len, seg); g.rotateZ(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(x, y, 0); return m; }
function box(w, h, d, x, y, z, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
const both = (g, f) => { g.add(f(1)); g.add(f(-1)); };

function hand(side) { // fingers curl around a vertical grip; origin at the grip centre
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.TorusGeometry(.033, .0125, 8, 14, Math.PI * 1.25), M.glove);
    f.rotation.x = Math.PI / 2; f.rotation.z = side > 0 ? -1.9 : -1.9 + .2; f.position.set(.004, .034 - i * .0245, 0); g.add(f);
  }
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(.03, .058, 6, 14), M.glove); palm.position.set(-.034, -.002, side * .012); palm.scale.set(.8, 1, 1.15); g.add(palm);
  const plate = ext([[-.02, -.026], [.018, -.032], [.024, .02], [-.012, .03]], .014, M.shell, .004); plate.position.set(-.052, .004, side * .024); plate.rotation.y = -side * .75; g.add(plate);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(.0125, .042, 5, 10), M.glove); thumb.position.set(-.006, .05, -side * .03); thumb.rotation.z = -1.15; g.add(thumb);
  return g;
}
function arm(from, to) {
  const g = new THREE.Group(), d = to.clone().sub(from), L = d.length();
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.033, .06, L, 18), M.sleeve); s.position.y = L / 2;
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.036, .038, .05, 18), M.graph); cuff.position.y = L - .03;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.0375, .003, 8, 24), M.glow); ring.rotation.x = Math.PI / 2; ring.position.y = L - .058;
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(.045, .062, L * .5, 18, 1, true, 0, Math.PI), M.shell); guard.position.y = L * .5; guard.rotation.y = -.6;
  g.add(s, cuff, ring, guard); g.position.copy(from); g.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); return g;
}
function sight(x, y, s = 1) {
  const g = new THREE.Group();
  const turn = m => { m.rotation.y = Math.PI / 2; return m; }, cy = .044 * s;
  g.add(box(.075 * s, .012, .036, 0, 0, 0, M.graph), box(.02 * s, .016, .016, 0, .01, 0, M.dark));
  const hoop = turn(new THREE.Mesh(new THREE.TorusGeometry(.031 * s, .0052 * s, 10, 32), M.shell)); hoop.position.y = cy; hoop.scale.z = 2.2; g.add(hoop);
  const l = turn(new THREE.Mesh(new THREE.CircleGeometry(.029 * s, 28), M.lens)); l.position.y = cy; g.add(l);
  const d = turn(new THREE.Mesh(new THREE.CircleGeometry(.0036 * s, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, side: 2 }))); d.position.set(-.002, cy, 0); g.add(d);
  g.position.set(x, y, 0); return g;
}

function rifle() {
  const g = new THREE.Group(), mag = new THREE.Group();
  g.add(ext([[-.33, .02], [-.34, -.09], [-.29, -.095], [-.17, -.035], [.2, -.035], [.33, 0], [.33, .035], [-.33, .035]], .056, M.graph));
  g.add(ext([[-.3, .028], [-.26, .078], [-.05, .094], [.1, .08], [.13, .062], [.34, .066], [.4, .03], [.27, .012], [-.02, .018]], .078, M.shell, .009));
  g.add(ext([[-.09, .088], [.2, .076], [.2, .094], [-.09, .107]], .03, M.dark, .003)); for (let i = 0; i < 9; i++) g.add(box(.011, .008, .032, .065 + i * .016, .0995 - i * .0009, 0, M.graph));
  g.add(ext([[-.262, .066], [-.245, .0815], [-.12, .0925], [-.13, .075]], .06, M.paint, .004)); both(g, k => { const m = ext([[-.27, .035], [-.25, .06], [-.2, .062], [-.215, .034]], .006, M.paint, .002); m.position.z = k * .038; return m; });
  both(g, k => box(.0025, .05, .003, -.1, .058, k * .0395, M.dark)); both(g, k => box(.0025, .044, .003, .125, .044, k * .0395, M.dark)); for (const x of [-.18, -.02, .1]) both(g, k => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .004, 10), M.steel); m.rotation.x = Math.PI / 2; m.position.set(x, .032, k * .0395); return m; });
  for (let i = 0; i < 7; i++) both(g, k => box(.012, .024, .004, .16 + i * .026, .043, k * .0395, M.dark));
  both(g, k => { const b = box(.2, .006, .003, -.08, .056, k * .0405, M.glow); b.rotation.z = .06; return b; });
  g.add(tube(.027, .12, .42, .035, M.graph), tube(.0165, .2, .53, .035, M.steel), tube(.025, .06, .62, .035, M.dark, .021), tube(.0262, .006, .598, .035, M.glow));
  g.add(ext([[-.12, -.03], [-.035, -.03], [-.065, -.165], [-.135, -.165]], .042, M.dark, .008));
  g.add(ext([[-.04, -.035], [.05, -.035], [.05, -.045], [.03, -.07], [-.03, -.07]], .012, M.graph, .003));
  mag.add(ext([[.075, -.02], [.155, -.02], [.18, -.165], [.105, -.18]], .04, M.shell, .006)); both(mag, k => { const b = box(.014, .1, .003, .135, -.1, k * .0212, M.glow); b.rotation.z = .16; return b; }); g.add(mag);
  g.add(sight(-.02, .112));
  return { g, mag, muzzle: new V3(.655, .035, 0), rh: new V3(-.085, -.095, 0), lh: new V3(.29, -.012, 0) };
}
function pistol() {
  const g = new THREE.Group(), mag = new THREE.Group();
  g.add(ext([[-.09, -.012], [-.085, .02], [.19, .02], [.18, -.02], [.05, -.024], [.0, -.03]], .036, M.graph));
  g.add(ext([[-.105, .016], [-.09, .058], [.14, .062], [.205, .04], [.2, .014]], .046, M.shell, .007));
  for (let i = 0; i < 5; i++) both(g, k => { const b = box(.006, .03, .003, -.075 + i * .013, .037, k * .0236, M.dark); b.rotation.z = -.2; return b; });
  both(g, k => box(.09, .006, .003, .08, .04, k * .0238, M.glow)); g.add(ext([[-.03, .056], [.12, .06], [.13, .065], [-.03, .063]], .026, M.paint, .002)); both(g, k => box(.002, .034, .003, .0, .037, k * .0238, M.dark));
  g.add(tube(.013, .05, .215, .036, M.steel), tube(.0175, .012, .222, .036, M.glow));
  g.add(ext([[-.09, -.015], [-.02, -.022], [-.045, -.14], [-.112, -.135]], .036, M.dark, .008));
  g.add(ext([[-.015, -.024], [.055, -.024], [.05, -.05], [.03, -.062], [-.005, -.06], [.0, -.052], [.03, -.052], [.04, -.034], [-.015, -.034]], .012, M.graph, .002));
  mag.add(ext([[-.118, -.136], [-.04, -.142], [-.043, -.158], [-.122, -.152]], .042, M.shell, .004)); g.add(mag);
  g.add(box(.01, .014, .005, .17, .064, 0, M.glow)); both(g, k => box(.01, .013, .008, -.08, .064, k * .011, M.dark));
  return { g, mag, muzzle: new V3(.25, .036, 0), rh: new V3(-.066, -.07, 0), lh: null };
}
function scatter() {
  const g = new THREE.Group(), mag = new THREE.Group();
  g.add(ext([[-.32, .015], [-.33, -.1], [-.27, -.105], [-.15, -.04], [.12, -.045], [.16, .0], [.16, .04], [-.32, .04]], .062, M.graph));
  g.add(ext([[-.28, .03], [-.23, .088], [.08, .1], [.2, .075], [.2, .03], [.0, .016]], .088, M.shell, .01));
  both(g, k => { const t = tube(.021, .36, .36, .052, M.steel); t.position.z = k * .022; return t; });
  g.add(ext([[.16, .02], [.16, .09], [.24, .085], [.24, .022]], .098, M.dark, .006), ext([[.48, .024], [.48, .082], [.535, .078], [.535, .028]], .098, M.dark, .006));
  both(g, k => { const r = tube(.0235, .006, .543, .052, M.glow); r.position.z = k * .022; return r; });
  both(g, k => box(.13, .008, .003, -.05, .062, k * .0455, M.glow)); g.add(ext([[-.245, .07], [-.228, .092], [-.12, .1], [-.13, .08]], .066, M.paint, .004)); both(g, k => box(.0025, .054, .003, .07, .055, k * .0455, M.dark)); for (let i = 0; i < 5; i++) both(g, k => box(.02, .006, .003, .13, .035 + i * .011, k * .0455, M.dark));
  g.add(ext([[-.11, -.03], [-.025, -.03], [-.055, -.165], [-.125, -.165]], .044, M.dark, .008));
  mag.add(tube(.02, .3, .32, .008, M.graph)); mag.add(ext([[.24, -.022], [.42, -.022], [.4, .018], [.26, .018]], .066, M.shell, .008)); for (let i = 0; i < 5; i++) both(mag, k => box(.008, .026, .003, .28 + i * .025, -.002, k * .034, M.dark)); g.add(mag);
  g.add(ext([[-.1, .1], [.06, .108], [.06, .118], [-.1, .112]], .022, M.dark, .002)); g.add(box(.01, .02, .006, .5, .092, 0, M.glow));
  return { g, mag, muzzle: new V3(.56, .052, 0), rh: new V3(-.075, -.095, 0), lh: new V3(.33, -.028, 0), pump: true };
}

/* ---------- weapon rig ---------- */
const rig = new THREE.Group(), stage = new THREE.Group(); let weapons = [], cur = 0;
const flash = sprite(flashTex, 0xffffff, .3), halo = sprite(softTex, 0xffffff, .6), beam = new THREE.Mesh(new THREE.CylinderGeometry(.012, .004, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
const muzzleLight = new THREE.PointLight(0xffb060, 0, 3);
const st = { kick: 0, kv: 0, roll: 0, flash: 0, beam: 0, rel: 0, relT: 0, sw: 0, next: null, aim: 0, aimT: 0, sx: 0, sy: 0, lq: null };
function buildWeapons() {
  weapons = [rifle(), pistol(), scatter()].map((w, i) => {
    const root = new THREE.Group(); root.add(w.g);
    const hands = new THREE.Group(), left = new THREE.Group();
    const rh = hand(1); rh.position.copy(w.rh); rh.rotation.z = -.22; hands.add(rh, arm(new V3(-.5, -.42, .2), w.rh.clone().add(new V3(-.055, -.02, .02))));
    if (w.lh) {
      const lh = hand(-1); lh.rotation.set(0, 0, 0); const wrap = new THREE.Group(); wrap.add(lh); wrap.rotation.set(-Math.PI / 2 + .25, 0, -Math.PI / 2, 'ZXY'); wrap.position.copy(w.lh).add(new V3(-.03, .002, -.022)); wrap.scale.setScalar(1.4); left.add(wrap);
      left.add(arm(new V3(-.28, -.44, -.36), w.lh.clone().add(new V3(-.05, -.06, -.05))));
    } else { const lh = hand(-1); lh.position.copy(w.rh).add(new V3(.012, -.012, -.012)); lh.rotation.z = -.22; lh.scale.setScalar(1.08); left.add(lh, arm(new V3(-.42, -.46, -.34), w.rh.clone().add(new V3(-.045, -.05, -.035)))); }
    hands.add(left); root.add(hands); outline(root, INK); root.rotation.y = Math.PI / 2; root.visible = i === 0; rig.add(root);
    return { ...w, root, hands, left };
  });
  gun.add(rig, stage);
}
export function setAccent(c) { accent.set(c); M.shell.color.set(c); M.glow.color.set(c).lerp(new THREE.Color(0xffffff), .72); M.lens.color.set(c); }
export function setWeapon(i, instant) { if (instant) { cur = i; st.sw = 0; st.next = null; weapons.forEach((w, k) => w.root.visible = k === i); } else { st.next = i; st.sw = 1; } }
export function fire(i) { st.kv += [2.6, 3.8, 6.5][i]; st.flash = 1; st.beam = i === 2 ? 0 : 1; flash.material.rotation = Math.random() * 6; st.roll = rand(-1, 1) * [.02, .03, .05][i]; }
export function reload(ms) { st.rel = ms / 1000; st.relT = 0; }
export function setAim(on) { st.aimT = on ? 1 : 0; }

function stepRig(dt, t) {
  const w = weapons[cur];
  st.kv -= st.kick * 260 * dt; st.kv *= Math.exp(-16 * dt); st.kick = clamp(st.kick + st.kv * dt * 6, -.2, 1.4);
  st.roll *= Math.exp(-9 * dt); st.aim += (st.aimT - st.aim) * (1 - Math.exp(-14 * dt));
  if (st.sw > 0) { const b = st.sw; st.sw = Math.max(0, st.sw - dt * 4.2); if (b > .5 && st.sw <= .5 && st.next !== null) { weapons[cur].root.visible = false; cur = st.next; weapons[cur].root.visible = true; st.next = null; } }
  // the weapon lags slightly behind the phone's movement
  if (st.lq) { const d = st.lq.clone().invert().multiply(cam.quaternion); st.sx += clamp(d.y * 2, -.05, .05); st.sy += clamp(d.x * 2, -.05, .05); }
  st.lq = cam.quaternion.clone(); st.sx *= Math.exp(-9 * dt); st.sy *= Math.exp(-9 * dt);
  const asp = W / H, narrow = clamp((1.5 - asp) / 1, 0, 1), swap = Math.sin(st.sw * Math.PI), a = st.aim;
  const br = Math.sin(t * 1.5) * .003, small = cur === 1;
  let x = THREE.MathUtils.lerp(small ? .12 : .135, .05, narrow), y = small ? -.125 : -.158, z = small ? -.43 : -.47;
  x = THREE.MathUtils.lerp(x, x * .42, a); y = THREE.MathUtils.lerp(y, y * .93, a);
  let rl = 0;
  if (st.rel > 0) { st.relT += dt; const k = clamp(st.relT / st.rel, 0, 1); rl = Math.sin(Math.min(1, k * 1.0) * Math.PI) ** .6;
    const m = k < .25 ? k / .25 : k < .6 ? 1 : k < .8 ? 1 - (k - .6) / .2 : 0;
    if (w.pump) { w.mag.position.x = -.07 * Math.max(0, Math.sin(k * Math.PI * 6)); w.left.position.x = w.mag.position.x; } else { w.mag.position.y = -.28 * m; w.mag.visible = !(k > .28 && k < .5); w.left.position.set(-.14 * m, -.2 * m, 0); }
    if (k >= 1) { st.rel = 0; w.mag.position.set(0, 0, 0); w.mag.visible = true; w.left.position.set(0, 0, 0); } }
  rig.position.set(x - st.sx * .5 + Math.sin(t * .75) * .002, y + br + st.sy * .5 - swap * .3 - rl * .03, z + st.kick * .055);
  rig.rotation.set(.035 + st.kick * .085 - swap * .7 + rl * .22, THREE.MathUtils.lerp(.17, .02, a) - st.sx * 1.4, st.roll + rl * .38 + st.sx * .8);
  // muzzle flash and beam
  rig.updateMatrixWorld(true); const mz = w.root.localToWorld(w.muzzle.clone());
  st.flash = Math.max(0, st.flash - dt * 15); st.beam = Math.max(0, st.beam - dt * 11);
  flash.visible = halo.visible = st.flash > 0; flash.position.copy(mz); halo.position.copy(mz);
  flash.scale.setScalar((cur === 2 ? .5 : .3) * (.6 + st.flash * .5)); flash.material.opacity = st.flash; halo.scale.setScalar(cur === 2 ? 1 : .6); halo.material.opacity = st.flash * .55; halo.material.color.copy(accent);
  muzzleLight.position.copy(mz); muzzleLight.intensity = st.flash * 1.4;
  beam.visible = st.beam > 0; if (beam.visible) { const end = new V3(0, 0, -30), d = end.clone().sub(mz), L = d.length(); beam.scale.set(1, L, 1); beam.position.copy(mz).addScaledVector(d, .5); beam.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); beam.material.color.copy(accent).lerp(new THREE.Color(0xffffff), .35); beam.material.opacity = st.beam; }
}

/* ---------- looking around: gyroscope, or dragging when there is none ---------- */
const look = { a: 0, b: 90, g: 0, has: false, yaw: 0, pitch: 0, base: null };
const eul = new THREE.Euler(), q1 = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), q0 = new THREE.Quaternion(), Z = new V3(0, 0, 1), rad = Math.PI / 180;
addEventListener('deviceorientation', e => { if (e.alpha === null || e.beta === null) return; look.a = e.alpha; look.b = e.beta; look.g = e.gamma; look.has = true; });
export async function askMotion() { try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch {} }
export function drag(dx, dy) { if (look.has) return; look.yaw -= dx * .0045; look.pitch = clamp(look.pitch - dy * .0045, -1.2, 1.2); }
export const hasGyro = () => look.has;
function orient() {
  if (!look.has) { cam.quaternion.setFromEuler(eul.set(look.pitch, look.yaw, 0, 'YXZ')); return; }
  const so = (window.screen.orientation?.angle ?? window.orientation ?? 0) * rad;
  const q = new THREE.Quaternion().setFromEuler(eul.set(look.b * rad, look.a * rad, -look.g * rad, 'YXZ')).multiply(q1).multiply(q0.setFromAxisAngle(Z, -so));
  if (!look.sm) look.sm = q.clone(); look.sm.slerp(q, .55); cam.quaternion.copy(look.sm);
}

/* ---------- the swarm ---------- */
export const TYPES = {
  scout: { hp: 36, r: .3, speed: 1.1, every: 5.2, dmg: 7, pts: 100 },
  dart: { hp: 24, r: .24, speed: 2, every: 6, dmg: 10, pts: 150 },
  heavy: { hp: 130, r: .5, speed: .5, every: 4, dmg: 13, pts: 300 },
  queen: { hp: 620, r: .95, speed: .4, every: 2, dmg: 13, pts: 2000 },
};
let calm = 1; export const setCalm = v => calm = v; // >1: enemies shoot less often
let foes = [], orbs = [], bits = []; const bitGeo = new THREE.TetrahedronGeometry(.05);
function foeModel(type) {
  const g = new THREE.Group(), body = new THREE.Group(), spin = new THREE.Group(); g.add(body); body.add(spin);
  const eye = M.foe.clone(), big = type === 'heavy' || type === 'queen';
  body.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.52, 1), M.foeShell));
  const iris = new THREE.Mesh(new THREE.SphereGeometry(.24, 20, 14), eye); iris.position.z = .37; body.add(iris);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); pupil.position.z = .56; body.add(pupil);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.29, .055, 8, 28), M.foePlate); rim.position.z = .4; body.add(rim);
  const n = type === 'dart' ? 3 : type === 'scout' ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const p = new THREE.Group(); p.rotation.z = i / n * Math.PI * 2 + (n === 4 ? Math.PI / 4 : Math.PI / 2);
    const L = type === 'dart' ? 1.35 : big ? 1.02 : 1.05;
    const f = ext(big ? [[.5, -.26], [L, -.15], [L, .15], [.5, .26]] : [[.42, -.13], [L * .8, -.09], [L, .1], [.5, .14]], big ? .16 : .09, i % 2 ? M.foePlate : M.foeShell, .02); f.rotation.y = type === 'dart' ? .75 : .3; p.add(f);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(.05, big ? .2 : .12, .05), eye); tip.position.set(L * .93, .01, type === 'dart' ? -.9 : -.28); p.add(tip); spin.add(p);
  }
  if (big) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, .035, 8, 60), eye); ring.rotation.x = 1.2; g.add(ring); g.userData.ring = ring; }
  const gl = sprite(softTex, 0xff2d3f, 1.5); gl.position.z = .5; body.add(gl);
  g.userData = { ...g.userData, body, spin, eye, gl }; outline(g, INKF); return g;
}
export function clearSwarm() { [...foes, ...orbs, ...bits].forEach(o => world.remove(o.m)); foes = []; orbs = []; bits = []; }
export function spawn(type, spread = 1) {
  const T = TYPES[type], m = foeModel(type), f = new V3(0, 0, -1).applyQuaternion(cam.quaternion), yaw = Math.atan2(-f.x, -f.z) + rand(-1, 1) * spread;
  const o = { m, type, T, hp: T.hp * 1, max: T.hp, yaw, el: rand(-.05, .4), d: rand(3.6, 5.5) + T.r * 2, born: 0, ph: rand(0, 9), dir: Math.random() < .5 ? -1 : 1, next: rand(2.5, T.every * calm), charge: 0, hurt: 0 };
  m.scale.setScalar(.001); world.add(m); foes.push(o); return o;
}
export const alive = () => foes.length;
const col3 = new THREE.Color(), tmp = new V3();
function burst(pos, n, color, size, speed) {
  for (let i = 0; i < n && bits.length < 90; i++) { const m = new THREE.Mesh(bitGeo, i % 3 ? new THREE.MeshBasicMaterial({ color }) : M.foePlate); m.scale.setScalar(size * rand(.5, 1.7)); m.position.copy(pos); world.add(m); bits.push({ m, v: new V3(rand(-1, 1), rand(-.6, 1.2), rand(-1, 1)).multiplyScalar(speed), l: rand(.4, .9), s: rand(-9, 9) }); }
}
function glowPop(pos, size, color) { const m = sprite(softTex, color, size); m.position.copy(pos); world.add(m); bits.push({ m, v: new V3(), l: .35, s: 0, pop: size }); }
export function stepSwarm(dt, t, onHurt) {
  for (const f of foes) {
    f.born += dt; const e = Math.min(1, f.born / .6); f.next -= dt; f.hurt = Math.max(0, f.hurt - dt * 6);
    if (Math.random() < dt * .35) f.dir *= -1;
    f.yaw += f.dir * f.T.speed * .12 * dt * (f.type === 'dart' ? 2 : 1);
    const y = f.el + Math.sin(t * 1.3 + f.ph) * .09, d = f.d + Math.sin(t * .6 + f.ph) * .5 + (1 - e) * 6;
    f.m.position.set(-Math.sin(f.yaw) * Math.cos(y) * d, Math.sin(y) * d, -Math.cos(f.yaw) * Math.cos(y) * d);
    f.m.lookAt(0, 0, 0); f.m.scale.setScalar(f.T.r * (.2 + .8 * e) * (1 + f.hurt * .12)); const u = f.m.userData;
    u.body.rotation.z = f.dir * .22 + Math.sin(t * 2 + f.ph) * .08; u.spin.rotation.z += dt * (f.type === 'dart' ? 5 : f.type === 'scout' ? 1.6 : .5); if (u.ring) u.ring.rotation.z += dt * 1.5;
    f.charge = f.next < .8 ? 1 - f.next / .8 : 0; // eye brightens before a shot, so it can be read
    u.eye.color.set(0xff2d3f).lerp(col3.set(0xffffff), Math.max(f.hurt, f.charge * .7)); u.gl.scale.setScalar(1.5 + f.charge * 2.2); u.gl.material.opacity = .7 + f.charge * .3;
    if (f.next <= 0 && e === 1) { f.next = f.T.every * calm * rand(.8, 1.3); const m = new THREE.Group(); m.add(new THREE.Mesh(new THREE.SphereGeometry(.075, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe3d0 })), sprite(softTex, 0xff3a30, .62)); m.position.copy(f.m.position); world.add(m); orbs.push({ m, dmg: f.T.dmg, v: f.type === 'dart' ? 2.6 : 1.9 }); shotCb && shotCb(); }
  }
  orbs = orbs.filter(o => { const d = o.m.position.length(); if (d < .45) { world.remove(o.m); onHurt(o.dmg, bearing(o.m.position)); return false; } o.m.position.addScaledVector(o.m.position, -o.v * dt / d); o.m.children[1].scale.setScalar(.55 + Math.sin(t * 22) * .1); return true; });
  bits = bits.filter(b => { b.l -= dt; if (b.l <= 0) { world.remove(b.m); if (b.m.isSprite || b.m.material !== M.foePlate) b.m.material.dispose(); return false; } if (b.pop) { b.m.material.opacity = b.l / .35; b.m.scale.setScalar(b.pop * (1.5 - b.l)); } else { b.v.y -= 3.5 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.s * dt; b.m.rotation.y += b.s * dt; } return true; });
}
let shotCb = null; export const onFoeShot = f => shotCb = f;
function bearing(p) { tmp.copy(p).applyQuaternion(cam.quaternion.clone().invert()); return Math.atan2(tmp.x, -tmp.z); }
function toPx(p, r) { tmp.copy(p).applyMatrix4(cam.matrixWorldInverse); if (tmp.z > -.1) return null; const f = H / 2 / Math.tan(cam.fov * rad / 2), k = f / -tmp.z; return { x: W / 2 + tmp.x * k, y: H / 2 - tmp.y * k, r: r * k }; }
// what is under this screen point? shots flying at you come first
export function pick(px, py) {
  let best = null;
  for (const o of orbs) { const s = toPx(o.m.position, .3); if (s && Math.hypot(px - s.x, py - s.y) < Math.max(26, s.r)) return { orb: o }; }
  for (const f of foes) { const s = toPx(f.m.position, f.T.r * 1.02); if (!s) continue; const d = Math.hypot(px - s.x, py - s.y); if (d < Math.max(20, s.r) && (!best || f.d < best.foe.d)) best = { foe: f, core: d < s.r * .36 }; }
  return best;
}
export function hitOrb(o) { orbs = orbs.filter(x => x !== o); world.remove(o.m); glowPop(o.m.position, 1, 0xffa060); burst(o.m.position, 6, 0xff8050, .5, 1.6); }
export function hitFoe(f, dmg) {
  f.hp -= dmg; f.hurt = 1; burst(f.m.position, 3, 0xffc080, .5, 1.6);
  if (f.hp > 0) return false;
  foes = foes.filter(x => x !== f); world.remove(f.m); glowPop(f.m.position, f.T.r * 7, 0xff9a60); burst(f.m.position, f.type === 'queen' ? 45 : 20, 0xff5a40, f.T.r * 3, 2.6); return true;
}
export function hud3d() { // labels and off-screen arrows for the 2D layer
  return [...foes.map(f => ({ s: toPx(f.m.position, f.T.r), b: bearing(f.m.position), hp: f.hp / f.max, big: f.T.hp > 100 })), ...orbs.map(o => ({ s: toPx(o.m.position, .1), b: bearing(o.m.position), orb: true }))];
}

/* ---------- lights, setup, drawing ---------- */
export function init(canvas) {
  R = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  R.autoClear = false; R.toneMapping = THREE.NoToneMapping;
  for (const q of [gun, world]) { q.add(new THREE.HemisphereLight(0xffffff, 0x8a7fc0, 1.15)); const d = new THREE.DirectionalLight(0xfffaf0, 2.5); d.position.set(-1.6, 2.6, 1.8); q.add(d); }
  buildWeapons(); gun.add(flash, halo, beam, muzzleLight);
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
}
export function resize(w, h, r = ratio) { W = w; H = h; ratio = r; R.setPixelRatio(Math.min(devicePixelRatio || 1, r)); R.setSize(w, h, false); cam.aspect = gunCam.aspect = w / h; gunCam.fov = w < h ? 72 : 46; gunCam.updateProjectionMatrix(); cam.updateProjectionMatrix(); }
export function render(dt, t, { swarm, zoom, hidden }) {
  orient(); cam.fov = 2 * Math.atan(Math.tan(29 * rad) / zoom) / rad; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  stepRig(dt, t); rig.visible = !hidden; if (hidden) flash.visible = halo.visible = beam.visible = false;
  R.setScissorTest(false); R.setViewport(0, 0, W, H); R.clear(); if (swarm) { R.render(world, cam); R.clearDepth(); } R.render(gun, gunCam);
}
// weapon turning on a stand, drawn into the rectangle of a page element
const showCam = new THREE.PerspectiveCamera(24, 1, .05, 20); let shown = -1;
export function showcase(rect, i, t) {
  R.setScissorTest(false); R.clear(); if (rect.bottom < 0 || rect.top > H || rect.width < 10) return;
  if (shown !== i || cur !== i) { setWeapon(i, true); shown = i; }
  const w = weapons[i]; w.hands.visible = false; w.mag.position.set(0, 0, 0); w.mag.visible = true; flash.visible = halo.visible = beam.visible = false; rig.visible = true;
  const cx = i === 1 ? .05 : .15; rig.position.set(0, 0, 0); rig.rotation.set(.14, -Math.PI / 2 + Math.sin(t * .5) * .55, 0); w.g.position.set(-cx, i === 1 ? .04 : .03, 0);
  showCam.aspect = rect.width / rect.height; showCam.position.set(0, .02, Math.max(i === 1 ? .85 : 1.4, (i === 1 ? .5 : 1.12) / 2 / Math.tan(12 * rad) / showCam.aspect)); showCam.updateProjectionMatrix();
  R.setViewport(rect.left, H - rect.bottom, rect.width, rect.height); R.render(gun, showCam); w.g.position.set(0, 0, 0); w.hands.visible = true;
}
