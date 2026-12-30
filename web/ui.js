/* Shared interface pieces. Anything typed by a person goes through esc(). */
const $ = (q, r = document) => r.querySelector(q);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const plural = (n, a, b) => `${fmt(n)} ${n === 1 ? a : b || a + 's'}`;
const fmt = n => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(+n || 0);
const cur = () => S().cur ?? guessCur();
function guessCur() { let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { } return /Kolkata|Calcutta/.test(z) ? '₹' : /London/.test(z) ? '£' : /^Europe/.test(z) ? '€' : /Tokyo/.test(z) ? '¥' : '$'; }
const cash = n => { n = Math.abs(Math.round((+n || 0) * 100) / 100); return new Intl.NumberFormat(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n); };
const money = n => (n < 0 ? '−' : '') + cur() + cash(n);
const num = v => { const n = parseFloat(String(v).replace(/[^\d.,-]/g, '').replace(/,/g, '')); return isFinite(n) ? n : 0; };

/* a big number, in the font of the headings. --n is its width in digits, so that a long amount can shrink to fit */
function big(text, cls = '') {
  text = String(text); const wide = [...text].reduce((w, ch) => w + (/[.,]/.test(ch) ? .5 : ch === '%' ? 1.4 : 1), 0);
  return `<span class="big ${cls}" style="--n:${wide.toFixed(2)}">${esc(text)}</span>`;
}

const I = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>', calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>', goals: '<path d="m3 19 6-10 4 6 2.500-3.500L21 19Z"/><path d="M9 9V4l4 1.500L9 7"/>', health: '<path d="M12 20C5 15 3.500 11.500 3.500 9A4.300 4.300 0 0 1 12 7.500 4.300 4.300 0 0 1 20.500 9c0 2.500-1.500 6-8.500 11Z"/><path d="M7 12h3l1.500-3 2 5 1-2H17"/>', calories: '<path d="M6 4v4.500a2.500 2.500 0 0 0 5 0V4M8.500 4v16M17.500 20v-6.500M17.500 13.500c-2.200 0-3-2.200-3-4.800S15.800 4 17.500 4Z"/>', camera: '<path d="M4 8.500A2.500 2.500 0 0 1 6.500 6h1.300l1.400-2h5.600l1.400 2h1.300A2.500 2.500 0 0 1 20 8.500v8a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 16.500Z"/><circle cx="12" cy="12.500" r="3.500"/>', bookshelf: '<path d="M4 5h4v15H4zM8 7h4v13H8zM13 7.500l3.800-1 3.300 12.600-3.800 1z"/>', 'job-hunt': '<rect x="3.500" y="8" width="17" height="11.500" rx="2.500"/><path d="M9 8V6.500A1.500 1.500 0 0 1 10.500 5h3A1.500 1.500 0 0 1 15 6.500V8M3.500 13h17M12 12v2"/>', finances: '<circle cx="12" cy="12" r="8.500"/><path d="M14.800 9.200C14 8 10 7.600 9.600 9.800c-.4 2.500 5 1.600 4.900 4.200-.1 2.300-4.300 2.200-5.200.6M12 6.500v11"/>', 'vision-board': '<rect x="3.500" y="4" width="9" height="8" rx="2"/><rect x="14.500" y="7" width="6" height="6" rx="2"/><rect x="5.500" y="14" width="6" height="6" rx="2"/><rect x="13.500" y="15" width="7" height="5" rx="2"/>', year: '<g fill="currentColor" stroke="none"><circle cx="6" cy="6" r="1.700"/><circle cx="12" cy="6" r="1.700"/><circle cx="18" cy="6" r="1.700"/><circle cx="6" cy="12" r="1.700"/><circle cx="12" cy="12" r="1.700"/><circle cx="18" cy="12" r="1.700"/><circle cx="6" cy="18" r="1.700"/><circle cx="12" cy="18" r="1.700"/></g>', 'monthly-reset': '<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 4v4h-4"/>', preferences: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', edit: '<path d="M5 19l1-4L16 5l3 3L9 18l-4 1Z"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', left: '<path d="m14 6-6 6 6 6"/>', right: '<path d="m10 6 6 6-6 6"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>', trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', star: '<path d="m12 4 2.400 5 5.600.700-4.100 3.800 1.100 5.500-5-2.800L7 19l1.100-5.500L4 9.700 9.600 9Z"/>', flame: '<path d="M12 21c4 0 6.500-2.600 6.500-6.200 0-4.300-3.700-5.800-4.300-10.800-3 1.500-4 4-3.700 6.500-1.200-.5-1.800-1.500-2-2.700C6.700 9.300 5.500 11.800 5.500 14.800 5.500 18.400 8 21 12 21Z"/>', moon: '<path d="M19 14.500A7.500 7.500 0 0 1 9.500 5 7.500 7.500 0 1 0 19 14.500Z"/>', rise: '<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 4v5M9.500 6.500 12 4l2.500 2.500"/>', set: '<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 4v5M9.500 6.500 12 9l2.500-2.500"/>', auto: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3 2"/>', turnl: '<path d="M5 5v5h5M5.500 10A7.500 7.500 0 1 1 5 14"/>', turnr: '<path d="M19 5v5h-5M18.500 10A7.500 7.500 0 1 0 19 14"/>', front: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M4 15V6.500A2.500 2.500 0 0 1 6.500 4H15"/>', photo: '<rect x="3.500" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.700"/><path d="m5 18 5-4.500 3 2.500 3-3 4.500 4"/>', note: '<path d="M5 4h14v10l-5 6H5Z"/><path d="M19 14h-5v6M8.500 8.500h7M8.500 12h4"/>', text: '<path d="M5 7V5h14v2M12 5v14M9.500 19h5"/>', repeat: '<path d="M5 11V9.500A2.500 2.500 0 0 1 7.500 7H18M15.500 4.500 18 7l-2.500 2.500M19 13v1.500a2.500 2.500 0 0 1-2.500 2.500H6M8.500 19.500 6 17l2.500-2.500"/>', down: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>', up: '<path d="M12 16V5M7.500 9 12 4.500 16.500 9M5 20h14"/>'
};
const ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const iconBtn = (a, n, label, data = '', cls = '') => `<button type="button" class="ib ${cls}" data-a="${a}" ${data} aria-label="${esc(label)}" title="${esc(label)}">${ic(n)}</button>`;

