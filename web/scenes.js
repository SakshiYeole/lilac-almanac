/* Scene art. Every scene is drawn in a 1600 x 640 box and coloured through one
   "light" function, so five places work at four times of day. */

/* ---------- colour helpers (OKLab, so mixes stay clean) ---------- */
const hexRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
const rgbHex = a => '#' + a.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
const toLin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const toGam = v => v <= .0031308 ? v * 12.92 : 1.055 * (v ** (1 / 2.4)) - .055;
function toLab(hex) {
  const [r, g, b] = hexRgb(hex).map(toLin);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function fromLab([L, a, b]) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return rgbHex([4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => toGam(Math.max(0, v))));
}
const mix = (a, b, t) => { const x = toLab(a), y = toLab(b); return fromLab(x.map((v, i) => v + (y[i] - v) * t)); };
/* same hue, chosen lightness and strength */
const tone = (hex, L, k = 1) => { const [, a, b] = toLab(hex); return fromLab([L, a * k, b * k]); };

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const P = pts => pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
const poly = (pts, fill, x = '') => `<polygon points="${P(pts)}" fill="${fill}" ${x}/>`;
const grad = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;

const SCENES = { mountain: 'Mountain', beach: 'Island beach', lavender: 'Lavender hills', desert: 'Desert', city: 'City rooftop' };
const TODS = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' };
/* each light pulls dark colours toward `lo` and pale ones toward `hi`, by `k` */
const LIGHT = {
  morning: { lo: '#8d7cc4', hi: '#ffd9c8', k: .14 }, afternoon: { lo: '#ffffff', hi: '#ffffff', k: 0 },
  evening: { lo: '#46226e', hi: '#ff9f8c', k: .46 }, night: { lo: '#0f1550', hi: '#7f8be0', k: .68 }
};
function lit(c, tod, e = 1) {
  const { lo, hi, k } = LIGHT[tod]; if (!k) return c;
  const L = Math.min(1, Math.max(0, (toLab(c)[0] - .42) / .5)); return mix(c, mix(lo, hi, L), Math.min(1, k * e));
}
const REWARD = { mountain: ['tree', 'trees'], beach: ['sailboat', 'sailboats'], lavender: ['balloon', 'balloons'], desert: ['cactus', 'cacti'], city: ['lantern', 'lanterns'] };

function skyOf(name, tod, c1, c2) {
  const s = {
    mountain: { morning: [mix(c1, '#c3d0f8', .42), mix(c2, '#ffd2d2', .4), '#ffeec9'], afternoon: ['#8dbdf2', '#c6def9', '#fdf4e4'], evening: ['#7c63b4', '#de86a8', '#ffc08a'] },
    beach: { morning: ['#a9d8f0', '#ffe0cf', '#fff3cf'], afternoon: ['#5fbde8', '#a9e2ee', '#fbf7dc'], evening: ['#8463b8', '#f08fa0', '#ffcb86'] },
    lavender: { morning: ['#b9b6f0', '#ffd0d3', '#ffeccb'], afternoon: ['#93bdf3', '#d3dcfb', '#fff2e0'], evening: ['#a3558f', '#ee8092', '#ffbe7d'] },
    desert: { morning: ['#bcd0f2', '#ffd8c4', '#ffeccb'], afternoon: ['#7dbbe9', '#cfe5ef', '#ffeccf'], evening: ['#b0476e', '#f07a68', '#ffb866'] },
    city: { morning: ['#b6b8f0', '#fbcfd8', '#ffe9cf'], afternoon: ['#86b8f0', '#c8dcfa', '#fbeee6'], evening: ['#6a4fa3', '#d8719d', '#ffb488'] }
  }[name];
  return tod === 'night' ? [mix('#141a55', c1, .06), mix('#2f3a90', c1, .1), mix('#5a62b4', c2, .1)] : s[tod];
}

