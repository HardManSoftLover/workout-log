'use strict';
{
// ---------- the plan, Monday first. To add a day, fill in its `ex` list.
// kg: false means the exercise is logged as reps only.
// GOAL: this many reps on every set means the weight is ready to go up.
const SETS = 3, GOAL = 8, KEY = 'workout-v1';
const kg = n => ({ n, kg: true }), reps = n => ({ n, kg: false });
const PLAN = [
  { d: 'Monday', g: 'Chest, shoulders, biceps, abs', ex: [kg('Incline DB press'), kg('Machine chest fly'), kg('DB overhead press'), kg('DB lateral raise'), kg('DB incline curl'), kg('Hammer curl'), reps('Leg raise'), reps('Crunch')] },
  { d: 'Tuesday', g: 'Back, triceps, lower back', ex: [] },
  { d: 'Wednesday', g: 'Legs, biceps, abs', ex: [] },
  { d: 'Thursday', g: 'Shoulders, triceps, lower back', ex: [] },
  { d: 'Friday', g: 'Chest, back, abs', ex: [] },
  { d: 'Saturday', g: 'Arms, lower back', ex: [] },
  { d: 'Sunday', g: 'Rest day', ex: [], rest: true },
];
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
    const day = +id.slice(-1), plan = PLAN[day].ex;
    out[id] = { day, at: Number(w.at) || 0, all: typeof w.all === 'boolean' ? w.all : plan.length > 0 && plan.every(e => ex[e.n]?.filter(s => s.r > 0).length >= SETS), ex };
  }
  return out;
};
let S = { workouts: {}, backup: 0, level: 0 };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) S = { workouts: tidy(s.workouts), backup: Number(s.backup) || 0, level: Number(s.level) || 0 }; } catch {}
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
const ready = sets => sets.length >= SETS && sets.every(s => num(s.w) > 0 && num(s.r) >= GOAL);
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
function screen(id) { for (const s of ['home', 'day', 'log', 'four', 'past', 'install']) $(s).hidden = s !== id; }

