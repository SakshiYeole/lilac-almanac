/* A pretend laptop or phone for the tests. It runs the site's own store.js, lock.js and host.js
   against the local test database, with its own storage that survives being closed and opened. */
import { sent, realFetch } from './tap.mjs';
import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase/app';
import * as A from 'firebase/auth';
import * as F from 'firebase/firestore';

export const PROJECT = 'demo-planner', AUTH = 'http://127.0.0.1:9099', DB = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const settings = { projectId: PROJECT, apiKey: 'fake-api-key', authDomain: PROJECT + '.firebaseapp.com' };
const source = ['lock', 'store', 'host'].map(f => readFileSync(new URL(`../../web/${f}.js`, import.meta.url), 'utf8')).join('\n').replace('import(f)', 'importFile(f)');
const names = ['window', 'document', 'navigator', 'localStorage', 'indexedDB', 'IDBKeyRange', 'fetch', 'addEventListener', 'render', 'location', 'setTimeout', 'clearTimeout', 'importFile'];
const run = new Function(...names, 'const claude = { use: k => window.claude.use(k) };' + source + ';return { Store, Host, Lock, today, day, setDay, setItem, list };');

export const nap = ms => new Promise(r => setTimeout(r, ms));
export async function until(what, test, ms = 6000) { const end = Date.now() + ms; for (;;) { if (await test()) return; if (Date.now() > end) throw new Error('Waited too long for: ' + what); await nap(20); } }
export { sent };
export const admin = (url, method = 'GET', body) => realFetch(url, { method, headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }).then(r => r.json());
/* the newest link in the pretend inbox */
const inbox = async (email, type) => (await admin(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).oobCodes.filter(c => c.email === email && c.requestType === type).pop();
export const link = async (email, type) => (await inbox(email, type)).oobCode;
/* the page of the site where the link about a forgotten password ends, after the test server has passed it on */
export const landing = async email => (await realFetch((await inbox(email, 'EMAIL_SIGNIN')).oobLink, { redirect: 'manual' })).headers.get('location');

/* the few parts of IndexedDB that host.js uses */
function fakeDisk(stores) {
  const inRange = (k, r) => k >= r.lo && k <= r.hi, copy = v => v === undefined ? v : structuredClone(v);
  const store = n => { const m = stores[n]; return { put: (v, k) => ({ result: void m.set(k, copy(v)) }), get: k => ({ result: copy(m.get(k)) }), getAll: () => ({ result: copy([...m.keys()].sort().map(k => m.get(k))) }), getAllKeys: () => ({ result: [...m.keys()].sort() }), clear: () => ({ result: void m.clear() }), delete: k => { for (const x of [...m.keys()]) if (k.lo === undefined ? x === k : inRange(x, k)) m.delete(x); return {}; } }; };
  const db = { createObjectStore: n => { stores[n] = new Map(); }, close() { }, transaction: () => { const t = { objectStore: store }; setTimeout(() => t.oncomplete()); return t; } };
  return { open: () => { const r = { result: db }; setTimeout(() => { if (!stores.me) r.onupgradeneeded(); r.onsuccess(); }); return r; } };
}

let count = 0; const all = [];
export class Device {
  constructor(name) {
    this.name = name; this.stores = {}; this.kept = new Map(); this.app = initializeApp(settings, name + ++count); this.auth = A.initializeAuth(this.app, { persistence: A.inMemoryPersistence }); A.connectAuthEmulator(this.auth, AUTH, { disableWarnings: true }); all.push(this);
    const calls = { getItem: k => this.kept.has(k) ? this.kept.get(k) : null, setItem: (k, v) => void this.kept.set(k, String(v)), removeItem: k => void this.kept.delete(k) };
    this.localStorage = new Proxy({}, { get: (_, k) => calls[k], ownKeys: () => [...this.kept.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }); // Object.keys lists what is stored, as in a browser
  }
  /* like tapping the icon: a fresh page with whatever this device kept */
  async open(connected = true) {
    this.reads = 0; this.said = []; this.nav = { onLine: connected, userAgent: 'test' }; const on = this.on = {}, listen = (k, f) => (on[k] = on[k] || []).push(f); this.doc = { hidden: false, addEventListener: listen };
    const timers = this.timers = new Set(), later = (f, ms) => { if (this.timers !== timers) return 0; const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); return t; }; // they end with the page, as in a browser
    const db = this.db = F.getFirestore(this.app), breaks = this.breaks = {}, may = k => (...a) => { const code = breaks[k]; delete breaks[k]; return code ? Promise.reject(Object.assign(new Error(code), { code })) : A[k](...a); }; // breaks: what goes wrong the next time
    const importFile = async f => f.includes('app') ? { initializeApp: (c, name) => name ? initializeApp(settings, this.name + name + ++count) : this.app }
      : f.includes('auth') ? { ...A, initializeAuth: (app, o) => app === this.app ? this.auth : A.initializeAuth(app, o), connectAuthEmulator: (x, ...a) => x === this.auth ? undefined : A.connectAuthEmulator(x, ...a), updatePassword: may('updatePassword'), sendSignInLinkToEmail: may('sendSignInLinkToEmail') }
      : { ...F, getFirestore: () => db, connectFirestoreEmulator: (d, h, p) => { if (!this.wired) F.connectFirestoreEmulator(d, h, p); this.wired = true; }, onSnapshot: (q, o, next, bad) => F.onSnapshot(q, o, s => { this.reads += s.docChanges().length; next(s); }, bad) };
    Object.assign(this, run(this.win = {}, this.doc, this.nav, this.localStorage, fakeDisk(this.stores), { bound: (lo, hi) => ({ lo, hi }) }, async () => { if (!this.nav.onLine) throw new TypeError('offline'); return { ok: true, json: async () => settings, arrayBuffer: async () => new ArrayBuffer(0) }; }, listen, () => { }, { origin: 'http://localhost:5050' }, later, clearTimeout, importFile));
    this.Host.onAgain(why => this.said.push(why)); this.wired = false; if (!connected) { F.connectFirestoreEmulator(db, '127.0.0.1', 8080); this.wired = true; await F.disableNetwork(db); }
    const me = await this.Host.who(); if (me && me.step === 'open') { this.start(); await until(this.name + ' opens', () => this.Store.mode === 'cloud'); } return this;
  }
  start() { this.Host.connect(); return this.Store.start(); }
  async close() { for (const f of this.on.pagehide || []) f(); const old = this.timers; this.timers = null; if (old) old.forEach(clearTimeout); this.Store.mode = 'closed'; await F.terminate(this.db); }
  async offline() { this.nav.onLine = false; await F.disableNetwork(this.db); }
  async online() { this.nav.onLine = true; await F.enableNetwork(this.db); for (const f of this.on.online || []) f(); }
  saved() { return until(this.name + ' has sent everything', () => this.Store.status === 'saved' && !this.Host.account.unsent()); }
  get(key) { return this.Store.get(key); }
}
/* a new person with a finished account, open on one device */
export async function newPerson(name, password = 'green lamp seven rivers') {
  const email = `${name}-${Date.now()}-${++count}@example.com`, d = await new Device(name + ' laptop').open(); let step = await d.Host.account.signUp(email, password);
  if (step !== 'confirm') throw new Error('expected confirm, got ' + step); await d.Host.account.confirmLink(await link(email, 'VERIFY_EMAIL')); step = await d.Host.account.confirmed();
  if (step !== 'code') throw new Error('expected code, got ' + step); const code = d.Host.account.newCode(); step = await d.Host.account.saveCode(code); if (step !== 'open') throw new Error('expected open, got ' + step);
  d.start(); await until('the planner opens', () => d.Store.confirmed); return { email, password, code, laptop: d, id: d.Store.uid };
}
export async function signIn(name, p, password = p.password) { const d = await new Device(name).open(); d.step = await d.Host.account.signIn(p.email, password); if (d.step === 'open') { d.start(); await until(name + ' opens', () => d.Store.confirmed); } return d; }
export async function closeAll() { for (const d of all) { try { await d.close(); } catch { } } }