/* ---------- shared pieces ---------- */
const along = (pts, t) => { // point at fraction t of a polyline, by length
  const d = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), L = d.reduce((a, b) => a + b, 0); let k = Math.min(1, Math.max(0, t)) * L;
  for (let i = 0; i < d.length; i++) { if (k <= d[i] || i === d.length - 1) { const u = d[i] ? k / d[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; } k -= d[i]; }
};
function jag(r, a, b, n, amp) {
  const o = [a]; for (let i = 1; i < n; i++) { const t = i / n; o.push([a[0] + (b[0] - a[0]) * t + (r() - .5) * amp, a[1] + (b[1] - a[1]) * t + (r() - .5) * amp * .55]); } o.push(b); return o;
}
function peak(r, x, y, w, base, C, o = {}) {
  const h = base - y, L = [x - w * (o.l || .5), base], R = [x + w * (o.r || .5), base];
  const lp = jag(r, [x, y], L, 7, w * .055), rp = jag(r, [x, y], R, 7, w * .055), cp = jag(r, [x, y], [x + w * (o.c || .03), base], 7, w * .075);
  let s = poly([...lp, ...cp.slice().reverse()], C.shade) + poly([...rp, ...cp.slice().reverse()], C.lit);
  // facets: darker slabs on the lit side, lighter ones on the shaded side
  const n = o.f || 3;
  for (let i = 0; i < n; i++) {
    const t = .2 + i * .6 / n, a = along(rp, t), b = along(cp, t + .06), q = along(cp, Math.min(1, t + .42)), m = [a[0] * .45 + q[0] * .55 + (r() - .5) * w * .05, q[1] - h * .06];
    s += poly([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + h * .05], q, m, along(rp, t + .16)], C.mid, `opacity="${(.5 + r() * .3).toFixed(2)}"`);
    const c = along(lp, t + .05), d = along(cp, t + .02), e = [(c[0] + d[0]) / 2 - w * .02, d[1] + h * .3];
    s += poly([c, [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2 + h * .03], e, along(lp, t + .24)], C.deep, `opacity="${(.32 + r() * .25).toFixed(2)}"`);
  }
  if (C.snow) {
    const k = o.s || .3, zig = (p, q, n) => { const z = []; for (let i = 1; i < n; i++) { const t = i / n; z.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + (i % 2 ? h * .075 : -h * .05) + (r() - .5) * h * .03]); } return z; };
    const la = along(lp, k * .85), ca = along(cp, k * 1.05), ra = along(rp, k), pre = (pts, t) => { const o = [pts[0]], e = along(pts, t); for (const p of pts.slice(1)) if (p[1] < e[1]) o.push(p); return [...o, e]; };
    s += poly([...pre(lp, k * .85), ...zig(la, ca, 4), ...pre(cp, k * 1.05).reverse()], C.snowSh) + poly([...pre(rp, k), ...zig(ra, ca, 5), ...pre(cp, k * 1.05).reverse()], C.snow);
  }
  return s;
}
function pine(x, y, h, lit, sh, trunk) {
  const w = h * .3; let s = trunk ? `<rect x="${x - h * .03}" y="${y - h * .1}" width="${h * .06}" height="${h * .12}" fill="${trunk}"/>` : '';
  for (let i = 0; i < 3; i++) {
    const top = y - h + i * h * .23, bot = top + h * (.36 + i * .05), k = w * (.5 + i * .25);
    s += `<path d="M${x},${top} L${x - k},${bot} Q${x - k * .4},${bot - h * .045} ${x},${bot} Z" fill="${sh}"/><path d="M${x},${top} L${x + k},${bot} Q${x + k * .4},${bot - h * .045} ${x},${bot} Z" fill="${lit}"/>`;
  }
  return s;
}
const cloud = (x, y, s, f) =>  `<g transform="translate(${x} ${y}) scale(${s})" fill="${f}"><ellipse cx="0" cy="6" rx="62" ry="13"/><circle cx="-26" cy="-4" r="17"/><circle cx="0" cy="-15" r="25"/><circle cx="27" cy="-6" r="19"/><circle cx="46" cy="2" r="11"/><circle cx="-46" cy="3" r="9"/></g>`;
const birds = (x, y, c, n = 5) => Array.from({ length: n }, (_, i) => { const a = x + (i * 37) % 90, b = y + (i * 23) % 34, w = 8 + i % 3 * 2; return `<path d="M${a - w},${b - 3} Q${a - w / 2},${b - 8} ${a},${b} Q${a + w / 2},${b - 8} ${a + w},${b - 3}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`; }).join('');
function hill(r, y, amp, seed) { let d = `M0,${y}`; const n = 5, st = 1600 / n; let py = y; for (let i = 1; i <= n; i++) { const ny = y + Math.sin(seed + i * 1.7) * amp; d += ` C${(i - 1) * st + st * .5},${py} ${i * st - st * .5},${ny} ${i * st},${ny}`; py = ny; } return d + ' L1600,640 L0,640 Z'; }
function palm(x, y, h, lean, c, r) {
  const tx = x + lean, ty = y - h, w = h * .035;
  let s = `<path d="M${x - w * 1.5},${y} Q${x + lean * .1 - w},${y - h * .55} ${tx - w * .7},${ty} L${tx + w * .7},${ty} Q${x + lean * .1 + w * 1.4},${y - h * .5} ${x + w * 1.7},${y} Z" fill="${c.trunk}"/>`;
  for (let i = 1; i < 9; i++) { const t = i / 9, px = x + lean * t * t * .95 + lean * t * .05, py = y - h * t; s += `<path d="M${px - w * 1.1},${py} q${w * 1.1},${w * .9} ${w * 2.2},0" stroke="${c.trunkSh}" stroke-width="${h * .009}" fill="none"/>`; }
  const fr = [[-1, -.12], [-.86, .3], [-.6, -.42], [-.36, .5], [.02, -.52], [.5, .46], [.62, -.36], [.9, .26], [1, -.08]];
  fr.forEach(([dx, dy], i) => {
    const R = h * .52, ex = tx + dx * R, ey = ty + dy * R * .8 + R * .1, qx = tx + dx * R * .5, qy = ty + dy * R * .5 - R * .3, N = 11, top = [], bot = [];
    for (let k = 0; k <= N; k++) { const t = k / N, u = 1 - t, X = u * u * tx + 2 * u * t * qx + t * t * ex, Y = u * u * ty + 2 * u * t * qy + t * t * ey, wd = Math.sin(Math.PI * Math.min(1, t * .9 + .1)) * R * .17; top.push([X, Y - wd * .25]); bot.push([X + dx * wd * .15, Y + wd * (k % 2 ? 1.15 : .45)]); }
    s += poly([...top, ...bot.reverse()], i % 2 ? c.leaf : c.leafSh);
  });
  return s + `<circle cx="${tx - w}" cy="${ty + w * 1.6}" r="${w * 1.2}" fill="${c.trunkSh}"/><circle cx="${tx + w * 1.4}" cy="${ty + w * 1.9}" r="${w * 1.2}" fill="${c.trunk}"/>`;
}
const cactus = (x, y, h, c, c2, fl) => { const w = h * .17; return `<g><path d="M${x},${y} V${y - h + w / 2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/><path d="M${x + w * .22},${y} V${y - h + w / 2}" stroke="${c2}" stroke-width="${w * .28}" stroke-linecap="round"/><path d="M${x},${y - h * .3} h${-h * .2} q${-h * .08},0 ${-h * .08},${-h * .08} v${-h * .16}" stroke="${c}" stroke-width="${w * .72}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M${x},${y - h * .42} h${h * .18} q${h * .08},0 ${h * .08},${-h * .08} v${-h * .18}" stroke="${c}" stroke-width="${w * .72}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${fl ? [[0, -h], [-h * .28, -h * .56], [h * .26, -h * .7]].map(([a, b]) => `<g transform="translate(${x + a} ${y + b})"><circle cx="-4" r="5" fill="${fl}"/><circle cx="4" r="5" fill="${fl}"/><circle cy="-4" r="5" fill="${fl}"/><circle r="2.6" fill="#ffe9a8"/></g>`).join('') : ''}</g>`; };