function drawDay() {
  const p = PLAN[day], all = p.ex.length > 0 && p.ex.every(e => finished(e.n));
  $('day-name').textContent = p.d; $('day-date').textContent = dated(dateOf(day), { day: 'numeric', month: 'long' }); $('day-groups').textContent = p.g;
  $('day').classList.toggle('full', all); tint(all);
  const runs = [];
  p.ex.forEach((e, i) => {
    const sets = setsOf(e.n), n = sets.filter(did).length, ok = finished(e.n), top = best(sets), g = ok && gain(top, best(lastOf(e.n)), true);
    const row = h('button', 'row', h('span', '', e.n), ok ? h('span', 'val', g ? h('span', 'gain', g.t) : null, score(top)) : h('span', 'val', n ? h('i', '', `${n} of ${SETS} sets`) : e.kg && ready(lastOf(e.n)) ? h('i', '', 'Add weight') : null, arrow()));
    row.onclick = () => open(i);
    if (runs.at(-1)?.ok !== ok) runs.push({ ok, el: h('div', ok ? 'run done' : 'run') });
    runs.at(-1).el.append(row);
  });
  const panel = h('div', 'panel', ...runs.map(r => r.el));
  panel.style.setProperty('--n', p.ex.length || 1);
  if (!p.ex.length) panel.append(h('p', 'empty', h('b', '', 'No exercises yet'), `${p.d}’s exercises still need to be added.`));
  $('day-body').replaceChildren(panel);
  if (all) levelUp();
  for (const name of panel.querySelectorAll('.row > span:first-child')) { // never cut a name short: drop the badge's unit, then shrink
    const row = name.parentElement, badge = row.querySelector('.gain'), over = () => name.scrollWidth > name.clientWidth;
    if (over() && badge) badge.textContent = badge.textContent.split(' ')[0];
    if (over()) row.classList.add('tight');
  }
}
const dateOf = i => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - today() + i); };
function drawHome() {
  tint(false); drawBlock(); levelUp();
  $('home-date').textContent = dated(new Date(), { day: 'numeric', month: 'long' }); $('home-day').textContent = PLAN[today()].d;
  const logged = past(), runs = [];
  PLAN.forEach((p, i) => {
    const w = logged.find(w => w.id === idFor(i)), ok = !!S.workouts[idFor(i)]?.all, n = w ? w.ex.filter(e => e.sets.length >= SETS).length : 0;
    const row = h(p.rest ? 'div' : 'button', 'row weekday', h('span', '', h('b', '', p.d), h('small', '', w && !ok ? `${n} of ${p.ex.length} done` : p.g)),
      h('span', i === today() ? 'when now' : 'when', dateOf(i).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' })));
    if (i === today()) row.setAttribute('aria-current', 'date');
    if (ok) row.setAttribute('aria-label', `${p.d}, finished`);
    if (!p.rest) row.onclick = () => { history.pushState({ s: 'day', day: i }, ''); route(history.state); };
    if (runs.at(-1)?.ok !== ok) runs.push({ ok, el: h('div', ok ? 'run done' : 'run') });
    runs.at(-1).el.append(row);
  });
  $('week').replaceChildren(...runs.map(r => r.el));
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
  drawPoints();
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
  const n = cur().n, w = S.workouts[wid] ??= { day, at: Date.now(), all: false, ex: {} }, sets = w.ex[n] ??= [];
  while (sets.length <= i) sets.push({ w: '', r: '' });
  sets[i][k] = v;
  if (k === 'r' && v && cur().kg && !sets[i].w) sets[i].w = hint(i, 'w'); // reps typed straight away: keep the grey weight
  w.all = PLAN[day].ex.every(e => finished(e.n));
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
  trim(); at = to; extra = 0; history.replaceState({ s: 'log', day, at }, ''); drawLog(); const o = firstOpen(); if (o) go(...o);
}
function trim() { // drop sets that were added but never filled in
  const sets = S.workouts[wid]?.ex[cur().n]; if (!sets) return;
  while (sets.length && !sets.at(-1).w && !sets.at(-1).r) sets.pop();
  if (!sets.length) delete S.workouts[wid].ex[cur().n];
  if (!Object.keys(S.workouts[wid].ex).length) delete S.workouts[wid];
  keep();
}

// ---------- moving between screens
function route(to) { // to: { s: 'day' | 'log' | 'four' | 'past', day, at }, or nothing for home
  if (at >= 0) { trim(); document.activeElement?.blur(); at = -1; }
  const s = to?.s ?? 'home';
  if (s === 'day' || s === 'log') { day = to.day; wid = idFor(day); }
  screen(s);
  if (s === 'home') drawHome();
  else if (s === 'day') { drawDay(); $('day-scroll').scrollTop = 0; }
  else if (s === 'four') { tint(false); drawFour(); $('four-body').scrollTop = 0; }
  else if (s === 'past') { tint(false); filter(''); }
  else { at = to.at; extra = 0; shownPts = standing().now; tint(false); drawLog(); }
}
function open(i) {
  history.pushState({ s: 'log', day, at: i }, ''); route(history.state);
  const o = !finished(cur().n) && firstOpen(); if (o) go(...o); // same tap, so iOS opens the keypad
}
addEventListener('popstate', e => route(e.state));
$('day-back').onclick = () => history.back();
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
  seen = ymd(new Date()); if ($('install').hidden) { route(null); history.replaceState(null, ''); }
});

// ---------- points and levels, all worked out from the workouts themselves
const need = l => 250 * l * (l - 1); // points to reach a level: 500, 1,500, 3,000, 5,000...
const levelAt = p => { let l = 1; while (p >= need(l + 1)) l++; return l; };
function standing() {
  const all = past(), total = all.reduce((t, w) => t + w.pts, 0), now = all.find(w => w.id === (at < 0 ? idFor(today()) : wid))?.pts ?? 0;
  return { total, now, level: levelAt(total) };
}
const n0 = n => n.toLocaleString('en-IE');
function drawRank() {
  const r = standing(), from = need(r.level), span = need(r.level + 1) - from, pc = p => Math.max(0, Math.min(100, (p - from) / span * 100)) + '%';
  $('rank-level').textContent = `Level ${r.level}`;
  $('rank-next').textContent = `${n0(need(r.level + 1) - r.total)} to level ${r.level + 1}`;
  $('rank-was').style.width = pc(r.total - r.now); $('rank-now').style.width = pc(r.total);
}
function levelUp(r = standing()) { // shown once per level
  if (r.level <= S.level) return;
  const up = S.level > 0; S.level = r.level; keep(); if (up) showLevel();
}
function showLevel() {
  const r = standing();
  $('level-t').textContent = `Level ${r.level}`;
  $('level-next').textContent = `${n0(r.total)} points so far. ${n0(need(r.level + 1) - r.total)} more to level ${r.level + 1}.`;
  if (!$('level').open) $('level').showModal();
}
let shownPts = 0;
function drawPoints() {
  const p = standing().now, e = $('points');
  e.textContent = p ? `+${p}` : '';
  if (p > shownPts) { e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); }
  shownPts = p;
}
$('rank').onclick = showLevel;
$('close-level').onclick = () => $('level').close();
$('level').onclick = e => { if (e.target === $('level')) $('level').close(); };

