/* Accounts, the lock and sync together, with several pretend devices: npm test */
import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import { Device, newPerson, signIn, closeAll, until, nap, link, landing, admin, sent, AUTH, DB, PROJECT } from './device.mjs';

after(async () => { await closeAll(); setTimeout(() => process.exit(), 200).unref(); });
const D = 'days/2027-01-05', refused = (p, code) => assert.rejects(p, { code });
const docsOf = async id => (await admin(`${DB}/users/${id}/entries?pageSize=300`)).documents || [], photosOf = async id => (await admin(`${DB}/users/${id}/photos?pageSize=300`)).documents || [];
const reset = async (d, p, password) => { await d.Host.account.forgot(p.email); const l = await landing(p.email); await d.Host.account.readLink(l); await d.Host.account.reset(l, p.email, password); return l; };
const seen = (d, key, want) => until(`${d.name} shows ${key} ${JSON.stringify(want)}`, () => { try { assert.deepEqual(d.get(key), want); return true; } catch { return false; } });
const picture = (n, size = 3000) => new Blob([new Uint8Array(size).fill(n)], { type: 'image/jpeg' });

describe('accounts and sync', { concurrency: 6 }, () => {
test('a tick on the phone shows on the laptop within 2 seconds, and the other way round', async () => {
  const p = await newPerson('ann'), phone = await signIn('ann phone', p); const t = Date.now();
  phone.setDay('2027-01-05', { habits: { water: true } }); await seen(p.laptop, D, { habits: { water: true } }); assert.ok(Date.now() - t < 2000, 'took ' + (Date.now() - t));
  p.laptop.setDay('2027-01-05', { habits: { water: null, read: true } }); await seen(phone, D, { habits: { read: true } }); await phone.saved(); await p.laptop.saved();
});

test('changes to the same day at the same moment both stay', async () => {
  const p = await newPerson('ben'), phone = await signIn('ben phone', p), want = { mood: 'good', water: 5, habits: {} };
  phone.setDay('2027-01-05', { mood: 'good' }); p.laptop.setDay('2027-01-05', { water: 5 });
  for (let i = 0; i < 12; i++) { (i % 2 ? phone : p.laptop).setDay('2027-01-05', { habits: { ['h' + i]: true } }); want.habits['h' + i] = true; await nap(60 * (i % 3)); }
  await seen(phone, D, want); await seen(p.laptop, D, want); await phone.saved(); await p.laptop.saved();
});

test('without internet: the planner opens, changes are kept through a restart, and arrive later', async () => {
  const p = await newPerson('cat'), phone = await signIn('cat phone', p); p.laptop.setDay('2027-01-05', { mood: 'okay' }); await seen(phone, D, { mood: 'okay' }); await nap(150);
  await phone.offline(); phone.setDay('2027-01-05', { journal: 'On the train' }); await nap(700); assert.notEqual(phone.Store.status, 'saved'); await phone.close();
  p.laptop.setDay('2027-01-05', { water: 3 }); await p.laptop.saved();
  await phone.open(false); assert.deepEqual(phone.get(D), { mood: 'okay', journal: 'On the train' }); assert.deepEqual(p.laptop.get(D), { mood: 'okay', water: 3 });
  await phone.online(); const all = { mood: 'okay', journal: 'On the train', water: 3 }; await seen(p.laptop, D, all); await seen(phone, D, all); await phone.saved();
});

test('opening again only loads what changed', async () => {
  const p = await newPerson('dan'), days = Array.from({ length: 20 }, (_, i) => '2027-02-' + (i + 10)); for (const d of days) p.laptop.setDay(d, { water: 1 }); await p.laptop.saved();
  await Promise.all(days.map((d, i) => admin(`${DB}/users/${p.id}/entries/days_${d}?updateMask.fieldPaths=t`, 'PATCH', { fields: { t: { timestampValue: new Date(Date.now() - (40 - i) * 60000).toISOString() } } }))); // as if they were saved a minute apart
  const phone = await signIn('dan phone', p); assert.equal(phone.reads, 20); await nap(300); await phone.close(); p.laptop.setDay('2027-02-12', { water: 9 }); await p.laptop.saved();
  await phone.open(); assert.equal(Object.keys(phone.Store.docs).length, 20); await seen(phone, 'days/2027-02-12', { water: 9 }); await nap(300); assert.ok(phone.reads <= 2, `loaded ${phone.reads} entries again`);
});

test('erasing everything reaches a device that was off, and a fresh start works', async () => {
  const p = await newPerson('eve'), phone = await signIn('eve phone', p); p.laptop.setDay('2027-01-05', { mood: 'good' }); p.laptop.setItem('books', 'b1', { t: 'Dune' }); await seen(phone, 'books', { items: { b1: { t: 'Dune' } } }); await nap(200); await phone.close();
  await p.laptop.Store.wipe(); assert.equal(p.laptop.Store.status, 'saved'); assert.deepEqual(p.laptop.Store.docs, {});
  await phone.open(); await until('the phone is empty', () => !Object.keys(phone.Store.docs).length); phone.setItem('books', 'b2', { t: 'Emma' }); await seen(p.laptop, 'books', { items: { b2: { t: 'Emma' } } });
});

test('the server holds nothing readable, and never gets the password', async () => {
  const secret = 'violet umbrella over tenby', password = 'copper kettle nine owls', before = sent.length, p = await newPerson('fay', password), d = p.laptop;
  d.setDay('2027-01-05', { journal: secret, mood: 'stormy' }); d.setItem('goals', 'g1', { t: secret, type: 'number' }); d.setItem('board', 'x', { k: 'photo', src: (await d.Host.assets().upload(new Blob([secret.repeat(50)]))).id, cap: secret }); await d.saved();
  const box = await admin(`${DB}/users/${p.id}`), docs = [...await docsOf(p.id), ...await photosOf(p.id)], raw = JSON.stringify([box, docs]); assert.equal(docs.length, 4);
  const values = [box, ...docs].flatMap(x => Object.values(x.fields)).filter(f => f.bytesValue).map(f => Buffer.from(f.bytesValue, 'base64').toString('latin1')).join(); assert.ok(values.length > 1500);
  for (const word of ['violet', 'umbrella', 'tenby', 'stormy', 'journal', 'number', ...password.split(' '), p.code, p.code.replace(/-/g, '')]) { assert.ok(!raw.includes(word), word); assert.ok(!values.includes(word), word); }
  const auth = sent.slice(before).join('\n'); assert.match(auth, /accounts:signUp/); for (const word of [password, encodeURIComponent(password), 'copper', p.code]) assert.ok(!auth.includes(word), 'sent: ' + word);
  await d.Host.account.changePassword(password, 'silver bridge two foxes'); assert.ok(!sent.slice(before).join('\n').includes('silver'));
});

test('forgotten password: a device that still has the planner needs no code', async () => {
  const p = await newPerson('gus'); p.laptop.setDay('2027-01-05', { mood: 'low' }); await p.laptop.saved(); await nap(150);
  const other = await new Device('gus browser').open(); const l = await reset(other, p, 'brown gate four winds'); assert.match(l, /^http:\/\/localhost:5050\/\?.*mode=signIn/); assert.equal(other.auth.currentUser, null);
  await refused(p.laptop.Host.account.signIn(p.email, p.password), 'wrong'); assert.equal(await p.laptop.Host.account.signIn(p.email, 'brown gate four winds'), 'open'); await p.laptop.close(); await p.laptop.open(); assert.deepEqual(p.laptop.get(D), { mood: 'low' });
  const phone = await signIn('gus phone', p, 'brown gate four winds'); assert.equal(phone.step, 'open'); await seen(phone, D, { mood: 'low' }); await refused(other.Host.account.readLink(l), 'old-link'); await refused(other.Host.account.reset(l, p.email, 'third key of march'), 'old-link');
});

test('forgotten password: signed out everywhere, the recovery code opens it', async () => {
  const p = await newPerson('hal'); p.laptop.setDay('2027-01-05', { mood: 'low' }); await p.laptop.saved(); await p.laptop.Host.account.signOut(); assert.equal(p.laptop.stores.entries.size + p.laptop.stores.me.size, 0);
  await reset(p.laptop, p, 'brown gate four winds');
  const phone = await signIn('hal phone', p, 'brown gate four winds'); assert.equal(phone.step, 'locked'); for (const bad of ['', 'abc', phone.Host.account.newCode()]) await refused(phone.Host.account.unlock(bad), 'bad-code');
  assert.equal(await phone.Host.account.unlock(p.code.toLowerCase().replace(/-/g, ' ')), 'open'); phone.start(); await seen(phone, D, { mood: 'low' });
  const next = await signIn('hal tablet', p, 'brown gate four winds'); assert.equal(next.step, 'open'); await seen(next, D, { mood: 'low' });
});

test('forgotten password and no code: starting again gives an empty planner, and an old device is told', async () => {
  const p = await newPerson('ivy'); p.laptop.setDay('2027-01-05', { mood: 'low' }); await p.laptop.saved(); await nap(150); await p.laptop.close();
  const phone = await new Device('ivy phone').open(); await reset(phone, p, 'brown gate four winds');
  assert.equal(await phone.Host.account.signIn(p.email, 'brown gate four winds'), 'locked'); assert.equal((await docsOf(p.id)).length, 1); assert.equal(await phone.Host.account.startOver(), 'code'); assert.equal((await docsOf(p.id)).length, 0);
  await phone.Host.account.saveCode(phone.Host.account.newCode()); phone.start(); await until('empty planner', () => phone.Store.confirmed); assert.deepEqual(phone.Store.docs, {}); phone.setDay('2027-01-06', { water: 1 }); await phone.saved();
  await p.laptop.open(); await until('the old device is told', () => p.laptop.said.includes('key')); assert.equal(await p.laptop.Host.account.signIn(p.email, 'brown gate four winds'), 'open'); await p.laptop.close(); await p.laptop.open(); await seen(p.laptop, 'days/2027-01-06', { water: 1 }); assert.deepEqual(Object.keys(p.laptop.Store.docs), ['days/2027-01-06']);
});

test('the link about a forgotten password leaves whoever is signed in on that device alone, and never sends the password', async () => {
  const p = await newPerson('mia'), q = await newPerson('ned'), before = sent.length; await p.laptop.Host.account.signOut(); await reset(q.laptop, p, 'brown gate four winds'); assert.equal(q.laptop.auth.currentUser.uid, q.id); assert.equal(q.laptop.Host.account.email, q.email); assert.deepEqual(q.laptop.said, []);
  q.laptop.setDay('2027-01-05', { mood: 'good' }); await q.laptop.saved(); assert.equal(await p.laptop.Host.account.signIn(p.email, 'brown gate four winds'), 'locked'); const all = sent.slice(before).join('\n'); assert.match(all, /signInWithEmailLink/); for (const word of ['brown', 'winds']) assert.ok(!all.includes(word), 'sent: ' + word);
});

test('a link sent to an address without an account opens none', async () => {
  const d = await new Device('nobody').open(), email = `nobody-${Date.now()}@example.com`; await refused(reset(d, { email }, 'brown gate four winds'), 'no-account');
  const { userInfo = [] } = await admin(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, 'POST', {}); assert.ok(userInfo.length); assert.ok(!userInfo.some(u => u.email === email));
});

test('the wrong address or a lost connection doesn’t use up the link, and the daily limit is explained', async () => {
  const p = await newPerson('oli'), d = await new Device('oli browser').open(), a = d.Host.account; await a.forgot(p.email); const l = await landing(p.email); await refused(a.reset(l, 'someone@example.com', 'brown gate four winds'), 'other-email'); await a.readLink(l);
  d.breaks.updatePassword = 'auth/network-request-failed'; await refused(a.reset(l, p.email, 'brown gate four winds'), 'offline'); await a.reset(l, p.email, 'brown gate four winds'); assert.equal((await signIn('oli phone', p, 'brown gate four winds')).step, 'locked'); await refused(signIn('oli tablet', p), 'wrong');
  d.breaks.sendSignInLinkToEmail = 'auth/quota-exceeded'; await refused(a.forgot(p.email), 'no-mail');
});

test('a changed password works everywhere, the old one nowhere, and a new recovery code replaces the old', async () => {
  const p = await newPerson('jan'); p.laptop.setDay('2027-01-05', { mood: 'low' }); await p.laptop.saved(); await refused(p.laptop.Host.account.changePassword('not the password', 'brown gate four winds'), 'wrong');
  await p.laptop.Host.account.changePassword(p.password, 'brown gate four winds'); await refused(signIn('jan phone', p), 'wrong'); const phone = await signIn('jan phone', p, 'brown gate four winds'); assert.equal(phone.step, 'open'); await seen(phone, D, { mood: 'low' });
  const code = phone.Host.account.newCode(); await phone.Host.account.saveCode(code); await phone.Host.account.signOut(); await reset(phone, p, 'third key of march');
  assert.equal(await phone.Host.account.signIn(p.email, 'third key of march'), 'locked'); await refused(phone.Host.account.unlock(p.code), 'bad-code'); assert.equal(await phone.Host.account.unlock(code), 'open');
});

test('a planner from this device moves into an account, without touching what is already there', async () => {
  const p = await newPerson('kim'); p.laptop.setDay('2027-01-05', { mood: 'good', water: 2 }); await p.laptop.saved(); const phone = await new Device('kim phone').open(), src = (await phone.Host.assets().upload(picture(9))).id; assert.match(src, /^p\./);
  const old = { settings: { name: 'Kim' }, 'days/2027-01-05': { mood: 'low', journal: 'Old note' }, board: { items: { a: { k: 'photo', src, cap: 'Sea' }, b: { k: 'note', t: 'Hi' } } } }; phone.step = await phone.Host.account.signIn(p.email, p.password); phone.start(); await until('open', () => phone.Store.confirmed);
  assert.deepEqual(await phone.Host.bring(old, {}, true), { n: 4, lost: 0 }); await phone.saved(); await seen(p.laptop, D, { mood: 'good', water: 2, journal: 'Old note' }); await until('the photo arrives', () => (p.laptop.get('board').items || {}).a); const there = p.laptop.get('board').items.a; assert.match(there.src, /^00\./); assert.equal(there.cap, 'Sea');
  const b = JSON.parse((await p.laptop.Host.backup()).text); assert.equal(Buffer.from(b.photos[there.src].split(',')[1], 'base64').length, 3000); assert.deepEqual(await phone.Host.bring(old, {}, true), { n: 0, lost: 0 });
});

test('photos: shown on the other device, gone after deleting, 60 at most, leftovers are cleared', async () => {
  const p = await newPerson('leo'), a = p.laptop.Host.assets(), phone = await signIn('leo phone', p), up = async (i, keep) => { const { id } = await a.upload(picture(i, 40)); if (keep) p.laptop.setItem('board', 'i' + i, { k: 'photo', src: id }); return id; };
  const first = await up(0, true); await p.laptop.saved(); await until('board', () => phone.get('board').items); phone.Host.photo(first); await until('the photo is on the phone', () => phone.stores.photos.has(first)); assert.deepEqual([...phone.stores.photos.get(first)], Array(40).fill(0));
  p.laptop.setItem('board', 'i0', null); await a.delete(first); assert.equal((await photosOf(p.id)).length, 0);
  for (let i = 1; i <= 55; i++) await up(i, true); for (let i = 56; i <= 60; i++) await up(i); await p.laptop.saved(); assert.equal((await photosOf(p.id)).length, 60); // five were never put on the board
  await up(61, true); await p.laptop.saved(); assert.equal((await photosOf(p.id)).length, 56); for (let i = 62; i <= 65; i++) await up(i, true); await refused(a.upload(picture(1)), 'quota_or_state'); assert.equal((await photosOf(p.id)).length, 60);
});

test('a backup brings everything back, photos included', async () => {
  const p = await newPerson('mia'), d = p.laptop, { id } = await d.Host.assets().upload(picture(7)); d.setItem('board', 'a', { k: 'photo', src: id, cap: 'Tree' }); d.setDay('2027-01-05', { journal: 'चाय ☔' }); await d.saved(); const b = JSON.parse((await d.Host.backup()).text);
  await d.Store.wipe(); assert.equal((await photosOf(p.id)).length, 0); assert.deepEqual(await d.Host.bring(b.docs, b.photos), { n: 2, lost: 0 }); await d.saved(); assert.deepEqual(d.get(D), { journal: 'चाय ☔' }); const src = d.get('board').items.a.src; assert.equal((await photosOf(p.id)).length, 1);
  const phone = await signIn('mia phone', p); phone.Host.photo(src); await until('photo', () => phone.stores.photos.has(src)); assert.equal(phone.stores.photos.get(src)[0], 7); const local = await new Device('mia tablet').open(); local.Store.startLocal(); await local.Host.bring(b.docs, b.photos); assert.match(local.get('board').items.a.src, /^p\./);
});

test('an entry that is too big is refused with a clear status, and nothing else is held up', async () => {
  const p = await newPerson('ned'); p.laptop.setDay('2027-01-05', { journal: 'x'.repeat(50000) }); await until('full', () => p.laptop.Store.status === 'full'); p.laptop.setDay('2027-01-05', { journal: 'short' }); p.laptop.setDay('2027-01-06', { mood: 'good' }); await p.laptop.saved(); const phone = await signIn('ned phone', p); await seen(phone, D, { journal: 'short' });
});

test('signed out from elsewhere, the entries stay until the person signs in again', async () => {
  const p = await newPerson('ola'); p.laptop.setDay('2027-01-05', { mood: 'low' }); await p.laptop.saved(); await nap(150); await p.laptop.auth.signOut(); await until('asked to sign in', () => p.laptop.said.includes('out')); assert.deepEqual(p.laptop.get(D), { mood: 'low' }); p.laptop.setDay('2027-01-05', { water: 1 }); await nap(600);
  await p.laptop.close(); await p.laptop.open(); assert.ok(p.laptop.said.includes('out')); assert.equal(await p.laptop.Host.account.signIn(p.email, p.password), 'open'); await p.laptop.close(); await p.laptop.open(); await p.laptop.saved(); const phone = await signIn('ola phone', p); await seen(phone, D, { mood: 'low', water: 1 });
});

test('deleting the account leaves nothing behind', async () => {
  const p = await newPerson('pam'), d = p.laptop; d.setDay('2027-01-05', { mood: 'low' }); await d.Host.assets().upload(picture(1)); await d.saved(); await refused(d.Host.account.remove('not the password'), 'wrong'); assert.equal((await docsOf(p.id)).length, 1);
  await d.Host.account.remove(p.password); assert.equal((await docsOf(p.id)).length + (await photosOf(p.id)).length, 0); assert.ok((await admin(`${DB}/users/${p.id}`)).error); assert.equal(d.stores.me.size + d.stores.entries.size + d.stores.photos.size, 0); await refused(signIn('pam phone', p), 'wrong');
});

test('an account needs a confirmed email and a saved code before it opens', async () => {
  const email = `quinn-${Date.now()}@example.com`, d = await new Device('quinn').open(); assert.equal(await d.Host.account.signUp(email, 'green lamp seven rivers'), 'confirm'); assert.equal(await d.Host.account.confirmed(), null); await refused(d.Host.account.signUp(email, 'green lamp seven rivers'), 'taken');
  await d.close(); await d.open(); assert.equal((await d.Host.who()).step, 'confirm'); await d.Host.account.confirmLink(await link(email, 'VERIFY_EMAIL')); assert.equal(await d.Host.account.confirmed(), 'code'); const phone = await new Device('quinn phone').open(); assert.equal(await phone.Host.account.signIn(email, 'green lamp seven rivers'), 'code');
});
});