/* ---------- the static picture ---------- */
function sceneArt(name, tod, c1, c2) {
  const N = tod === 'night', E = tod === 'evening', T = (c, e = 1) => lit(c, tod, e), r = rng(name.length * 97 + 5);
  const [s0, s1, s2] = skyOf(name, tod, c1, c2), CL = N ? '#5f68b8' : lit('#ffffff', tod, .45);
  const lum = N ? [1090, 128] : { mountain: [1085, 170], beach: [1010, 120], lavender: [700, 246], desert: [905, 196], city: [1040, 138] }[name];
  if (E && name === 'beach') lum[1] = 215;
  let defs = grad('sky', [[0, s0], [.55, s1], [1, s2]]) + `<radialGradient id="glow"><stop offset="0" stop-color="${N ? '#dfe4ff' : '#fff6d2'}" stop-opacity="${N ? .5 : .95}"/><stop offset=".35" stop-color="${N ? '#aab4ff' : '#ffeab0'}" stop-opacity="${N ? .18 : .45}"/><stop offset="1" stop-color="${s2}" stop-opacity="0"/></radialGradient>
  <filter id="b8" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="9"/></filter><filter id="b4" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1.5 -.62"/></filter>
  <filter id="gd" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".5 .62" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .16 0 0 0 0 .12 0 0 0 0 .36 0 0 0 1.5 -.66"/></filter>`;
  let s = `<rect width="1600" height="640" fill="url(#sky)"/>`;
  if (N) { for (let i = 0; i < 90; i++) s += `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 330).toFixed(0)}" r="${(.6 + r() * 1.5).toFixed(1)}" fill="#fff" opacity="${(.35 + r() * .6).toFixed(2)}"/>`; s += `<path d="M0,170 C300,70 520,230 860,120 S1400,40 1600,130 L1600,210 C1380,130 1160,250 860,200 S300,190 0,260 Z" fill="${mix('#6fd6c9', c1, .4)}" opacity=".16" filter="url(#b8)"/>`; }
  s += `<circle cx="${lum[0]}" cy="${lum[1]}" r="${N ? 150 : 250}" fill="url(#glow)"/>`;
  s += N ? `<circle cx="${lum[0]}" cy="${lum[1]}" r="35" fill="#fdf5dc"/><circle cx="${lum[0] - 11}" cy="${lum[1] - 7}" r="7" fill="#ece0c4"/><circle cx="${lum[0] + 12}" cy="${lum[1] + 9}" r="9" fill="#ece0c4"/><circle cx="${lum[0] + 9}" cy="${lum[1] - 15}" r="4.5" fill="#ece0c4"/>` : `<circle cx="${lum[0]}" cy="${lum[1]}" r="${name === 'beach' ? 38 : 36}" fill="${E ? '#ffe7a6' : '#fffbe6'}"/>`;
  const bird = N ? '' : birds(name === 'mountain' ? 905 : 1090, name === 'mountain' ? 98 : 180, T(mix('#5b5784', s1, .25)));

  if (name === 'mountain') {
    const sh = mix('#7a80c6', c1, .35), li = mix('#d9c2da', c2, .2);
    const far = { shade: T(mix(sh, s1, .58)), lit: T(mix(li, s2, .5)), mid: T(mix(li, s1, .5)), deep: T(mix(sh, s1, .46)), snow: T('#fff6ee', .8), snowSh: T('#d9d5f2', .9) };
    const med = { shade: T(mix(sh, s1, .3)), lit: T(mix(li, s2, .2)), mid: T(mix(li, sh, .28)), deep: T(mix(sh, '#5a5da8', .25)), snow: T('#fffaf3', .7), snowSh: T('#cfcdf0', .9) };
    const nr = { shade: T(mix(sh, '#5e62b2', .3)), lit: T(mix(li, '#c7a9cf', .35)), mid: T(mix(li, sh, .5)), deep: T(mix(sh, '#4b4f9e', .5)), snow: T('#ffffff', .55), snowSh: T('#d3d4f7', .8) };
    defs += grad('mist', [[0, s2, 0], [.5, N ? '#8f97dc' : mix(s2, '#ffffff', .45), N ? .5 : .85], [1, s2, 0]]) + grad('mead', [[0, T('#c3d9a8')], [.5, T('#a9c99b')], [1, T('#93bba0')]]) + grad('mead2', [[0, T('#d6e0ae')], [1, T('#a3c79a')]]);
    [[90, 250, 380], [330, 215, 420], [520, 262, 330], [1090, 245, 380], [1290, 205, 420], [1510, 240, 400]].forEach(a => s += peak(r, a[0], a[1], a[2], 510, far, { f: 2, s: .34 }));
    s += `<rect y="330" width="1600" height="150" fill="url(#mist)" opacity=".8"/>`;
    [[-10, 225, 420], [235, 300, 330], [1200, 290, 330], [1420, 225, 440], [1610, 285, 300]].forEach(a => s += peak(r, a[0], a[1], a[2], 520, med, { f: 3, s: .32 }));
    s += peak(r, 1010, 262, 330, 520, med, { f: 3, s: .26 }) + bird;
    s += peak(rng(31), 826, 82, 600, 530, nr, { f: 5, s: .3, l: .53, r: .5, c: .05 });
    s += peak(rng(8), 604, 330, 250, 530, nr, { f: 3, s: .17 }) + peak(rng(12), 1052, 372, 230, 530, { ...nr, snow: null }, { f: 3 });
    s += `<rect y="400" width="1600" height="130" fill="url(#mist)" opacity=".62"/>`;
    for (let i = 0; i < 74; i++) { const x = i * 22 + r() * 14, h = 26 + r() * 34; s += pine(x, 512 + r() * 8, h, T(mix('#86b3a4', s2, .25)), T(mix('#6a9c98', s1, .2))); }
    s += `<path d="${hill(r, 508, 9, 1)}" fill="url(#mead2)"/>`;
    for (let i = 0; i < 40; i++) { const x = (i * 41 + r() * 22), h = 34 + r() * 40; if (x > 560 && x < 1120) continue; s += pine(x, 526 + r() * 12, h, T('#6fa795'), T('#4d8583'), T('#7d5b50')); }
    s += `<path d="${hill(r, 545, 12, 3)}" fill="url(#mead)"/>`;
    for (let i = 0; i < 520; i++) { const x = r() * 1600, y = 520 + r() * 118, h = 3 + (y - 505) * .06; s += `<path d="M${x.toFixed(0)},${y.toFixed(0)} l${((r() - .5) * 3).toFixed(1)},${(-h).toFixed(1)}" stroke="${r() > .5 ? T('#e4eec0') : T('#7fae90')}" stroke-width="1.3" opacity=".6"/>`; }
    for (let i = 0; i < 26; i++) { const x = r() * 1600, y = 560 + r() * 60; s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="2.4" fill="${T(r() > .5 ? c1 : c2, .7)}"/>`; }
    [[690, 585], [1085, 572], [420, 590]].forEach(([x, y]) => s += poly([[x - 15, y], [x - 9, y - 12], [x + 4, y - 15], [x + 15, y - 6], [x + 17, y]], T('#b7a8d2')) + poly([[x + 4, y - 15], [x + 15, y - 6], [x + 17, y], [x + 2, y]], T('#978ac0')));
    // cabin
    const w = c => T(c, .75), gl = N || E ? '#ffd879' : '#fff0c4';
    s += `<g transform="translate(985 500)">${N ? `<ellipse cx="50" cy="40" rx="110" ry="42" fill="#ffcf70" opacity=".22" filter="url(#b8)"/>` : ''}<rect x="66" y="-46" width="14" height="34" fill="${w('#8a5a4c')}"/><rect x="63" y="-50" width="20" height="7" rx="2" fill="${T('#fff')}"/>${[0, 1, 2].map(i => `<circle cx="${77 + i * 7}" cy="${-62 - i * 15}" r="${6 + i * 3}" fill="#fff" opacity="${.5 - i * .13}"/>`).join('')}
    ${poly([[2, 4], [38, -34], [38, 44], [2, 44]], w('#a86a4c'))}${poly([[38, -34], [74, 4], [74, 44], [2, 44], [2, 4]], w('#b97a56'))}${poly([[74, 4], [104, 0], [104, 40], [74, 44]], w('#8f5742'))}
    ${[12, 21, 30].map(y => `<path d="M2,${y} H74" stroke="${w('#9a5f47')}" stroke-width="1.4"/>`).join('')}<rect x="30" y="16" width="17" height="28" rx="2" fill="${w('#6d3f35')}"/><circle cx="43" cy="31" r="1.4" fill="#ffe2a0"/><rect x="9" y="14" width="14" height="13" rx="1.5" fill="${gl}"/><path d="M16,14 V27 M9,20.500 H23" stroke="${w('#6d3f35')}" stroke-width="1.6"/><rect x="54" y="14" width="14" height="13" rx="1.5" fill="${gl}"/><path d="M61,14 V27 M54,20.500 H68" stroke="${w('#6d3f35')}" stroke-width="1.6"/><circle cx="38" cy="-6" r="6" fill="${gl}"/><rect x="83" y="13" width="12" height="13" rx="1.500" fill="${gl}"/>
    ${poly([[38, -42], [70, -45], [114, 2], [80, 8]], T('#e9e6fb', .7))}${poly([[38, -42], [80, 8], [74, 11], [38, -30], [2, 11], [-5, 8]], CL)}</g>`;
    for (const [x, y, h, o] of [[30, 660, 300, .95], [135, 660, 220, .8], [1575, 665, 330, .95], [1470, 660, 230, .8]]) s += `<g filter="url(#b4)" opacity="${o}">${pine(x, y, h, T('#3f7d7c'), T('#2f6470'))}</g>`;
  }

  if (name === 'beach') {
    const H = 338; defs += grad('sea', [[0, T(E ? '#e79aa0' : '#9fe0df', .5)], [.12, T(E ? '#b978a8' : '#4cc0c8', .7)], [.55, T(E ? '#7d6db4' : '#2fb0bd', .8)], [1, T(E ? '#c99ab8' : '#a5e6d6', .7)]]) + grad('sand', [[0, T('#fbe9c6', .7)], [1, T('#f2d3a4', .8)]]);
    if (!N) for (let i = 0; i < 9; i++) { const a = Math.PI * (.12 + i * .095), R = 900; s += poly([lum, [lum[0] + Math.cos(a) * R, lum[1] + Math.sin(a) * R], [lum[0] + Math.cos(a + .045) * R, lum[1] + Math.sin(a + .045) * R]], '#fff', 'opacity=".10"'); }
    s += cloud(470, 90, 1, CL) + cloud(1330, 100, 1.2, CL) + bird;
    s += `<path d="M160,${H} q60,-46 130,-40 q70,-34 130,10 q50,4 80,30 Z" fill="${T('#8cc7bd')}" opacity=".8"/><path d="M1180,${H} q70,-60 150,-46 q80,-20 150,46 Z" fill="${T('#7dbcb8')}" opacity=".85"/>`;
    s += `<rect y="${H}" width="1600" height="302" fill="url(#sea)"/>`;
    for (let i = 0; i < 90; i++) { const y = H + 5 + (r() ** 1.5) * 170, x = r() * 1600, w = 14 + (y - H) * .5 * r(); s += `<path d="M${x.toFixed(0)},${y.toFixed(0)} q${(w / 2).toFixed(0)},-4 ${w.toFixed(0)},0" stroke="#fff" stroke-width="${(1 + (y - H) * .008).toFixed(1)}" fill="none" opacity="${(.2 + r() * .4).toFixed(2)}" stroke-linecap="round"/>`; }
    for (let i = 0; i < 26; i++) { const y = H + 4 + i * 6.5, w = 14 + r() * 50; s += `<rect x="${lum[0] - w / 2 + (r() - .5) * 26}" y="${y}" width="${w}" height="2.6" rx="1.300" fill="#fffbe0" opacity="${(.75 - i * .022).toFixed(2)}"/>`; }
    const sh = 'M0,520 C200,480 380,560 640,556 S1080,500 1290,522 S1500,560 1600,536';
    s += `<path d="${sh} L1600,640 L0,640 Z" transform="translate(0 -13)" fill="#fff" opacity=".55"/><path d="${sh} L1600,640 L0,640 Z" transform="translate(0 -5)" fill="${T('#e9d6ab', .7)}"/><path d="${sh} L1600,640 L0,640 Z" fill="url(#sand)"/>`;
    for (let i = 0; i < 260; i++) s += `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(566 + r() * 74).toFixed(0)}" r="1.4" fill="${T(r() > .5 ? '#fff6df' : '#ddb982', .8)}"/>`;
    const pc = { trunk: T('#b98a63'), trunkSh: T('#94694e'), leaf: T('#3fa583'), leafSh: T('#2c8576') };
    s += `<ellipse cx="410" cy="566" rx="120" ry="10" fill="${T('#c79a6c')}" opacity=".35"/><ellipse cx="1215" cy="556" rx="150" ry="11" fill="${T('#c79a6c')}" opacity=".35"/>`;
    s += palm(330, 572, 290, 66, pc) + palm(425, 566, 200, -46, pc) + palm(1180, 560, 300, -84, pc) + palm(1290, 566, 235, 62, pc) + palm(1395, 560, 170, 36, pc);
    // umbrella + lounger + shell
    const u = T(mix(c2, '#ff8f7e', .45), .7), v = T('#fffaf0', .6);
    s += `<g transform="translate(660 575)"><ellipse cx="22" cy="12" rx="72" ry="8" fill="${T('#c79a6c')}" opacity=".4"/><path d="M0,10 L-14,-92" stroke="${T('#fff7ea')}" stroke-width="5" stroke-linecap="round"/><path d="M-84,-64 Q-70,-128 -16,-122 Q48,-122 56,-82 Q-14,-104 -84,-64Z" fill="${u}"/><path d="M-50,-79 Q-46,-116 -16,-122 Q-22,-108 -20,-92 Q-36,-88 -50,-79Z M12,-93 Q8,-114 -16,-122 Q32,-120 38,-88 Q26,-92 12,-93Z" fill="${v}"/><path d="M18,8 L62,-2 L92,-34" stroke="${T(c1, .8)}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M28,12 V4 M66,12 V0" stroke="${T('#a98467')}" stroke-width="4" stroke-linecap="round"/></g>`;
    s += `<g transform="translate(905 598)"><path d="M0,0 l5,-11 9,7 9,-7 5,11 -14,8Z" fill="${T('#ff9d8c', .7)}"/></g>`;
    s += `<g filter="url(#b4)" opacity=".9" transform="translate(1610 520) rotate(-30)">${poly([[0, 0], [-240, -60], [-190, -28], [-250, 0], [-180, 10], [-230, 50], [-140, 40], [-150, 90], [0, 60]], T('#1f7f74'))}</g>`;
  }

  if (name === 'lavender') {
    [[330, 26, 1, .66], [356, 30, 2.4, .5], [386, 26, 4, .34], [420, 18, 5.2, .18]].forEach(([y, a, sd, f], i) => {
      const c = mix(mix('#b48ccf', c1, .3), s2, f); defs += grad('h' + i, [[0, T(mix(c, s2, .35))], [.3, T(c)], [1, T(mix(c, '#8a68b8', .3))]]);
      s += `<path d="${hill(r, y - 60, a, sd)}" fill="url(#h${i})"/>`;
      if (i === 1) s += `<rect y="300" width="1600" height="60" fill="${s2}" opacity=".28" filter="url(#b8)"/>`;
    });
    const cy = (x, y, h) => `<path d="M${x},${y} C${x - h * .17},${y - h * .2} ${x - h * .12},${y - h * .75} ${x},${y - h} Z" fill="${T('#4a6b72')}"/><path d="M${x},${y} C${x + h * .17},${y - h * .2} ${x + h * .12},${y - h * .75} ${x},${y - h} Z" fill="${T('#6c8f86')}"/>`;
    [[190, 398, 70], [222, 402, 92], [262, 400, 64], [905, 398, 58], [1085, 398, 78], [1112, 400, 98], [1142, 402, 70], [1390, 400, 86], [1424, 404, 62]].forEach(a => s += cy(...a));
    const gl = N || E ? '#ffdf8c' : '#fff3cd';
    s += `<g transform="translate(955 352)">${N ? '<ellipse cx="60" cy="34" rx="110" ry="36" fill="#ffcf70" opacity=".25" filter="url(#b8)"/>' : ''}<rect x="0" y="14" width="78" height="34" fill="${T('#f6dfc0')}"/><rect x="78" y="2" width="38" height="46" fill="${T('#e9c8a4')}"/>${poly([[-6, 15], [8, -3], [72, -3], [84, 15]], T('#d9826a'))}${poly([[72, 3], [97, -14], [122, 3]], T('#c86f5c'))}<rect x="12" y="24" width="10" height="12" fill="${gl}"/><rect x="34" y="24" width="10" height="24" fill="${T('#8a5a4c')}"/><rect x="56" y="24" width="10" height="12" fill="${gl}"/><rect x="92" y="14" width="10" height="12" fill="${gl}"/></g>`;
    defs += grad('fld', [[0, T(mix('#b79be6', c2, .22))], [.4, T('#a07fd8')], [1, T('#7d5cbd')]]);
    s += `<path d="M0,404 C400,388 1100,412 1600,396 L1600,640 L0,640Z" fill="url(#fld)"/>`;
    for (let i = -14; i <= 14; i++) { const vx = 800, a = vx + i * 34, b = vx + i * 210; s += poly([[a - 3, 402], [a + 5, 402], [b + 44, 640], [b - 26, 640]], T('#6b4bab'), 'opacity=".32"'); }
    for (let j = 0; j < 17; j++) { const t = (j / 17) ** 1.7, y = 408 + t * 232, sz = 2 + t * 13; for (let i = -14; i <= 14; i++) { const f = (y - 402) / 238, x = 800 + i * (34 + 176 * f) + (17 + 88 * f) + (r() - .5) * sz * 2; if (x < -20 || x > 1620) continue; s += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(sz * 1.25).toFixed(1)}" ry="${(sz * .8).toFixed(1)}" fill="${T(['#c9adf5', '#b493ec', '#dcc3fb', mix(c1, '#c9a4f0', .4)][Math.floor(r() * 4)], .85)}" opacity=".9"/><ellipse cx="${(x - sz * .3).toFixed(0)}" cy="${(y - sz * .35).toFixed(0)}" rx="${(sz * .55).toFixed(1)}" ry="${(sz * .34).toFixed(1)}" fill="${T('#efe0ff', .8)}" opacity=".7"/>`; } }
    for (const [x, h] of [[20, 330], [92, 250], [1585, 340], [1515, 240]]) s += `<g filter="url(#b4)" opacity=".85">${cy(x, 650, h).replace(/fill="[^"]+"/g, `fill="${T('#4a4a78')}"`)}</g>`;
    s += bird;
  }

  if (name === 'desert') {
    const mesa = (x, w, top, base, c, d, li) => {
      const q = w * .16, pts = [[x - w / 2 - q, base], [x - w / 2 - q * .5, base - (base - top) * .42], [x - w / 2, base - (base - top) * .55], [x - w / 2 + w * .02, top + 7], [x - w * .32, top], [x + w * .2, top + 3], [x + w / 2 - w * .03, top + 10], [x + w / 2, base - (base - top) * .5], [x + w / 2 + q * .6, base - (base - top) * .36], [x + w / 2 + q * 1.1, base]];
      let o = poly(pts, c); const n = 6;
      for (let i = 0; i < n; i++) { const a = x - w / 2 + w * (i + .3) / n; o += poly([[a, top + 4 + i], [a + w * .06, top + 5], [a + w * .075, base - (base - top) * (.3 + r() * .2)], [a - w * .02, base - (base - top) * .28]], i % 2 ? d : li, `opacity="${(.35 + r() * .25).toFixed(2)}"`); }
      [.16, .27, .44].forEach(t => o += `<path d="M${x - w / 2 + 4},${top + (base - top) * t} q${w * .3},6 ${w * .5},0 t${w * .47},2" stroke="${li}" stroke-width="3" fill="none" opacity=".45"/>`);
      return o;
    };
    const a = T('#d68a74'), b = T('#b96a66'), c = T('#f0b08c');
    s += cloud(560, 112, 1, CL) + cloud(1240, 86, 1.1, CL) + bird;
    const fa = q => mix(q, s2, .5);
    s += mesa(150, 260, 300, 450, fa(a), fa(b), fa(c)) + mesa(1010, 200, 300, 450, fa(a), fa(b), fa(c)) + mesa(1500, 280, 280, 450, fa(a), fa(b), fa(c));
    s += `<rect y="380" width="1600" height="60" fill="${s2}" opacity=".45" filter="url(#b8)"/>`;
    s += mesa(430, 250, 232, 474, a, b, c) + mesa(1215, 300, 196, 474, a, b, c) + mesa(745, 120, 298, 470, mix(a, s2, .22), mix(b, s2, .22), mix(c, s2, .22));
    defs += grad('d0', [[0, T('#f8c79a')], [1, T('#e59f7c')]]) + grad('d1', [[0, T('#f6b98c')], [1, T('#d98671')]]) + grad('d2', [[0, T('#efa67f')], [1, T('#c9736a')]]);
    s += `<path d="${hill(r, 452, 16, 2)}" fill="url(#d0)"/><path d="M0,500 C240,440 460,540 800,506 S1300,450 1600,508 L1600,640 L0,640Z" fill="url(#d1)"/>`;
    for (let i = 0; i < 9; i++) s += `<path d="M${60 + i * 180},${524 + (i % 3) * 14} q50,-11 110,0" stroke="${T('#fbd2ad')}" stroke-width="2.500" fill="none" opacity=".7" stroke-linecap="round"/>`;
    s += `<path d="M0,580 C300,528 560,612 900,578 S1420,540 1600,588 L1600,640 L0,640Z" fill="url(#d2)"/>`;
    s += cactus(270, 540, 96, T('#5d9a80'), T('#8cc4a0')) + cactus(1330, 534, 120, T('#5d9a80'), T('#8cc4a0')) + cactus(1420, 552, 66, T('#5d9a80'), T('#8cc4a0'));
    [[620, 590], [1060, 604], [1180, 566]].forEach(([x, y]) => s += [-34, -16, 0, 16, 34].map(g => `<path d="M${x},${y} q${g * .4},-16 ${g},-24" stroke="${T('#7fae86')}" stroke-width="5" stroke-linecap="round" fill="none"/>`).join(''));
    s += `<g filter="url(#b4)" opacity=".85">${cactus(1560, 660, 300, T('#4a7a72'), T('#5b8d80'))}${cactus(30, 660, 220, T('#4a7a72'), T('#5b8d80'))}</g>`;
  }

  if (name === 'city') {
    const row = (y0, hmin, hmax, wmin, wmax, base, win, op, sd) => {
      const q = rng(sd); let x = -20, o = '';
      while (x < 1620) {
        const w = wmin + q() * (wmax - wmin), h = hmin + q() * (hmax - hmin), y = y0 - h, c = mix(base, q() > .5 ? '#ffffff' : '#4a4a90', q() * .13), kind = q();
        o += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 120).toFixed(0)}" fill="${c}"/><rect x="${(x + w * .72).toFixed(0)}" y="${y.toFixed(0)}" width="${(w * .28).toFixed(0)}" height="${(h + 120).toFixed(0)}" fill="${mix(c, '#3a3478', .16)}"/>`;
        if (kind > .78) o += poly([[x + w * .1, y], [x + w * .5, y - w * .55], [x + w * .9, y]], c) + `<path d="M${x + w * .5},${y - w * .5} v-26" stroke="${c}" stroke-width="3"/>`; else if (kind > .55) o += `<rect x="${x + w * .2}" y="${y - 16}" width="${w * .6}" height="18" fill="${c}"/>`; else if (kind > .4) o += `<path d="M${x},${y + 1} q${w / 2},${-w * .7} ${w},0Z" fill="${c}"/>`;
        for (let a = x + 9; a < x + w - 11; a += 15) for (let b = y + 13; b < y0 + 60; b += 19) if (q() < win) o += `<rect x="${a.toFixed(0)}" y="${b.toFixed(0)}" width="6.500" height="9" rx="1" fill="${N || E ? (q() > .25 ? '#ffd884' : '#ffb9a0') : '#fffaf0'}" opacity="${(op * (.55 + q() * .45)).toFixed(2)}"/>`;
        x += w + (q() > .7 ? 5 : 0);
      } return o;
    };
    const b1 = T(mix('#b9b0e6', s2, .42)), b2 = T(mix('#9c93d8', s2, .18)), b3 = T('#7f78c4');
    s += cloud(520, 100, 1, CL) + bird + row(520, 130, 270, 60, 110, b1, .3, .55, 5) + `<rect y="330" width="1600" height="150" fill="${s2}" opacity=".3" filter="url(#b8)"/>` + row(530, 90, 215, 74, 130, b2, .4, .8, 21) + row(545, 40, 130, 90, 160, b3, .5, .95, 33);
    // rooftop
    defs += grad('roof', [[0, T('#d8c3d6')], [1, T('#b49cc4')]]);
    s += `<rect y="520" width="1600" height="130" fill="url(#roof)"/><rect y="508" width="1600" height="20" fill="${T('#efe0e6')}"/><rect y="526" width="1600" height="7" fill="${T('#9c84b2')}" opacity=".7"/>`;
    for (let i = 0; i < 20; i++) s += `<path d="M${i * 84 + 20},536 v26 M${i * 84 + 62},562 v28 M${i * 84},562 h84 M${i * 84},590 h84" stroke="${T('#a48cb8')}" stroke-width="2" opacity=".5"/>`;
    const post = x => `<rect x="${x - 4}" y="352" width="8" height="160" rx="3" fill="${T('#6f5a86')}"/>`;
    s += post(130) + post(520) + post(1090) + post(1480);
    [[130, 520], [520, 1090], [1090, 1480]].forEach(([a, b]) => { const n = Math.round((b - a) / 44), dip = (b - a) * .13; s += `<path d="M${a},358 Q${(a + b) / 2},${358 + dip * 2} ${b},358" stroke="${T('#5d4a78')}" stroke-width="2.500" fill="none"/>`; for (let i = 1; i < n; i++) { const t = i / n, x = a + (b - a) * t, y = 358 + 4 * dip * t * (1 - t); s += (N || E ? `<circle cx="${x}" cy="${y + 10}" r="19" fill="#ffd36f" opacity=".25"/>` : '') + `<circle cx="${x}" cy="${y + 9}" r="6.500" fill="${N || E ? '#ffe9a8' : [c2, c1, '#fff1c4'][i % 3]}"/>`; } });
    const pot = (x, k) => `<g transform="translate(${x} 512) scale(${k})">${[-40, -22, -6, 10, 26, 42].map((g, i) => `<path d="M0,-28 q${g * .3},-34 ${g},-${46 + (i % 3) * 12}" stroke="${T(i % 2 ? '#5fa389' : '#86c09c')}" stroke-width="10" stroke-linecap="round" fill="none"/>`).join('')}${[-34, 6, 34].map((g, i) => `<circle cx="${g}" cy="${-70 - i * 9}" r="7" fill="${T([c2, '#fff0f2', c1][i], .6)}"/>`).join('')}${poly([[-24, -32], [24, -32], [18, 4], [-18, 4]], T('#d98d76'))}<rect x="-27" y="-37" width="54" height="9" rx="3" fill="${T('#e8a48a')}"/></g>`;
    s += pot(245, 1.05) + pot(610, .9) + pot(1010, 1) + pot(1375, 1.1);
    // cat on the ledge
    s += `<g transform="translate(818 509)" fill="${T('#4b3f6b')}"><path d="M-20,0 q-4,-38 16,-42 q22,2 22,42Z"/><circle cx="-4" cy="-48" r="14"/><path d="M-17,-54 l2,-17 11,9Z M9,-54 l-2,-17 -11,9Z"/><path d="M16,-4 q26,2 24,-20 q-1,-10 -9,-9" fill="none" stroke="${T('#4b3f6b')}" stroke-width="7" stroke-linecap="round"/></g>`;
    s += `<g filter="url(#b4)" opacity=".9" transform="translate(1600 560) rotate(-20)">${[0, 1, 2, 3, 4].map(i => `<path d="M0,40 q${-80 - i * 20},${-20 - i * 34} ${-170 + i * 26},${-40 - i * 44}" stroke="${T(i % 2 ? '#3f7d76' : '#5b9a86')}" stroke-width="24" stroke-linecap="round" fill="none"/>`).join('')}</g>`;
  }
  s += `<rect width="1600" height="640" filter="url(#gr)" opacity="${N ? .06 : .15}"/><rect width="1600" height="640" filter="url(#gd)" opacity="${N ? .14 : .09}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 640" width="1600" height="640" preserveAspectRatio="xMidYMax slice"><defs>${defs}</defs>${s}</svg>`;
}
const svgUrl = s => 'data:image/svg+xml,' + encodeURIComponent(s);

