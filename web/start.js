/* The way in: start page, accounts, the recovery code, the account card in Settings, and entries that move along.
   Loaded last. It decides how the planner opens and then calls start() in app.js.
   Everything here keeps to itself, except the account card that Settings shows. */
const accountCard = (() => {
const LOCAL = 'p27c-local', MOVE = 'planner-move';
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const FADES = /^Apple/.test(navigator.vendor || '') && !installed; // Safari deletes what a site has saved after 7 days without a visit; apps on the Home Screen are exempt (webkit.org/tracking-prevention)
const door = { at: '', email: '', link: '', code: '', note: '', poll: 0 }; // link: the address that the email about a new password opened

const SAY = {
  offline: 'No connection. Check your internet and try again.', 'no-accounts': 'This copy of the planner has no accounts. You can use it on this device.', wrong: 'That email and password don’t fit together.',
  taken: 'There’s already an account with this email. Sign in instead.', 'bad-email': 'That email address doesn’t look right.', 'slow-down': 'Too many tries. Wait a few minutes, then try again.',
  closed: 'New accounts are closed at the moment. You can still use the planner on this device.', 'old-link': 'This link has expired or was already used. Ask for a new one.', disabled: 'This account has been switched off.',
  'bad-code': 'That code doesn’t open your planner. Check it and try again.', again: 'Sign in again to continue.',
  'no-mail': 'No more links can be sent today. Try again tomorrow.', 'other-email': 'The link was sent to a different email address. Enter that one.', 'no-account': 'There’s no account with this email address.'
};
const say = e => SAY[e && e.code] || 'That didn’t work. Try again in a moment.';
/* locked entries can be tried offline by whoever has the database, so easy passwords are turned down */
const inIt = (p, name) => name.length > 3 && p.includes(name), weak = (p, email) => p.length < 10 ? 'Use at least 10 characters.' : new Set(p.toLowerCase()).size < 6 || /^\d+$/.test(p) || /passwor|qwert|12345|abcde|iloveyou|planner/i.test(p) || inIt(p.toLowerCase(), Lock.mail(email).split('@')[0]) ? 'That one is easy to guess. Three or four unrelated words work well.' : '';

/* ---------- what each step looks like ---------- */
const go2 = (v, t) => `<button type="button" class="link" data-a="door" data-v="${v}">${t}</button>`, do2 = (a, t) => `<button type="button" class="link" data-a="${a}">${t}</button>`;
const lnks = (...x) => `<p class="lnks">${x.join('')}</p>`, oops = '<p class="err" role="alert"></p>', back = () => go2('home', 'Back');
const mailField = v => `<div class="f"><label for="d-email">Email</label><input id="d-email" name="email" type="email" required maxlength="200" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(v || '')}"></div>`;
const passField = (label, fresh, id = 'password') => `<div class="f"><label for="d-${id}">${label}</label><span class="pw"><input id="d-${id}" name="${id}" type="password" required maxlength="200" ${fresh ? 'minlength="10" autocomplete="new-password"' : 'autocomplete="current-password"'}><button type="button" class="link" data-a="dShow" aria-label="Show the password">Show</button></span>${fresh ? '<small>At least 10 characters. Three or four unrelated words work well.</small>' : ''}</div>`;
const legal = '<p class="hint"><a href="privacy.html" referrerpolicy="same-origin">What is stored and who can see it</a></p>';
const LINES = '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" role="img" aria-label="the button with three lines"><path d="M4 7h16M4 12h16M4 17h9"/></svg>';
const SHARE = '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-label="Share"><path d="M12 15V4M8.500 7.500 12 4l3.500 3.500M8 11H6.500A1.500 1.500 0 0 0 5 12.500v6A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500v-6a1.500 1.500 0 0 0-1.500-1.500H16"/></svg>';

/* an icon whose details show on hover, on a tap, or when the keyboard reaches it */
I.info = '<circle cx="12" cy="12" r="8.500"/><path d="M12 11.500V16M12 8v.01"/>';
let tips = 0;
const tip = (icon, name, more) => `<span class="tip"><button type="button" class="ib" data-a="dTip" aria-label="${name}" ${more ? `aria-describedby="tip${++tips}"` : ''}>${ic(icon, 22)}</button><span ${more ? `role="tooltip" id="tip${tips}"` : 'aria-hidden="true"'}>${more || name}</span></span>`;
const FEATS = [['check', 'Habits and to-dos'], ['note', 'Moods and a journal'], ['goals', 'Goals and a calendar'], ['health', 'Food and health'], ['bookshelf', 'Books'], ['finances', 'Money']];
const privacy = '<a class="link" href="privacy.html" referrerpolicy="same-origin" title="What is stored and who can see it">Privacy</a>';

const DOOR = {
  install: () => `<h1>Put the planner on your iPhone</h1><ol class="steps"><li>Tap ${SHARE} <b>Share</b></li><li>Choose <b>Add to Home Screen</b></li><li>Open the new <b>Planner</b> icon and start there</li></ol><details><summary class="link">Can’t find it?</summary><p><b>Share</b> is in the browser’s bar, or behind ${LINES} or <b>•••</b> beside the address. If <b>Add to Home Screen</b> isn’t in the list, tap <b>View More</b> first.</p></details><div class="lnks">${go2('home', 'Continue in the browser instead')}${privacy}</div>`,
  home: () => `<h1>A planner for your 2027</h1><div class="feats">${FEATS.map(f => tip(...f)).join('')}</div><button type="button" class="btn" data-a="door" data-v="signup">Create a free account</button><button type="button" class="btn soft" data-a="door" data-v="signin">Sign in</button><div class="lnks way">${do2('dLocal', 'Use it on this device only')}${tip('info', 'What’s the difference?', '<b>With an account,</b> your laptop and phone show the same planner, and only you can read it.<br><b>On this device only,</b> there’s no account, and nothing leaves this device. You can add an account later.')}${privacy}</div>${FADES ? '<p class="hint">This browser deletes it if you don’t open the planner for 7 days.</p>' : ''}`,
  signup: () => ['dSignup', `<h1>Create an account</h1>${mailField(door.email)}${passField('Password', true)}<label class="f tick"><input type="checkbox" name="ok" required><span>I’m 18 or older and have read the <a href="privacy.html"${Host.phone && installed ? '' : ' target="_blank"'} referrerpolicy="same-origin">privacy page</a></span></label>${oops}<button class="btn">Create account</button>${lnks(go2('signin', 'Sign in instead'), back())}`],
  confirm: () => `<h1>Confirm your email</h1><p>A link is on its way to <b>${esc(door.email)}</b>. Open it on any device, then come back here. Nothing after a few minutes? Look in the spam folder.</p>${oops}<button type="button" class="btn" data-a="dSent">I’ve opened the link</button>${lnks(do2('dResend', 'Send it again'), do2('dCancel', 'Use another email'))}`,
  code: () => ['dCode', `<h1>Save your recovery code</h1><p>If you forget your password, this code opens your planner. Nobody else has it, so nobody can send it to you later.</p>${codeBox()}<label class="f tick"><input type="checkbox" name="ok" required><span>It’s saved somewhere safe</span></label>${oops}<button class="btn">Open my planner</button>`],
  signin: () => ['dSignin', `<h1>Sign in</h1>${door.note ? `<p>${esc(door.note)}</p>` : ''}${mailField(door.email)}${passField('Password')}${oops}<button class="btn">Sign in</button>${lnks(go2('forgot', 'Forgot your password?'), go2('signup', 'Create an account'), back())}`],
  again: () => ['dSignin', `<h1>Sign in again</h1><p>${door.note || 'You were signed out, for example because the password was changed. Your entries are still on this device.'}</p><p><b>${esc(door.email)}</b></p><input type="hidden" name="email" value="${esc(door.email)}">${passField('Password')}${oops}<button class="btn">Sign in</button>${lnks(go2('forgot', 'Forgot your password?'), do2('signOut', 'Sign out of this device'))}`],
  forgot: () => ['dForgot', `<h1>Get a new password</h1><p>Enter your email, and a link to choose a new one is sent to you.</p>${mailField(door.email)}${oops}<button class="btn">Send the link</button>${lnks(go2(Host.account.email ? 'again' : 'signin', 'Back'))}`],
  sent: () => `<h1>Look in your inbox</h1><p>A link is on its way to <b>${esc(door.email)}</b>. Open it, choose a new password, then sign in here.</p><p>The email talks about signing in, not about a new password. It’s the right one. Nothing after a few minutes? Look in the spam folder.</p><button type="button" class="btn" data-a="door" data-v="${Host.account.email ? 'again' : 'signin'}">Sign in</button>`,
  reset: () => ['dReset', `<h1>Choose a new password</h1><p>Enter the email address that the link was sent to.</p>${mailField(door.email)}${passField('New password', true)}${oops}<button class="btn">Save the new password</button>`],
  changed: () => `<h1>Password changed</h1><p>Go back to your planner and sign in with the new password.</p><p>Start with a device where your planner was already open: it still has your entries. Without one, have your recovery code ready.</p><button type="button" class="btn soft" data-a="door" data-v="signin">Sign in here</button>`,
  locked: () => ['dUnlock', `<h1>Enter your recovery code</h1><p>The new password signs you in, but your entries are still locked with the old one. The code opens them.</p><div class="f"><label for="d-code">Recovery code</label><input id="d-code" name="code" required maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"></div><p class="hint">Is your planner still on another device? Sign in there with the new password first. Then sign in here again, without the code.</p>${oops}<button class="btn">Open my planner</button>${lnks(go2('over', 'I don’t have the code'), do2('dCancel', 'Back'))}`],
  over: () => ['dOver', `<h1>Start again with an empty planner?</h1><p>Without the old password, the code, or a device that still has your planner, nobody can open your entries. Not even the people who run this site.</p><p>Starting again deletes them. If you have a backup file, you can restore it afterwards.</p><label class="f tick"><input type="checkbox" name="ok" required><span>Yes, delete the entries that can’t be opened. This can’t be undone.</span></label>${oops}<button class="btn">Start again</button>${lnks(go2('locked', 'Back'))}`],
  move: () => `<h1>Add this device’s planner?</h1><p>There’s a planner on this device from before you signed in. Its entries can move into your account. What’s already in your account stays as it is.</p><button type="button" class="btn" data-a="dMove" data-v="yes">Add them to my account</button><button type="button" class="btn soft" data-a="dMove" data-v="no">Keep them apart</button><p class="hint">Kept apart, they stay on this device and are back when you sign out.</p>`,
  verified: () => `<h1>Email confirmed</h1><p>Go back to the planner on the device where you signed up. You can close this page.</p>${lnks(go2('signin', 'Sign in here instead'))}`,
  badlink: () => `<h1>This link doesn’t work</h1><p>${esc(door.note)}</p><button type="button" class="btn" data-a="door" data-v="signin">Go to sign in</button>`,
  wait: () => '<h1>One moment…</h1>'
};
const codeBox = () => `<p class="rcode" translate="no">${door.code}</p><div class="chipset"><button type="button" class="btn soft" data-a="dCopy">Copy</button><button type="button" class="btn soft" data-a="dSave">Save as a file</button></div>`;

/* an open detail closes when the person goes elsewhere or presses Escape */
const shut = (ev, was = 'on') => { for (const t of document.querySelectorAll('.tip.' + was)) if (!t.contains(ev.target)) t.classList.remove(was); };
document.addEventListener('click', ev => shut(ev)); document.addEventListener('focusin', ev => { shut(ev); shut(ev, 'off'); }); document.addEventListener('pointerover', ev => shut(ev, 'off'));
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') for (const t of document.querySelectorAll('.tip:is(.on,:hover,:focus-within)')) { t.classList.remove('on'); t.classList.add('off'); } });

/* ---------- showing a step ---------- */
function show(at, more) {
  Object.assign(door, { note: '' }, more, { at }); clearInterval(door.poll); if (at === 'code' && !door.code) door.code = Host.account.newCode();
  const v = DOOR[at](), [form, html] = Array.isArray(v) ? v : ['', v], el = $('#door');
  if (Store.mode === 'loading') paint(); closeSheet(); document.body.classList.remove('loading'); document.body.classList.add('door');
  el.innerHTML = form ? `<form class="card" data-s="${form}">${dots('2027', 'wdots')}${html}</form>` : `<section class="card">${dots('2027', 'wdots')}${html}</section>`;
  const h = $('h1', el); h.tabIndex = -1; h.focus({ preventScroll: true }); el.scrollTop = 0;
  if (at === 'confirm') { let n = 0; door.poll = setInterval(() => { if (++n > 200) clearInterval(door.poll); else isConfirmed(); }, 4000); }
}
function isConfirmed() { if (door.at === 'confirm' && !document.hidden) Host.account.confirmed().then(s => { if (s && door.at === 'confirm') go(s); }, () => { }); }
document.addEventListener('visibilitychange', isConfirmed); // back from the inbox
function hide() { clearInterval(door.poll); door.at = ''; $('#door').innerHTML = ''; document.body.classList.remove('door'); }
/* after signing in: the next step, or the planner */
function go(step) {
  if (step !== 'open') return show(step, { email: Host.account.email || door.email });
  if (localStorage.getItem(LOCAL) && !localStorage.getItem(MOVE)) return show('move');
  if (Store.mode !== 'loading') { scrollTo(0, 0); location.reload(); } else enter();
}
function enter() {
  hide(); document.body.classList.add('loading');
  if (Host.mode === 'account') { Host.connect(); Store.on(why => { if (why === 'load') moveIn(); }); } // before app.js draws, so an account that gets entries never shows the empty welcome form
  start();
}
/* entries from this device move into the account; the old copy goes only when everything has arrived */
async function moveIn() {
  if (localStorage.getItem(MOVE) !== 'yes') return; let docs = null; try { docs = JSON.parse(localStorage.getItem(LOCAL)); } catch { }
  try { if (docs) await Host.bring(docs, {}, true); } catch (e) { toast(e.code === 'quota_or_state' ? 'Your photo storage is full, so some photos stayed on this device.' : 'Some photos haven’t moved yet. They’re tried again when you next open the planner.'); return; }
  const t = setInterval(() => { if (Store.status === 'saved' && !Host.account.unsent()) { clearInterval(t); localStorage.removeItem(LOCAL); localStorage.removeItem(MOVE); Host.dropLocalPhotos(); } }, 1500);
}
/* run something slow from a form: one try at a time, and say what went wrong */
async function busy(el, text, work) {
  const b = el.matches('form') ? $('.btn:not([type=button])', el) : el, box = $('.err', $('#door')) || { textContent: '' }, was = b.textContent; if (b.disabled) return;
  b.disabled = true; b.textContent = text; box.textContent = '';
  try { await work(); } catch (e) { box.textContent = e.say || say(e); } finally { b.disabled = false; b.textContent = was; }
}
const val = (f, k) => f.elements[k].value;
const strong = (p, email) => { const w = weak(p, email); if (w) throw { say: w }; };

Object.assign(SUB, {
  dSignup: f => busy(f, 'Creating your account…', async () => { door.email = val(f, 'email').trim(); strong(val(f, 'password'), door.email); const s = await Host.account.signUp(door.email, val(f, 'password')); if (Store.mode === 'local') localStorage.setItem(MOVE, 'yes'); go(s); }),
  dSignin: f => busy(f, 'Signing in…', async () => { door.email = val(f, 'email').trim(); go(await Host.account.signIn(door.email, val(f, 'password'))); }),
  dForgot: f => busy(f, 'Sending…', async () => { door.email = val(f, 'email').trim(); await Host.account.forgot(door.email); show('sent'); }),
  dReset: f => busy(f, 'Saving…', async () => {
    door.email = val(f, 'email').trim(); strong(val(f, 'password'), door.email);
    try { await Host.account.reset(door.link, door.email, val(f, 'password')); } catch (e) { if (e.code !== 'old-link' && e.code !== 'no-account') throw e; return show('badlink', { note: say(e) }); }
    show('changed');
  }),
  dUnlock: f => busy(f, 'Opening…', async () => go(await Host.account.unlock(val(f, 'code')))),
  dOver: f => busy(f, 'Starting again…', async () => go(await Host.account.startOver())),
  dCode: f => busy(f, 'Opening…', async () => { const s = await Host.account.saveCode(door.code); door.code = ''; go(s); }),
  codeNew: async f => { const b = $('.btn:not([type=button])', f); b.disabled = true; try { await Host.account.saveCode(door.code); closeSheet(); toast('New recovery code saved. The old one no longer works.'); } catch (e) { b.disabled = false; toast(say(e)); } }
});
Object.assign(ACT, {
  door(e) { if (e.v === 'home' && Store.mode !== 'loading') return hide(); show(e.v); },
  dLocal() { Host.mode = 'local'; enter(); },
  dTip(e, el) { const t = el.parentNode.classList; t.remove('off'); t.toggle('on'); el.nextElementSibling.scrollIntoView({ block: 'nearest' }); },
  dShow(e, el) { const i = el.previousElementSibling, on = i.type === 'password'; i.type = on ? 'text' : 'password'; el.textContent = on ? 'Hide' : 'Show'; el.setAttribute('aria-label', on ? 'Hide the password' : 'Show the password'); },
  dSent: (e, el) => busy(el, 'Checking…', async () => { const s = await Host.account.confirmed(); if (!s) throw { say: 'Not confirmed yet. Open the link in the email first.' }; go(s); }),
  dResend: (e, el) => busy(el, 'Sending…', async () => { await Host.account.sendAgain(); toast('Sent again'); }),
  async dCancel() { await Host.account.signOut(); if (localStorage.getItem(LOCAL)) { Host.mode = 'local'; location.reload(); } else show('signin'); },
  dMove(e) { localStorage.setItem(MOVE, e.v); go('open'); },
  async dCopy() { try { await navigator.clipboard.writeText(door.code); toast('Copied'); } catch { toast('Copying didn’t work. Write the code down, or save it as a file.'); } },
  dSave: () => Host.saveFile('planner-recovery-code.txt', `Recovery code for the 2027 planner\n${Host.account.email}\n\n${door.code}\n\nIf you forget your password, this code opens your planner.\nKeep it private: with it and your email inbox, anyone could open your planner.\n`, 'text/plain'),

  /* the account card in Settings */
  passNew() { openForm({ title: 'Change password', fields: [{ id: 'now', label: 'Password now', type: 'password', req: true }, { id: 'then', label: 'New password', type: 'password', req: true, hint: 'At least 10 characters. Three or four unrelated words work well.' }], save: async v => { const w = weak(v.then, Host.account.email); if (w) return toast(w); toast('Changing your password…'); try { await Host.account.changePassword(v.now, v.then); toast('Password changed. Your other devices ask for it within an hour.'); } catch (e) { toast(e.code === 'wrong' ? 'The current password isn’t right.' : say(e)); } } }); },
  codeNew() { door.code = Host.account.newCode(); openSheet(`${sheetHead('New recovery code')}<form class="form" data-s="codeNew"><p>If you forget your password, this code opens your planner. It replaces the one you have.</p>${codeBox()}<label class="f tick"><input type="checkbox" required><span>It’s saved somewhere safe</span></label><div class="formbar"><button class="btn">Use this code</button></div></form>`); },
  signOut() { openForm({ title: 'Sign out', fields: [], extra: `<p>Your planner stays in your account and is removed from this device.</p>${Host.account.unsent(true) ? '<p><b>Some changes haven’t been sent yet. Signing out now deletes them.</b></p>' : ''}`, saveLabel: 'Sign out', save: async () => { await Host.account.signOut(); location.reload(); } }); },
  accountDel() { openForm({ title: 'Delete account', fields: [{ id: 'now', label: 'Password', type: 'password', req: true }, { id: 'ok', label: 'Yes, delete my account and everything in it. This can’t be undone.', type: 'check' }], saveLabel: 'Delete account', save: async v => { if (!v.ok) return toast('Nothing was deleted. Tick the box first.'); toast('Deleting your account…'); try { await Host.account.remove(v.now); location.reload(); } catch (e) { toast(e.code === 'wrong' ? 'That password isn’t right. Nothing was deleted.' : say(e)); } } }); }
});
const settingsCard = () => Host.mode === 'account'
  ? card('wide', 'Account', '', `<p>Signed in as <b>${esc(Host.account.email)}</b>. Your entries are locked on this device before they’re sent, and only your password or recovery code opens them.</p><div class="chipset"><button type="button" class="btn soft" data-a="passNew">Change password</button><button type="button" class="btn soft" data-a="codeNew">New recovery code</button><button type="button" class="btn ghost" data-a="signOut">Sign out</button><button type="button" class="btn ghost" data-a="accountDel">Delete account</button></div>${legal}`)
  : card('wide', 'Use it on your other devices', '', `<p>With a free account, your laptop and phone show the same planner. What’s here moves along, locked so only you can read it.</p>${FADES ? '<p><b>This browser deletes what’s saved here if you don’t open the planner for 7 days.</b> An account keeps it.</p>' : ''}<div class="chipset"><button type="button" class="btn" data-a="door" data-v="signup">Create an account</button><button type="button" class="btn soft" data-a="door" data-v="signin">Sign in</button></div>${legal}`);

/* ---------- the site's files stay on this device; a new version takes over when nobody is looking ---------- */
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker; let had = !!sw.controller, fresh = false, asked = Date.now();
  sw.register('sw.js', { updateViaCache: 'none' }).catch(() => { }); sw.addEventListener('controllerchange', () => { fresh = had; had = true; }); // the first one isn't a new version
  const calm = () => !door.at && !$('#sheet').open && !Host.account.unsent() && ![...$('.app').querySelectorAll('input:not([type=checkbox]),textarea')].some(i => i.value !== i.defaultValue); // nothing half typed or unsent
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (fresh && calm()) location.reload(); }
    else if (Date.now() - asked > 3600000) { asked = Date.now(); sw.ready.then(r => r.update()).catch(() => { }); }
  });
}

