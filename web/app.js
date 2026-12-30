/* Wiring: what each tap does, routing, and start-up. */
let backupText = '';

/* ---------- small deeds ---------- */
/* a picture for a new habit, from its words */
const HINTS = [['💧', /water|drink|hydrat/i], ['📖', /read|book|page/i], ['🧘', /yoga|stretch|meditat|breath/i], ['😴', /sleep|bed|wake/i], ['🏃', /run|walk|jog|steps/i], ['💪', /gym|workout|exercise|push/i], ['✍️', /journal|write|diary/i], ['🎨', /draw|paint|sketch/i], ['🥗', /salad|vegetable|cook|healthy/i], ['🍎', /fruit/i], ['💊', /vitamin|medicine|pill|tablet/i], ['🪥', /teeth|floss|skin/i], ['🧹', /clean|tidy/i], ['📵', /phone|screen|scroll|social/i], ['🙏', /pray|grat/i], ['🎸', /guitar|piano|music|practi/i], ['💻', /code|study|learn/i], ['🐶', /dog/i], ['☎️', /call|family|friend/i]];
const pictureFor = t => (HINTS.find(([, words]) => words.test(t)) || ['🌿'])[0];
function setHabit(h, d, on) {
  if (doneOn(h, d) === on) return; setDay(d, { habits: { [h.id]: on } });
  const n = habits().length; if (on && d === today() && doneCount(d) === n) party(n === 1 ? 'Habit done' : `All ${n} habits done`, look().scene === 'mountain' ? 'You reached the summit.' : 'That’s everything for today.');
}
const linked = (k, d, on) => habits().filter(h => h.link === k).forEach(h => setHabit(h, d, on));
function goalBy(g, n) {
  if (g.type === 'steps') { const s = Object.values(g.steps || {}).filter(isObj), base = s.length ? s.filter(x => x.done).length / s.length * 100 : 0, p = clamp(goalPct(g) + n * 5, 0, 100); setItem('goals', g.id, { nudge: Math.round((p - base) * 100) / 100 }); }
  else setItem('goals', g.id, { value: clamp(Math.round(((g.value || 0) + n * (g.step || 1)) * 1000) / 1000, 0, g.target) });
}
function moveGoal(g, n) { const a = goalPct(g), t = totalPct(); goalBy(g, n); const b = goalPct(goals().find(x => x.id === g.id)), t2 = totalPct(); if (a < 100 && b >= 100) party('Goal reached', g.t); else { const f = [25, 50, 75, 100].find(q => t < q && t2 >= q); if (f) party(`${f}% of the way`, f === 100 ? 'You reached the summit.' : `Next flag at ${f + 25}%.`); } }