/* ---------- the living layer: what your ticks add ---------- */
const TRAIL = [[668, 498], [748, 462], [672, 414], [770, 366], [706, 318], [788, 268], [752, 222], [806, 172], [812, 140], [826, 104]];
const SLOTS = {
  mountain: [[592, 566, 90], [738, 578, 108], [864, 564, 92], [984, 586, 96], [664, 590, 78], [800, 544, 58], [920, 542, 56], [520, 586, 100], [1190, 588, 100], [440, 566, 86]],
  beach: [[590, 402, .95], [735, 372, .7], [860, 420, 1.1], [985, 384, .78], [660, 362, .5], [925, 362, .5], [520, 372, .6], [800, 352, .42], [1070, 410, .9], [470, 420, 1]],
  lavender: [[905, 146, 1.1], [1010, 92, .78], [800, 104, .8], [975, 238, .62], [850, 246, .55], [1062, 212, .7], [735, 214, .58], [1135, 196, .8], [690, 256, .5], [1200, 236, .6]],
  desert: [[650, 562, 88], [796, 580, 112], [926, 560, 80], [1036, 584, 96], [556, 584, 100], [728, 540, 50], [866, 538, 48], [1130, 566, 82], [470, 566, 86], [984, 540, 44]],
  city: [[770, 168, 1], [885, 112, 1.1], [990, 192, .95], [690, 256, .7], [1062, 236, .8], [835, 266, .6], [950, 280, .55], [1130, 200, .75], [620, 270, .6], [1190, 262, .65]]
};
const boat = (x, y, s, a, b, T) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="2" cy="22" rx="42" ry="4" fill="#fff" opacity=".4"/><path d="M-34,4 H36 Q30,22 18,22 H-20 Q-32,18 -34,4Z" fill="${T('#c9705c')}"/><path d="M-34,4 H36 L34,10 H-32Z" fill="${T('#fff6ea')}"/><path d="M0,4 V-66" stroke="${T('#7d5b50')}" stroke-width="3"/><path d="M4,-64 Q42,-28 36,-3 H4Z" fill="${T(a)}"/><path d="M4,-34 Q26,-32 38,-20 Q38,-10 36,-3 H4Z" fill="${T(b)}"/><path d="M-4,-54 Q-28,-22 -26,-3 H-4Z" fill="${T('#fffaf0')}"/></g>`;
const balloon = (x, y, s, a, b, T) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-10,50 L-6,64 M10,50 L6,64" stroke="${T('#7d5b50')}" stroke-width="1.6"/><path d="M0,54 C-20,40 -38,18 -38,-6 A38,38 0 0 1 38,-6 C38,18 20,40 0,54Z" fill="${T(a)}"/><path d="M0,54 C-12,40 -20,18 -20,-6 C-20,-30 -10,-44 0,-44 C10,-44 20,-30 20,-6 C20,18 12,40 0,54Z" fill="${T(b)}"/><path d="M0,54 C-5,40 -7,18 -7,-6 C-7,-30 -4,-44 0,-44 C4,-44 7,-30 7,-6 C7,18 5,40 0,54Z" fill="${T(a)}"/><path d="M-30,-20 A38,38 0 0 1 -12,-41" stroke="#fff" stroke-width="4" opacity=".6" fill="none" stroke-linecap="round"/><rect x="-10" y="63" width="20" height="14" rx="4" fill="${T('#b97a56')}"/><rect x="-11" y="62" width="22" height="5" rx="2.500" fill="${T('#8f5742')}"/></g>`;
const lantern = (x, y, s, a, lit) => `<g transform="translate(${x} ${y}) scale(${s})">${lit ? '<circle r="50" fill="#ffc35e" opacity=".2"/><circle r="32" fill="#ffd27a" opacity=".28"/>' : ''}<path d="M-15,-22 Q0,-30 15,-22 L19,18 Q0,26 -19,18Z" fill="${a}"/><path d="M-6,-25 L-8,21 Q0,23 8,21 L6,-25Z" fill="#fff3cf" opacity=".65"/><path d="M-19,18 Q0,26 19,18 L18,23 Q0,31 -18,23Z" fill="#c9705c"/></g>`;

