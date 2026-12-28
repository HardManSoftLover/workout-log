'use strict';
{
// ---------- the plan, Monday first. To add a day, fill in its `ex` list.
// kg: false means the exercise is logged as reps only.
const kg = n => ({ n, kg: true }), reps = n => ({ n, kg: false });
const PLAN = [
  { d: 'Monday', g: 'Chest, shoulders, biceps, abs', ex: [kg('Incline DB press'), kg('Machine chest fly'), kg('DB overhead press'), kg('DB lateral raise'), kg('DB incline curl'), kg('Hammer curl'), reps('Leg raise'), reps('Crunch')] },
  { d: 'Tuesday', g: 'Back, triceps, lower back', ex: [] },
  { d: 'Wednesday', g: 'Legs, biceps, abs', ex: [] },
  { d: 'Thursday', g: 'Shoulders, triceps, lower back', ex: [] },
  { d: 'Friday', g: 'Chest, back, abs', ex: [] },
  { d: 'Saturday', g: 'Arms, lower back', ex: [] },
  { d: 'Sunday', g: 'Rest day', ex: [] },
];
const SETS = 3, KEY = 'workout-v1';
const $ = id => document.getElementById(id);

// ---------- storage: { workouts: { "<Monday's date>/<day>": { day, at, ex: { name: [{ w, r }] } } }, backup }
const clean = (v, whole) => {
  let s = String(v ?? '').replace(',', '.').replace(whole ? /\D/g : /[^\d.]/g, '');
  if (!whole) { const [a, ...b] = s.split('.'); s = b.length ? a + '.' + b.join('').slice(0, 2) : a; }
  return s.slice(0, whole ? 3 : 6);
};
const tidy = raw => {
  const out = {};
  for (const [id, w] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    if (!/^\d{4}-\d\d-\d\d\/[0-6]$/.test(id) || !w || typeof w.ex !== 'object' || !w.ex) continue;
    const ex = {};
    for (const [n, sets] of Object.entries(w.ex)) if (Array.isArray(sets)) ex[n.slice(0, 80)] = sets.slice(0, 20).map(s => ({ w: clean(s?.w), r: clean(s?.r, true) }));
    out[id] = { day: +id.slice(-1), at: Number(w.at) || 0, ex };
  }
  return out;
};
let S = { workouts: {}, backup: 0 };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) S = { workouts: tidy(s.workouts), backup: Number(s.backup) || 0 }; } catch {}
let asked = false;
function keep() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Couldn’t save. Check your phone’s free storage.'); return false; }
  if (!asked) { asked = true; navigator.storage?.persist?.().catch(() => {}); }
  return true;
}

// ---------- reading the log
const today = () => (new Date().getDay() + 6) % 7;
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const idFor = day => { const d = new Date(); return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - today())) + '/' + day; };
const num = v => parseFloat(v) || 0;
const did = s => num(s?.r) > 0;
const setsOf = n => S.workouts[wid]?.ex[n] ?? [];
const finished = n => setsOf(n).filter(did).length >= SETS;
const lastOf = n => Object.entries(S.workouts).filter(([id, w]) => id < wid && w.ex[n]?.some(did)).sort((a, b) => a[0] < b[0] ? 1 : -1)[0]?.[1].ex[n].filter(did) ?? [];
const best = sets => sets.filter(did).sort((a, b) => num(b.w) - num(a.w) || num(b.r) - num(a.r))[0];
const show = v => String(+(+v).toFixed(2));
function gain(now, then, unit) { // what you beat last time by, if you did
  if (!did(now) || !did(then)) return null;
  const w = num(now.w) - num(then.w), r = num(now.r) - num(then.r);
  if (w > 0) return { on: 'w', t: '+' + show(w) + (unit ? ' kg' : '') };
  if (w === 0 && r > 0) return { on: 'r', t: '+' + r + (unit ? r === 1 ? ' rep' : ' reps' : '') };
  return null;
}

// ---------- drawing
const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };
const arrow = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 8 14'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M1 1l6 6-6 6'); s.append(p); return s; };
const score = s => num(s.w) ? h('span', '', show(s.w), h('span', 'x', '×'), show(s.r)) : h('span', '', show(s.r));
let day = today(), wid = idFor(day), seen = ymd(new Date()), at = -1; // at: the open exercise, or -1