/* five moods, drawn so each reads by its face as well as its colour */
const MOODS = [
  { k: 'glowing', n: 'Glowing', c: '#fbd054', d: '#7a5200', f: '<path d="M14 25q4-6 8 0M34 25q4-6 8 0" /><path d="M17 34q11 13 22 0Z" fill="#7a5200"/>' },
  { k: 'good', n: 'Good', c: '#ffa585', d: '#7c2d18', f: '<circle cx="19" cy="25" r="2.600" fill="#7c2d18" stroke="none"/><circle cx="37" cy="25" r="2.600" fill="#7c2d18" stroke="none"/><path d="M18 35q10 8 20 0"/>' },
  { k: 'okay', n: 'Okay', c: '#8fd2b4', d: '#145240', f: '<circle cx="19" cy="26" r="2.600" fill="#145240" stroke="none"/><circle cx="37" cy="26" r="2.600" fill="#145240" stroke="none"/><path d="M20 37h16"/>' },
  { k: 'low', n: 'Low', c: '#84b3f5', d: '#173d78', f: '<circle cx="19" cy="27" r="2.600" fill="#173d78" stroke="none"/><circle cx="37" cy="27" r="2.600" fill="#173d78" stroke="none"/><path d="M19 40q9-7 18 0"/><path d="M14 21l7-2M42 21l-7-2"/>' },
  { k: 'stormy', n: 'Stormy', c: '#9a80dd', d: '#2c1766', f: '<path d="M14 21l9 4M42 21l-9 4"/><circle cx="20" cy="29" r="2.600" fill="#2c1766" stroke="none"/><circle cx="36" cy="29" r="2.600" fill="#2c1766" stroke="none"/><path d="M18 40l4-3 4 3 4-3 4 3 4-3"/>' }
];
const mood = k => MOODS.find(m => m.k === k);
const face = (m, s = 56) => `<svg width="${s}" height="${s}" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="26" fill="${m.c}"/><ellipse cx="20" cy="12" rx="9" ry="4" fill="#fff" opacity=".45" transform="rotate(-24 20 12)"/><g fill="none" stroke="${m.d}" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round">${m.f}</g></svg>`;

