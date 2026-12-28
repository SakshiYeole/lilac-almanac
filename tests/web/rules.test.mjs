/* Who may read and change what, against the local test database: npm test */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, collectionGroup, getDoc, getDocs, setDoc, deleteDoc, serverTimestamp, deleteField, Timestamp, Bytes, terminate, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');
const PROJECT = 'demo-planner', AUTH = 'http://127.0.0.1:9099', apps = [];
async function person(name, confirmed = true) {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'fake-api-key' }, name + Math.random()); apps.push(app);
  const auth = getAuth(app), db = getFirestore(app); connectAuthEmulator(auth, AUTH, { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080);
  if (!name) return { db };
  const { user } = await createUserWithEmailAndPassword(auth, `${name}-${Date.now()}@example.com`, 'x'.repeat(64));
  if (confirmed) { await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: user.uid, emailVerified: true }) }); await user.getIdToken(true); }
  return { db, id: user.uid, auth };
}
const some = (n = 50) => Bytes.fromUint8Array(new Uint8Array(n).fill(7)), box = (n = 50) => ({ d: some(n), t: serverTimestamp() });
const keyBox = (c = some(30)) => ({ v: 1, p: some(61), c, t: serverTimestamp() });
const no = p => assert.rejects(p, { code: 'permission-denied' }), yes = p => assert.doesNotReject(p);
const [a, b, nobody, fresh] = await Promise.all([person('ann'), person('ben'), person(''), person('new', false)]);
const at = (who, owner, ...path) => doc(who.db, 'users', owner.id, ...path);
after(async () => { for (const app of apps) { await terminate(getFirestore(app)); await deleteApp(app); } });

test('a person can use their own folder', async () => {
  await yes(setDoc(at(a, a), keyBox())); await yes(getDoc(at(a, a)));
  await yes(setDoc(at(a, a, 'entries', 'days_2027-01-05'), box())); await yes(setDoc(at(a, a, 'entries', 'days_2027-01-05'), box(80)));
  await yes(setDoc(at(a, a, 'photos', '00'), box(500000))); await yes(getDocs(collection(a.db, 'users', a.id, 'entries')));
});

test('nobody else gets in: another person, a signed-out visitor', async () => {
  for (const who of [b, nobody]) {
    await no(getDoc(at(who, a))); await no(setDoc(at(who, a), keyBox())); await no(deleteDoc(at(who, a)));
    await no(getDocs(collection(who.db, 'users', a.id, 'entries'))); await no(getDoc(at(who, a, 'entries', 'days_2027-01-05')));
    await no(setDoc(at(who, a, 'entries', 'days_2027-01-05'), box())); await no(deleteDoc(at(who, a, 'entries', 'days_2027-01-05')));
    await no(getDoc(at(who, a, 'photos', '00'))); await no(deleteDoc(at(who, a, 'photos', '00')));
    await no(getDocs(collection(who.db, 'users'))); await no(getDocs(collectionGroup(who.db, 'entries')));
    await no(setDoc(doc(who.db, 'other', 'x'), { a: 1 })); await no(getDoc(doc(who.db, 'other', 'x')));
  }
});

test('an unconfirmed email can keep a locked key, but no entries or photos', async () => {
  await yes(setDoc(at(fresh, fresh), keyBox()));
  await no(setDoc(at(fresh, fresh, 'entries', 'settings'), box())); await no(getDocs(collection(fresh.db, 'users', fresh.id, 'entries'))); await no(setDoc(at(fresh, fresh, 'photos', '00'), box()));
});

test('only known names, only locked boxes, only up to a size', async () => {
  for (const n of ['settings', 'habits', 'goals', 'repeats', 'jobs', 'books', 'foods', 'money', 'savings', 'groceries', 'wins', 'board', 'todos-2027-01', 'plans-2027-12', 'money-2027-03', 'month-2027-03', 'days_2027-12-31']) await yes(setDoc(at(a, a, 'entries', n), box()));
  for (const n of ['secrets', 'days', 'days_2027-1-5', 'days_1999-01-01', 'todos-2027', 'settings2', 'xsettings', 'goals-2027-01', 'days_2027-01-05x', 'todos-2027-01-1', 'days_2027-13-01', 'days_2027-00-01', 'days_2027-01-32', 'days_2027-01-00', 'plans-2027-13', 'plans-2027-00']) await no(setDoc(at(a, a, 'entries', n), box()));
  for (const [n, max] of [['days_2027-01-06', 40000], ['days_2026-12-31', 40000], ['days_2028-01-01', 40000], ['days_2029-01-01', 4000], ['days_2025-12-31', 4000], ['plans-2027-01', 200000], ['money-2026-12', 200000], ['plans-2099-12', 10000], ['money-2000-01', 10000], ['jobs', 700000]]) { await yes(setDoc(at(a, a, 'entries', n), box(max))); await no(setDoc(at(a, a, 'entries', n), box(max + 1))); }
  for (const bad of [{ d: 'plain text', t: serverTimestamp() }, { d: some() }, { d: some(), t: Timestamp.fromMillis(0) }, { ...box(), extra: 1 }, { t: serverTimestamp() }]) await no(setDoc(at(a, a, 'entries', 'wins'), bad));
});

test('60 photos at most, each up to a size, never replaced', async () => {
  await no(setDoc(at(a, a, 'photos', '00'), box())); await yes(deleteDoc(at(a, a, 'photos', '00'))); await yes(setDoc(at(a, a, 'photos', '00'), box()));
  await yes(setDoc(at(a, a, 'photos', '59'), box(900000))); await no(setDoc(at(a, a, 'photos', '58'), box(900001)));
  for (const n of ['60', '99', '1', '000', 'aa']) await no(setDoc(at(a, a, 'photos', n), box()));
  await no(getDocs(collection(a.db, 'users', a.id, 'photos')));
});

test('the data key can be locked again, but never swapped', async () => {
  const c = some(30); await yes(deleteDoc(at(a, a))); await no(setDoc(at(a, a), keyBox(some(101)))); await yes(setDoc(at(a, a), keyBox(c)));
  await yes(setDoc(at(a, a), { p2: some(61), t: serverTimestamp() }, { merge: true })); await yes(setDoc(at(a, a), { p: some(61), p2: deleteField(), r: some(61), t: serverTimestamp() }, { merge: true }));
  await no(setDoc(at(a, a), { c: some(31), t: serverTimestamp() }, { merge: true })); await no(setDoc(at(a, a), keyBox(some(29))));
  for (const f of ['p', 'p2', 'r']) await no(setDoc(at(a, a), { p: some(61), p2: some(61), r: some(61), [f]: some(101), t: serverTimestamp() }, { merge: true })); await no(setDoc(at(a, a), { note: 'x', t: serverTimestamp() }, { merge: true }));
});

test('after signing out, the folder is closed', async () => { await signOut(b.auth); await no(getDoc(at(b, b))); });