function tint(full) {
  document.documentElement.classList.toggle('full', full);
  document.querySelector('meta[name=theme-color]').content = full ? '#1f1f21' : '#ffffff';
}
function screen(id) { for (const s of ['day', 'log', 'install']) $(s).hidden = s !== id; }

function drawDay() {
  const p = PLAN[day], all = p.ex.length > 0 && p.ex.every(e => finished(e.n));
  $('day-name').textContent = p.d; $('day-groups').textContent = p.g;
  $('day').classList.toggle('full', all); tint(all);
  const runs = [];
  p.ex.forEach((e, i) => {
    const sets = setsOf(e.n), n = sets.filter(did).length, ok = finished(e.n), top = best(sets), g = ok && gain(top, best(lastOf(e.n)), true);
    const row = h('button', 'row', h('span', '', e.n), ok ? h('span', 'val', g ? h('span', 'gain', g.t) : null, score(top)) : h('span', 'val', n ? h('i', '', `${n} of ${SETS} sets`) : null, arrow()));
    row.onclick = () => open(i);
    if (runs.at(-1)?.ok !== ok) runs.push({ ok, el: h('div', ok ? 'run done' : 'run') });
    runs.at(-1).el.append(row);
  });
  const panel = h('div', 'panel', ...runs.map(r => r.el));
  panel.style.setProperty('--n', p.ex.length || 1);
  if (!p.ex.length) panel.append(h('p', 'empty', h('b', '', day === 6 ? 'Rest' : 'No exercises yet'), day === 6 ? 'Nothing to log today.' : `${p.d}’s exercises still need to be added.`));
  $('day-body').replaceChildren(panel);
  for (const name of panel.querySelectorAll('.row > span:first-child')) { // never cut a name short: drop the badge's unit, then shrink
    const row = name.parentElement, badge = row.querySelector('.gain'), over = () => name.scrollWidth > name.clientWidth;
    if (over() && badge) badge.textContent = badge.textContent.split(' ')[0];
    if (over()) row.classList.add('tight');
  }
  $('week').replaceChildren(...PLAN.map((x, i) => {
    const b = h('button', i === today() ? 'today' : '', x.d[0]);
    b.setAttribute('aria-label', x.d); if (i === day) b.setAttribute('aria-current', 'date');
    b.onclick = () => { day = i; wid = idFor(day); drawDay(); $('day-body').scrollTop = 0; };
    return b;
  }));
}

// The set rows are reused, never rebuilt, so the keypad stays up from one exercise to the next.
const rows = [];
function field(k, i) {
  const input = document.createElement('input'), ghost = h('span'), unit = h('small', '', k === 'w' ? 'kg' : 'reps'), badge = h('span', 'gain');
  Object.assign(input, { type: 'text', inputMode: k === 'w' ? 'decimal' : 'numeric', autocomplete: 'off', maxLength: k === 'w' ? 6 : 3 });
  if (k === 'r') input.pattern = '[0-9]*';
  const box = h('label', 'f', h('span', 'n', ghost, input), unit, badge);
  input.oninput = () => type(i, k, input);
  input.onfocus = () => { document.body.classList.add('typing'); fit(); paint(); input.setSelectionRange(0, 99); };
  input.onblur = () => setTimeout(() => { if (!document.activeElement?.closest?.('#sets')) { document.body.classList.remove('typing'); fit(); } if (at >= 0) paint(); });
  input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); next(); } };
  return { box, input, ghost, badge };
}
function rowAt(i) {
  if (!rows[i]) { const w = field('w', i), r = field('r', i); rows[i] = { w, r, el: h('div', 'set', h('b', '', String(i + 1)), w.box, r.box) }; $('sets').append(rows[i].el); }
  return rows[i];
}
const cur = () => PLAN[day].ex[at];
const count = () => Math.max(SETS, setsOf(cur().n).length, extra, Math.min(lastOf(cur().n).length, 10));
let extra = 0;