const HUES = { coral: ['#ffd9cd', '#ff9d86', '#7a2716'], sun: ['#fff1c4', '#f8cb52', '#6a4500'], leaf: ['#d8f1dc', '#7fca92', '#13482b'], sky: ['#d9e9ff', '#86b4f6', '#163d7c'], violet: ['#e8dfff', '#ae93ee', '#38206f'], rose: ['#ffdfea', '#f295b8', '#74173f'], teal: ['#d3f2ec', '#6cc9bb', '#0d4a43'], amber: ['#ffe6cb', '#fbb16c', '#6e3706'] };
const hue = c => HUES[c] || HUES.violet;

/* ---------- patch the page in place, so focus and motion survive ---------- */
function morph(el, html) { const t = document.createElement('template'); t.innerHTML = html; kids(el, t.content); }
const keyOf = n => n.nodeType === 1 ? (n.id || (n.dataset && n.dataset.k) || '') : '';
function kids(a, b) {
  const keyed = {}; for (const c of a.children) { const k = keyOf(c); if (k) keyed[k] = c; }
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    const k = keyOf(n); let m = null;
    if (k) { m = keyed[k]; if (m && m.nodeName !== n.nodeName) m = null; }
    else { m = cur; while (m && (keyOf(m) || m.nodeName !== n.nodeName)) m = m.nextSibling; }
    if (!m) { a.insertBefore(n, cur); continue; }
    if (m === cur) cur = cur.nextSibling; else a.insertBefore(m, cur);
    sync(m, n);
  }
  while (cur) { const x = cur.nextSibling; cur.remove(); cur = x; }
}
function sync(m, n) {
  if (m.nodeType !== 1) { if (m.data !== n.data) m.data = n.data; return; }
  const live = m === document.activeElement || 'draft' in m.dataset;
  for (const at of [...m.attributes]) if (!n.hasAttribute(at.name) && !(m.nodeName === 'DETAILS' && at.name === 'open')) m.removeAttribute(at.name);
  for (const at of n.attributes) if (m.getAttribute(at.name) !== at.value) m.setAttribute(at.name, at.value);
  if (m.nodeName === 'INPUT') { if (/checkbox|radio/.test(m.type)) m.checked = n.hasAttribute('checked'); else if (!live && m.type !== 'file' && m.value !== n.getAttribute('value')) m.value = n.getAttribute('value') || ''; return; }
  if (m.nodeName === 'TEXTAREA') { if (!live && m.value !== n.value) m.value = n.value; return; }
  kids(m, n);
  if (m.nodeName === 'SELECT' && !live) m.value = n.value;
}