// ---------- four weeks at a time: every weight should go up at least once
// A block starts the week you first train and lasts four weeks. The next one starts the next week you train.
const daysTo = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
function block() {
  const all = past().reverse(), monday = w => w.id.slice(0, 10), now = idFor(0).slice(0, 10);
  let from = '';
  for (const m of [...all.map(monday).filter(m => m < now), now]) if (!from || daysTo(from, m) >= 28) from = m;
  const weekOf = m => Math.floor(daysTo(from, m) / 7), seen = new Set();
  const lifts = PLAN.flatMap((p, day) => p.ex.filter(e => e.kg && !seen.has(e.n) && seen.add(e.n)).map(({ n }) => {
    const logs = all.flatMap(w => { const sets = w.ex.find(e => e.n === n)?.sets, top = sets ? num(best(sets).w) : 0; return top ? [{ week: weekOf(monday(w)), sets, top }] : []; });
    const inside = logs.filter(l => l.week >= 0 && l.week < 4), last = logs.at(-1), base = logs.filter(l => l.week < 0).at(-1)?.top ?? inside[0]?.top ?? 0;
    return { n, day, base, last, up: Math.max(0, (inside.at(-1)?.top ?? 0) - base), ready: !!last && ready(last.sets), weeks: [0, 1, 2, 3].map(i => Math.max(0, ...inside.filter(l => l.week === i).map(l => l.top))) };
  }));
  return { from, week: weekOf(now), lifts, trained: [0, 1, 2, 3].map(i => all.some(w => weekOf(monday(w)) === i)) };
}
function drawBlock() {
  const b = block(), up = b.lifts.filter(l => l.up).length, go = b.lifts.filter(l => l.ready).length;
  $('block-week').textContent = `Week ${b.week + 1} of 4`; $('block-level').textContent = `Level ${standing().level}`;
  $('block-bar').replaceChildren(...b.trained.map((t, i) => h('i', t ? 'on' : i === b.week ? 'now' : '')));
  $('block-up').textContent = `${up} of ${b.lifts.length} weights up`; $('block-ready').textContent = go ? `${go} ready for more` : '';
}
function drawFour() {
  const b = block(), [y, m, d] = b.from.split('-').map(Number), o = { day: 'numeric', month: 'long' };
  $('four-week').textContent = `Week ${b.week + 1} of 4`;
  $('four-dates').textContent = `${dated(new Date(y, m - 1, d), o)} to ${dated(new Date(y, m - 1, d + 27), o)}`;
  $('four-list').replaceChildren(...PLAN.flatMap((p, day) => {
    const lifts = b.lifts.filter(l => l.day === day);
    return lifts.length ? [h('h2', 'date', p.d), h('div', 'panel', ...lifts.map(l => {
      const low = l.last && Math.min(...l.last.sets.map(s => num(s.r))), n = l.last?.sets.length ?? 0;
      const state = !l.last ? 'Not logged yet' : l.ready ? 'Add weight' : n < SETS ? `${n} of ${SETS} sets` : `${low} of ${GOAL} reps`;
      let before = l.base;
      return h('div', 'lift', h('b', '', l.n), h('span', 'state', l.up ? h('span', 'gain', `+${show(l.up)} kg`) : null, h('span', l.ready ? 'go' : '', state)),
        h('span', 'tiles', ...l.weeks.map((w, i) => {
          const t = h('i', [i === b.week && 'now', w > before && 'more', !w && 'none'].filter(Boolean).join(' '), w ? show(w) : i < b.week ? '–' : '');
          t.setAttribute('role', 'img'); t.setAttribute('aria-label', `Week ${i + 1}: ${w ? show(w) + ' kg' : i > b.week ? 'to come' : 'nothing logged'}`);
          if (w) before = w; return t;
        })));
    }))] : [];
  }));
  drawRank();
}
$('block').onclick = () => { history.pushState({ s: 'four' }, ''); route(history.state); };
$('four-back').onclick = () => history.back();

