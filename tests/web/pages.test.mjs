/* The planner as a person uses it, in a real browser at laptop and phone size. Needs Chrome; without it these tests are skipped.
   SHOTS=some/folder npm test also saves a picture of every page. */
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { CHROME, launch } from './chrome.mjs';
import { link, landing } from './device.mjs';

const picture = fileURLToPath(new URL('../../web/icons/icon-512.png', import.meta.url)), PASSWORD = 'green lamp seven rivers', PAGES = ['today', 'calendar', 'goals', 'health', 'calories', 'bookshelf', 'job-hunt', 'finances', 'vision-board', 'year', 'monthly-reset', 'preferences'];
const nap = ms => new Promise(r => setTimeout(r, ms)), saved = d => d.until('everything is saved', () => Store.status !== 'saving' && !Host.account.unsent()), wide = d => d.run(() => document.documentElement.scrollWidth - innerWidth);
const page = async (d, name) => { await d.run(n => { location.hash = n; }, name); await d.until('the page ' + name, n => U.route === n && document.querySelectorAll('#page .card').length > 0, name); };
let c; before(async () => { if (CHROME) c = await launch(); }); after(async () => { if (c) await c.close(); setTimeout(() => process.exit(), 200).unref(); });

/* a planner on this device only, set up like a first-time visitor would */
async function visitor(width) {
  const d = await c.device(width); await d.go(); if (width < 640) { await d.sees('Put the planner on your iPhone'); await d.shot('start-install'); await d.tap('Continue in the browser instead'); } await d.sees('A planner for your 2027'); await d.shot('start');
  await d.tap('Use it on this device only'); await d.sees('Set up your planner'); await d.shot('welcome'); await d.type('What’s your name?', 'Tester'); await d.type('One word for how you want 2027 to feel', 'steady');
  for (const [k, v] of Object.entries({ 'Goal 1': 'Read 12 books', 'Goal 2': 'Get a better job', 'Habit 1': 'Drink 3L water', 'Habit 2': 'Read 10 pages', 'Habit 3': 'Sleep by 11' })) await d.type(k, v);
  await d.tap('Start my 2027'); await d.sees('Tester'); return d;
}
/* from the start page to an open account */
async function signUp(d, email) {
  await d.type('Email', email); await d.type('Password', PASSWORD); await d.tap('[name=ok]'); await d.shot('signup'); await d.tap('Create account'); await d.sees('Confirm your email'); await d.shot('confirm');
  const other = await c.device(375); await other.go('/?mode=verifyEmail&oobCode=' + await link(email, 'VERIFY_EMAIL')); await other.sees('Email confirmed'); await other.shot('confirmed'); await other.close();
  await d.run(() => { const b = document.querySelector('[data-a=dSent]'); if (b) b.click(); }); await d.sees('Save your recovery code'); // the page may have noticed by itself
  await d.shot('code'); const code = await d.run(() => document.querySelector('.rcode').textContent); await d.tap('[name=ok]'); await d.tap('Open my planner'); return code;
}
async function signIn(d, email, password = PASSWORD) { await d.go(); if (d.width < 640) await d.tap('Continue in the browser instead'); await d.tap('Sign in'); await d.sees('Forgot your password?'); await d.type('Email', email); await d.type('Password', password); await d.shot('signin'); await d.tap('Sign in'); }

