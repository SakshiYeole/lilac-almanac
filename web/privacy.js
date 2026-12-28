/* Every copy of this site has its own contact: one line in web/contact.txt, an email address or a web address.
   That file isn't part of the repository, so nobody's copy shows somebody else's contact. */
fetch('contact.txt').then(r => r.ok ? r.text() : '', () => '').then(t => {
  t = t.trim(); if (!/^\S+$/.test(t)) return; const a = document.createElement('a'), web = t.startsWith('https://');
  a.href = web ? t : 'mailto:' + t; a.textContent = web ? t.slice(8) : t; document.getElementById('contact').replaceChildren(a);
});
/* Opened from the planner? Then "Back" leads to exactly where the person was, with a half-filled form as they left it. */
if (document.referrer.startsWith(location.origin)) for (const a of document.querySelectorAll('a[href="./"]')) a.addEventListener('click', e => {
  e.preventDefault(); if (history.length > 1) return history.back(); close(); setTimeout(() => location.assign('./'), 300); // in its own tab: the planner is still open in the one before
});
