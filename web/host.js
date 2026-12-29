/* Accounts, sync and photos. This is the only file that talks to Firebase.
   It answers the calls store.js already makes (claude.use('db') and 'user'),
   so the planner itself doesn't know where its entries are kept.

   On the server   users/<id>                 the data key, locked with the password and with the recovery code
                   users/<id>/entries/<name>  one locked entry and the time it was saved, e.g. days_2027-01-05
                   users/<id>/photos/<00-59>  one locked photo
   On this device  IndexedDB "planner": me (who is signed in, the data key, how far we have read), entries, photos

   Each device keeps a full copy and only asks for what changed since last time.
   Without an account nothing here talks to a server: store.js then keeps everything in this browser. */
const Host = (() => {
  const MODE = 'planner-mode', CONFIG = 'planner-config', PLACES = 60, PHOTO_MAX = 880000;
  const err = code => Object.assign(new Error(code), { code }), wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- this device's copy ---------- */
  let opened = null;
  const base = () => opened = opened || new Promise((ok, no) => {
    const r = indexedDB.open('planner', 1);
    r.onupgradeneeded = () => ['me', 'entries', 'photos'].forEach(s => r.result.createObjectStore(s));
    r.onsuccess = () => { r.result.onclose = () => { opened = null; }; r.result.onversionchange = () => { r.result.close(); opened = null; }; ok(r.result); };
    r.onerror = () => no(r.error);
  });
  /* work gets a function that returns a store; the request it returns is the answer. Tried twice, because iPhones drop the connection while an app sleeps. */
  async function disk(stores, mode, work) {
    for (let n = 0; ; n++) try {
      const d = await base();
      return await new Promise((ok, no) => { const t = d.transaction(stores, mode); let r; t.oncomplete = () => ok(r && r.result); t.onabort = t.onerror = () => no(t.error || err('disk')); r = work(s => t.objectStore(s)); });
    } catch (e) { opened = null; if (n || e.name === 'QuotaExceededError') throw e; }
  }

  /* ---------- Firebase, loaded only when an account is used ---------- */
  let fb = null, loading = null;
  async function settings() {
    let r; try { r = await fetch('/__/firebase/init.json', { cache: 'no-store' }); if (r.ok) { const c = await r.json(); if (c.apiKey && c.projectId) { localStorage.setItem(CONFIG, JSON.stringify(c)); return c; } } } catch { }
    const kept = localStorage.getItem(CONFIG); if (kept) return JSON.parse(kept); throw err(r ? 'no-accounts' : 'offline');
  }
  const SAFARI = /^Apple/.test(navigator.vendor || ''); // its engine, so every browser on an iPhone: it can hold back the end of a streamed answer, and a change would show up to 45 s late (firebase-js-sdk issue 9789)
  /* Firebase's own files. Safari never asks again for a file whose import has failed once, so they are imported only after they have arrived. */
  async function firebase() { const files = ['app', 'auth', 'firestore'].map(f => `./vendor/firebase-${f}.js`); await Promise.all(files.map(async f => { const r = await fetch(f); if (!r.ok) throw r; await r.arrayBuffer(); })); return Promise.all(files.map(f => import(f))); }
  const load = () => loading = loading || (async () => {
    const c = await settings(), [app, A, F] = await firebase().catch(() => { throw err('offline'); });
    const a = app.initializeApp(c), auth = A.initializeAuth(a, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence] }), db = F.initializeFirestore(a, SAFARI ? { experimentalForceLongPolling: true } : {});
    const demo = c.projectId.startsWith('demo-'), local = x => { if (demo) A.connectAuthEmulator(x, 'http://127.0.0.1:9099', { disableWarnings: true }); return x; }; // the local test database
    local(auth); if (demo) F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
    let side = null; const aside = () => side = side || local(A.initializeAuth(app.initializeApp(c, 'link'), { persistence: A.inMemoryPersistence })); // a second session that is never kept
    F.setLogLevel('silent'); await auth.authStateReady(); return fb = { A, F, auth, db, aside };
  })().catch(e => { loading = null; throw e; });

  let me = null, key = null; // me is kept on this device: uid, email, raw (the data key), step, last, synced
  const user = () => fb && fb.auth.currentUser, bytes = u8 => fb.F.Bytes.fromUint8Array(u8), place = name => me.uid + '/' + name;
  const boxRef = id => fb.F.doc(fb.db, 'users', id), entryRef = name => fb.F.doc(fb.db, 'users', me.uid, 'entries', name), photoRef = p => fb.F.doc(fb.db, 'users', me.uid, 'photos', p);
  const keepMe = () => disk(['me'], 'readwrite', s => s('me').put(me, 'me'));

  /* one short code for everything that can go wrong */
  const CODES = { 'permission-denied': 'revoked', 'unauthenticated': 'revoked', 'invalid-argument': 'invalid_argument', 'auth/network-request-failed': 'offline', 'auth/invalid-credential': 'wrong', 'auth/wrong-password': 'wrong', 'auth/user-not-found': 'wrong', 'auth/invalid-login-credentials': 'wrong', 'auth/email-already-in-use': 'taken', 'auth/invalid-email': 'bad-email', 'auth/missing-email': 'bad-email', 'auth/too-many-requests': 'slow-down', 'auth/quota-exceeded': 'slow-down', 'auth/admin-restricted-operation': 'closed', 'auth/operation-not-allowed': 'closed', 'auth/expired-action-code': 'old-link', 'auth/invalid-action-code': 'old-link', 'auth/user-disabled': 'disabled', 'auth/user-token-expired': 'again', 'auth/requires-recent-login': 'again' };
  const OURS = ['quota_exceeded', 'quota_or_state', 'offline', 'no-accounts', 'bad-code', 'newer', 'key', 'revoked', 'gone', 'no-mail', 'other-email', 'no-account'];
  const plain = e => err(CODES[e && e.code] || (OURS.includes(e && e.code) ? e.code : 'unavailable'));
  const tidy = f => async (...a) => { try { return await f(...a); } catch (e) { throw plain(e); } };
  async function online() { if (!navigator.onLine) throw err('offline'); await load(); if (!user() || !me) throw err('revoked'); }

  /* ---------- entries ---------- */
  const docs = new Map(); // name -> { n: how often it was saved, v: the entry (null when erased), t: when, snap: what store.js sees }
  const feeds = {}, isDay = name => name.startsWith('days_'), near = name => /^[a-z]+[-_]202[678]/.test(name), limit = name => isDay(name) ? (near(name) ? 40000 : 4000) : /-\d{4}-\d\d$/.test(name) ? (near(name) ? 200000 : 10000) : 700000; // the same sizes as in firestore.rules
  const nameOf = path => path.split('/').slice(3).join('/').replace(/^planner\/days\//, 'days_');
  const put = (name, x) => docs.set(name, { ...x, snap: { id: isDay(name) ? name.slice(5) : name, data: () => x.v } });
  const toDisk = names => disk(['entries', 'me'], 'readwrite', s => { for (const name of names) { const { n, v, t } = docs.get(name); s('entries').put({ n, v, t }, name); } return s('me').put(me, 'me'); });
  function tell() {
    if (!me || !me.synced) return;
    for (const k of ['main', 'days']) if (feeds[k]) { const list = [...docs].filter(([n, x]) => x.v && isDay(n) === (k === 'days')).map(([, x]) => x.snap); feeds[k].next({ docs: list, empty: !list.length, metadata: { fromCache: false } }); }
  }
  const later = (a, b) => !b || a.s > b.s || (a.s === b.s && a.n > b.n) ? a : b;

  /* read the newest version, add this change to it, lock it and write it back, in one step that the server repeats if another device was faster */
  const save = tidy(async (name, change) => {
    await online(); const { F, db } = fb; let out, late = false;
    const work = F.runTransaction(db, async tx => {
      if (late) throw err('unavailable');
      const s = await tx.get(entryRef(name)), old = s.exists() ? await Lock.unseal(key, place(name), s.data().d.toUint8Array()).catch(() => { throw err('revoked'); }) : { n: 0, v: {} };
      out = { n: old.n + 1, v: strip(mergeKeep(old.v || {}, clone(change))) };
      const box = await Lock.seal(key, place(name), out); if (box.length > limit(name)) throw err('quota_exceeded');
      tx.set(entryRef(name), { d: bytes(box), t: F.serverTimestamp() });
    });
    await Promise.race([work, wait(20000).then(() => { late = true; throw err('unavailable'); })]);
    const now = docs.get(name); if (!now || now.n < out.n) { put(name, out); tell(); toDisk([name]).catch(() => { }); }
  });

  /* store.js calls delete() for every entry in turn, and only for "Erase everything", so the first call erases them all.
     Erased entries stay behind as empty locked boxes: that is how a device that was offline hears about it. */
  let erasing = null;
  const eraseAll = () => erasing = erasing || tidy(async () => {
    await online(); const { F, db } = fb, names = [...docs].filter(([, x]) => x.v).map(([n]) => n);
    for (let i = 0; i < names.length; i += 400) {
      const b = F.writeBatch(db), some = names.slice(i, i + 400), gone = some.map(n => ({ n: docs.get(n).n + 1, v: null }));
      const boxes = await Promise.all(some.map((n, j) => Lock.seal(key, place(n), gone[j]))); some.forEach((n, j) => b.set(entryRef(n), { d: bytes(boxes[j]), t: F.serverTimestamp() }));
      await b.commit(); some.forEach((n, j) => put(n, gone[j])); await toDisk(some);
    }
    await clearPhotos(me.uid); await disk(['photos'], 'readwrite', s => s('photos').clear()); urls.clear();
  })().then(() => { setTimeout(() => { erasing = null; }, 3000); }, e => { erasing = null; throw e; });

  /* ---------- listening for changes ---------- */
  let stop = null, line = Promise.resolve(), tries = 0, timer = 0;
  function listen() {
    clearTimeout(timer); if (!user() || !me) return; if (stop) stop();
    const { F, db } = fb, all = F.collection(db, 'users', me.uid, 'entries'), from = me.last && new F.Timestamp(me.last.s - 60, me.last.n); // a minute of overlap, so nothing slips between two saves
    stop = F.onSnapshot(from ? F.query(all, F.where('t', '>', from), F.orderBy('t')) : F.query(all, F.orderBy('t')), { includeMetadataChanges: true },
      s => { line = line.then(() => arrive(s)).catch(trouble); }, e => trouble(plain(e)));
  }
  async function arrive(s) {
    const mine = me, news = (await Promise.all(s.docChanges().filter(c => c.type !== 'removed' && c.doc.data().t).map(async c => {
      const { d, t } = c.doc.data(), name = c.doc.id, at = { s: t.seconds, n: t.nanoseconds }, now = docs.get(name);
      if (now && now.t && now.t.s === at.s && now.t.n === at.n) return null;
      return { name, t: at, ...(await Lock.unseal(key, mine.uid + '/' + name, d.toUint8Array()).catch(e => { throw err(e.code === 'newer' ? 'newer' : 'key'); })) };
    }))).filter(Boolean);
    if (me !== mine) return; const first = !me.synced && !s.metadata.fromCache; let shown = first;
    for (const { name, ...x } of news) {
      const now = docs.get(name); me.last = later(x.t, me.last);
      if (now && now.n === x.n) now.t = x.t; else if (!now || now.n < x.n) { put(name, x); shown = true; }
    }
    if (!s.metadata.fromCache) { me.synced = true; tries = 0; }
    if (shown) tell(); if (Store.status === 'offline' && !s.metadata.fromCache) Store.setStatus(unsent() ? 'saving' : 'saved');
    if (news.length || first) await toDisk(news.map(x => x.name));
  }
  function trouble(e) {
    if (e.code === 'key') { if (stop) stop(); stop = null; return again('key'); } // the planner was started over on another device
    if (e.code === 'revoked' && user() && tries < 2) { tries++; user().getIdToken(true).then(() => wait(1500)).then(listen).catch(() => { }); return; }
    if (feeds.main) feeds.main.error(e); if (e.code !== 'newer') { clearTimeout(timer); timer = setTimeout(listen, Math.min(600000, 10000 * 2 ** tries++)); }
  }
  let asleep = 0;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { asleep = Date.now(); return; } if (!stop || Date.now() - asleep < 20000) return;
    try { await fb.F.disableNetwork(fb.db); await fb.F.enableNetwork(fb.db); } catch { } listen(); Store.flushAll(); // the connection may have died while the app slept
  });
  addEventListener('online', () => { if (stop) listen(); else if (me && feeds.main) begin(); });

  let again = () => { }, watching = false, leaving = false;
  /* signed out from elsewhere, for example after a new password. The copy here stays until the person signs in again. */
  function watch() { if (!watching) { watching = true; fb.A.onAuthStateChanged(fb.auth, u => { if (!u && me && !leaving) { if (stop) stop(); stop = null; again('out'); } }); } }

  /* ---------- photos: 60 numbered places in an account, or on this device only ---------- */
  const THERE = /^[0-5]\d\.[a-z2-7]{8}$/, HERE = /^p\.[a-z2-7]{8}$/, tail = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('');
  const urls = new Map(), BLANK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#e9e3f6"/></svg>');
  const photosOn = b => Object.values((b || {}).items || {}).filter(x => isObj(x) && x.k === 'photo' && x.src).map(x => x.src), placesOn = b => photosOn(b).filter(s => THERE.test(s)).map(s => s.slice(0, 2));
  const places = [...Array(PLACES).keys()].map(n => String(n).padStart(2, '0')), jpeg = b => new Blob([b], { type: 'image/jpeg' });
  const fromData = s => Uint8Array.from(atob(s.slice(s.indexOf(',') + 1)), c => c.charCodeAt(0)), toData = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return 'data:image/jpeg;base64,' + btoa(s); };
  async function photoBytes(src) {
    if (src.startsWith('data:')) return fromData(src); const kept = await disk(['photos'], 'readonly', s => s('photos').get(src)); if (kept) return kept;
    if (!me || !THERE.test(src)) throw err('gone'); await online(); const s = await fb.F.getDoc(photoRef(src.slice(0, 2))); if (!s.exists()) throw err('gone');
    const b = await Lock.unsealBytes(key, place('photos/' + src), s.data().d.toUint8Array()).catch(() => { throw err('gone'); }); await disk(['photos'], 'readwrite', o => o('photos').put(b, src)).catch(() => { }); return b;
  }
  /* the address of a photo for an <img>: a plain frame until it is here */
  function photo(src) {
    if (src.startsWith('data:image/')) return src;
    if (!urls.has(src)) { urls.set(src, BLANK); photoBytes(src).then(b => { urls.set(src, URL.createObjectURL(jpeg(b))); render(); }, e => { if (e.code !== 'gone') setTimeout(() => { urls.delete(src); render(); }, 20000); }); }
    return urls.get(src);
  }
  const shown = (src, b) => { urls.set(src, URL.createObjectURL(jpeg(b))); return { id: src }; };
  async function clearPhotos(id, keep = []) { const { F, db } = fb, b = F.writeBatch(db); places.filter(p => !keep.includes(p)).forEach(p => b.delete(F.doc(db, 'users', id, 'photos', p))); await b.commit(); }
  const inAccount = {
    upload: tidy(async blob => {
      const b = new Uint8Array(await blob.arrayBuffer()); await online(); const { F } = fb;
      for (let round = 0; round < 2; round++) {
        const used = placesOn(Store.get('board')); if (round) { const s = await F.getDoc(entryRef('board')); if (s.exists()) used.push(...placesOn((await Lock.unseal(key, place('board'), s.data().d.toUint8Array())).v)); await clearPhotos(me.uid, used); } // every place taken: clear out photos that are on no board any more
        for (const p of places.filter(p => !used.includes(p))) {
          const src = `${p}.${tail()}`;
          try { await F.setDoc(photoRef(p), { d: bytes(await Lock.sealBytes(key, place('photos/' + src), b)), t: F.serverTimestamp() }); } catch (e) { if (e.code === 'permission-denied') continue; throw e; } // taken: a photo never replaces another
          await disk(['photos'], 'readwrite', o => o('photos').put(b, src)).catch(() => { }); return shown(src, b);
        }
      }
      throw err('quota_or_state');
    }),
    delete: tidy(async src => { await disk(['photos'], 'readwrite', s => s('photos').delete(src)); urls.delete(src); if (!THERE.test(src) || placesOn(Store.get('board')).includes(src.slice(0, 2))) return; await online(); await fb.F.deleteDoc(photoRef(src.slice(0, 2))); })
  };
  const onDevice = {
    async upload(blob) { const b = new Uint8Array(await blob.arrayBuffer()), src = 'p.' + tail(); try { await disk(['photos'], 'readwrite', o => o('photos').put(b, src)); } catch { throw err('quota_or_state'); } return shown(src, b); },
    async delete(src) { await disk(['photos'], 'readwrite', s => s('photos').delete(src)); urls.delete(src); }
  };
  const assets = () => me ? inAccount : onDevice, dropLocalPhotos = () => disk(['photos'], 'readwrite', s => s('photos').delete(IDBKeyRange.bound('p.', 'p/'))).catch(() => { });
  /* any picture as a JPEG that fits: smaller until it does */
  async function shrink(file) {
    const bmp = await createImageBitmap(file);
    for (const [size, q] of [[1400, .86], [1400, .7], [1100, .7], [800, .6]]) {
      const k = Math.min(1, size / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= PHOTO_MAX) return b;
    }
    throw err('too-big');
  }

  /* ---------- backups, and entries that move into an account ---------- */
  const KEY = /^(days\/20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])|(todos|plans|money|month)-20\d\d-(0[1-9]|1[0-2])|settings|habits|goals|repeats|jobs|books|foods|money|savings|groceries|wins|board)$/; // the same names as in firestore.rules
  async function backup() {
    const photos = {}; let lost = 0; for (const src of photosOn(Store.get('board'))) if (!src.startsWith('data:')) try { photos[src] = toData(await photoBytes(src)); } catch { lost++; }
    return { text: JSON.stringify({ app: 'planner-2027', saved: today(), docs: Store.docs, photos }, null, 1), lost };
  }
  const missing = (a, b) => { const o = {}; for (const k in a) if (!(k in b)) o[k] = clone(a[k]); else if (isObj(a[k]) && isObj(b[k])) { const m = missing(a[k], b[k]); if (Object.keys(m).length) o[k] = m; } return o; };
  /* put entries into the planner. fill: only add what isn't there yet. Everything but photos happens at once, before the first await. */
  async function bring(from, photos = {}, fill) {
    let n = 0, lost = 0; const take = (k, p) => { if (Object.keys(p).length) { Store.patch(k, p, true); n++; } }, board = [];
    for (const k in from) if (KEY.test(k) && isObj(from[k])) {
      const now = Store.get(k), p = fill ? missing(from[k], now) : clone(from[k]);
      if (k === 'board') for (const [id, x] of Object.entries(p.items || {})) if (isObj(x) && x.k === 'photo' && x.src) { const there = (now.items || {})[id]; if (!there || there.src !== x.src) { board.push([id, x, there]); delete p.items[id]; } }
      if (k === 'board' && p.items && !Object.keys(p.items).length) delete p.items; take(k, p);
    }
    Store.emit('restore');
    for (const [id, x, there] of board) {
      try { x.src = (await assets().upload(jpeg(photos[x.src] ? fromData(photos[x.src]) : await photoBytes(x.src)))).id; } catch (e) { if (e.code !== 'gone') throw e; lost++; if (there) x.src = there.src; }
      Store.patch('board', { items: { [id]: x } }); n++;
    }
    return { n, lost };
  }

  /* ---------- files: the share sheet on a phone, a download elsewhere ---------- */
  const phone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  async function saveFile(filename, text, type = 'application/json') {
    const file = new File([text], filename, { type });
    if (phone && navigator.canShare && navigator.canShare({ files: [file] })) try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
  }

  /* ---------- accounts ---------- */
  let half = null, linked = null; // half: signed in, but the entries are still locked. linked: whom the link from the email belongs to
  const writeBox = (id, x) => fb.F.setDoc(boxRef(id), { ...x, t: fb.F.serverTimestamp() }, { merge: true });
  const readBox = async id => { const s = await fb.F.getDoc(boxRef(id)); return s.exists() ? s.data() : null; };
  const wrap = async (withKey, raw, id) => bytes(await Lock.wrap(withKey, raw, id));
  const fits = async (raw, id, box) => Lock.unseal(await Lock.use(raw), id + '/check', box.c.toUint8Array()).then(() => true, () => false);
  async function keep(u, raw) { // this device now belongs to this person
    const same = me && me.uid === u.uid && String(me.raw) === String(raw);
    if (!same) { docs.clear(); urls.clear(); await disk(['entries', 'photos'], 'readwrite', s => { s('photos').delete(IDBKeyRange.bound('0', ':')); s('entries').clear(); }); } // photos kept on this device only start with p. and stay
    me = { uid: u.uid, email: u.email, last: null, synced: false, ...(same ? me : {}), raw }; key = await Lock.use(raw); half = null;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    return next();
  }
  async function next() { const u = user(), b = u.emailVerified && await readBox(u.uid); me.step = !u.emailVerified ? 'confirm' : b && b.r ? 'open' : 'code'; await keepMe(); localStorage.setItem(MODE, 'account'); return me.step; }
  async function enter(u, pw) {
    const box = await readBox(u.uid), mine = me && me.uid === u.uid ? me.raw : null; let raw = null;
    if (!box) { raw = mine || Lock.newKey(); await writeBox(u.uid, { v: 1, p: await wrap(pw, raw, u.uid), c: bytes(await Lock.seal(await Lock.use(raw), u.uid + '/check', 1)) }); return keep(u, raw); }
    for (const w of [box.p, box.p2]) if (w && !raw) raw = await Lock.unwrap(pw, w.toUint8Array(), u.uid).catch(() => null);
    if (!raw && mine && await fits(mine, u.uid, box)) { raw = mine; await writeBox(u.uid, { p: await wrap(pw, raw, u.uid), p2: fb.F.deleteField() }); } // a new password, and this device still holds the key
    if (raw) return keep(u, raw); half = { u, pw, box }; return 'locked';
  }
  async function clearServer(id) {
    const { F, db } = fb, all = (await F.getDocs(F.collection(db, 'users', id, 'entries'))).docs; await clearPhotos(id);
    for (let i = 0; i < all.length; i += 400) { const b = F.writeBatch(db); all.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); } await F.deleteDoc(boxRef(id));
  }
  const outbox = () => Object.keys(localStorage).filter(k => k.startsWith('p27c-out-')), unsent = anyTab => !!(Object.keys(Store._pend).length || Object.keys(Store._busy).length || anyTab && outbox().length);

  const account = {
    signUp: tidy(async (email, password) => { await load(); const c = await Lock.fromPassword(password, email), { user: u } = await fb.A.createUserWithEmailAndPassword(fb.auth, Lock.mail(email), c.signIn); await fb.A.sendEmailVerification(u).catch(() => { }); return enter(u, c.key); }),
    signIn: tidy(async (email, password) => { await load(); const c = await Lock.fromPassword(password, email), { user: u } = await fb.A.signInWithEmailAndPassword(fb.auth, Lock.mail(email), c.signIn); return enter(u, c.key); }),
    /* the recovery code opens the lock when the password can't */
    unlock: tidy(async code => {
      const { u, pw, box } = half; if (!box.r || !Lock.readCode(code)) throw err('bad-code'); const raw = await Lock.unwrap(await Lock.fromCode(code), box.r.toUint8Array(), u.uid).catch(() => { throw err('bad-code'); });
      await writeBox(u.uid, { p: await wrap(pw, raw, u.uid), p2: fb.F.deleteField() }); return keep(u, raw);
    }),
    /* no old password, no code, no other device: nobody can open the old entries, so they go and an empty planner starts */
    startOver: tidy(async () => { const { u, pw } = half; await clearServer(u.uid); me = null; return enter(u, pw); }),
    sendAgain: tidy(async () => { await load(); await fb.A.sendEmailVerification(user()); }),
    /* has the email been confirmed meanwhile? then what comes next */
    confirmed: tidy(async () => { await load(); const u = user(); if (!u) throw err('again'); await u.reload(); if (!u.emailVerified) return null; await u.getIdToken(true); return next(); }),
    newCode: () => Lock.newCode(),
    saveCode: tidy(async code => { await online(); await writeBox(me.uid, { r: await wrap(await Lock.fromCode(code), me.raw, me.uid) }); return next(); }),
    /* Forgotten password: a sign-in link, because Firebase's own reset link asks for the password on a page by Google. Google would see it there, and it wouldn't fit the code made from it here. */
    forgot: tidy(async email => { await load(); await fb.A.sendSignInLinkToEmail(fb.auth, Lock.mail(email), { url: location.origin + '/', handleCodeInApp: true }).catch(e => { throw e.code === 'auth/quota-exceeded' ? err('no-mail') : e; }); }),
    /* is the link still good? looking doesn't use it up */
    readLink: tidy(async link => { await load(); await fb.A.checkActionCode(fb.auth, new URL(link).searchParams.get('oobCode')); }),
    /* the link signs in for a moment, apart from whoever is signed in on this device, and only to save the new password */
    reset: tidy(async (link, email, password) => {
      const { A, aside } = await load();
      if (!linked || linked.link !== link) {
        const r = await A.signInWithEmailLink(aside(), Lock.mail(email), link).catch(e => { throw e.code === 'auth/invalid-email' ? err('other-email') : e; });
        if (A.getAdditionalUserInfo(r).isNewUser) { await A.deleteUser(r.user); throw err('no-account'); } // a link makes an account when there is none
        linked = { link, u: r.user };
      }
      await A.updatePassword(linked.u, (await Lock.fromPassword(password, linked.u.email)).signIn); linked = null; await A.signOut(aside());
    }),
    confirmLink: tidy(async code => { await load(); await fb.A.applyActionCode(fb.auth, code); }),
    changePassword: tidy(async (now, then) => {
      const p = await check(now), c = await Lock.fromPassword(then, me.email), w = await wrap(c.key, me.raw, me.uid);
      await writeBox(me.uid, { p: await wrap(p.key, me.raw, me.uid), p2: w }); await fb.A.updatePassword(user(), c.signIn); await writeBox(me.uid, { p: w, p2: fb.F.deleteField() }); // both passwords fit until the change is through
    }),
    async signOut() { leaving = true; if (stop) stop(); stop = null; if (Host.mode === 'account') await load().then(() => fb.A.signOut(fb.auth)).catch(() => { }); await forget(); },
    remove: tidy(async password => { await check(password); leaving = true; try { if (stop) stop(); stop = null; await clearServer(me.uid); await fb.A.deleteUser(user()); } catch (e) { leaving = false; throw e; } await forget(); }),
    get email() { return (me && me.email) || ''; }, unsent
  };
  async function check(password) { await online(); const c = await Lock.fromPassword(password, me.email); await fb.A.reauthenticateWithCredential(user(), fb.A.EmailAuthProvider.credential(me.email, c.signIn)); return c; }
  /* take this account off this device, in every open tab */
  const tabs = 'BroadcastChannel' in window ? new BroadcastChannel('planner') : null; if (tabs) tabs.onmessage = () => location.reload();
  async function forget() {
    outbox().forEach(k => localStorage.removeItem(k)); localStorage.removeItem(MODE); localStorage.removeItem('planner-move'); me = key = null; docs.clear();
    await disk(['me', 'entries', 'photos'], 'readwrite', s => { s('me').clear(); s('entries').clear(); s('photos').delete(IDBKeyRange.bound('0', ':')); }).catch(() => { }); if (tabs) tabs.postMessage('bye');
  }

  /* ---------- opening the planner in an account ---------- */
  const uses = {
    user: { id: async () => me.uid },
    db: {
      doc: path => { const name = nameOf(path), change = v => save(name, v); return { get: async () => { const x = docs.get(name); return { exists: !!(x && x.v), data: () => x && x.v, metadata: { fromCache: false } }; }, set: change, update: change, delete: eraseAll }; },
      collection: path => ({ onSnapshot(next, error) { feeds[path.endsWith('/planner/days') ? 'days' : 'main'] = { next, error }; if (feeds.main && feeds.days) begin(true); } })
    }
  };
  async function begin(first) {
    if (first) tell(); // this device's copy first, so it opens at once and without internet
    try { await load(); if (!user()) return again('out'); watch(); listen(); } catch (e) { feeds.main.error(e); clearTimeout(timer); timer = setTimeout(begin, 15000); }
  }
  /* who is signed in here, read from this device's copy; null when nobody is */
  async function who() {
    if (localStorage.getItem(MODE) !== 'account') return null;
    const [m, names, rows] = await Promise.all([disk(['me'], 'readonly', s => s('me').get('me')), disk(['entries'], 'readonly', s => s('entries').getAllKeys()), disk(['entries'], 'readonly', s => s('entries').getAll())]).catch(() => []);
    if (!m) return null; me = m; key = await Lock.use(me.raw); names.forEach((n, i) => put(n, rows[i])); return me;
  }

  return {
    account, who, photo, assets, dropLocalPhotos, shrink, backup, bring, saveFile, phone,
    get mode() { return localStorage.getItem(MODE); }, set mode(m) { if (m) localStorage.setItem(MODE, m); else localStorage.removeItem(MODE); },
    onAgain(f) { again = f; },
    connect() { window.claude = { use: async k => { if (!uses[k]) throw err('not here'); return uses[k]; } }; }
  };
})();
