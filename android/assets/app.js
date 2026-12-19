'use strict';
const C = window.PulseCore;
const $ = id => document.getElementById(id);
const STORE = 'pulse-calendar-events-v1';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function seed() {
  const t = new Date(), k = n => C.keyOf(C.addDays(t, n));
  return [
    { id: 'seed1', title: 'Plan the week', date: k(0), time: '09:00', endTime: '09:30', category: 'personal', location: '', notes: 'Pick top 3 priorities.' },
    { id: 'seed2', title: 'Study session', date: k(1), time: '18:00', endTime: '19:30', category: 'study', location: '', notes: '' },
    { id: 'seed3', title: 'Morning run', date: k(2), time: '06:30', endTime: '07:15', category: 'health', location: '', notes: '' }
  ];
}
let events;
try { events = JSON.parse(localStorage.getItem(STORE)) || seed(); } catch { events = seed(); }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(events)); } catch {} };

const now = new Date();
let view = 'month', cursor = { year: now.getFullYear(), month: now.getMonth() };
let selected = C.keyOf(now), editingId = null, query = '';

const catColor = e => (C.CATEGORIES[e.category] || C.CATEGORIES.personal).color;
const timeLabel = e => e.time ? e.time + (e.endTime ? '–' + e.endTime : '') : 'All day';

function eventItem(e, showDate) {
  const li = document.createElement('li');
  li.innerHTML = `<span class="bar" style="background:${catColor(e)}"></span>
    <span><b>${esc(e.title)}</b><small>${showDate ? esc(C.prettyDate(e.date)) + ' · ' : ''}${timeLabel(e)} · ${esc(C.CATEGORIES[e.category]?.label || 'Personal')}${e.location ? ' · ' + esc(e.location) : ''}</small>
    ${e.notes ? `<small>${esc(e.notes)}</small>` : ''}</span>`;
  li.onclick = () => openEditor(e);
  return li;
}
function fillList(ul, list, showDate, emptyText) {
  ul.innerHTML = '';
  if (!list.length) { ul.innerHTML = `<p class="empty">${emptyText}</p>`; return; }
  list.forEach(e => ul.appendChild(eventItem(e, showDate)));
}

function renderGrid() {
  const grid = $('grid');
  if (query) {
    $('title').textContent = `Results for “${query}”`;
    grid.innerHTML = '';
    const ul = document.createElement('ul'); ul.className = 'events';
    fillList(ul, C.searchEvents(events, query), true, 'No events match your search.');
    grid.appendChild(ul); return;
  }
  if (view === 'agenda') {
    $('title').textContent = 'Agenda';
    grid.innerHTML = '';
    const list = C.upcoming(events, C.keyOf(new Date()), 60);
    if (!list.length) grid.innerHTML = '<p class="empty">Nothing coming up. Add your first event!</p>';
    let lastDate = '';
    for (const e of list) {
      if (e.date !== lastDate) {
        lastDate = e.date;
        const h = document.createElement('div'); h.className = 'agenda-day';
        const hol = C.holidayFor(e.date);
        h.innerHTML = `<h4>${esc(C.prettyDate(e.date))}${hol ? ' · 🎉 ' + esc(hol) : ''}</h4>`;
        const ul = document.createElement('ul'); ul.className = 'events'; h.appendChild(ul);
        grid.appendChild(h); h._ul = ul; grid._ul = ul;
      }
      grid._ul.appendChild(eventItem(e, false));
    }
    return;
  }
  const cells = view === 'month'
    ? C.monthGrid(cursor.year, cursor.month)
    : C.weekOf(C.parseKey(selected)).map(d => ({ date: d, key: C.keyOf(d), inMonth: true, day: d.getDate() }));
  $('title').textContent = view === 'month'
    ? `${C.MONTHS[cursor.month]} ${cursor.year}`
    : `Week of ${C.prettyDate(cells[0].key)}`;
  grid.innerHTML = `<div class="dow">${C.DAYS.map(d => `<span>${d}</span>`).join('')}</div>`;
  const g = document.createElement('div'); g.className = view === 'week' ? 'weekgrid' : 'grid';
  const todayKey = C.keyOf(new Date());
  for (const cell of cells) {
    const dayEvents = C.eventsOn(events, cell.key);
    const hol = C.holidayFor(cell.key);
    const btn = document.createElement('button');
    btn.className = 'cell' + (cell.inMonth ? '' : ' out') + (cell.key === todayKey ? ' today' : '') + (cell.key === selected ? ' selected' : '');
    btn.innerHTML = `<span class="num">${cell.day}</span>` +
      (hol ? `<span class="hol">🎉 ${esc(hol)}</span>` : '') +
      dayEvents.slice(0, 3).map(e => `<span class="chip" style="background:${catColor(e)}">${e.time ? esc(e.time) + ' ' : ''}${esc(e.title)}</span>`).join('') +
      (dayEvents.length > 3 ? `<span class="more">+${dayEvents.length - 3} more</span>` : '') +
      `<span class="dotrow">${dayEvents.slice(0, 4).map(e => `<span class="dot" style="background:${catColor(e)}"></span>`).join('')}</span>`;
    btn.onclick = () => { selected = cell.key; cursor = { year: cell.date.getFullYear(), month: cell.date.getMonth() }; render(); };
    btn.ondblclick = () => openEditor(null, cell.key);
    g.appendChild(btn);
  }
  grid.appendChild(g);
}

