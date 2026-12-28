/* Saving. Every document is a plain object of fields; edits are sent as small
   merges, so two devices can change different things without clobbering each other.
   A field set to null means "removed". */

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const clone = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
function mergeKeep(t, p) { for (const k in p) isObj(p[k]) && isObj(t[k]) ? mergeKeep(t[k], p[k]) : t[k] = clone(p[k]); return t; }
function strip(o) { for (const k in o) { if (o[k] === null) delete o[k]; else if (isObj(o[k])) strip(o[k]); } return o; }

const Store = {
  docs: {}, mode: 'loading', confirmed: false, status: 'saved', version: 0,
  _tab: Math.random().toString(36).slice(2, 8), _pend: {}, _busy: {}, _known: new Set(), _timer: {}, _try: {}, _subs: [], _seen: {},
  get(key) { return this.docs[key] || {}; },
  on(fn) { this._subs.push(fn); },
  emit(why) { this.version++; this._subs.forEach(f => f(why)); },
  setStatus(s) { if (this.status !== s) { this.status = s; this._subs.forEach(f => f('status')); } },

  /* change some fields of one document, on screen now and in the store shortly after */
  patch(key, p, quiet) {
    this.docs[key] = strip(mergeKeep(this.docs[key] || {}, p)); this._pend[key] = mergeKeep(this._pend[key] || {}, p);
    if (this.mode === 'local') { clearTimeout(this._lt); this._lt = setTimeout(() => this.saveLocal(), 150); }
    else {
      this.outbox(); this.setStatus('saving');
      clearTimeout(this._timer[key]); this._timer[key] = setTimeout(() => this.flush(key), 450);
    }
    if (quiet) this.version++; else this.emit('patch');
  },

  ref(key) { return key.startsWith('days/') ? this.db.doc(`data/users/${this.uid}/planner/${key}`) : this.db.doc(`data/users/${this.uid}/${key}`); },
  async flush(key) {
    if (this.mode !== 'cloud' || this._busy[key] || !this._pend[key]) return;
    if (Object.keys(this._busy).length > 3) { clearTimeout(this._timer[key]); this._timer[key] = setTimeout(() => this.flush(key), 160); return; }
    const p = this._pend[key]; delete this._pend[key]; this._busy[key] = p;
    try {
      const ref = this.ref(key);
      if (!this._known.has(key)) {
        const snap = await ref.get();
        if (snap.metadata && snap.metadata.fromCache && !snap.exists) throw { code: 'unavailable' };
        if (snap.exists) await ref.update(p); else await ref.set(clone(this.docs[key] || {}));
        this._known.add(key);
      } else await ref.update(p);
      delete this._busy[key]; this._try[key] = 0; this.outbox();
      if (this._pend[key]) this.flush(key); else if (!Object.keys(this._pend).length && !Object.keys(this._busy).length) this.setStatus('saved');
    } catch (e) {
      delete this._busy[key]; this._pend[key] = mergeKeep(p, this._pend[key] || {}); this.outbox();
      const code = e && e.code, n = this._try[key] = (this._try[key] || 0) + 1;
      if (code === 'invalid_argument' && this._known.has(key) && n < 3) { this._known.delete(key); return this.flush(key); }
      if (code === 'quota_exceeded') return this.setStatus('full');
      if (code === 'revoked' || code === 'not_granted' || (code === 'invalid_argument' && n >= 3)) return this.setStatus('blocked');
      this.setStatus('retry'); this._timer[key] = setTimeout(() => this.flush(key), Math.min(20000, 700 * 1.8 ** n) + Math.random() * 400);
    }
  },
  flushAll() { if (this.mode === 'local') this.saveLocal(); else Object.keys(this._pend).forEach(k => { clearTimeout(this._timer[k]); this.flush(k); }); },

  /* unsent edits are kept in this browser until the store confirms them, every open tab in its own place */
  outbox() { const at = `p27c-out-${this.uid}-${this._tab}`; try { const all = {}; for (const src of [this._busy, this._pend]) for (const k in src) all[k] = mergeKeep(all[k] || {}, src[k]); Object.keys(all).length ? localStorage.setItem(at, JSON.stringify(all)) : localStorage.removeItem(at); } catch { } },
  /* this device only: what is stored now, which another tab may have changed, with this tab's unsaved edits on top */
  local() { let all = {}; try { all = JSON.parse(localStorage.getItem('p27c-local')) || {}; } catch { } for (const k in this._pend) all[k] = strip(mergeKeep(all[k] || {}, this._pend[k])); return all; },
  saveLocal() {
    clearTimeout(this._lt); if (!Object.keys(this._pend).length) return; const all = this.local();
    try { localStorage.setItem('p27c-local', JSON.stringify(all)); this._pend = {}; this.setStatus('local'); } catch { this.setStatus('full'); } this.show(all);
  },
  show(all) { if (JSON.stringify(all) !== JSON.stringify(this.docs)) { this.docs = all; this.emit('sync'); } },
  refresh() { if (this.mode !== 'local') return; if (!localStorage.getItem('p27c-local') && Object.keys(this.docs).length && !Object.keys(this._pend).length) location.reload(); else this.show(this.local()); }, // gone: it moved into an account in another tab

  async wipe() {
    const keys = Object.keys(this.docs); Object.values(this._timer).forEach(clearTimeout); this._pend = {}; this.docs = {}; this.outbox(); this.emit('wipe');
    if (this.mode === 'local') { localStorage.setItem('p27c-local', '{}'); return; }
    this.setStatus('saving'); for (const k of keys) { try { await this.ref(k).delete(); } catch { await new Promise(r => setTimeout(r, 1500)); try { await this.ref(k).delete(); } catch { this.setStatus('offline'); return; } } this._known.delete(k); delete this._seen[k]; }
    this.setStatus('saved');
  },

  startLocal() {
    if (this.mode !== 'loading') return; this.mode = 'local'; this.confirmed = true; this.status = 'local';
    this.docs = this.local(); this.emit('load');
  },
  take(prefix, snap) {
    const live = new Set();
    for (const d of snap.docs) {
      const key = prefix + d.id; live.add(key); this._known.add(key);
      if (this._seen[key] === d) continue; this._seen[key] = d;
      const o = clone(d.data()) || {}; if (this._busy[key]) mergeKeep(o, this._busy[key]); if (this._pend[key]) mergeKeep(o, this._pend[key]);
      this.docs[key] = strip(o);
    }
    if (!snap.metadata.fromCache) for (const key in this.docs) if ((prefix ? key.startsWith(prefix) : !key.includes('/')) && !live.has(key) && !this._pend[key] && !this._busy[key]) { delete this.docs[key]; delete this._seen[key]; this._known.delete(key); }
  },
  async start() {
    const host = window.claude && window.claude.use;
    if (!host) return this.startLocal();
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]).catch(() => [null, null]);
    const uid = db && user ? await user.id() : null;
    if (!db || !uid) return this.startLocal();
    this.db = db; this.uid = uid;
    const got = { a: 0, b: 0 }, sure = { a: 0, b: 0 };
    const feed = (which, prefix) => snap => {
      if (snap.metadata.fromCache && snap.empty && !sure[which]) return; // not proof that nothing is saved
      this.take(prefix, snap); got[which] = 1; if (!snap.metadata.fromCache) sure[which] = 1;
      this.confirmed = !!(sure.a && sure.b);
      if (got.a && (got.b || sure.b)) {
        if (this.mode === 'loading') {
          this.mode = 'cloud';
          for (const k of Object.keys(localStorage)) if (k.startsWith('p27c-out-' + uid)) try { const o = JSON.parse(localStorage.getItem(k)); localStorage.removeItem(k); for (const key in o) this.patch(key, o[key], true); } catch { }
          this.emit('load');
        } else this.emit('sync');
      }
    };
    const bad = e => this.setStatus(e && e.code === 'revoked' ? 'blocked' : 'offline');
    db.collection('data/users/' + uid).onSnapshot(feed('a', ''), bad);
    db.collection('data/users/' + uid + '/planner/days').onSnapshot(feed('b', 'days/'), bad);
  }
};
addEventListener('pagehide', () => Store.flushAll()); addEventListener('online', () => Store.flushAll());
document.addEventListener('visibilitychange', () => document.hidden ? Store.flushAll() : Store.refresh()); addEventListener('storage', e => { if (e.key === 'p27c-local') Store.refresh(); });

