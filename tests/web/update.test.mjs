/* What only happens on a published site: files come from the device first, and a new version takes over by itself.
   A copy of web/ is served from a temporary folder, with the headers in firebase.json. Needs Chrome and the local test database. */
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { CHROME, launch } from './chrome.mjs';
import { link } from './device.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), HEADERS = JSON.parse(readFileSync(root + 'firebase.json', 'utf8')).hosting.headers[0].headers, PASSWORD = 'green lamp seven rivers';
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json', json: 'application/json', txt: 'text/plain' }, nap = ms => new Promise(r => setTimeout(r, ms));

/* a published copy of the site; every edition differs in one line */
async function site() {
  const dir = mkdtempSync(tmpdir() + '/planner-site-'), s = { asked: [], broken: '' }; cpSync(root + 'web', dir, { recursive: true });
  s.publish = n => { const code = f => readFileSync(`${root}web/${f}`, 'utf8'); writeFileSync(dir + '/store.js', `${code('store.js')}\nwindow.EDITION = ${n};`); writeFileSync(dir + '/sw.js', code('sw.js').replace("location.protocol === 'http:'", 'false').replace(/const VERSION = '.*'/, `const VERSION = 'edition${n}'`)); }; s.publish(1); s.contact = t => writeFileSync(dir + '/contact.txt', t); s.contact('planner@example.com\n');
  const server = createServer((q, a) => {
    const path = new URL(q.url, 'http://x').pathname.slice(1) || 'index.html'; s.asked.push(path); if (path === s.broken) { a.writeHead(503); return a.end(); }
    let body; try { body = path === '__/firebase/init.json' ? '{"projectId":"demo-planner","apiKey":"fake-api-key"}' : readFileSync(`${dir}/${path}`); } catch { a.writeHead(404); return a.end(); }
    const tag = `"${createHash('sha256').update(body).digest('hex')}"`; for (const { key, value } of HEADERS) a.setHeader(key, value); a.setHeader('ETag', tag); a.setHeader('Content-Type', TYPES[path.split('.').pop()]); a.writeHead(q.headers['if-none-match'] === tag ? 304 : 200); a.end(a.statusCode === 304 ? undefined : body);
  }); await new Promise(r => server.listen(0, '127.0.0.1', r)); s.url = `http://localhost:${server.address().port}/`; s.close = () => { server.closeAllConnections(); server.close(); rmSync(dir, { recursive: true, force: true }); }; return s;
}
const edition = d => d.run(() => window.EDITION), kept = (d, n) => d.until(`edition ${n} is on this device`, async n => navigator.serviceWorker.controller && (await caches.keys()).join() === 'planner-edition' + n, n), check = d => d.run(async () => { await (await navigator.serviceWorker.ready).update().catch(() => { }); });
const hide = d => d.run(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); // the person switches to something else
let c; const sites = []; before(async () => { if (CHROME) c = await launch(); }); after(async () => { for (const s of sites) s.close(); if (c) await c.close(); setTimeout(() => process.exit(), 200).unref(); });
const open = async () => { const s = await site(); sites.push(s); return [s, await c.device(1280, 860, s.url)]; };
async function visitor(d) { await d.go(); await d.tap('Use it on this device only'); await d.type('What’s your name?', 'Tester'); await d.tap('Start my 2027'); await d.sees('Tester'); }