function renderSide() {
  $('dayTitle').textContent = C.prettyDate(selected);
  const hol = C.holidayFor(selected);
  $('dayHoliday').hidden = !hol;
  if (hol) $('dayHoliday').textContent = '🎉 ' + hol + ' (Nigeria)';
  fillList($('dayEvents'), C.eventsOn(events, selected), false, 'No events this day — enjoy the space, or add one.');
  fillList($('upcoming'), C.upcoming(events, C.keyOf(new Date()), 6), true, 'Nothing coming up yet.');
  const s = C.monthStats(events, cursor.year, cursor.month);
  $('statsTitle').textContent = `${C.MONTHS[cursor.month]} ${cursor.year}`;
  $('statTotal').textContent = s.total; $('statBusy').textContent = s.busyDays;
  $('statCats').innerHTML = Object.entries(C.CATEGORIES).map(([key, cat]) => {
    const v = s.byCategory[key] || 0, pct = s.total ? Math.round(v / s.total * 100) : 0;
    return `<div class="catbar"><span>${cat.label}</span><span class="track"><span class="fill" style="display:block;width:${pct}%;background:${cat.color}"></span></span><span>${v}</span></div>`;
  }).join('');
  const due = C.dueSoon(events, new Date(), 60);
  $('reminder').hidden = !due.length;
  if (due.length) $('reminder').textContent = '⏰ Starting soon: ' + due.map(e => `${e.title} at ${e.time}`).join(' · ');
}
function render() { renderGrid(); renderSide(); }

function openEditor(event, dateKey) {
  editingId = event?.id || null;
  $('editorTitle').textContent = event ? 'Edit event' : 'New event';
  $('fTitle').value = event?.title || '';
  $('fDate').value = event?.date || dateKey || selected;
  $('fTime').value = event?.time || ''; $('fEnd').value = event?.endTime || '';
  $('fCategory').value = event?.category || 'personal';
  $('fLocation').value = event?.location || ''; $('fNotes').value = event?.notes || '';
  $('formError').textContent = '';
  $('deleteBtn').hidden = !event;
  $('editor').showModal(); $('fTitle').focus();
}

$('fCategory').innerHTML = Object.entries(C.CATEGORIES)
  .map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
$('legend').innerHTML = Object.values(C.CATEGORIES)
  .map(c => `<span><i style="background:${c.color}"></i>${c.label}</span>`).join('') +
  '<span>🎉 Nigerian public holiday</span>';

document.querySelectorAll('.views button').forEach(b => b.onclick = () => {
  view = b.dataset.view;
  document.querySelectorAll('.views button').forEach(x => x.classList.toggle('on', x === b));
  render();
});
$('prevBtn').onclick = () => { if (view === 'week') { selected = C.keyOf(C.addDays(C.parseKey(selected), -7)); const d = C.parseKey(selected); cursor = { year: d.getFullYear(), month: d.getMonth() }; } else cursor = C.shiftMonth(cursor.year, cursor.month, -1); render(); };
$('nextBtn').onclick = () => { if (view === 'week') { selected = C.keyOf(C.addDays(C.parseKey(selected), 7)); const d = C.parseKey(selected); cursor = { year: d.getFullYear(), month: d.getMonth() }; } else cursor = C.shiftMonth(cursor.year, cursor.month, 1); render(); };
$('todayBtn').onclick = () => { const t = new Date(); selected = C.keyOf(t); cursor = { year: t.getFullYear(), month: t.getMonth() }; render(); };
$('addBtn').onclick = () => openEditor(null);
$('addOnDay').onclick = () => openEditor(null, selected);
$('search').oninput = e => { query = e.target.value.trim(); renderGrid(); };
$('cancelBtn').onclick = () => $('editor').close();
$('deleteBtn').onclick = () => { events = events.filter(e => e.id !== editingId); save(); $('editor').close(); render(); };
$('editorForm').addEventListener('submit', ev => {
  ev.preventDefault();
  const e = { id: editingId || 'e' + Date.now().toString(36), title: $('fTitle').value.trim(),
    date: $('fDate').value, time: $('fTime').value, endTime: $('fEnd').value,
    category: $('fCategory').value, location: $('fLocation').value.trim(), notes: $('fNotes').value.trim() };
  const errors = C.validateEvent(e);
  if (errors.length) { $('formError').textContent = errors.join(' '); return; }
  events = editingId ? events.map(x => x.id === editingId ? e : x) : [...events, e];
  selected = e.date; const d = C.parseKey(e.date); cursor = { year: d.getFullYear(), month: d.getMonth() };
  save(); $('editor').close(); render();
});
$('exportBtn').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(events, null, 2)], { type: 'application/json' }));
  a.download = 'pulse-calendar-events.json'; a.click(); URL.revokeObjectURL(a.href);
};
$('icsBtn').onclick = () => {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([C.toICS(events, stamp)], { type: 'text/calendar' }));
  a.download = 'pulse-calendar-events.ics'; a.click(); URL.revokeObjectURL(a.href);
};
$('importFile').onchange = async e => {
  try {
    const list = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(list)) throw new Error('bad file');
    const clean = list.filter(x => !C.validateEvent(x).length)
      .map(x => ({ ...x, id: x.id || 'e' + Math.random().toString(36).slice(2, 9) }));
    events = clean; save(); render();
    alert(`Imported ${clean.length} events.`);
  } catch { alert('Could not import that file — it must be a Pulse Calendar JSON export.'); }
  e.target.value = '';
};
document.addEventListener('keydown', e => {
  if (e.key === 'n' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) openEditor(null);
});
save(); render();
setInterval(renderSide, 60000);