// The grey number: what you did last time, moved along if you changed the weight today.
function hint(i, k) {
  const L = lastOf(cur().n), T = setsOf(cur().n), prev = T[i - 1];
  if (k === 'r') return L[i]?.r ?? '';
  if (i && num(prev?.w) && (!L[i] || L[i].w === L[i - 1]?.w)) return prev.w;
  return L[i]?.w ?? '';
}
function paint() {
  const e = cur(), T = setsOf(e.n), L = lastOf(e.n), n = count();
  for (let i = 0; i < Math.max(n, rows.length); i++) {
    const row = rowAt(i), s = T[i] ?? { w: '', r: '' }, g = gain(s, L[i]);
    row.el.hidden = i >= n; row.el.classList.toggle('bw', !e.kg); row.w.box.hidden = !e.kg;
    if (i >= n) continue;
    for (const k of ['w', 'r']) {
      const f = row[k], v = s[k], on = document.activeElement === f.input, p = hint(i, k) || (on ? '' : '–');
      if (f.input.value !== v) f.input.value = v;
      f.input.placeholder = p; f.ghost.textContent = v || p || ' ';
      f.input.setAttribute('aria-label', `Set ${i + 1}, ${k === 'w' ? 'weight in kg' : 'reps'}`);
      f.box.classList.toggle('long', (v || p).length > 3); f.box.classList.toggle('longer', (v || p).length > 4); f.box.classList.toggle('none', !v && p === '–');
      f.badge.textContent = g?.on === k ? g.t : ''; f.badge.hidden = g?.on !== k;
    }
  }
  const l = focused(), end = l && l.i === n - 1 && l.k === 'r', to = following();
  $('next').textContent = end || (!l && finished(e.n)) ? to < 0 ? 'Done' : `Next: ${PLAN[day].ex[to].n}` : 'Next';
}
function drawLog() {
  const e = cur(), L = lastOf(e.n);
  $('back-to').textContent = PLAN[day].d; $('ex-name').textContent = e.n;
  $('ex-last').replaceChildren(...L.length ? [h('span', '', 'Last time'), ...L.map(score)] : ['First time logging this']);
  $('log-body').scrollTop = 0; paint();
}

// ---------- typing
const focused = () => { for (let i = 0; i < rows.length; i++) for (const k of ['w', 'r']) if (rows[i][k].input === document.activeElement) return { i, k }; return null; };
function put(i, k, v) {
  const n = cur().n, w = S.workouts[wid] ??= { day, at: Date.now(), ex: {} }, sets = w.ex[n] ??= [];
  while (sets.length <= i) sets.push({ w: '', r: '' });
  sets[i][k] = v;
  if (k === 'r' && v && cur().kg && !sets[i].w) sets[i].w = hint(i, 'w'); // reps typed straight away: keep the grey weight
  keep();
}
function type(i, k, input) {
  const v = clean(input.value, k === 'r');
  if (input.value !== v) input.value = v;
  put(i, k, v); paint();
}
const go = (i, k) => { const f = rowAt(i)[k].input; f.focus({ preventScroll: true }); rows[i].el.scrollIntoView({ block: 'nearest' }); };
function firstOpen() { const T = setsOf(cur().n); for (let i = 0; i < count(); i++) if (!did(T[i])) return [i, cur().kg && !T[i]?.w ? 'w' : 'r']; return null; }
function following() { // the next exercise that still needs doing, wrapping round to any you skipped
  const ex = PLAN[day].ex;
  for (let j = 1; j < ex.length; j++) { const i = (at + j) % ex.length; if (!finished(ex[i].n)) return i; }
  return -1;
}
function next() {
  const l = focused();
  if (!l) { const o = !finished(cur().n) && firstOpen(); if (o) return go(...o); }
  else {
    if (!setsOf(cur().n)[l.i]?.[l.k] && hint(l.i, l.k)) put(l.i, l.k, hint(l.i, l.k)); // Next on a grey number keeps it
    if (l.k === 'w') return go(l.i, 'r');
    if (l.i < count() - 1) return go(l.i + 1, cur().kg ? 'w' : 'r');
  }
  const to = following();
  if (to < 0) { document.activeElement?.blur(); history.back(); return; }
  trim(); at = to; extra = 0; history.replaceState({ at }, ''); drawLog(); const o = firstOpen(); if (o) go(...o);
}
function trim() { // drop sets that were added but never filled in
  const sets = S.workouts[wid]?.ex[cur().n]; if (!sets) return;
  while (sets.length && !sets.at(-1).w && !sets.at(-1).r) sets.pop();
  if (!sets.length) delete S.workouts[wid].ex[cur().n];
  if (!Object.keys(S.workouts[wid].ex).length) delete S.workouts[wid];
  keep();
}