/* ---------- dates: always local, always yyyy-mm-dd ---------- */
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1, 12); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (m, n) => { const d = D(m + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
const daysIn = m => { const [y, k] = m.split('-').map(Number); return new Date(y, k, 0).getDate(); };
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const monthName = m => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
const niceDay = s => { const d = D(s); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
const shortDay = s => { const d = D(s); return `${d.getDate()} ${MON[d.getMonth()].slice(0, 3)}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- what the planner knows ---------- */
const S = () => Store.get('settings');
const day = d => Store.get('days/' + d);
const setDay = (d, p, q) => Store.patch('days/' + d, p, q);
const list = (key, f = 'items') => Object.entries(Store.get(key)[f] || {}).filter(([, v]) => isObj(v)).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a.at || 0) - (b.at || 0));
const setItem = (key, id, v, f = 'items') => Store.patch(key, { [f]: { [id]: v } });
const allDays = () => Object.keys(Store.docs).filter(k => k.startsWith('days/')).map(k => k.slice(5)).sort();
const habits = () => list('habits');
const goals = () => list('goals');
const health = () => ({ ml: 250, water: 8, sleep: 8, steps: 8000, workouts: 3, ...(S().health || {}) });
const doneOn = (h, d) => !!(day(d).habits || {})[h.id];
const doneCount = d => habits().filter(h => doneOn(h, d)).length;
function streak(test, from = today()) { let d = test(from) ? from : addDays(from, -1), n = 0; while (test(d) && n < 800) { n++; d = addDays(d, -1); } return n; }
const dayStreak = () => streak(d => doneCount(d) > 0);
function goalPct(g) {
  if (g.type === 'steps') { const s = Object.values(g.steps || {}).filter(isObj), base = s.length ? s.filter(x => x.done).length / s.length * 100 : 0; return Math.round(Math.min(100, Math.max(0, base + (g.nudge || 0)))); }
  return Math.round(Math.min(100, Math.max(0, (g.value || 0) / (g.target || 1) * 100)));
}
const totalPct = () => { const g = goals(); return g.length ? Math.round(g.reduce((a, x) => a + goalPct(x), 0) / g.length) : 0; };
function points() {
  let n = 0; for (const d of allDays()) { const x = day(d); n += Object.values(x.habits || {}).filter(Boolean).length * 10 + (x.mood ? 5 : 0) + ((x.journal || '').trim() ? 5 : 0); }
  for (const t of todos()) if (t.done) n += 5; return n;
}
const todos = () => Object.keys(Store.docs).filter(k => k.startsWith('todos-')).flatMap(k => list(k)).sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0) || a.at - b.at);
const todoKey = id => 'todos-' + id.slice(0, 7);

/* plans: one document a month, plus one for repeating plans */
let planCache = { v: -1 };
function planIndex() {
  if (planCache.v === Store.version) return planCache;
  const by = {}; for (const k in Store.docs) if (k.startsWith('plans-')) for (const p of list(k)) (by[p.d] = by[p.d] || []).push({ ...p, key: k });
  return planCache = { v: Store.version, by, rep: list('repeats').map(p => ({ ...p, key: 'repeats' })) };
}
function repeatsOn(p, d) {
  if (d < p.d || (p.until && d > p.until) || (p.skip || {})[d]) return false; if (d === p.d) return true;
  const a = D(p.d), b = D(d), last = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
  return p.rep === 'daily' || (p.rep === 'weekdays' && b.getDay() % 6 !== 0) || (p.rep === 'weekly' && a.getDay() === b.getDay()) || (p.rep === 'monthly' && Math.min(a.getDate(), last) === b.getDate()) || (p.rep === 'yearly' && a.getDate() === b.getDate() && a.getMonth() === b.getMonth());
}
function plansOn(d) {
  const x = planIndex(), jobs = list('jobs').filter(j => j.nextDate === d && j.stage !== 'closed').map(j => ({ id: j.id, t: (j.next || 'Next step') + (j.co ? ' with ' + j.co : ''), c: 'sky', job: true }));
  return [...(x.by[d] || []), ...x.rep.filter(p => repeatsOn(p, d)), ...jobs].sort((a, b) => (a.s || '').localeCompare(b.s || '') || (a.at || 0) - (b.at || 0));
}
