'use strict';
const assert = require('node:assert');
const C = require('../calendar-core.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('month grid is 42 cells, Dec 2026 starts Sun 29 Nov', () => {
  const g = C.monthGrid(2026, 11);
  assert.strictEqual(g.length, 42);
  assert.strictEqual(g[0].key, '2026-11-29');
  assert.strictEqual(g.filter(c => c.inMonth).length, 31);
  assert.strictEqual(g.find(c => c.key === '2026-12-18').day, 18);
});
t('leap February 2028 has 29 in-month days', () =>
  assert.strictEqual(C.monthGrid(2028, 1).filter(c => c.inMonth).length, 29));
t('weekOf returns Sunday..Saturday containing the date', () => {
  const w = C.weekOf(new Date(2026, 11, 18)); // Fri 18 Dec 2026
  assert.strictEqual(C.keyOf(w[0]), '2026-12-13');
  assert.strictEqual(C.keyOf(w[6]), '2026-12-19');
});
t('shiftMonth wraps years', () => {
  assert.deepStrictEqual(C.shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepStrictEqual(C.shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
});
t('Nigerian fixed holidays', () => {
  assert.strictEqual(C.holidayFor('2026-10-01'), 'Independence Day');
  assert.strictEqual(C.holidayFor('2026-12-25'), 'Christmas Day');
  assert.strictEqual(C.holidayFor('2026-12-18'), null);
});
const ev = [
  { id: '1', title: 'TS Academy class', date: '2026-12-18', time: '18:00', category: 'study' },
  { id: '2', title: 'Dentist', date: '2026-12-18', time: '09:30', category: 'health' },
  { id: '3', title: 'Pay rent', date: '2026-12-20', time: '', category: 'money' },
  { id: '4', title: 'Old', date: '2026-11-01', time: '10:00', category: 'work' }
];
t('eventsOn sorts by time, untimed last', () =>
  assert.deepStrictEqual(C.eventsOn(ev, '2026-12-18').map(e => e.id), ['2', '1']));
t('upcoming excludes past, respects limit', () =>
  assert.deepStrictEqual(C.upcoming(ev, '2026-12-18', 2).map(e => e.id), ['2', '1']));
t('search matches title and category label', () => {
  assert.strictEqual(C.searchEvents(ev, 'academy')[0].id, '1');
  assert.strictEqual(C.searchEvents(ev, 'money')[0].id, '3');
  assert.deepStrictEqual(C.searchEvents(ev, '  '), []);
});
t('dueSoon window', () => {
  const now = new Date(2026, 11, 18, 17, 15);
  assert.deepStrictEqual(C.dueSoon(ev, now, 60).map(e => e.id), ['1']);
  assert.deepStrictEqual(C.dueSoon(ev, now, 30), []);
});
t('validation catches bad input', () => {
  assert.ok(C.validateEvent({ title: '', date: '2026-12-18' }).length);
  assert.ok(C.validateEvent({ title: 'X', date: '18/12/2026' }).length);
  assert.ok(C.validateEvent({ title: 'X', date: '2026-12-18', time: '10:00', endTime: '09:00' }).length);
  assert.deepStrictEqual(C.validateEvent(ev[0]), []);
});
t('monthStats counts totals, busy days, categories', () => {
  const s = C.monthStats(ev, 2026, 11);
  assert.strictEqual(s.total, 3); assert.strictEqual(s.busyDays, 2);
  assert.strictEqual(s.byCategory.study, 1);
});
t('prettyDate', () => assert.strictEqual(C.prettyDate('2026-12-18'), 'Fri, 18 December 2026'));
t('toICS builds a valid iCalendar with escaping', () => {
  const ics = C.toICS([{ id: '9', title: 'Class; CCE, 512', date: '2026-12-20', time: '09:00',
    endTime: '11:00', location: 'ATBU', notes: 'Bring laptop' }], '20261219T100000Z');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART:20261220T090000'));
  assert.ok(ics.includes('SUMMARY:Class\\; CCE\\, 512'));
  assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
});
console.log(`\n${n} tests passed`);