// ---------- moving between screens
function open(i) {
  at = i; extra = 0; history.pushState({ at }, ''); tint(false); screen('log'); drawLog();
  const o = !finished(cur().n) && firstOpen(); if (o) go(...o); // same tap, so iOS opens the keypad
}
function close() { if (at < 0) return; trim(); document.activeElement?.blur(); at = -1; screen('day'); drawDay(); }
addEventListener('popstate', close);
$('back').onclick = () => history.back();
$('add-set').onclick = () => { extra = Math.min(count() + 1, 20); paint(); go(extra - 1, cur().kg ? 'w' : 'r'); };
$('next').onclick = next;
for (const b of ['next', 'add-set']) $(b).addEventListener('mousedown', e => e.preventDefault()); // don't drop the keypad

// Keep Next sitting on top of the keypad, and remember its height so it gets there straight away.
const vv = window.visualViewport;
let pad0 = Number(localStorage.getItem(KEY + '-keypad')) || 0;
function fit() {
  if (!vv) return;
  const full = document.documentElement.clientHeight, up = full - vv.height, typing = document.body.classList.contains('typing');
  if (typing && up > 150 && up !== pad0) { pad0 = up; try { localStorage.setItem(KEY + '-keypad', up); } catch {} }
  const show = typing ? Math.max(up, pad0) : 0;
  document.documentElement.style.setProperty('--vh', full - show + 'px');
  document.documentElement.style.setProperty('--top', Math.max(0, vv.offsetTop) + 'px');
  const l = typing && focused(); if (l) rows[l.i].el.scrollIntoView({ block: 'nearest' });
}
vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
document.addEventListener('visibilitychange', () => { // opened again on another day: go to today
  if (document.hidden || seen === ymd(new Date())) return;
  seen = ymd(new Date()); if (at >= 0) { trim(); at = -1; history.replaceState(null, ''); }
  day = today(); wid = idFor(day); if ($('install').hidden) { screen('day'); drawDay(); }
});

// ---------- backup
let tt = 0;
function toast(m) { if ($('backup').open) { $('backup-when').textContent = m; return; } const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 3500); }
const many = n => `${n} workout${n === 1 ? '' : 's'}`;
$('open-backup').onclick = () => {
  const n = Object.keys(S.workouts).length;
  $('backup-when').textContent = !n ? 'Nothing logged yet.' : S.backup ? `Last backup: ${new Date(S.backup).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.` : `${many(n)} logged, never backed up.`;
  $('do-backup').disabled = !n; $('do-backup').style.opacity = n ? '' : .35; $('backup').showModal();
};
$('close-backup').onclick = () => $('backup').close();
$('backup').onclick = e => { if (e.target === $('backup')) $('backup').close(); };
$('do-backup').onclick = async () => {
  const file = new File([JSON.stringify({ app: 'workout', workouts: S.workouts }, null, 1)], `workout-backup-${ymd(new Date())}.json`, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const a = h('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  } catch (e) { if (e.name !== 'AbortError') toast('Couldn’t save the backup.'); return; }
  S.backup = Date.now(); keep(); $('backup').close(); toast('Backup saved.');
};
$('do-restore').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let got; try { const j = JSON.parse(await f.text()); got = j?.app === 'workout' ? tidy(j.workouts) : null; } catch {}
  if (!got) return toast('That isn’t a workout backup.');
  const add = Object.keys(got).filter(id => !S.workouts[id]); // never overwrites what's on the phone
  for (const id of add) S.workouts[id] = got[id];
  if (!keep()) return;
  $('backup').close(); drawDay(); toast(add.length ? `${many(add.length)} restored.` : 'Everything in that backup is already here.');
};

// ---------- start. In Safari on an iPhone, ask for the Home Screen first: the two don't share saved workouts.
history.replaceState(null, '');
const iphone = /iPhone|iPod/.test(navigator.userAgent), installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
if (iphone && !installed) screen('install'); else { screen('day'); drawDay(); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