const GOAL_F = [{ id: 't', label: 'Goal', req: true, max: 80 }, { id: 'type', label: 'How do you want to measure it?', type: 'select', opts: [['number', 'Count towards a number'], ['steps', 'Tick off steps']] }, { id: 'target', label: 'Target', type: 'number', half: true, hint: 'For counting goals' }, { id: 'unit', label: 'Unit', half: true, max: 20, ph: 'books, kg, km', hint: 'What you’re counting' }, { id: 'step', label: 'Plus and minus move by', type: 'number', half: true }, { id: 'value', label: 'Where you are now', type: 'number', half: true }, { id: 'c', label: 'Colour', type: 'colour' }, { id: 'link', label: 'Works with', type: 'select', opts: [['', 'Nothing else'], ['books', 'My bookshelf'], ['weight', 'My weight log'], ['job', 'My job hunt']] }];
function goalForm(g) {
  openForm({ title: g ? 'Edit goal' : 'Add a goal', fields: GOAL_F, values: g || { type: 'number', target: 10, step: 1, value: 0, c: Object.keys(HUES)[goals().length % 8] }, del: g && (() => removeItem('goals', g.id, 'Goal')), save: v => { v.target = Math.max(.01, v.target || 1); v.step = v.step || 1; v.value = clamp(v.value || 0, 0, v.target); setItem('goals', g ? g.id : uid(), g ? v : { ...v, at: Date.now() }); } });
}
function habitForm(h) {
  openForm({ title: h ? 'Edit habit' : 'Add a habit', fields: [{ id: 'n', label: 'Habit', req: true, max: 60, ph: 'Something you can answer yes or no' }, { id: 'e', label: 'Picture', type: 'emoji', opts: EMOJI }, { id: 'c', label: 'Colour', type: 'colour' }, { id: 'link', label: 'Tick it for me when', type: 'select', opts: [['', 'Never, I’ll tick it'], ['water', 'I reach my water goal'], ['workout', 'I log a workout'], ['reading', 'I log 10 pages on my bookshelf']] }], values: h || { e: '🌿', c: Object.keys(HUES)[habits().length % 8] }, del: h && (() => removeItem('habits', h.id, 'Habit')), save: v => setItem('habits', h ? h.id : uid(), h ? v : { ...v, at: Date.now() }) });
}
function planForm(d, p, t) {
  const F = [{ id: 't', label: 'Plan', req: true, max: 120, ph: 'What’s happening?' }, { id: 'd', label: p && p.key === 'repeats' ? 'First day' : 'Day', type: 'date', req: true }, { id: 's', label: 'Starts', type: 'time', half: true }, { id: 'e', label: 'Ends', type: 'time', half: true }, { id: 'rep', label: 'Repeats', type: 'select', opts: [['', 'Doesn’t repeat'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year']] }, { id: 'c', label: 'Colour', type: 'colour' }, { id: 'note', label: 'Note', type: 'area', rows: 2, max: 1000 }];
  const there = p ? [] : plansOn(d);
  openForm({
    title: p ? 'Edit plan' : niceDay(d), fields: F, values: p || { d, s: t || '', e: t ? `${p2(Math.min(23, +t.slice(0, 2) + 1))}:00` : '', c: 'violet' }, saveLabel: p ? 'Save' : 'Add plan', delLabel: p && p.key === 'repeats' ? 'Delete all of them' : 'Delete',
    extra: p && p.key === 'repeats' ? `<button type="button" class="btn soft" data-a="planSkip" data-id="${p.id}" data-d="${d}">Remove only ${shortDay(d)}</button>` : '',
    del: p && (() => removeItem(p.key, p.id, 'Plan')),
    save: v => { if (v.e && v.s && v.e <= v.s) v.e = ''; if (!v.s) v.e = ''; const id = p ? p.id : uid(), key = v.rep ? 'repeats' : 'plans-' + v.d.slice(0, 7), rest = p ? { at: p.at, ...(p.skip && v.rep ? { skip: p.skip } : {}) } : { at: Date.now() }; if (p && p.key !== key) setItem(p.key, id, null); setItem(key, id, { ...v, ...rest }); if (v.d.slice(0, 7) !== U.cm && U.route === 'calendar') { U.cm = v.d.slice(0, 7); U.wk = v.d; render(); } }
  });
  if (there.length) $('#sheet-body .form').insertAdjacentHTML('beforebegin', `<div class="plans">${there.map(q => planRow(q, d)).join('')}</div><h3 class="fh">Add another</h3>`);
}
function txForm(x, k) {
  const m = U.fm, d0 = today().startsWith(m) ? today() : m + '-01', cats = list('money', 'cats');
  openForm({ title: x ? 'Edit entry' : k === 'in' ? 'Add income' : 'Add spending', fields: [{ id: 'amt', label: `Amount (${cur().trim()})`, type: 'number', req: true, half: true }, { id: 'd', label: 'Day', type: 'date', req: true, half: true }, { id: 'n', label: k === 'in' ? 'Where from' : 'What for', max: 80 }, ...(k === 'in' ? [] : [{ id: 'cat', label: 'Category', type: 'select', opts: [['', 'No category'], ...cats.map(c => [c.id, c.n])] }])], values: x || { d: d0 }, del: x && (() => removeItem('money-' + m, x.id, 'Entry')), save: v => { const id = x ? x.id : uid(), m2 = v.d.slice(0, 7); if (x && m2 !== m) setItem('money-' + m, id, null); setItem('money-' + m2, id, { ...v, k, at: x ? x.at : Date.now() }); } });
}
function bookForm(b, status = 'reading') {
  openForm({ title: b ? 'Edit book' : 'Add a book', fields: [{ id: 't', label: 'Title', req: true, max: 120 }, { id: 'a', label: 'Author', max: 80 }, { id: 'status', label: 'Where is it?', type: 'select', opts: BST }, { id: 'pages', label: 'Pages in total', type: 'number', half: true }, { id: 'page', label: 'Page you’re on', type: 'number', half: true }, { id: 'note', label: 'Your thoughts', type: 'area', max: 2000 }, { id: 'c', label: 'Colour', type: 'colour' }], values: b || { status, c: Object.keys(HUES)[list('books').length % 8] }, del: b && (() => delBook(b)), save: v => { const id = b ? b.id : uid(); if (!b) v.at = Date.now(); const was = b && b.status === 'done', is = v.status === 'done'; if (is && !was) v.fin = today(); setItem('books', id, v); if (is !== !!was) bookGoal(is ? 1 : -1); } });
}
function bookGoal(n) { const g = goals().find(x => x.link === 'books'); if (g && g.type !== 'steps') { goalBy({ ...g, step: 1 }, n); const z = goals().find(x => x.id === g.id); if (n > 0) party('Book finished', `${fmt(z.value)} of ${fmt(z.target)} read.`); } }
function delBook(b) { const old = clone(Store.get('books').items[b.id]), fin = b.status === 'done'; setItem('books', b.id, null); if (fin) bookGoal(-1); toast('Book deleted', () => { setItem('books', b.id, old); if (fin) { const g = goals().find(x => x.link === 'books'); g && goalBy({ ...g, step: 1 }, 1); } }); }
function jobForm(j) {
  openForm({ title: j ? 'Edit job' : 'Add a job', fields: [{ id: 'role', label: 'Role', req: true, max: 100 }, { id: 'co', label: 'Company', max: 80 }, { id: 'stage', label: 'Stage', type: 'select', opts: STAGES.map(x => [x[0], x[1]]) }, { id: 'next', label: 'Next step', max: 100, ph: 'Follow up, prepare, send CV' }, { id: 'nextDate', label: 'When', type: 'date' }, { id: 'link', label: 'Link to the job', type: 'url', max: 600 }, { id: 'note', label: 'Notes', type: 'area', rows: 4, max: 4000, ph: 'Who you spoke to, salary, questions to ask' }], values: j || { stage: 'saved' }, extra: j && /^https:\/\//.test(j.link || '') ? `<a class="link" href="${esc(j.link)}" target="_blank" rel="noopener noreferrer">Open the job page</a>` : '', del: j && (() => removeItem('jobs', j.id, 'Job')), save: v => setItem('jobs', j ? j.id : uid(), j ? v : { ...v, at: Date.now() }) });
}
const textForm = (title, label, val, save, del, max = 200) => openForm({ title, fields: [{ id: 't', label, req: true, max, ...(max > 200 ? { type: 'area' } : {}) }], values: { t: val }, save: v => save(v.t), del });
const catForm = c => openForm({ title: c ? 'Edit category' : 'Add a category', fields: [{ id: 'n', label: 'Category', req: true, max: 40 }, { id: 'limit', label: `Monthly limit (${cur().trim()})`, type: 'number', hint: 'Leave at 0 for no limit' }], values: c || {}, del: c && (() => removeItem('money', c.id, 'Category', 'cats')), save: v => setItem('money', c ? c.id : uid(), c ? v : { ...v, at: Date.now() }, 'cats') });
const subForm = s => openForm({ title: s ? 'Edit subscription' : 'Add a subscription', fields: [{ id: 'n', label: 'Name', req: true, max: 60 }, { id: 'amt', label: `Cost each month (${cur().trim()})`, type: 'number', req: true, half: true }, { id: 'day', label: 'Renews on day', type: 'number', half: true, min: 1, step: 1 }], values: s || {}, del: s && (() => removeItem('money', s.id, 'Subscription', 'subs')), save: v => { v.day = clamp(Math.round(v.day || 0), 0, 31); setItem('money', s ? s.id : uid(), s ? v : { ...v, at: Date.now() }, 'subs'); } });
const byId = (key, id, f) => list(key, f).find(x => x.id === id);
const addBoard = o => { const n = list('board').length, id = uid(); setItem('board', id, { x: 22 + (n * 19) % 58, y: 26 + (n * 23) % 48, r: (n * 5) % 13 - 6, z: Date.now(), at: Date.now(), ...o }); U.sel = id; render(); };
const boardSel = () => byId('board', U.sel);

function daySheet(d) {
  const x = day(d), fut = d > today(), hs = habits(), ps = plansOn(d);
  return sheetHead(niceDay(d)) + `<div class="form">${fut ? '<p class="hint">Mood, habits and journal open on the day.</p>' : `${moodPick(x.mood, 'dayMood')}${x.mood ? '<button type="button" class="link" data-a="dayMood" data-v="">Clear mood</button>' : ''}${hs.length ? `<ul class="todo">${hs.map(h => `<li data-k="h${h.id}"><label class="ck"><input type="checkbox" data-c="dayHabit" data-d="${d}" data-id="${h.id}" ${doneOn(h, d) ? 'checked' : ''}><span>${ic('check', 16)}</span></label><span class="tx">${esc(h.n)}</span></li>`).join('')}</ul>` : ''}<div class="f"><label for="day-j">Journal</label><textarea id="day-j" data-i="dayJournal" data-d="${d}" rows="4" maxlength="4000">${esc(x.journal || '')}</textarea></div>`}${ps.length ? `<div class="plans">${ps.map(p => planRow(p, d)).join('')}</div>` : ''}<div class="formbar"><button type="button" class="btn soft" data-a="dayAdd" data-d="${d}">Add a plan</button><button type="button" class="btn" data-a="close">Done</button></div></div>`;
}
let sheetDay = '';

/* ---------- taps ---------- */
const ACT = {
  close: closeSheet, undo() { const f = toastUndo; toastUndo = null; $('#toast').classList.remove('on'); f && f(); },
  formDel() { const f = formNow; closeSheet(); f && f.del && f.del(); },
  more() { openSheet(`${sheetHead('All pages')}<nav class="allp">${PAGES.map(([k, n]) => `<a href="#${k}" ${k === U.route ? 'aria-current="page"' : ''}>${ic(k, 24)}${n}</a>`).join('')}</nav>`); },
  scenes() { openSheet('', () => `${sheetHead('Scene')}<div class="form">${scenePick()}<h3>Time of day</h3><div class="scroll">${todPick()}</div></div>`); render(); },
  scene(e) { Store.patch('settings', { scene: e.v }); }, tod(e) { Store.patch('settings', { tod: e.v }); },
  preset(e) { Store.patch('settings', { c1: e.x, c2: e.y }); },
  dayGo(e) { const d = addDays(U.d, +e.n); if (d <= today()) { U.d = d; render(); } }, dayNow() { U.d = today(); render(); },
  habit(e, el) { const h = byId('habits', e.id), on = !doneOn(h, U.d); setHabit(h, U.d, on); if (on) bounce($('.tickc', el.parentNode)); }, editH() { U.editH = !U.editH; render(); }, habitNew: () => habitForm(), habitEdit: e => habitForm(byId('habits', e.id)),
  mood(e) { setDay(U.d, { mood: e.v && day(U.d).mood !== e.v ? e.v : null }); }, dayMood(e) { setDay(sheetDay, { mood: e.v || null }); },
  todoStar(e) { const t = byId(todoKey(e.id), e.id); setItem(todoKey(e.id), e.id, { star: !t.star }); }, todoDel: e => removeItem(todoKey(e.id), e.id, 'To-do'),
  todoEdit(e) { const t = byId(todoKey(e.id), e.id); openForm({ title: 'Edit to-do', fields: [{ id: 't', label: 'To-do', req: true, max: 300 }, { id: 'due', label: 'Due', type: 'date' }], values: t, del: () => removeItem(todoKey(e.id), e.id, 'To-do'), save: v => setItem(todoKey(e.id), e.id, v) }); },
  goalNew: () => goalForm(), goalEdit: e => goalForm(byId('goals', e.id)), goalStep: e => moveGoal(byId('goals', e.id), +e.n),
  gstepEdit(e) { const s = byId('goals', e.g).steps[e.id]; textForm('Edit step', 'Step', s.t, t => setItem('goals', e.g, { steps: { [e.id]: { t } } }), () => ACT.gstepDel(e)); },
  gstepDel(e) { const old = clone(byId('goals', e.g).steps[e.id]); setItem('goals', e.g, { steps: { [e.id]: null } }); toast('Step deleted', () => setItem('goals', e.g, { steps: { [e.id]: old } })); },
  calView(e) { U.cv = e.v; if (e.v === 'week') U.wk = today().startsWith(U.cm) ? today() : U.cm + '-01'; else U.cm = U.wk.slice(0, 7); render(); }, calGo(e) { if (U.cv === 'week') { U.wk = addDays(U.wk, 7 * e.n); U.cm = U.wk.slice(0, 7); } else U.cm = addMonths(U.cm, +e.n); render(); }, calNow() { U.cm = today().slice(0, 7); U.wk = today(); render(); },
  dayAdd: e => planForm(e.d, null, e.t), planEdit(e) { const p = byId(e.key, e.id); p && planForm(e.d, { ...p, key: e.key }); }, planSkip(e) { setItem('repeats', e.id, { skip: { [e.d]: true } }); closeSheet(); toast('Removed for that day', () => setItem('repeats', e.id, { skip: { [e.d]: null } })); },
  yv(e) { U.yv = e.v; render(); }, openDay(e) { sheetDay = e.d; openSheet(daySheet(e.d), () => daySheet(e.d)); },
  water(e) { const h = health(), w = clamp((day(U.d).water || 0) + +e.n, 0, 40); setDay(U.d, { water: w }); linked('water', U.d, w >= h.water); }, sleepClear() { setDay(U.d, { sleep: null }); },
  steps(e) { setDay(U.d, { steps: +e.n ? (day(U.d).steps || 0) + +e.n : null }); }, stepsSet() { openForm({ title: 'Steps', fields: [{ id: 'n', label: `Steps on ${shortDay(U.d)}`, type: 'number', step: 1 }], values: { n: day(U.d).steps || '' }, save: v => setDay(U.d, { steps: Math.round(v.n) || null }) }); },
  wt(e) { U.wt = e.v; render(); }, wmin(e) { U.wmin = +e.v; render(); }, workout() { setDay(U.d, { workouts: { [uid()]: { t: U.wt, m: U.wmin } } }); linked('workout', U.d, true); toast(`${U.wt} logged`); },
  workoutEdit(e) { const w = day(e.d).workouts[e.id]; openForm({ title: 'Edit workout', fields: [{ id: 't', label: 'Workout', type: 'select', opts: WT.map(x => [x, x]) }, { id: 'm', label: 'Minutes', type: 'number', step: 1 }], values: w, save: v => setDay(e.d, { workouts: { [e.id]: v } }), del: () => { const old = clone(w); setDay(e.d, { workouts: { [e.id]: null } }); toast('Workout deleted', () => setDay(e.d, { workouts: { [e.id]: old } })); } }); },
  targets() { const h = health(); openForm({ title: 'Daily and weekly targets', fields: [{ id: 'water', label: 'Glasses of water a day', type: 'number', step: 1, min: 1, half: true }, { id: 'ml', label: 'Glass size (ml)', type: 'number', step: 10, min: 50, half: true }, { id: 'sleep', label: 'Hours of sleep', type: 'number', step: .5, min: 1, half: true }, { id: 'steps', label: 'Steps a day', type: 'number', step: 500, min: 100, half: true }, { id: 'workouts', label: 'Workouts a week', type: 'number', step: 1, min: 1, half: true }], values: h, save: v => { for (const k in v) if (!(v[k] > 0)) delete v[k]; Store.patch('settings', { health: v }); } }); },
  weightGoal(e) { setItem('goals', e.id, { value: clamp(+e.n, 0, byId('goals', e.id).target) }); toast('Goal updated'); },
  grocEdit(e) { textForm('Edit item', 'Item', byId('groceries', e.id).t, t => setItem('groceries', e.id, { t }), () => removeItem('groceries', e.id, 'Item')); }, grocDel: e => removeItem('groceries', e.id, 'Item'), grocClear() { const old = clone(Store.get('groceries').items), p = {}; for (const g of list('groceries')) if (g.done) p[g.id] = null; Store.patch('groceries', { items: p }); toast('Ticked items cleared', () => Store.patch('groceries', { items: old })); },
  bookNew: e => bookForm(null, e.v), bookEdit: e => bookForm(byId('books', e.id)), bookDel: e => delBook(byId('books', e.id)), bookStart(e) { setItem('books', e.id, { status: 'reading' }); }, bookDone(e) { const b = byId('books', e.id); setItem('books', e.id, { status: 'done', fin: today(), ...(b.pages ? { page: b.pages } : {}) }); bookGoal(1); }, bookRate(e) { const b = byId('books', e.id); setItem('books', e.id, { rate: b.rate === +e.n ? null : +e.n }); },
  pages(e) { const b = byId('books', e.id), n = (day(today()).pages || 0) + +e.n; setItem('books', e.id, { page: b.pages ? Math.min(b.pages, (b.page || 0) + +e.n) : (b.page || 0) + +e.n }); setDay(today(), { pages: n }); if (n >= 10) linked('reading', today(), true); },
  jobNew: () => jobForm(), jobEdit: e => jobForm(byId('jobs', e.id)), winEdit(e) { textForm('Edit win', 'What you did', byId('wins', e.id).t, t => setItem('wins', e.id, { t }), () => removeItem('wins', e.id, 'Win'), 600); }, winDel: e => removeItem('wins', e.id, 'Win'),
  finGo(e) { U.fm = addMonths(U.fm, +e.n); render(); }, txNew: e => txForm(null, e.v), txEdit(e) { const x = byId('money-' + U.fm, e.id); txForm(x, x.k); }, catNew: () => catForm(), catEdit: e => catForm(byId('money', e.id, 'cats')), catQuick(e) { catForm(); $('#f-n').value = e.v; $('#f-limit').focus(); }, subNew: () => subForm(), subEdit: e => subForm(byId('money', e.id, 'subs')), nospend(e) { Store.patch('money-' + U.fm, { nospend: { [e.v]: (Store.get('money-' + U.fm).nospend || {})[e.v] ? null : true } }); },
  saveGoal() { openForm({ title: 'Savings goal', fields: [{ id: 'goal', label: `How much do you want to save? (${cur().trim()})`, type: 'number' }], values: Store.get('savings'), save: v => Store.patch('savings', { goal: v.goal || null }) }); }, saveOut() { openForm({ title: 'Take money out', fields: [{ id: 'amt', label: `Amount (${cur().trim()})`, type: 'number', req: true }], saveLabel: 'Take it out', save: v => v.amt && setItem('savings', uid(), { amt: -v.amt, d: today(), at: Date.now() }, 'log') }); }, saveEdit(e) { const x = byId('savings', e.id, 'log'); openForm({ title: x.amt < 0 ? 'Edit money taken out' : 'Edit money added', fields: [{ id: 'amt', label: `Amount (${cur().trim()})`, type: 'number', req: true }, { id: 'd', label: 'Day', type: 'date', req: true }], values: { ...x, amt: Math.abs(x.amt) }, save: v => setItem('savings', x.id, { amt: x.amt < 0 ? -v.amt : v.amt, d: v.d }, 'log'), del: () => removeItem('savings', x.id, 'Entry', 'log') }); },
  mmGo(e) { U.mm = addMonths(U.mm, +e.n); render(); }, mgoalEdit(e) { const k = 'month-' + U.mm; textForm('Edit goal', 'This month', byId(k, e.id, 'goals').t, t => setItem(k, e.id, { t }, 'goals'), () => removeItem(k, e.id, 'Goal', 'goals')); }, mgoalDel: e => removeItem('month-' + U.mm, e.id, 'Goal', 'goals'), mrate(e) { Store.patch('month-' + U.mm, { rate: +e.n || null }); if (+e.n === 5) party('Five stars', monthName(U.mm)); },
  bNote: () => openForm({ title: 'Add a note', fields: [{ id: 't', label: 'Note', type: 'area', req: true, max: 280 }, { id: 'c', label: 'Colour', type: 'colour' }], values: { c: 'sun' }, saveLabel: 'Add note', save: v => addBoard({ k: 'note', w: 24, ...v }) }), bWord: () => openForm({ title: 'Add big words', fields: [{ id: 't', label: 'Words', req: true, max: 40 }, { id: 'c', label: 'Colour', type: 'colour' }], values: { t: list('board').length ? '' : S().word || '', c: 'violet' }, saveLabel: 'Add words', save: v => addBoard({ k: 'word', w: 34, r: 0, ...v }) }),
  bSticker() { openSheet(`${sheetHead('Add a sticker')}<div class="stks">${Object.keys(STICK).map(k => `<button type="button" data-a="bStick" data-v="${k}" aria-label="${k}"><svg viewBox="0 0 100 100">${STICK[k]}</svg></button>`).join('')}</div>`); }, bStick(e) { closeSheet(); addBoard({ k: 'sticker', s: e.v, w: 11 }); },
  bNone() { U.sel = null; render(); }, bTurn(e) { const i = boardSel(); setItem('board', i.id, { r: ((i.r || 0) + +e.n) % 360 }); }, bSize(e) { const i = boardSel(); setItem('board', i.id, { w: clamp(Math.round(i.w * (+e.n > 0 ? 1.12 : 1 / 1.12) * 10) / 10, 5, 90) }); }, bFront() { setItem('board', U.sel, { z: Date.now() }); },
  bEdit() { const i = boardSel(); openForm({ title: i.k === 'photo' ? 'Caption' : 'Edit', fields: i.k === 'photo' ? [{ id: 'cap', label: 'Caption', max: 60 }] : [{ id: 't', label: i.k === 'note' ? 'Note' : 'Words', type: i.k === 'note' ? 'area' : 'text', req: true, max: i.k === 'note' ? 280 : 40 }, { id: 'c', label: 'Colour', type: 'colour' }], values: i, save: v => setItem('board', i.id, v), del: () => ACT.bDel() }); },
  bDel() { const i = boardSel(), id = i.id, old = clone(Store.get('board').items[id]); U.sel = null; setItem('board', id, null); let back = false; toast('Deleted', () => { back = true; setItem('board', id, old); }); if (i.k === 'photo' && !i.src.startsWith('data:')) setTimeout(() => { if (!back && !list('board').some(q => q.src === i.src)) Host.assets().delete(i.src).catch(() => { }); }, 9000); },
  async backup() {
    openSheet(`${sheetHead('Download a backup')}<div class="form"><p>One file with everything in your planner, photos included. It isn’t locked: anyone who opens it can read it, so keep it somewhere private.</p><p class="hint" id="bk-note" role="status">Getting it ready…</p><div class="formbar"><button type="button" class="btn" id="bk-save" data-a="backupSave" disabled>Save the file</button></div></div>`);
    const b = await Host.backup().catch(() => null), save = $('#bk-save'); if (!save) return; backupText = b ? b.text : ''; save.disabled = !b;
    $('#bk-note').textContent = !b ? 'The backup couldn’t be made. Close this and try again.' : b.lost ? `${plural(b.lost, 'photo')} couldn’t be reached and ${b.lost === 1 ? 'is' : 'are'} missing from the file. Connect to the internet and try again to get everything.` : '';
  },
  async backupSave() { if (await Host.saveFile(`planner-backup-${today()}.json`, backupText)) { closeSheet(); toast('Backup ready'); } },
  wipe() { openForm({ title: 'Erase everything', fields: [{ id: 'ok', label: 'Yes, delete all my goals, habits, plans, moods and notes. This can’t be undone.', type: 'check' }], saveLabel: 'Erase everything', save: v => { if (!v.ok) { toast('Nothing was erased. Tick the box first.'); return; } if (Host.mode !== 'account') Host.dropLocalPhotos(); else if (!navigator.onLine) { toast('Erasing needs the internet. Connect and try again.'); return; } Store.wipe(); location.hash = 'today'; } }); },
  ...FOOD_ACT
};

/* ---------- ticks, picks and files ---------- */
const CHG = {
  ...FOOD_CHG,
  todo(el, e) {
    const on = el.checked, left = () => todos().filter(t => !t.done && !(t.due > today())).length, was = left(); // to-dos due later don’t count for today
    U.just = on ? e.id : null; clearTimeout(CHG.t); CHG.t = setTimeout(() => { U.just = null; render(); }, 500); // it stays in place while its tick bounces, then joins the finished ones
    setItem(todoKey(e.id), e.id, { done: on, doneOn: on ? U.d : null }); if (on && U.d === today() && was && !left()) party(was === 1 && todos().filter(t => t.doneOn === U.d).length === 1 ? 'To-do done' : 'All to-dos done', 'That’s everything for today.');
  },
  gstep(el, e) { const t = totalPct(), g = byId('goals', e.g), p = goalPct(g); setItem('goals', e.g, { steps: { [e.id]: { done: el.checked } } }); if (p < 100 && goalPct(byId('goals', e.g)) >= 100) party('Goal reached', g.t); },
  dayHabit(el, e) { setHabit(byId('habits', e.id), e.d, el.checked); }, groc(el, e) { setItem('groceries', e.id, { done: el.checked }); }, mgoal(el, e) { setItem('month-' + U.mm, e.id, { done: el.checked }, 'goals'); }, subPaid(el, e) { Store.patch('money-' + U.fm, { paid: { [e.id]: el.checked ? true : null } }); },
  jobStage(el, e) { setItem('jobs', e.id, { stage: el.value }); if (el.value === 'offer') party('Job offer', byId('jobs', e.id).co || byId('jobs', e.id).role || ''); }, cur(el) { Store.patch('settings', { cur: el.value }); }, week(el) { Store.patch('settings', { week: +el.value }); },
  async photo(el) {
    const files = [...el.files]; el.value = ''; for (const f of files) {
      toast('Adding your photo…'); try { const src = (await Host.assets().upload(await Host.shrink(f))).id; addBoard({ k: 'photo', src, w: 25, cap: '' }); toast('Photo added'); }
      catch (e) { toast(e && e.code === 'quota_or_state' ? 'Your photo storage is full. Delete a photo and try again.' : e && /offline|unavailable|revoked/.test(e.code) ? 'The photo couldn’t be sent. Check your connection and try again.' : 'That photo couldn’t be added. Try a JPG or PNG.'); }
    }
  },
  async ics(el) { const f = el.files[0]; el.value = ''; if (!f) return; try { const n = importIcs(await f.text()); toast(n ? `${plural(n, 'plan')} added to 2027` : 'No plans in 2027 were found in that file.'); } catch { toast('That file couldn’t be read. Export your calendar as an .ics file and try again.'); } },
  async restore(el) {
    const f = el.files[0]; el.value = ''; if (!f) return; let j; try { j = JSON.parse(await f.text()); if (j.app !== 'planner-2027' || !isObj(j.docs)) throw 0; } catch { toast('That isn’t a planner backup file.'); return; }
    toast('Restoring your backup…'); try { const { n, lost } = await Host.bring(j.docs, isObj(j.photos) ? j.photos : {}); toast(!n ? 'That backup is empty.' : lost ? `Backup restored, but ${plural(lost, 'photo')} ${lost === 1 ? 'isn’t' : 'aren’t'} in the file. Add ${lost === 1 ? 'it' : 'them'} again.` : 'Backup restored'); }
    catch (e) { toast(e && e.code === 'quota_or_state' ? 'Your photo storage is full. Everything but some photos is restored.' : 'Everything but the photos is restored. Connect to the internet and restore it again to get them.'); }
  }
};
const INP = {
  ...FOOD_INP,
  journal(el) { setDay(U.d, { journal: el.value || null }, true); }, dayJournal(el, e) { setDay(e.d, { journal: el.value || null }, true); }, meal(el, e) { setDay(U.d, { meals: { [e.m]: el.value || null } }, true); }, review(el, e) { Store.patch('month-' + U.mm, { [e.m]: el.value || null }, true); },
  set(el, e) { Store.patch('settings', { [e.m]: el.value.trim() || null }, true); nav(); }, colour(el, e) { Store.patch('settings', { [e.m]: el.value }); }
};
const SUB = {
  ...FOOD_SUB,
  form(f) { if (!formNow) return; const { save } = formNow, v = readForm(f); closeSheet(); save(v); },
  todo(f, v) { const id = today().slice(0, 7) + '-' + uid(); setItem(todoKey(id), id, { t: v, done: false, at: Date.now() }); }, gstep(f, v) { setItem('goals', f.dataset.g, { steps: { [uid()]: { t: v, done: false, at: Date.now() } } }); }, groc(f, v) { setItem('groceries', uid(), { t: v, done: false, at: Date.now() }); }, book(f, v) { setItem('books', uid(), { t: v, status: 'want', c: Object.keys(HUES)[list('books').length % 8], at: Date.now() }); }, win(f, v) { setItem('wins', uid(), { t: v, d: today(), at: Date.now() }); }, mgoal(f, v) { setItem('month-' + U.mm, uid(), { t: v, done: false, at: Date.now() }, 'goals'); },
  save(f, v) { const a = num(v), old = list('savings', 'log').reduce((s, x) => s + x.amt, 0), g = Store.get('savings').goal; if (!a) return; setItem('savings', uid(), { amt: a, d: today(), at: Date.now() }, 'log'); if (g && old < g && old + a >= g) party('Savings goal reached', money(g)); },
  weight(f) { const v = num(f.elements[0].value); setDay(U.d, { weight: v || null }); toast(v ? 'Weight saved' : 'Weight cleared'); },
  welcome(f) { const p = { name: f.elements.name.value.trim() || null, word: f.elements.word.value.trim() || null, started: true }; const now = Date.now(); f.querySelectorAll('[data-g]').forEach((x, i) => x.value.trim() && setItem('goals', uid(), { t: x.value.trim(), type: 'steps', c: Object.keys(HUES)[i], at: now + i })); f.querySelectorAll('[data-h]').forEach((x, i) => x.value.trim() && setItem('habits', uid(), { n: x.value.trim(), e: pictureFor(x.value), c: Object.keys(HUES)[i], at: now + i })); Store.patch('settings', p); scrollTo(0, 0); party(p.name ? `Hello, ${p.name}` : 'Welcome', 'Your planner is ready.'); }
};

/* ---------- calendar files ---------- */
function importIcs(text) {
  const L = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/), ev = []; let c = null;
  for (const l of L) { if (l === 'BEGIN:VEVENT') c = { ex: [] }; else if (l === 'END:VEVENT') { c && c.s && ev.push(c); c = null; } else if (c) { const i = l.indexOf(':'); if (i < 0) continue; const k = l.slice(0, i).split(';')[0], v = l.slice(i + 1); if (k === 'DTSTART') c.s = v; else if (k === 'DTEND') c.e = v; else if (k === 'SUMMARY') c.t = v.replace(/\\n/gi, ' ').replace(/\\(.)/g, '$1').slice(0, 120); else if (k === 'UID') c.u = v; else if (k === 'RRULE') c.r = Object.fromEntries(v.split(';').map(x => x.split('='))); else if (k === 'EXDATE') c.ex.push(...v.split(',')); else if (k === 'STATUS') c.st = v; } }
  const when = v => { const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/.exec(v || ''); if (!m) return null; if (!m[4]) return { d: `${m[1]}-${m[2]}-${m[3]}`, t: '' }; const q = m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]); return { d: iso(q), t: `${p2(q.getHours())}:${p2(q.getMinutes())}` }; };
  const DW = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], out = {}; let n = 0;
  const put = (e, d, a, b) => { if (!d.startsWith('2027')) return; let h = 7; for (const ch of (e.u || e.t || '') + d + a.t) h = (h * 31 + ch.charCodeAt(0)) >>> 0; (out['plans-' + d.slice(0, 7)] = out['plans-' + d.slice(0, 7)] || {})['i' + h.toString(36)] = { t: e.t || 'Busy', d, s: a.t, e: b && b.t > a.t ? b.t : '', c: 'sky', at: Date.now() }; n++; };
  for (const e of ev) {
    if (e.st === 'CANCELLED') continue; const a = when(e.s), b = when(e.e); if (!a) continue; if (!e.r) { put(e, a.d, a, b); continue; }
    const r = e.r, st = D(a.d), iv = +r.INTERVAL || 1, until = r.UNTIL ? when(r.UNTIL).d : '2027-12-31', ex = new Set(e.ex.map(x => (when(x) || {}).d)), by = (r.BYDAY || '').split(',').filter(Boolean); let left = +r.COUNT || Infinity;
    for (let d = a.d; d <= until && d <= '2027-12-31' && left > 0; d = addDays(d, 1)) {
      const q = D(d), dw = DW[q.getDay()], mo = (q.getFullYear() - st.getFullYear()) * 12 + q.getMonth() - st.getMonth(), dd = Math.round((q - st) / 864e5); let ok = false;
      if (r.FREQ === 'DAILY') ok = dd % iv === 0 && (!by.length || by.includes(dw)); else if (r.FREQ === 'WEEKLY') { const w = Math.floor((dd + (st.getDay() + 6) % 7) / 7); ok = w % iv === 0 && (by.length ? by.includes(dw) : q.getDay() === st.getDay()); }
      else if (r.FREQ === 'MONTHLY') ok = mo % iv === 0 && (by.length ? by.some(x => { const k = /^(-?\d+)?(\w\w)$/.exec(x); if (!k || k[2] !== dw) return false; if (!k[1]) return true; const nth = Math.ceil(q.getDate() / 7), last = q.getDate() + 7 > daysIn(d.slice(0, 7)); return +k[1] === nth || (k[1] === '-1' && last); }) : (r.BYMONTHDAY ? r.BYMONTHDAY.split(',').includes(String(q.getDate())) : q.getDate() === st.getDate()));
      else if (r.FREQ === 'YEARLY') ok = (q.getFullYear() - st.getFullYear()) % iv === 0 && q.getMonth() === st.getMonth() && q.getDate() === st.getDate();
      if (ok) { left--; if (!ex.has(d)) put(e, d, a, b); }
    }
  }
  for (const k in out) Store.patch(k, { items: out[k] }, true); Store.emit('import'); return n;
}

/* ---------- drawing the page ---------- */
let themeKey = '', artKey = '', raf = 0;
function paint() {
  const l = look(), k = JSON.stringify(l); if (k !== themeKey) { themeKey = k; applyTheme(l); }
  $('meta[name=theme-color]').content = document.documentElement.style.getPropertyValue('--sky0'); // the bar around the page takes the colour of the sky
  if (k !== artKey) { artKey = k; const im = new Image(); im.alt = ''; im.onload = () => { const a = $('#art'), old = [...a.children]; a.append(im); setTimeout(() => old.forEach(o => o.remove()), 700); }; im.src = thumb(l.scene, l.tod); }
  morph($('#live'), sceneLive(l.scene, l.tod, l.c1, l.c2, doneCount(U.d), habits().length));
}
const STAT = { saved: 'Saved', saving: 'Saving…', local: 'Saved on this device', retry: 'Kept here, not sent yet', offline: 'Can’t reach your account', blocked: 'Changes can’t be saved', full: 'Storage is full' };
function nav() {
  const w = (S().word || '').trim();
  morph($('#side'), `<a class="brand" href="#today" aria-label="2027 planner">${big('2027', 'n30')}${w ? `<em>${esc(w)}</em>` : ''}</a><div class="links">${PAGES.map(([k, n]) => `<a href="#${k}" ${k === U.route ? 'aria-current="page"' : ''} title="${n}">${ic(k, 21)}<span>${n}</span></a>`).join('')}</div><p class="stat ${/saved|saving|local/.test(Store.status) ? '' : 'bad'}" role="status"><i></i><span>${STAT[Store.status] || ''}</span></p>`);
  morph($('#tabs'), ['today', 'calendar', 'goals', 'health'].map(k => `<a href="#${k}" ${k === U.route ? 'aria-current="page"' : ''}>${ic(k, 23)}<span>${PAGES.find(p => p[0] === k)[1]}</span></a>`).join('') + `<button type="button" data-a="more" ${['today', 'calendar', 'goals', 'health'].includes(U.route) ? '' : 'aria-current="page"'}>${ic('more', 23)}<span>More</span></button>`);
}
function welcome() {
  const w = $('#welcome'), show = Store.confirmed && !S().started; if (!show) { if (w.innerHTML) { w.innerHTML = ''; document.body.classList.remove('wel'); } return; } if (w.innerHTML) return;
  document.body.classList.add('wel'); const ng = !goals().length, nh = !habits().length;
  w.innerHTML = `<form class="card" data-s="welcome">${big('2027', 'wbig')}<h1>Set up your planner</h1><p>You can change all of this later.</p><div class="f"><label for="w-name">What’s your name?</label><input id="w-name" name="name" maxlength="40" autocomplete="off"></div><div class="f"><label for="w-word">One word for how you want 2027 to feel</label><input id="w-word" name="word" maxlength="24" autocomplete="off"></div>${ng ? `<div class="f"><span class="lab">Your biggest goals (optional)</span>${[1, 2, 3].map(i => `<input data-g aria-label="Goal ${i}" maxlength="80" autocomplete="off">`).join('')}</div>` : ''}${nh ? `<div class="f"><span class="lab">Habits to track every day (optional)</span>${[1, 2, 3, 4].map(i => `<input data-h aria-label="Habit ${i}" maxlength="60" autocomplete="off">`).join('')}</div>` : ''}<button class="btn">Start my 2027</button></form>`;
}
function draw() {
  raf = 0; if (Store.mode === 'loading') return; document.body.classList.toggle('still', U.route !== 'today'); paint(); nav();
  const p = $('#page'); if (p.dataset.r !== U.route) { p.innerHTML = ''; p.dataset.r = U.route; p.classList.add('in'); clearTimeout(draw.t); draw.t = setTimeout(() => p.classList.remove('in'), 700); } morph(p, RENDER[U.route]()); if (sheetLive && $('#sheet').open) morph($('#sheet-body'), sheetLive()); welcome();
}
function render(now) { if (now) { cancelAnimationFrame(raf); draw(); } else if (!raf) raf = requestAnimationFrame(draw); }
function route(first) {
  const h = location.hash.slice(1), r = RENDER[h] ? h : 'today'; if (r !== U.route || first) { U.route = r; U.sel = null; U.editH = false; if (r === 'today') U.d = today(); if (!first) { closeSheet(); scrollTo(0, 0); } render(true); if (!first) $('#page').focus({ preventScroll: true }); } else closeSheet();
}

/* ---------- listeners ---------- */
document.addEventListener('click', ev => { const el = ev.target.closest('[data-a]'); if (!el || el.disabled) { if (ev.target.id === 'sheet') closeSheet(); else if (U.sel && ev.target.id === 'board') ACT.bNone(); return; } const f = ACT[el.dataset.a]; if (f) { ev.preventDefault(); f(el.dataset, el); } });
document.addEventListener('change', ev => { if (ev.target.checked && ev.target.closest('.ck')) bounce(ev.target.nextElementSibling); const f = CHG[ev.target.dataset.c]; if (f) f(ev.target, ev.target.dataset); });
document.addEventListener('input', ev => { const f = INP[ev.target.dataset.i]; if (f) f(ev.target, ev.target.dataset); });
document.addEventListener('focusout', ev => { if (ev.target.dataset && ev.target.dataset.i) render(); });
document.addEventListener('submit', ev => { const f = ev.target, k = f.dataset.s; if (!SUB[k]) return; ev.preventDefault(); const d = f.querySelector('[data-draft]'); if (d) { const v = d.value.trim(); if (!v) return; d.value = ''; SUB[k](f, v); } else SUB[k](f); });
$('#sheet').addEventListener('close', () => { sheetLive = null; foodSheetClosed(); $('#sheet-body').innerHTML = ''; });
addEventListener('hashchange', () => route()); addEventListener('resize', () => render());

let drag = null; // vision board and sleep dial
document.addEventListener('pointerdown', ev => {
  const dial = ev.target.closest('[data-dial]'); if (dial) { drag = { dial }; dial.setPointerCapture(ev.pointerId); return turn(ev); }
  const b = ev.target.closest('[data-b]'); if (!b || ev.button) return; const id = b.dataset.b, R = $('#board').getBoundingClientRect(), i = byId('board', id), handle = ev.target.closest('[data-h]');
  if (U.sel !== id) { U.sel = id; render(true); } const cx = R.left + i.x / 100 * R.width, cy = R.top + i.y / 100 * R.height;
  drag = { el: b, id, R, i, x0: ev.clientX, y0: ev.clientY, cx, cy, handle: !!handle, a0: Math.atan2(ev.clientY - cy, ev.clientX - cx), d0: Math.hypot(ev.clientX - cx, ev.clientY - cy), out: null }; b.setPointerCapture(ev.pointerId); ev.preventDefault(); b.focus({ preventScroll: true });
});
function turn(ev) { const r = drag.dial.getBoundingClientRect(), k = r.width / 220, a = Math.atan2(112 * k - (ev.clientY - r.top), ev.clientX - r.left - 110 * k), t = a < -Math.PI / 2 ? 0 : a < 0 ? 1 : 1 - a / Math.PI, v = Math.round((4 + t * 8) * 2) / 2; if (v !== day(U.d).sleep) { setDay(U.d, { sleep: v }); } }
document.addEventListener('pointermove', ev => {
  if (!drag) return; if (drag.dial) return turn(ev); const { i, R, el } = drag, dx = ev.clientX - drag.x0, dy = ev.clientY - drag.y0; if (!drag.out && Math.hypot(dx, dy) < 4) return;
  if (drag.handle) { const w = clamp(i.w * Math.hypot(ev.clientX - drag.cx, ev.clientY - drag.cy) / drag.d0, 5, 90), r = (i.r || 0) + (Math.atan2(ev.clientY - drag.cy, ev.clientX - drag.cx) - drag.a0) * 180 / Math.PI; drag.out = { w: Math.round(w * 10) / 10, r: Math.round(Math.abs(r % 360) < 3 ? 0 : r) }; el.style.width = drag.out.w + '%'; el.style.transform = `translate(-50%,-50%) rotate(${drag.out.r}deg)`; }
  else { drag.out = { x: Math.round(clamp(i.x + dx / R.width * 100, 2, 98) * 10) / 10, y: Math.round(clamp(i.y + dy / R.height * 100, 2, 98) * 10) / 10 }; el.style.left = drag.out.x + '%'; el.style.top = drag.out.y + '%'; }
});
const drop = () => { if (drag && drag.out) setItem('board', drag.id, drag.out); drag = null; }; document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
document.addEventListener('keydown', ev => {
  const k = ev.key, ar = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (ev.target.matches('[data-dial]') && ar) { ev.preventDefault(); setDay(U.d, { sleep: clamp((day(U.d).sleep ?? 8) + (ar[0] - ar[1]) * .5, 4, 12) }); }
  else if (ev.target.matches('[data-b]')) { const id = ev.target.dataset.b, i = byId('board', id); if (ar) { ev.preventDefault(); setItem('board', id, { x: clamp(i.x + ar[0], 2, 98), y: clamp(i.y + ar[1], 2, 98) }); } else if (k === 'Enter' || k === ' ') { ev.preventDefault(); U.sel = id; render(); } else if ((k === 'Delete' || k === 'Backspace') && U.sel === id) { ev.preventDefault(); ACT.bDel(); } }
});
let lastDay = today(), lastTod = autoTod();
setInterval(() => { const c = $('#clock'); if (c) c.textContent = new Date().toTimeString().slice(0, 5); const n = today(), t = autoTod(); if (n !== lastDay) { if (U.d === lastDay) U.d = n; lastDay = n; render(); } if (t !== lastTod) { lastTod = t; render(); } }, 15000);

/* ---------- start: called by start.js once it is clear where the entries are kept ---------- */
function start() {
  applyTheme(look());
  Store.on(why => { if (why === 'status') { if (Store.mode !== 'loading') nav(); if (U.route === 'preferences') render(); return; } if (why === 'load') { clearTimeout(slow); document.body.classList.remove('loading'); route(true); return; } render(); });
  const slow = setTimeout(() => { $('#loadmsg').textContent = 'Still connecting. Check your internet connection.'; }, 10000);
  Store.start().catch(() => { $('#loadmsg').textContent = 'Your planner couldn’t be opened. Reload the page to try again.'; });
}