/* ---------- sheets, forms, notices ---------- */
let sheetLive = null, formNow = null;
function openSheet(html, live) { const d = $('#sheet'); sheetLive = live || null; formNow = null; $('#sheet-body').innerHTML = html; if (!d.open) d.showModal(); $('#sheet-body').scrollTop = 0; }
function closeSheet() { const d = $('#sheet'); if (d.open) d.close(); }
const sheetHead = t => `<header class="sh"><h2>${esc(t)}</h2>${iconBtn('close', 'x', 'Close')}</header>`;
const colourPick = (id, val) => `<div class="swatches" role="radiogroup">${Object.keys(HUES).map(c => `<label style="--s:${HUES[c][1]}"><input type="radio" name="${id}" value="${c}" ${c === val ? 'checked' : ''}><span></span><b class="vh">${c}</b></label>`).join('')}</div>`;
function fieldHtml(f, v) {
  const id = 'f-' + f.id, val = v[f.id] ?? f.def ?? '', a = `id="${id}" name="${f.id}" ${f.req ? 'required' : ''} ${f.ph ? `placeholder="${esc(f.ph)}"` : ''}`;
  let c;
  if (f.type === 'area') c = `<textarea ${a} rows="${f.rows || 3}" maxlength="${f.max || 2000}">${esc(val)}</textarea>`;
  else if (f.type === 'select') c = `<select ${a}>${f.opts.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(val) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  else if (f.type === 'colour') return `<fieldset class="f"><legend>${esc(f.label)}</legend>${colourPick(f.id, val)}</fieldset>`;
  else if (f.type === 'emoji') return `<fieldset class="f"><legend>${esc(f.label)}</legend><div class="emojis">${f.opts.map(e => `<label><input type="radio" name="${f.id}" value="${e}" ${e === val ? 'checked' : ''}><span>${e}</span></label>`).join('')}</div></fieldset>`;
  else if (f.type === 'check') return `<label class="f tick"><input type="checkbox" ${a} ${val ? 'checked' : ''}><span>${esc(f.label)}</span></label>`;
  else c = `<input type="${f.type || 'text'}" ${a} value="${esc(val)}" ${f.type === 'number' ? `inputmode="decimal" step="${f.step || 'any'}" min="${f.min ?? 0}"` : f.type === 'date' ? 'min="2000-01-01" max="2099-12-31"' : `maxlength="${f.max || 200}"`} autocomplete="off">`;
  return `<div class="f ${f.half ? 'half' : ''}"><label for="${id}">${esc(f.label)}</label>${c}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</div>`;
}
/* one form for adding and editing everything */
function openForm({ title, fields, values = {}, save, del, saveLabel = 'Save', delLabel = 'Delete', extra = '' }) {
  openSheet(`${sheetHead(title)}<form data-s="form" class="form">${fields.map(f => fieldHtml(f, values)).join('')}${extra}<div class="formbar">${del ? `<button type="button" class="btn ghost" data-a="formDel">${esc(delLabel)}</button>` : ''}<button class="btn">${esc(saveLabel)}</button></div></form>`);
  formNow = { fields, save, del };
}
function readForm(form) {
  const o = {}; for (const f of formNow.fields) {
    const el = form.elements[f.id]; if (!el) continue;
    o[f.id] = f.type === 'check' ? el.checked : f.type === 'number' ? num(el.value) : String(el.value || '').trim();
  } return o;
}
let toastT, toastUndo;
function toast(msg, undo) { toastUndo = undo || null; const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" data-a="undo">Undo</button>' : ''}`; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 7000 : 3200); }
/* remove one entry, with a way back */
function removeItem(key, id, what, f = 'items', after) {
  const old = clone((Store.get(key)[f] || {})[id]); setItem(key, id, null, f);
  toast(`${what} deleted`, () => { setItem(key, id, old, f); }); after && after(old);
}
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/* a small bounce for a tick that was just set, never for ticks that were already there */
function bounce(el) { if (el && !calm()) el.animate({ transform: ['scale(1)', 'scale(.84)', 'scale(1.15)', 'scale(.98)', 'scale(1)'] }, { duration: 420, easing: 'ease-out' }); }
/* a short message with paper confetti in the two chosen colours */
function party(big, small) {
  const el = $('#party'), { c1, c2 } = look(), cs = [c1, c2, tone(c1, .56, 1.25), tone(c2, .7, 1.2), mix(c1, '#ffffff', .55), mix(c2, '#ffffff', .5)], r = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  const bit = (_, i) => `<i style="left:${r(0, 100)}%;--x:${r(-90, 90)}px;--t:${r(2.6, 4.2)}s;--d:${r(0, .7)}s"><b style="background:${cs[i % 6]};width:${r(6, 10)}px;height:${r(9, 15)}px;--s:${r(.5, 1.1)}s;--z:${r(0, 180)}deg"></b></i>`;
  el.innerHTML = `<div class="tada"><strong>${esc(big)}</strong><span>${esc(small)}</span></div>` + (calm() ? '' : Array.from({ length: 80 }, bit).join(''));
  el.classList.add('on'); clearTimeout(party.t); party.t = setTimeout(() => { el.classList.remove('on'); el.innerHTML = ''; }, 5000);
}