// ---------- history: every workout by date, or one exercise over time
let only = '', shown = 0;
const PAGE = 40;
const when = (id, w) => { if (w.at > 1e12) return new Date(w.at); const [y, m, d] = id.split('/')[0].split('-').map(Number); return new Date(y, m - 1, d + w.day); };
function past() { // newest first, each exercise with what it beat the time before by
  const prev = {}, out = [];
  for (const [id, w] of Object.entries(S.workouts).sort((a, b) => a[0] < b[0] ? -1 : 1)) {
    const order = PLAN[w.day].ex.map(e => e.n), names = Object.keys(w.ex).filter(n => w.ex[n].some(did)).sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    const ex = names.map(n => { const sets = w.ex[n].filter(did), top = best(sets), g = prev[n] && gain(top, prev[n], true); prev[n] = top; return { n, sets, g }; });
    const pts = ex.reduce((t, e) => t + e.sets.length * 10 + (e.g ? 50 : 0), w.all ? 100 : 0);
    if (ex.length) out.push({ id, day: w.day, date: when(id, w), ex, pts });
  }
  return out.reverse();
}
const dated = (d, o) => d.toLocaleDateString('en-IE', { ...o, ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
function entry(tag, title, e) {
  return h(tag, 'entry', h('b', '', title), e.g ? h('span', 'gain', e.g.t) : null, h('span', 'did', ...e.sets.map(score)));
}
function drawPast() {
  const all = past(), names = [...new Set([...PLAN.flatMap(p => p.ex.map(e => e.n)), ...all.flatMap(w => w.ex.map(e => e.n))])].filter(n => all.some(w => w.ex.some(e => e.n === n)));
  if (!names.includes(only)) only = '';
  $('filters').hidden = !all.length;
  $('filters').replaceChildren(...['', ...names].map(n => {
    const b = h('button', 'chip', n || 'All'); b.setAttribute('aria-pressed', n === only); b.onclick = () => filter(n); return b;
  }));
  const list = only ? all.filter(w => w.ex.some(e => e.n === only)) : all, some = list.slice(0, shown), parts = [];
  if (!all.length) parts.push(h('div', 'panel', h('p', 'empty', h('b', '', 'Nothing logged yet'), 'Your workouts show up here as you log them.')));
  else if (only) parts.push(h('div', 'panel', ...some.map(w => entry('div', dated(w.date, { weekday: 'short', day: 'numeric', month: 'long' }), w.ex.find(e => e.n === only)))));
  else for (const w of some) parts.push(h('h2', 'date', h('em', '', `+${w.pts}`), PLAN[w.day].d, h('span', '', dated(w.date, { day: 'numeric', month: 'long' }))), h('div', 'panel', ...w.ex.map(e => { const b = entry('button', e.n, e); b.onclick = () => filter(e.n); return b; })));
  if (list.length > shown) { const b = h('button', 'text', 'Show older'); b.onclick = () => { shown += PAGE; drawPast(); }; parts.push(b); }
  $('past-list').replaceChildren(...parts);
}
function filter(n) {
  only = n; shown = PAGE; drawPast(); $('past-body').scrollTop = 0;
  const b = $('filters').querySelector('[aria-pressed=true]'); if (b) $('filters').scrollLeft = b.offsetLeft - ($('filters').clientWidth - b.offsetWidth) / 2;
}
$('open-past').onclick = () => { history.pushState({ s: 'past' }, ''); route(history.state); };
$('past-back').onclick = () => history.back();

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
  $('backup').close(); drawPast(); toast(add.length ? `${many(add.length)} restored.` : 'Everything in that backup is already here.');
};

// ---------- start. In Safari on an iPhone, ask for the Home Screen first: the two don't share saved workouts.
history.replaceState(null, '');
const iphone = /iPhone|iPod/.test(navigator.userAgent), installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
if (iphone && !installed) screen('install'); else route(null);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