describe('in a browser', { concurrency: 3, skip: !CHROME && 'Chrome isn’t installed' }, () => {
  for (const width of [1280, 375]) test(`every page works on this device only, ${width} px wide`, async () => {
    const d = await visitor(width), has = d.sees;
    await d.type('Add something to do', 'Zebra task'); await d.tap('Add'); await has('Zebra task'); for (const i of [1, 2, 3]) await d.tap(`.habit:nth-child(${i}) .hit`); await has('All 3 habits done');
    await d.type('main textarea', 'A line in the journal'); await d.tap('.moods button'); await d.shot('today', true);
    await page(d, 'goals'); await d.tap('More progress on Read'); await d.until('the goal moves', () => goals().some(g => goalPct(g) > 0));
    await page(d, 'health'); await d.tap('Add a glass'); await d.until('a glass of water', () => day(today()).water === 1 && /^1 of \d+ glasses$/.test(document.querySelector('.cnt').textContent));
    await page(d, 'calories'); await d.type('#food-in', '2 idli and a banana'); await d.tap('[data-a=foodAll]'); await d.until('two foods', () => Object.keys(day(today()).food || {}).length === 2); assert.equal(await d.run(() => !!document.querySelector('#food-photo')), false);
    await page(d, 'finances'); await d.tap('Add spending'); await d.type('#sheet [name=amt]', '250'); await d.type('What for', 'Zebra spend'); await d.tap('Save'); await has('Zebra spend');
    await page(d, 'vision-board'); await d.files('#photo', [picture]); await d.until('the photo shows', () => { const i = document.querySelector('.bi img'); return i && i.src.startsWith('blob:') && i.naturalWidth > 100; });
    const bad = []; for (const p of PAGES) { await page(d, p); await nap(80); const over = await wide(d); if (over > 0) bad.push(`${p} is ${over} px too wide`); await d.shot(p, true); } assert.deepEqual(bad, []);
    await page(d, 'today'); await saved(d); await d.reload(); await has('Zebra task'); assert.equal(await d.run(() => document.querySelector('main textarea').value), 'A line in the journal'); await d.until('both fonts', () => ['Fraunces', 'Manrope'].every(n => [...document.fonts].some(f => f.family === n && f.status === 'loaded')));
    await d.until('kept for offline use', () => navigator.serviceWorker.controller); await d.offline(true); await d.reload(); await has('Zebra task'); await page(d, 'vision-board'); await d.until('the photo is still here', () => document.querySelector('.bi img').naturalWidth > 100); await d.offline(false); assert.deepEqual(d.errors, []); await d.close();
  });

  test('the last to-do of the day brings confetti, a new tick bounces, and cards fade in when the page changes', async () => {
    const d = await visitor(1280), box = n => `.todo li:nth-child(${n}) .ck`, party = () => d.run(() => document.querySelector('#party').innerText), seen = () => d.run(() => [window.bounces, window.fades]);
    await d.until('the welcome message is gone', () => !document.querySelector('#party.on')); await d.run(() => {
      window.bounces = 0; window.fades = 0; const f = Element.prototype.animate; Element.prototype.animate = function (...a) { window.bounces++; return f.apply(this, a); }; document.addEventListener('animationstart', e => { if (e.animationName === 'fade' && e.target.matches('.card')) window.fades++; });
      setItem('todos-' + today().slice(0, 7), today().slice(0, 7) + '-later', { t: 'Due next week', due: addDays(today(), 7), done: false, at: Date.now() + 1e6 }); // not for today
    });
    for (const t of ['Zebra task', 'Yak task']) { await d.type('Add something to do', t); await d.tap('Add'); await d.sees(t); } await d.tap(box(1)); assert.equal(await party(), ''); assert.deepEqual(await seen(), [1, 0]); await d.until('it joins the finished ones', () => document.querySelector('.todo li:last-child').matches('.done'));
    await d.tap(box(1)); await d.sees('All to-dos done'); assert.ok(await d.run(() => document.querySelectorAll('#party i').length) > 50); await d.shot('confetti'); await d.until('the confetti is gone', () => !document.querySelector('#party.on')); assert.deepEqual(await seen(), [2, 0]);
    await d.tap('.todo li.done .ck'); await nap(600); assert.equal(await party(), ''); assert.deepEqual(await seen(), [2, 0]); await page(d, 'goals'); await d.until('the cards fade in', () => window.fades > 0); await d.until('and stop', () => !document.querySelector('#page.in')); const [, fades] = await seen(); await d.tap('More progress on Read'); await nap(200); assert.equal((await seen())[1], fades);
    await page(d, 'today'); await d.calm(); await d.tap(box(1)); await d.sees('All to-dos done'); assert.equal(await d.run(() => document.querySelectorAll('#party i').length), 0); await saved(d); await d.reload(); await d.sees('Yak task'); assert.equal(await party(), ''); assert.equal(await d.run(() => list('todos-' + today().slice(0, 7)).filter(t => t.done).length), 2); assert.deepEqual(d.errors, []); await d.close();
  });

  test('the scene shows behind every page, and no number is dotted', async () => {
    const d = await visitor(1280), bare = []; for (const p of PAGES) { await page(d, p); if (!await d.run(() => { const e = document.querySelector('#scene'), c = getComputedStyle(e); return c.visibility === 'visible' && +c.opacity === 1 && e.offsetHeight > 200 && !!document.querySelector('#art').innerHTML; })) bare.push(p); } assert.deepEqual(bare, []);
    const read = await d.run(() => ['₹1,204', '39%', '7.5'].map(v => { const e = document.createElement('p'); e.innerHTML = big(v); return e.textContent; })); assert.deepEqual(read, ['₹1,204', '39%', '7.5']);
    const dotted = []; for (const p of PAGES) { await page(d, p); if (await d.run(() => [...document.querySelectorAll('.big')].some(e => !getComputedStyle(e).fontFamily.startsWith('Fraunces')) || [...document.fonts].some(f => f.family === 'Doto'))) dotted.push(p); } assert.deepEqual(dotted, []); assert.deepEqual(d.errors, []); await d.close();
  });

  test('Today shows how many habits are done, and the scene and time of day change in Settings', async () => {
    const d = await visitor(1280), chip = () => d.run(() => document.querySelector('.chips .chip').textContent.trim()), all = await d.run(() => habits().length);
    assert.equal(await chip(), `0 of ${all} done`); await d.tap('.habit:nth-child(1) .hit'); await d.until('one is done', n => document.querySelector('.chips .chip').textContent.trim() === `1 of ${n} done`, all);
    await page(d, 'preferences'); await d.tap('Night'); await d.tap('Desert'); await d.until('the look changed', () => look().tod === 'night' && look().scene === 'desert'); assert.deepEqual(d.errors, []); await d.close();
  });

  test('a photo loses the place it was taken at before it is saved', async () => {
    const d = await c.device(1280); await d.go(); assert.deepEqual(await d.run(async () => {
      const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d').fillRect(0, 0, 60, 40); const jpg = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg'))).arrayBuffer());
      const place = new TextEncoder().encode('Exif\0\0GPS 51.4779 N 0.0015 W'), file = new File([jpg.slice(0, 2), new Uint8Array([255, 225, 0, place.length + 2]), place, jpg.slice(2)], 'a.jpg', { type: 'image/jpeg' });
      const told = async b => (await b.text()).includes('51.4779'), kept = await Host.shrink(file), size = await createImageBitmap(kept); return [await told(file), await told(kept), size.width, size.height];
    }), [true, false, 60, 40]); await d.close();
  });

  test('links between pages: water ticks its habit, a finished book moves the goal, a job step is in the calendar', async () => {
    const d = await visitor(1280); await d.tap('.card:has(.habits) .ch button'); await d.tap('.habit:nth-child(1) [data-a=habitEdit]'); await d.run(() => { document.querySelector('[name=link]').value = 'water'; }); await d.tap('Save'); await page(d, 'health'); for (let i = 0; i < 12; i++) await d.tap('Add a glass'); await d.until('the habit is ticked', () => { const h = habits().find(h => h.n === 'Drink 3L water'); return doneOn(h, today()); });
    await page(d, 'goals'); await d.tap('Add a goal'); await d.type('Goal', 'Finish 4 stories'); await d.type('Target', '4'); await d.run(() => { document.querySelector('[name=link]').value = 'books'; }); await d.tap('Save'); await d.sees('Finish 4 stories');
    const pct = () => d.run(() => goalPct(goals().find(g => g.link === 'books'))), before = await pct(); await page(d, 'bookshelf'); await d.tap('Add a book'); await d.type('Title', 'Dune'); await d.tap('Save'); await d.sees('Dune'); await d.run(() => ACT.bookDone({ id: list('books')[0].id })); await nap(100); assert.ok(await pct() > before, `${before} to ${await pct()}`);
    await page(d, 'job-hunt'); await d.tap('Add a job'); await d.type('Role', 'Designer'); await d.type('Company', 'Acme'); await d.type('Next step', 'Interview'); await d.run(() => { document.querySelector('[name=nextDate]').value = today(); }); await d.tap('Save'); await d.sees('Designer'); await page(d, 'today'); await d.sees('Interview with Acme'); await d.close();
  });

  test('a stranger’s path: try it, create an account, find everything on the phone, use it offline', async () => {
    // an email name so short that a good password contains it by chance: l-am-p
    const email = `am@${Date.now()}.example.com`, d = await visitor(1280); await d.type('Add something to do', 'Zebra task'); await d.tap('Add'); await d.sees('Zebra task'); await page(d, 'vision-board'); await d.files('#photo', [picture]); await d.until('the photo', () => list('board').length === 1); await saved(d);
    await page(d, 'preferences'); await d.tap('Create an account'); await signUp(d, email); await d.sees('Settings'); await page(d, 'today'); await d.sees('Zebra task'); await d.until('the copy on this device is gone', () => !localStorage.getItem('p27c-local') && Store.status === 'saved');
    const p = await c.device(375); await signIn(p, email); await p.sees('Zebra task'); await page(p, 'vision-board'); await p.until('the photo came along', () => document.querySelector('.bi img').naturalWidth > 100); await page(p, 'today');
    const times = []; for (const on of ['true', 'false', 'true']) { const t = Date.now(); await p.tap('.habit .hit'); await d.until('the tick arrives', on => document.querySelector('.habit .hit').getAttribute('aria-checked') === on, on); times.push(Date.now() - t); } assert.ok(Math.min(...times) < 2000, 'took ' + times); // the quickest of three, because other tests keep the computer busy
    await saved(p); await p.until('kept for offline use', () => navigator.serviceWorker.controller); await p.reload(); await p.sees('Zebra task'); await p.offline(true); await p.reload(); await p.sees('Zebra task'); await p.type('Add something to do', 'Written on the train'); await p.tap('Add'); await p.sees('Written on the train'); await nap(600); assert.notEqual(await p.run(() => Store.status), 'saved'); await p.shot('offline');
    await p.offline(false); await d.sees('Written on the train'); await saved(p); await page(p, 'preferences'); await p.shot('settings-account', true); await p.close(); await d.close();
  });

  test('two open tabs: nothing written in one is lost through the other', async () => {
    const old = await visitor(1280), tab = await old.tab(), write = async (d, words) => { await d.type('Add something to do', words); await d.tap('Add'); }, all = async (d, ...words) => { for (const w of words) await d.sees(w); };
    await tab.go(); await tab.sees('Tester'); await write(tab, 'From the new tab'); await old.sees('From the new tab'); await write(old, 'From the old tab'); await tab.sees('From the old tab'); await write(old, 'Written while closing'); await old.reload(); await all(old, 'From the new tab', 'From the old tab', 'Written while closing'); await tab.sees('Written while closing');
    const email = `ivy-${Date.now()}@example.com`; await page(old, 'preferences'); await old.tap('Create an account'); await signUp(old, email); await old.sees('Settings'); await old.until('the copy on this device is gone', () => !localStorage.getItem('p27c-local') && Store.status === 'saved'); await tab.until('the other tab is in the account too', () => Store.mode === 'cloud'); await tab.sees('Written while closing');
    await page(old, 'today'); await old.offline(true); await tab.offline(true); await write(old, 'Offline, old tab'); await write(tab, 'Offline, new tab'); await nap(700); await old.go('about:blank'); await tab.go('about:blank'); await old.offline(false); await tab.offline(false); // both are closed before anything could be sent
    const later = await old.tab(), phone = await c.device(375); await later.go(); await all(later, 'Offline, old tab', 'Offline, new tab'); await saved(later); await signIn(phone, email); await all(phone, 'Offline, old tab', 'Offline, new tab', 'Written while closing');
    await tab.go(); await tab.sees('Tester'); await page(later, 'preferences'); await later.tap('Sign out'); await later.tap('#sheet .btn:not([type=button])'); await later.sees('A planner for your 2027'); await tab.sees('A planner for your 2027'); await phone.close(); await old.close(); // and with it its other tabs
  });

  test('account settings: new password, new code, backup and restore, sign out, delete', async () => {
    const email = `sam-${Date.now()}@example.com`, d = await c.device(1280); await d.go(); await d.tap('Create a free account'); const old = await signUp(d, email); await d.sees('Set up your planner'); await d.type('What’s your name?', 'Sam'); await d.type('Habit 1', 'Walk'); await d.tap('Start my 2027'); await d.sees('Sam');
    await page(d, 'preferences'); await d.tap('Change password'); await d.type('Password now', 'not my password'); await d.type('New password', 'brown gate four winds'); await d.tap('Save'); await d.sees('The current password isn’t right.'); await d.tap('Change password'); await d.type('Password now', PASSWORD); await d.type('New password', 'brown gate four winds'); await d.tap('Save'); await d.sees('Password changed.');
    await d.tap('New recovery code'); const code = await d.run(() => document.querySelector('.rcode').textContent); assert.notEqual(code, old); await d.shot('new-code'); await d.tap('#sheet .tick'); await d.tap('Use this code'); await d.sees('New recovery code saved.');
    await d.run(() => { Host.saveFile = async (name, text) => { window.file = { name, text }; return true; }; }); await d.tap('Download a backup'); await d.shot('backup'); await d.until('the file is ready', () => !document.querySelector('#bk-save').disabled); await d.tap('Save the file'); const file = await d.run(() => window.file); assert.match(file.name, /^planner-backup-\d{4}-\d\d-\d\d\.json$/); assert.equal(JSON.parse(file.text).docs.settings.name, 'Sam');
    await d.tap('Erase everything'); await d.tap('#sheet .tick'); await d.tap('#sheet .btn:not([type=button])'); await d.sees('Set up your planner'); await d.run(async text => { const dt = new DataTransfer(); dt.items.add(new File([text], 'b.json', { type: 'application/json' })); await CHG.restore({ files: dt.files, value: '' }); }, file.text); await nap(300); await d.shot('restored'); await d.until('Sam is back', () => S().name === 'Sam' && habits().length === 1); await saved(d);
    await d.reload(); await d.sees('Sam'); await page(d, 'preferences'); await d.tap('Sign out'); await d.shot('signout'); await d.tap('#sheet .btn:not([type=button])'); await d.sees('A planner for your 2027'); assert.equal(await d.run(async () => (await indexedDB.databases()).length && await new Promise(r => { const q = indexedDB.open('planner'); q.onsuccess = () => { const s = q.result.transaction('entries').objectStore('entries').count(); s.onsuccess = () => { q.result.close(); r(s.result); }; }; })), 0);
    await signIn(d, email, 'brown gate four winds'); await d.sees('Sam'); await page(d, 'preferences'); await d.tap('Delete account'); await d.type('Password', 'brown gate four winds'); await d.tap('#sheet .tick'); await d.shot('delete'); await d.tap('#sheet .btn:not([type=button])'); await d.sees('A planner for your 2027'); await signIn(d, email, 'brown gate four winds'); await d.sees('don’t fit together'); assert.deepEqual(await d.cookies(), []); await d.close();
  });

  test('start page: a detail opens on a tap, fits the window, and closes with Escape or a tap elsewhere', async () => {
    for (const [w, h] of [[1280, 860], [375, 812], [320, 568]]) {
      const d = await c.device(w, h), open = () => d.run(() => [...document.querySelectorAll('.tip>span')].filter(t => t.getClientRects().length).map(t => { const r = t.getBoundingClientRect(); return [t.innerText, r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight]; }));
      const opens = async (name, words) => { await d.tap(name); const [[text, fits], ...more] = await open(); assert.ok(text.includes(words) && fits && !more.length, `${w}: ${name}: ${text}, fits: ${fits}`); };
      await d.go(); if (w < 640) { await d.sees('Add to Home Screen'); await d.tap('Can’t find it?'); await d.sees('tap View More first'); await d.shot('start-install-help'); await d.tap('Continue in the browser instead'); } await opens('What’s the difference?', 'nothing leaves this device'); await d.shot('start-detail');
      await d.run(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); assert.deepEqual(await open(), []); await opens('What’s the difference?', 'With an account'); await d.tap('#door h1'); assert.deepEqual(await open(), []); assert.ok(await wide(d) <= 0); await d.close();
    }
  });

  test('the forgotten-password pages lead back in with the recovery code', async () => {
    const email = `tess-${Date.now()}@example.com`, d = await c.device(375); await d.go(); await d.tap('Continue in the browser instead'); await d.tap('Create a free account'); const code = await signUp(d, email); await d.sees('Set up your planner'); await d.type('What’s your name?', 'Tess'); await d.tap('Start my 2027'); await saved(d); await page(d, 'preferences'); await d.tap('Sign out'); await d.tap('#sheet .btn:not([type=button])');
    await d.tap('Continue in the browser instead'); await d.tap('Sign in'); await d.tap('Forgot your password?'); await d.type('Email', email); await d.shot('forgot'); await d.tap('Send the link'); await d.sees('Look in your inbox'); await d.shot('sent'); const l = await landing(email); await d.go(l); await d.sees('Choose a new password'); assert.ok(!(await d.run(() => location.href)).includes('oobCode')); await d.type('Email', 'someone@example.com'); await d.type('New password', 'third key of march'); await d.tap('Save the new password'); await d.sees('sent to a different email address'); await d.type('Email', email); await d.type('New password', 'password12345'); await d.tap('Save the new password'); await d.sees('easy to guess'); await d.type('New password', 'third key of march'); await d.shot('reset'); await d.tap('Save the new password'); await d.sees('Password changed'); await d.shot('changed'); await d.go(l); await d.sees('This link doesn’t work'); await d.shot('badlink'); await d.tap('Go to sign in'); await d.type('Email', email);
    await d.type('Password', 'third key of march'); await d.tap('Sign in'); await d.sees('Enter your recovery code'); await d.type('Recovery code', 'AAAAA-AAAAA-AAAAA-AAAAA-AAAAA'); await d.tap('Open my planner'); await d.sees('doesn’t open your planner'); await d.shot('locked'); await d.tap('I don’t have the code'); await d.sees('Start again with an empty planner?'); await d.shot('over'); await d.tap('Back'); await d.type('Recovery code', code); await d.tap('Open my planner'); await d.sees('Tess'); await d.close();
  });
});