/* ---------- colours for the whole page, from two favourites and the hour ---------- */
const PRESETS = [['Lavender and peach', '#b9a7f2', '#ffc3a3'], ['Rose and sky', '#f7b3cb', '#a9cdf7'], ['Mint and lemon', '#a5dfc6', '#fbe293'], ['Lilac and mint', '#cdb4f0', '#aee3cf'], ['Peach and rose', '#ffc7a1', '#f6a9bf'], ['Sky and sand', '#a4c8f5', '#f3dcb1'], ['Berry and plum', '#ec9fc0', '#a992e0']];
const autoTod = (h = new Date().getHours()) => h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : h >= 17 && h < 21 ? 'evening' : 'night';
const look = () => { const s = S(); return { scene: SCENES[s.scene] ? s.scene : 'mountain', tod: TODS[s.tod] ? s.tod : autoTod(), c1: s.c1 || '#b9a7f2', c2: s.c2 || '#ffc3a3' }; };
function applyTheme({ scene, tod, c1, c2 }) {
  const pale = x => { const L = toLab(x)[0], low = .74; return tod === 'night' || L >= low ? x : mix(x, '#ffffff', (low - L) / (1 - L)); }; // by day a dark colour gets lighter, so that words on it stay readable
  const N = tod === 'night', E = tod === 'evening', r = document.documentElement.style, ink = N ? '#f5f3ff' : mix(tone(c1, .3, .75), '#2a2959', .55), sky = skyOf(scene, tod, c1, c2);
  const mid = pale(N ? '#141748' : mix(mix(c1, c2, .08), '#ffffff', E ? .46 : .66)); // the middle of the background, mostly the first colour. Also in the cards: at night in the same shade, by day almost white, so that a peach glow behind them stays peach
  const v = {
    '--c1': c1, '--c2': c2, '--ink': ink, '--soft': N ? '#c6c7ee' : mix(tone(c1, E ? .37 : .41, .5), E ? '#424177' : '#4c4b81', .6), '--sky-ink': N || E ? '#ffffff' : ink,
    '--a1': N ? tone(c1, .78, 1.1) : tone(c1, .56, 1.25), '--a2': tone(c2, .74, 1.2), '--a1s': N ? tone(c1, .42, .8) : tone(c1, .9, .5),
    '--g0': pale(N ? mix('#1a1f5c', c1, .1) : E ? mix(mix(c2, '#ff9fae', .3), '#ffffff', .3) : mix(c2, '#ffffff', .45)), '--g1': pale(N ? mix('#23206a', c1, .14) : mix(c1, '#ffffff', E ? .2 : .42)), '--g2': pale(N ? mix('#2b2163', c2, .12) : mix(c2, '#ffffff', E ? .35 : .45)), '--g3': mid,
    '--card': `color-mix(in srgb,${N ? mix(mid, '#42448e', .5 / .78) : mix(mid, '#ffffff', .9)} ${N ? 78 : 74}%,transparent)`, '--haze': `color-mix(in srgb,${E ? mix(sky[0], '#2a1650', .2) : N ? sky[0] : pale(sky[0])} ${N || E ? 92 : 76}%,transparent)`, '--edge': N ? 'rgba(255,255,255,.17)' : 'rgba(255,255,255,.8)', '--in': N ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.5)', '--line': N ? 'rgba(255,255,255,.14)' : 'rgba(70,60,130,.13)', '--rule': N ? 'rgba(255,255,255,.26)' : 'rgba(70,60,130,.24)',
    '--shade': N ? 'rgba(4,6,40,.55)' : `color-mix(in srgb,${tone(c1, .4, .9)} 34%,transparent)`, '--btn': N ? '#ffffff' : ink, '--btn-ink': N ? '#262a66' : '#ffffff', '--solid': N ? '#2b2f78' : mix(c1, '#ffffff', .88), '--sky0': N || E ? sky[0] : pale(sky[0])
  };
  for (const k in v) r.setProperty(k, v[k]); document.documentElement.dataset.tod = tod; r.colorScheme = N ? 'dark' : 'light';
}
