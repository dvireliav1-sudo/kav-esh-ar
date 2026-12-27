/* FORGE — front/back muscle map (SVG string). primary = fire orange, secondary = dim orange. */
(function () {
  'use strict';
  const e = (x, y, rx, ry, r) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${r ? ` transform="rotate(${r} ${x} ${y})"` : ''}/>`;
  const pair = (cx, dx, y, rx, ry, r = 0) => e(cx - dx, y, rx, ry, r) + e(cx + dx, y, rx, ry, -r);

  function silhouette(cx) {
    return `<g class="mm-body">
      <circle cx="${cx}" cy="14" r="10"/>
      <rect x="${cx - 5}" y="22" width="10" height="9" rx="3"/>
      <path d="M${cx - 26} 33 Q${cx} 26 ${cx + 26} 33 L${cx + 22} 64 L${cx + 17} 92 L${cx + 21} 104 L${cx - 21} 104 L${cx - 17} 92 L${cx - 22} 64 Z"/>
      ${pair(cx, 31, 60, 6.5, 15, -8)}${pair(cx, 36, 86, 5.5, 15, -6)}${pair(cx, 38, 104, 4.5, 5.5)}
      ${pair(cx, 10.5, 128, 10, 27, 2)}${pair(cx, 10, 168, 7, 18, 1)}${pair(cx, 10, 190, 5, 4)}
    </g>`;
  }

  const FRONT = {
    traps: (c) => pair(c, 9, 30, 7, 3, 20),
    shoulders: (c) => pair(c, 25, 38, 7, 8.5),
    chest: (c) => pair(c, 10, 44, 10.5, 8),
    biceps: (c) => pair(c, 31, 57, 4.8, 10, -8),
    forearms: (c) => pair(c, 36, 83, 4.4, 12, -6),
    abs: (c) => [55, 64, 73, 82].map((y) => e(c - 4.2, y, 3.6, 3.8) + e(c + 4.2, y, 3.6, 3.8)).join(''),
    obliques: (c) => pair(c, 15, 71, 3.6, 12, 6),
    quads: (c) => pair(c, 10.5, 124, 8.2, 21, 2),
    calves: (c) => pair(c, 10.5, 166, 4.6, 13, 1),
  };
  const BACK = {
    traps: (c) => `<path d="M${c} 25 L${c + 15} 35 L${c} 58 L${c - 15} 35 Z"/>`,
    shoulders: (c) => pair(c, 25, 38, 7, 8.5),
    lats: (c) => pair(c, 14, 62, 8.5, 15, -10),
    triceps: (c) => pair(c, 31, 57, 4.8, 10, -8),
    forearms: (c) => pair(c, 36, 83, 4.4, 12, -6),
    lowerback: (c) => `<rect x="${c - 7}" y="76" width="14" height="16" rx="5"/>`,
    glutes: (c) => pair(c, 9.5, 104, 9.5, 9),
    hamstrings: (c) => pair(c, 10.5, 132, 8, 19, 2),
    calves: (c) => pair(c, 10, 166, 6, 13, 1),
  };

  function layer(map, cx, P, S) {
    let out = '';
    for (const k in map) {
      const cls = P.has(k) ? 'mm-p' : S.has(k) ? 'mm-s' : 'mm-n';
      out += `<g class="${cls}" data-m="${k}">${map[k](cx)}</g>`;
    }
    return out;
  }

  /** Returns an SVG string with front and back views. */
  function svg(primary = [], secondary = [], cls = '') {
    const P = new Set(primary), S = new Set(secondary);
    return `<svg class="mm ${cls}" viewBox="0 0 220 204" role="img" aria-label="מפת שרירים">
      ${silhouette(55)}${layer(FRONT, 55, P, S)}
      ${silhouette(165)}${layer(BACK, 165, P, S)}
      <text x="55" y="202" class="mm-t">מקדימה</text><text x="165" y="202" class="mm-t">מאחור</text>
    </svg>`;
  }

  window.FORGE = window.FORGE || {};
  window.FORGE.musclemap = { svg };
})();