function hiker(x, y, s, c1, c2, night, cheer) {
  const hat = tone(c1, .62, 1.15), coat = tone(c2, .74, 1.15), pant = night ? '#2a2f6b' : '#33305f', skin = '#eab893', hair = '#3c2b42';
  return `<g class="hiker" style="transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s})"><ellipse cy="1" rx="19" ry="4" fill="#2b2858" opacity=".25"/><g class="bob">
  <path d="M-6,-20 V-2 M6,-20 V-2" stroke="${pant}" stroke-width="8" stroke-linecap="round"/><path d="M-9,-1 h6 M3,-1 h7" stroke="${hair}" stroke-width="5" stroke-linecap="round"/>
  <rect x="-20" y="-44" width="14" height="24" rx="6" fill="${tone(c1, .52, 1.1)}"/><rect x="-12" y="-46" width="24" height="29" rx="10" fill="${coat}"/><path d="M0,-44 V-19" stroke="#fff" stroke-width="1.6" opacity=".7"/>
  ${cheer ? `<path d="M-10,-39 L-22,-56 M10,-39 L22,-56" stroke="${coat}" stroke-width="6.500" stroke-linecap="round"/>` : `<path d="M10,-39 L19,-28" stroke="${coat}" stroke-width="6.500" stroke-linecap="round"/><path d="M20,-38 L23,0" stroke="#8a6a5c" stroke-width="2.600" stroke-linecap="round"/>`}
  <path d="M-16,-60 q-3,16 4,18 h24 q7,-2 4,-18Z" fill="${hair}"/><circle cy="-60" r="15" fill="${skin}"/><path d="M-15,-62 Q-10,-70 0,-69 Q10,-70 15,-62 L15,-68 Q0,-80 -15,-68Z" fill="${hair}"/>
  <path d="M-16,-66 Q-15,-86 0,-86 Q15,-86 16,-66Z" fill="${hat}"/><rect x="-17.500" y="-70" width="35" height="8" rx="4" fill="#fff"/><circle cy="-88" r="5.500" fill="#fff"/>
  <circle cx="-5.500" cy="-57" r="1.900" fill="#2b2340"/><circle cx="5.500" cy="-57" r="1.900" fill="#2b2340"/><circle cx="-9.500" cy="-52.500" r="2.800" fill="#ff8f86" opacity=".6"/><circle cx="9.500" cy="-52.500" r="2.800" fill="#ff8f86" opacity=".6"/><path d="M-3.500,-52.500 Q0,-49 3.500,-52.500" stroke="#2b2340" stroke-width="1.500" fill="none" stroke-linecap="round"/></g></g>`;
}
const flag = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0,0 V-34" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M1,-34 Q12,-38 24,-30 Q12,-28 1,-20Z" fill="${c}"/></g>`;

function sceneLive(name, tod, c1, c2, done, total) {
  const N = tod === 'night', T = c => lit(c, tod, .75), all = total > 0 && done >= total, cl = N ? '#8790d6' : mix('#ffffff', skyOf(name, tod, c1, c2)[1], .18);
  let s = `<g class="drift" opacity="${N ? .35 : .85}">${cloud(300, 150, .9, cl)}${cloud(1290, 215, 1.15, cl)}</g><g class="drift slow" opacity="${N ? .25 : .7}">${cloud(980, 60, .7, cl)}${cloud(60, 90, .8, cl)}</g>`;
  if (all) { const cols = ['#ff9d9d', '#ffc79a', '#ffeb9f', '#aee6b4', '#a5cdfb', '#c9b2f7']; s = `<defs><linearGradient id="bf" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="bm"><rect width="1600" height="560" fill="url(#bf)"/></mask></defs><g class="bow" opacity="${N ? .38 : .6}" mask="url(#bm)">${cols.map((c, i) => `<path d="M${290 + i * 14},560 A${510 - i * 14},${500 - i * 14} 0 0 1 ${1310 - i * 14},560" stroke="${c}" stroke-width="14.500" fill="none"/>`).join('')}</g>` + s; }
  const S = SLOTS[name], n = Math.min(done, S.length), set = [[c1, '#ffffff'], [c2, '#fff4d8'], ['#8fc6f5', '#ffffff'], ['#ffdf8a', '#fff8e4'], ['#a7dcb6', '#ffffff'], ['#f7a7bd', '#fff0f2']];
  const order = [...Array(n).keys()].sort((a, b) => S[a][1] - S[b][1]);
  if (name === 'mountain') {
    const P0 = along(TRAIL, total ? done / total : 0);
    s += `<polyline points="${P(TRAIL)}" fill="none" stroke="#fff" stroke-width="3.500" stroke-dasharray="1 9" stroke-linecap="round" opacity=".9"/>${flag(668, 498, T('#ff8f7e'))}${flag(840, 96, T(c2), .9)}`;
    s += hiker(P0[0], P0[1], 1, c1, c2, N, all);
  }
  s += order.map(i => { const [x, y, z] = S[i], [a, b] = set[i % 6]; const g = name === 'mountain' ? (N ? `<ellipse cx="${x}" cy="${y + 2}" rx="${z * .46}" ry="7" fill="#ffd27a" opacity=".16"/>` : `<ellipse cx="${x + 14}" cy="${y + 2}" rx="${z * .36}" ry="6" fill="#33506a" opacity=".2"/>`) + pine(x, y, z, T('#58a888'), T('#2f7f74'), T('#7d5b50')) : name === 'beach' ? boat(x, y, z, a, b, T) : name === 'lavender' ? balloon(x, y, z, tone(a, .74, 1.2), b, T) : name === 'desert' ? cactus(x, y, z, T('#3f8f74'), T('#83c79c'), T(i % 2 ? tone(c1, .74, 1.2) : '#ff8fa8')) : lantern(x, y, z, [tone(c2, .78, 1.1), '#ffc46b', tone(c1, .8, 1)][i % 3], N || tod === 'evening'); return `<g data-k="r${i}" class="pop ${name === 'lavender' || name === 'city' ? 'float' : name === 'beach' ? 'sway' : ''}" style="transform-origin:${x}px ${y}px;animation-delay:${-(i * 1.3) % 6}s"><g class="gr">${g}</g></g>`; }).join('');
  return `<svg viewBox="0 0 1600 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}</svg>`;
}