describe('a published site', { concurrency: 2, skip: !CHROME && 'Chrome isn’t installed' }, () => {
  test('opens from the device, and only asks whether there is a new version', async () => {
    const [s, d] = await open(); await visitor(d); await kept(d, 1); s.asked.length = 0; await d.reload(); await d.sees('Tester'); for (let i = 0; i < 60 && !s.asked.includes('sw.js'); i++) await nap(100); await nap(300); assert.deepEqual([...new Set(s.asked)].filter(f => f !== 'icons/favicon-48.png'), ['sw.js']); assert.deepEqual(d.errors, []); // the tab's little icon is fetched by the browser itself
  });

  test('a new version waits while something is half typed, and takes over once the planner is in the background', async () => {
    const [s, d] = await open(); await visitor(d); await kept(d, 1); await d.type('Add something to do', 'Zebra task'); await d.tap('Add'); await d.sees('Zebra task'); await d.type('Add something to do', 'half typ');
    s.publish(2); await check(d); await kept(d, 2); await hide(d); await nap(400); assert.equal(await edition(d), 1); assert.equal(await d.run(() => document.querySelector('main form input').value), 'half typ');
    await d.tap('Add'); await d.sees('half typ'); await nap(400); await hide(d); await d.until('edition 2', () => window.EDITION === 2); await d.sees('Zebra task'); await d.sees('half typ');
  });

  test('a new version that doesn’t arrive whole is not used', async () => {
    const [s, d] = await open(); await visitor(d); await kept(d, 1); s.publish(2); s.broken = 'ui.js'; await check(d); await nap(500); await d.reload(); await d.sees('Tester'); assert.equal(await edition(d), 1);
    s.broken = ''; await check(d); await d.until('edition 2 is on this device', async () => (await caches.keys()).join() === 'planner-edition2'); await d.reload(); await d.sees('Tester'); assert.equal(await edition(d), 2);
  });

  test('right after a new version, an account still opens without internet, and sends what was written', async () => {
    const [s, d] = await open(), email = `uma-${Date.now()}@example.com`; await d.go(); await d.tap('Create a free account'); await d.type('Email', email); await d.type('Password', PASSWORD); await d.tap('[name=ok]'); await d.tap('Create account'); await d.sees('Confirm your email');
    await d.go('?mode=verifyEmail&oobCode=' + await link(email, 'VERIFY_EMAIL')); await d.sees('Save your recovery code'); await d.tap('[name=ok]'); await d.tap('Open my planner'); await d.type('What’s your name?', 'Uma'); await d.tap('Start my 2027'); await d.sees('Uma'); await kept(d, 1); await d.reload(); await d.sees('Uma'); await d.until('everything is saved', () => Store.status === 'saved' && !Host.account.unsent());
    s.publish(2); await check(d); await kept(d, 2); await d.offline(true); await d.reload(); await d.sees('Uma'); assert.equal(await edition(d), 2); await d.type('Add something to do', 'Written on the train'); await d.tap('Add'); await d.sees('Written on the train'); await nap(300); assert.ok(await d.run(() => Host.account.unsent()));
    await d.offline(false); await d.until('it is sent', () => Store.status === 'saved' && !Host.account.unsent());
  });

  test('the privacy page fits every screen, and shows who answers questions on this copy', async () => {
    const [s, d] = await open(), ask = d => d.run(() => { const a = document.querySelector('#contact a'); return a && [a.textContent, a.href]; }); await d.go(); await d.sees('A planner for your 2027'); await kept(d, 1);
    for (const w of [1280, 375]) { await d.size(w); await d.go('privacy.html'); await d.sees('planner@example.com'); assert.deepEqual(await ask(d), ['planner@example.com', 'mailto:planner@example.com']); assert.equal(await d.run(() => document.documentElement.scrollWidth - innerWidth), 0); await d.shot('privacy', true); }
    s.contact('https://example.com/questions'); await d.reload(); await d.sees('example.com/questions'); assert.equal((await ask(d))[1], 'https://example.com/questions'); assert.deepEqual(d.errors, []); // a new contact shows at once, although the other files come from the device
    await d.offline(true); await d.reload(); await d.sees('the person who gave you this address'); await d.offline(false); await d.tap('‹ Back to the planner'); await d.sees('A planner for your 2027');
    await visitor(d); await d.run(() => { location.hash = 'preferences'; }); await d.tap('What is stored and who can see it'); await d.sees('What the lock can’t do'); await d.tap('‹ Back to the planner'); await d.until('Settings again', () => U.route === 'preferences');
  });

  test('signing in works once the connection is back, even if it failed before', async () => {
    const [s, d] = await open(); await d.go(); await d.tap('Sign in'); await d.type('Email', 'nobody@example.com'); await d.type('Password', PASSWORD); s.broken = 'vendor/firebase-auth.js'; await d.tap('Sign in'); await d.sees('connection'); s.broken = ''; await d.tap('Sign in'); await d.sees('don’t fit together');
  });
});
