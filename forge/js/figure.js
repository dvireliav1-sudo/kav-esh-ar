/* FORGE — animated exercise figure (side view)
 * A simple jointed figure is posed by angles and animated between two poses (A <-> B).
 * Angles are in degrees, measured from "straight down", positive = towards the figure's front (+x).
 *   t   torso lean (0 upright, 90 = lying face-down head forward, -90 = lying on back head behind)
 *   a   near arm  [upper-arm angle, elbow flexion]
 *   a2  far arm   (defaults to a)
 *   l   near leg  [thigh angle, knee flexion]
 *   l2  far leg   (defaults to l)
 *   toe foot drop for calf raises
 *   anchor: {floor:[points]} | {hip:y} | {hands:y}
 */
(function () {
  'use strict';
  const L = { torso: 50, neck: 7, head: 11, ua: 28, fa: 26, th: 38, sh: 38, foot: 12 };
  const FLOOR = 186, CX = 120;
  const rad = (d) => (d * Math.PI) / 180;
  const add = (p, len, ang) => [p[0] + len * Math.sin(rad(ang)), p[1] + len * Math.cos(rad(ang))];

  /** Which point stays put horizontally during the movement: hands on a bar/floor, feet on the floor, etc.
   *  Returns its x in the pose's own frame, or null when the hip is the fixed point (seated / lying). */
  function refX(anc, P) {
    const mid = (a, b) => (P[a][0] + P[b][0]) / 2;
    if (anc.ref === 'hip') return null;
    if (anc.ref === 'an1' || anc.ref === 'an2') return P[anc.ref][0];
    if (anc.hands !== undefined) return mid('h1', 'h2');
    if (anc.hip !== undefined) return null;
    const f = anc.floor || [];
    if (f.includes('hands')) return mid('h1', 'h2');
    if (f.includes('feet')) return mid('an1', 'an2');
    if (f.includes('knees')) return mid('k1', 'k2');
    return null;
  }
  /** Exercise tempo: move, short pause at each end (like a real rep). Fast alternating moves use a plain wave. */
  function phaseK(t, ex) {
    const period = ex.period || 3000, ph = (((t % period) + period) % period) / period;
    if (period < 1300) return (1 - Math.cos(ph * 2 * Math.PI)) / 2;
    const h = 0.1, sm = (x) => x * x * (3 - 2 * x);
    if (ph < h) return 0;
    if (ph < 0.5) return sm((ph - h) / (0.5 - h));
    if (ph < 0.5 + h) return 1;
    return 1 - sm((ph - 0.5 - h) / (0.5 - h));
  }

  function solve(p) {
    const hip = [0, 0];
    const up = 180 - p.t;                       // torso direction expressed as a "from down" angle
    const sh = add(hip, L.torso, up);
    const head = add(sh, L.neck + L.head, up);
    const a = p.a, a2 = p.a2 || [p.a[0] - 6, ...p.a.slice(1)];
    const l = p.l, l2 = p.l2 || [p.l[0] - 4, ...p.l.slice(1)];
    // v[2] = abduction (sideways, degrees): the side view shows the projected length. v[3] = forearm abduction (defaults to v[2]).
    const cs = (d) => Math.cos(rad(d || 0));
    const arm = (v) => { const e = add(sh, L.ua * cs(v[2]), v[0]); return [e, add(e, L.fa * cs(v[3] ?? v[2]), v[0] + v[1])]; };
    const leg = (v) => {
      const k = add(hip, L.th * cs(v[2]), v[0]); const an = add(k, L.sh * cs(v[2]), v[0] - v[1]);
      return [k, an, add(an, L.foot, v[0] - v[1] + 90 - (p.toe || 0))];
    };
    const [e1, h1] = arm(a), [e2, h2] = arm(a2);
    const [k1, an1, t1] = leg(l), [k2, an2, t2] = leg(l2);
    const pts = { hip, sh, head, e1, h1, e2, h2, k1, an1, t1, k2, an2, t2 };
    // anchoring
    let dy = 0;
    const anc = p.anchor || { floor: ['feet'] };
    if (anc.hip !== undefined) dy = anc.hip;
    else if (anc.hands !== undefined) dy = anc.hands - h1[1];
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
    let dx = CX + (p.x || 0);
    const r = refX(anc, pts);
    if (p.refX != null && r != null) dx = p.refX - r;
    for (const k in pts) pts[k] = [pts[k][0] + dx, pts[k][1] + dy];
    Object.defineProperty(pts, '_ref', { value: r != null ? r + dx : null });
    return pts;
  }

  /** Hands-and-feet poses (push-ups, planks, pike): hands and feet stay planted on the floor at the distance of pose A.
   *  The body follows the keyframes; the arms are solved by inverse kinematics (elbows bend toward the feet), and if the
   *  floor is out of reach the body line tilts down just enough. Works in 2D pose units, shared by 2D and 3D. */
  // the planted lower contact: feet, or knees for kneeling variations
  const low = (P, knees) => (knees ? [(P.k1[0] + P.k2[0]) / 2, Math.max(P.k1[1], P.k2[1]) + 6] : [(P.an1[0] + P.an2[0]) / 2, Math.max(P.an1[1] + 4, P.an2[1] + 4, P.t1[1] + 2, P.t2[1] + 2)]);
  const kneeling = (anc) => !!(anc && anc.floor && anc.floor.includes('knees'));
  const span = (P, knees) => (P.h1[0] + P.h2[0]) / 2 - low(P, knees)[0];
  const braced = (ex) => !!(ex && ex.A && ex.A.anchor && ex.A.anchor.floor && ex.A.anchor.floor.includes('hands') && (ex.A.anchor.floor.includes('feet') || ex.A.anchor.floor.includes('knees')) && ex.brace !== false);
  function brace(p) {
    if (p.span == null) return p;
    const cs = (d) => Math.cos(rad(d || 0));
    const ua = L.ua * cs(p.a[2]), fa = L.fa * cs(p.a[3] ?? p.a[2]), reach = (ua + fa) * 0.997;
    const rot = (u) => { const q = Object.assign({}, p, { t: p.t + u, l: [p.l[0] - u, ...p.l.slice(1)] }); if (p.l2) q.l2 = [p.l2[0] - u, ...p.l2.slice(1)]; return q; };
    const kn = kneeling(p.anchor);
    const target = (P) => { const [lx, ly] = low(P, kn); return [lx + p.span - P.sh[0], ly - 3 - P.sh[1]]; };
    const gap = (u) => { const d = target(solve(rot(u))); return Math.hypot(d[0], d[1]) - reach; };
    let u = 0;
    if (gap(0) > 0) {                       // shoulders too high for the hands to reach the floor: tilt the body down
      let lo = 0, hi = 0, dir = gap(2) < gap(0) ? 1 : -1;
      for (let s = 1; s <= 40; s++) { hi = s * dir; if (gap(hi) <= 0) break; lo = hi; }
      for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (gap(m) > 0) lo = m; else hi = m; }
      u = hi;
    }
    const q = rot(u), d = target(solve(q));
    const dist = Math.min(Math.hypot(d[0], d[1]), ua + fa - 1e-3);
    const phi = Math.atan2(d[0], d[1]) * 180 / Math.PI;               // "from down" angle of the shoulder→hand line
    const al = Math.acos(Math.max(-1, Math.min(1, (ua * ua + dist * dist - fa * fa) / (2 * ua * dist)))) * 180 / Math.PI;
    const th = phi - al;                                                // upper arm, elbow toward the feet
    const ex = Math.sin(rad(th)) * ua, ey = Math.cos(rad(th)) * ua;
    const fth = Math.atan2(d[0] - ex, d[1] - ey) * 180 / Math.PI;
    q.a = [th, fth - th, ...p.a.slice(2)];
    if (p.a2) q.a2 = [th, fth - th, ...p.a2.slice(2)];
    else q.a2 = q.a.slice();
    return q;
  }

  const lerp = (a, b, f) => a + (b - a) * f;
  function mix(A, B, f) {
    const o = Object.assign({}, A);
    for (const k of ['t', 'x', 'toe']) if (A[k] !== undefined || B[k] !== undefined) o[k] = lerp(A[k] || 0, B[k] || 0, f);
    for (const k of ['a', 'a2', 'l', 'l2']) {
      if ((k === 'a2' || k === 'l2') && !A[k] && !B[k]) { delete o[k]; continue; } // each renderer applies its own default
      const base = k === 'a2' ? 'a' : k === 'l2' ? 'l' : null;
      const a = A[k] || (base ? A[base].slice() : null);
      const b = B[k] || (base ? B[base].slice() : null);
      if (a && b) o[k] = a.map((v, i) => lerp(v || 0, b[i] ?? v ?? 0, f)).concat(b.slice(a.length).map((v) => lerp(0, v, f)));
    }
    if (A.anchor && B.anchor) {
      if (A.anchor.hip !== undefined) o.anchor = { hip: lerp(A.anchor.hip, B.anchor.hip ?? A.anchor.hip, f) };
      else if (A.anchor.hands !== undefined) o.anchor = { hands: lerp(A.anchor.hands, B.anchor.hands ?? A.anchor.hands, f) };
    }
    return o;
  }

  const seg = (a, b) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  const NS = 'http://www.w3.org/2000/svg';

  function propsSvg(props, P) {
    const out = [];
    for (const pr of props || []) {
      switch (pr.type) {
        case 'bench': out.push(`<rect x="${pr.x}" y="${pr.y}" width="${pr.w}" height="8" rx="4" class="pr-pad"/><path d="M${pr.x + 12} ${pr.y + 8}V${FLOOR}M${pr.x + pr.w - 12} ${pr.y + 8}V${FLOOR}" class="pr-frame"/>`); break;
        case 'incline': out.push(`<path d="M${pr.x} ${pr.y}L${pr.x2} ${pr.y2}" class="pr-padline"/><path d="M${pr.x2} ${pr.y2}V${FLOOR}M${pr.x + 10} ${pr.y + 4}V${FLOOR}" class="pr-frame"/>`); break;
        case 'seat': out.push(`<rect x="${pr.x}" y="${pr.y}" width="${pr.w || 44}" height="8" rx="4" class="pr-pad"/><path d="M${pr.x + (pr.w || 44) / 2} ${pr.y + 8}V${FLOOR}" class="pr-frame"/>${pr.back ? `<path d="M${pr.back[0]} ${pr.back[1]}L${pr.back[2]} ${pr.back[3]}" class="pr-padline"/>` : ''}`); break;
        case 'bar': out.push(`<path d="M${pr.x1 ?? 60} ${pr.y}H${pr.x2 ?? 180}" class="pr-bar"/><path d="M${(pr.x1 ?? 60) + 4} ${pr.y}V${pr.y - 14}M${(pr.x2 ?? 180) - 4} ${pr.y}V${pr.y - 14}" class="pr-frame"/>`); break;
        case 'cable': out.push(`<circle cx="${pr.x}" cy="${pr.y}" r="6" class="pr-pulley"/><path d="${seg([pr.x, pr.y], P.h1)}" class="pr-cable"/><path d="M${pr.x} ${pr.y}V${pr.y < 100 ? 14 : FLOOR}" class="pr-frame"/>`); break;
        case 'barbell': out.push(`<circle cx="${P.h1[0]}" cy="${P.h1[1]}" r="15" class="pr-plate"/><circle cx="${P.h1[0]}" cy="${P.h1[1]}" r="3" class="pr-hub"/>`); break;
        case 'barbellBack': out.push(`<circle cx="${P.sh[0] - 2}" cy="${P.sh[1] - 3}" r="15" class="pr-plate"/><circle cx="${P.sh[0] - 2}" cy="${P.sh[1] - 3}" r="3" class="pr-hub"/>`); break;
        case 'dumbbell': out.push(`<rect x="${P.h1[0] - 9}" y="${P.h1[1] - 4}" width="18" height="8" rx="3" class="pr-db"/>`); break;
        case 'handle': out.push(`<path d="M${P.h1[0] - 9} ${P.h1[1]}h18" class="pr-bar"/>`); break;
        case 'platform': { const a = P.an1, t = P.t1; out.push(`<path d="${seg([a[0] - (t[0] - a[0]) * 0.6, a[1] - (t[1] - a[1]) * 0.6], [t[0] + (t[0] - a[0]) * 0.9, t[1] + (t[1] - a[1]) * 0.9])}" class="pr-platform"/>`); break; }
        case 'pad': out.push(`<circle cx="${P.an1[0] + 2}" cy="${P.an1[1] - 2}" r="6" class="pr-roller"/>`); break;
        case 'mat': out.push(`<rect x="40" y="${FLOOR}" width="160" height="4" rx="2" class="pr-mat"/>`); break;
        case 'pbars': out.push(`<path d="M${pr.x1} ${pr.y}H${pr.x2}" class="pr-bar"/><path d="M${pr.x1 + 8} ${pr.y}V${FLOOR}M${pr.x2 - 8} ${pr.y}V${FLOOR}" class="pr-frame"/>`); break;
        case 'wall': out.push(`<rect x="${pr.x - 7}" y="14" width="7" height="${FLOOR - 14}" class="pr-pad"/>`); break;
        case 'table': out.push(`<rect x="${pr.x}" y="${pr.y - 5}" width="96" height="6" rx="2" class="pr-pad"/><path d="M${pr.x + 6} ${pr.y}V${FLOOR}M${pr.x + 90} ${pr.y}V${FLOOR}" class="pr-frame"/>`); break;
        case 'step': out.push(`<rect x="${pr.x}" y="${pr.y}" width="${pr.w}" height="${FLOOR - pr.y}" rx="4" class="pr-pad"/>`); break;
      }
    }
    return out.join('');
  }

  function render(svg, ex, pose) {
    const P = solve(pose);
    const hl = new Set(ex.hl || []);
    const c = (part, far) => (hl.has(part) ? (far ? 'f-hl2' : 'f-hl') : far ? 'f-far' : 'f-near');
    const back = (ex.props || []).filter((p) => !['barbell', 'barbellBack', 'dumbbell', 'handle', 'cable', 'pad', 'platform'].includes(p.type));
    const front = (ex.props || []).filter((p) => !back.includes(p));
    svg.innerHTML = `<rect x="0" y="${FLOOR + 4}" width="240" height="20" class="f-floor"/>${propsSvg(back, P)}
      <path d="${seg(P.sh, P.e2)}" class="${c('arms', 1)} w-ua"/><path d="${seg(P.e2, P.h2)}" class="${c('arms', 1)} w-fa"/>
      <path d="${seg(P.hip, P.k2)}" class="${c('legs', 1)} w-th"/><path d="${seg(P.k2, P.an2)}" class="${c('legs', 1)} w-sh"/><path d="${seg(P.an2, P.t2)}" class="${c('legs', 1)} w-ft"/>
      <path d="${seg(P.hip, P.sh)}" class="${c('torso', 0)} w-to"/>
      <path d="${seg(P.hip, P.k1)}" class="${c('legs', 0)} w-th"/><path d="${seg(P.k1, P.an1)}" class="${c('legs', 0)} w-sh"/><path d="${seg(P.an1, P.t1)}" class="${c('legs', 0)} w-ft"/>
      <circle cx="${P.head[0].toFixed(1)}" cy="${P.head[1].toFixed(1)}" r="${L.head}" class="f-head"/>
      ${propsSvg(front.filter((p) => p.type === 'cable' || p.type === 'platform' || p.type === 'pad'), P)}
      <path d="${seg(P.sh, P.e1)}" class="${c('arms', 0)} w-ua"/><path d="${seg(P.e1, P.h1)}" class="${c('arms', 0)} w-fa"/>
      ${propsSvg(front.filter((p) => p.type !== 'cable' && p.type !== 'platform' && p.type !== 'pad'), P)}`;
  }

  const running = new Set();
  let raf = 0;
  function loop(now) {
    for (const f of running) {
      if (!f.svg.isConnected) { running.delete(f); continue; }
      const pose = mix(f.ex.A, f.ex.B || f.ex.A, phaseK(now - f.t0, f.ex));
      pose.refX = f.ref; pose.span = f.span;
      render(f.svg, f.ex, brace(pose));
    }
    raf = running.size ? requestAnimationFrame(loop) : 0;
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  /** Create an animated figure SVG for an exercise. Returns the <svg> element. */
  function create(ex, cls = '') {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 240 200');
    svg.setAttribute('class', 'fig ' + cls);
    svg.setAttribute('role', 'img');
    if (!ex || !ex.A) return svg;
    const P0 = solve(ex.A), sp = braced(ex) ? span(P0, kneeling(ex.A.anchor)) : null;
    render(svg, ex, brace(Object.assign({}, ex.A, { span: sp, refX: P0._ref })));
    if (!still.matches && ex.B) {
      running.add({ svg, ex, t0: performance.now(), ref: P0._ref, span: sp });
      if (!raf) raf = requestAnimationFrame(loop);
    }
    return svg;
  }

  window.FORGE = window.FORGE || {};
  window.FORGE.figure = { create, solve, mix, refX, phaseK, brace, span, braced, kneeling, L, FLOOR, CX };
})();