/* the year's climb, for the Goals page */
function yearMountain(pct, c1, c2, tod) {
  const N = tod === 'night', T = (c, e = 1) => lit(c, tod, e), [a, b, c] = skyOf('mountain', tod, c1, c2), sh = mix('#7a80c6', c1, .4), li = mix('#dcc6dd', c2, .3);
  const C = { shade: T(sh), lit: T(li), mid: T(mix(li, sh, .4)), deep: T(mix(sh, '#5559a8', .5)), snow: T('#fff', .5), snowSh: T('#d6d6f8', .8) }, F = { ...C, shade: T(mix(sh, b, .5)), lit: T(mix(li, b, .4)), mid: T(mix(li, b, .3)), deep: T(mix(sh, b, .35)) };
  const tr = [[96, 446], [250, 404], [150, 352], [330, 300], [232, 252], [372, 206], [318, 162], [398, 122], [404, 74]], p = along(tr, pct / 100);
  let s = `<rect width="640" height="480" fill="url(#ys)"/>${N ? Array.from({ length: 30 }, (_, i) => `<circle cx="${(i * 97) % 640}" cy="${(i * 53) % 220}" r="1.5" fill="#fff" opacity=".7"/>`).join('') : `<circle cx="540" cy="92" r="30" fill="#fffbe6"/>`}${cloud(120, 100, .9, N ? '#8790d6' : '#ffffffcc')}${cloud(540, 190, .8, N ? '#8790d6' : '#ffffffb0')}`;
  s += peak(rng(3), 70, 250, 330, 480, F, { f: 2 }) + peak(rng(7), 590, 230, 320, 480, F, { f: 2 }) + peak(rng(31), 404, 64, 700, 480, C, { f: 5, l: .56, r: .42, c: .05, s: .26 });
  s += `<polyline points="${P(tr)}" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="1 11" stroke-linecap="round" opacity=".95"/>`;
  s += [25, 50, 75, 100].map(q => { const [x, y] = along(tr, q / 100); return flag(x, y, pct >= q ? tone(c2, .74, 1.3) : '#ffffffcc', .9) + (q < 100 && pct < q && Math.hypot(x - p[0], y - p[1]) > 96 ? `<text x="${x - 13}" y="${y - 13}" text-anchor="end" font-size="18" font-weight="700" fill="#fff">${q}%</text>` : ''); }).join('');
  s += [30, 78, 560, 604].map((x, i) => pine(x, 486, 70 + i * 9, T('#6fa795'), T('#4d8583'))).join('') + hiker(p[0], p[1], 1.12, c1, c2, N, pct >= 100);
  return `<svg viewBox="0 0 640 480" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Your climb: ${pct}% of the way up"><defs>${grad('ys', [[0, a], [.6, b], [1, c]])}</defs>${s}</svg>`;
}
