/* The lock on its own: node --test tests/web/lock.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDecipheriv, pbkdf2Sync, hkdfSync } from 'node:crypto';

const Lock = new Function(readFileSync(new URL('../../web/lock.js', import.meta.url), 'utf8') + ';return Lock')();
const hex = b => Buffer.from(b).toString('hex'), fails = p => assert.rejects(p);
const mia = await Lock.fromPassword('green lamp seven rivers', 'Mia@Example.com');

test('a password becomes a sign-in code and a separate key', async () => {
  assert.match(mia.signIn, /^[0-9a-f]{64}$/);
  assert.equal(mia.key.extractable, false);
  const same = await Lock.fromPassword('green lamp seven rivers', ' mia@example.com '); assert.equal(same.signIn, mia.signIn);
  for (const [p, m] of [['green lamp seven river', 'mia@example.com'], ['green lamp seven rivers', 'mio@example.com']]) assert.notEqual((await Lock.fromPassword(p, m)).signIn, mia.signIn);
});

test('the server can’t open anything with the sign-in code it gets', async () => {
  const raw = Lock.newKey(), box = await Lock.wrap(mia.key, raw, 'u1');
  await fails(Lock.unwrap(await Lock.use(Buffer.from(mia.signIn, 'hex')), box, 'u1'));
});

test('the format matches a second, separate implementation', async () => {
  const secret = pbkdf2Sync('green lamp seven rivers', 'planner lock 1 mia@example.com', 600000, 32, 'sha256');
  assert.equal(hex(hkdfSync('sha256', secret, '', 'sign in', 32)), mia.signIn);
  const raw = Lock.newKey(), box = Buffer.from(await Lock.wrap(mia.key, raw, 'u1'));
  const d = createDecipheriv('aes-256-gcm', Buffer.from(hkdfSync('sha256', secret, '', 'lock', 32)), box.subarray(1, 13)); d.setAAD(Buffer.from('u1/key')); d.setAuthTag(box.subarray(-16));
  assert.equal(hex(Buffer.concat([d.update(box.subarray(13, -16)), d.final()])), hex(raw));
});

test('password and recovery code each open the data key, nothing else does', async () => {
  const raw = Lock.newKey(), code = Lock.newCode(), p = await Lock.wrap(mia.key, raw, 'u1'), r = await Lock.wrap(await Lock.fromCode(code), raw, 'u1');
  assert.equal(hex(await Lock.unwrap(mia.key, p, 'u1')), hex(raw));
  assert.equal(hex(await Lock.unwrap(await Lock.fromCode(code), r, 'u1')), hex(raw));
  await fails(Lock.unwrap((await Lock.fromPassword('green lamp seven', 'mia@example.com')).key, p, 'u1'));
  await fails(Lock.unwrap(await Lock.fromCode(Lock.newCode()), r, 'u1'));
  await fails(Lock.unwrap(mia.key, p, 'u2'));
});

test('recovery codes forgive how they are typed', () => {
  const code = Lock.newCode(); assert.match(code, /^([0-9A-HJKMNP-TV-Z]{5}-){4}[0-9A-HJKMNP-TV-Z]{5}$/);
  assert.equal(Lock.readCode(code.toLowerCase().replace(/-/g, ' ')), code.replace(/-/g, ''));
  assert.equal(Lock.readCode('o1il0-00000-00000-00000-00000'), '0111000000000000000000000');
  for (const bad of ['', 'abc', code + 'A', code.slice(0, -1) + 'U']) assert.equal(Lock.readCode(bad), null);
  assert.equal(new Set(Array.from({ length: 500 }, () => Lock.newCode())).size, 500);
});

test('entries open again, look different every time, and can’t be moved or changed', async () => {
  const key = await Lock.use(Lock.newKey()), entry = { n: 3, v: { journal: 'चाय and rain ☔', habits: { a: true } } };
  const a = await Lock.seal(key, 'u1/days_2027-01-05', entry), b = await Lock.seal(key, 'u1/days_2027-01-05', entry);
  assert.deepEqual(await Lock.unseal(key, 'u1/days_2027-01-05', a), entry);
  assert.notEqual(hex(a), hex(b)); assert.ok(!Buffer.from(a).includes('rain'));
  await fails(Lock.unseal(key, 'u1/days_2027-01-06', a)); await fails(Lock.unseal(key, 'u2/days_2027-01-05', a));
  const c = a.slice(); c[30] ^= 1; await fails(Lock.unseal(key, 'u1/days_2027-01-05', c));
  await fails(Lock.unseal(await Lock.use(Lock.newKey()), 'u1/days_2027-01-05', a));
  const later = a.slice(); later[0] = 2; await assert.rejects(Lock.unseal(key, 'u1/days_2027-01-05', later), { code: 'newer' });
});