/* ---------- start ---------- */
Host.onAgain(why => show('again', { email: Host.account.email, note: why === 'key' ? 'This planner was started again on another device. Sign in to open it here.' : '' }));
(async () => {
  const link = location.href, q = new URLSearchParams(location.search), mode = q.get('mode'), code = q.get('oobCode'); if (mode) history.replaceState(null, '', location.pathname + location.hash);
  const me = await Host.who(); door.email = me ? me.email : '';
  if (code && mode === 'signIn') { show('wait'); try { await Host.account.readLink(link); show('reset', { link }); } catch (e) { show('badlink', { note: say(e) }); } return; }
  if (code && mode === 'verifyEmail') { show('wait'); try { await Host.account.confirmLink(code); } catch (e) { if (!me || me.step !== 'confirm') return show('badlink', { note: say(e) }); } if (!me) return show('verified'); }
  if (me) { if (me.step === 'open') return enter(); show('wait'); let s = me.step; if (s === 'confirm') s = await Host.account.confirmed().catch(() => null) || 'confirm'; return go(s); }
  if (Host.mode === 'local' || (!Host.mode && localStorage.getItem(LOCAL))) { Host.mode = 'local'; return enter(); }
  show(Host.phone && !installed ? 'install' : 'home');
})().catch(() => { $('#loadmsg').textContent = 'Your planner couldn’t be opened. Reload the page to try again.'; });
return settingsCard;
})();
