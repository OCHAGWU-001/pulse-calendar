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
/* Edge cases added 23 Dec 2026: month/year boundaries, leap rules,
   impossible dates/times, .ics escaping/defaults, search/stats corners. */
t('validateEvent never throws on junk input (JSON import safety)', () => {
  for (const junk of [null, undefined, 42, 'x', []])
    assert.ok(C.validateEvent(junk).length, String(junk));
});
t('validation rejects impossible dates, accepts leap day', () => {
  for (const d of ['2026-02-30', '2026-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-12-00'])
    assert.ok(C.validateEvent({ title: 'X', date: d }).length, d);
  assert.deepStrictEqual(C.validateEvent({ title: 'X', date: '2028-02-29' }), []);
});
t('validation rejects impossible times and equal end time', () => {
  const base = { title: 'X', date: '2026-12-18' };
  assert.ok(C.validateEvent({ ...base, time: '24:00' }).length);
  assert.ok(C.validateEvent({ ...base, time: '12:60' }).length);
  assert.ok(C.validateEvent({ ...base, time: '10:00', endTime: '9pm' }).length);
  assert.ok(C.validateEvent({ ...base, time: '10:00', endTime: '10:00' }).length);
  assert.deepStrictEqual(C.validateEvent({ ...base, time: '23:59', endTime: '23:59' }).length, 1);
  assert.deepStrictEqual(C.validateEvent({ ...base, time: '00:00', endTime: '23:59' }), []);
});
t('month grid: month starting on Sunday, century leap rules, year tail', () => {
  const feb26 = C.monthGrid(2026, 1); // 1 Feb 2026 is a Sunday
  assert.strictEqual(feb26[0].key, '2026-02-01');
  assert.strictEqual(feb26.filter(c => c.inMonth).length, 28);
  assert.strictEqual(C.monthGrid(2000, 1).filter(c => c.inMonth).length, 29);
  assert.strictEqual(C.monthGrid(2100, 1).filter(c => c.inMonth).length, 28);
  const dec = C.monthGrid(2026, 11);
  assert.strictEqual(dec[41].key, '2027-01-09'); // grid tail crosses the year
  assert.strictEqual(C.monthGrid(2027, 0)[0].key, '2026-12-27');
});
t('addDays / keyOf / parseKey across month, year and leap boundaries', () => {
  assert.strictEqual(C.keyOf(C.addDays(C.parseKey('2026-12-31'), 1)), '2027-01-01');
  assert.strictEqual(C.keyOf(C.addDays(C.parseKey('2027-01-01'), -1)), '2026-12-31');
  assert.strictEqual(C.keyOf(C.addDays(C.parseKey('2028-02-28'), 1)), '2028-02-29');
  assert.strictEqual(C.keyOf(C.addDays(C.parseKey('2026-03-01'), -1)), '2026-02-28');
  assert.ok(C.sameDay(C.parseKey('2026-12-23'), new Date(2026, 11, 23, 23, 59)));
  assert.ok(!C.sameDay(C.parseKey('2026-12-23'), C.parseKey('2026-12-24')));
});
t('shiftMonth with multi-year deltas; weekOf on Sunday/Saturday', () => {
  assert.deepStrictEqual(C.shiftMonth(2026, 0, 13), { year: 2027, month: 1 });
  assert.deepStrictEqual(C.shiftMonth(2026, 11, -13), { year: 2025, month: 10 });
  assert.deepStrictEqual(C.shiftMonth(2026, 5, 0), { year: 2026, month: 5 });
  assert.strictEqual(C.keyOf(C.weekOf(new Date(2026, 11, 13))[0]), '2026-12-13'); // Sunday itself
  assert.strictEqual(C.keyOf(C.weekOf(new Date(2026, 11, 19))[6]), '2026-12-19'); // Saturday itself
});
t('all six fixed holidays resolve, ordinary days do not', () => {
  assert.strictEqual(C.holidayFor('2027-01-01'), "New Year's Day");
  assert.strictEqual(C.holidayFor('2027-05-01'), 'Workers\u2019 Day');
  assert.strictEqual(C.holidayFor('2027-06-12'), 'Democracy Day');
  assert.strictEqual(C.holidayFor('2027-12-26'), 'Boxing Day');
  assert.strictEqual(C.holidayFor('2028-02-29'), null);
});
t('search covers notes/location case-insensitively, tolerates odd rows', () => {
  const rows = [
    { id: 'a', title: 'Meet', date: '2026-12-21', location: 'Bauchi GRA', notes: 'Bring the FILE' },
    { id: 'b', title: 'Gym', date: '2026-12-21', category: 'bogus' }
  ];
  assert.deepStrictEqual(C.searchEvents(rows, 'bauchi').map(e => e.id), ['a']);
  assert.deepStrictEqual(C.searchEvents(rows, 'file').map(e => e.id), ['a']);
  assert.deepStrictEqual(C.searchEvents(rows, 'zzz'), []);
  assert.deepStrictEqual(C.searchEvents([], 'x'), []);
});
t('monthStats: empty month, default category, no month-prefix bleed', () => {
  assert.deepStrictEqual(C.monthStats(ev, 2027, 0), { total: 0, busyDays: 0, byCategory: {} });
  const rows = [
    { id: 'a', title: 'Jan', date: '2026-01-15' },
    { id: 'b', title: 'Oct', date: '2026-10-15' },
    { id: 'c', title: 'Jan2', date: '2026-01-15', category: 'work' }
  ];
  const s = C.monthStats(rows, 2026, 0);
  assert.strictEqual(s.total, 2); assert.strictEqual(s.busyDays, 1);
  assert.strictEqual(s.byCategory.personal, 1); assert.strictEqual(s.byCategory.work, 1);
});
t('upcoming default limit is 8 and today is included', () => {
  const rows = Array.from({ length: 10 }, (_, i) =>
    ({ id: String(i), title: 'E' + i, date: '2026-12-23', time: '0' + i + ':00' }));
  assert.strictEqual(C.upcoming(rows, '2026-12-23').length, 8);
  assert.strictEqual(C.upcoming(rows, '2026-12-24').length, 0);
});
t('dueSoon boundaries: exactly now, exactly at window edge, past midnight', () => {
  const rows = [
    { id: 'now', title: 'A', date: '2026-12-23', time: '23:45' },
    { id: 'edge', title: 'B', date: '2026-12-24', time: '00:45' },
    { id: 'late', title: 'C', date: '2026-12-24', time: '00:46' },
    { id: 'past', title: 'D', date: '2026-12-23', time: '23:44' },
    { id: 'untimed', title: 'E', date: '2026-12-24', time: '' }
  ];
  const now = new Date(2026, 11, 23, 23, 45);
  assert.deepStrictEqual(C.dueSoon(rows, now, 60).map(e => e.id), ['now', 'edge']);
});
t('icsEscape escapes backslash first, then ; , and newlines', () => {
  assert.strictEqual(C.icsEscape('a\\b;c,d\ne\r\nf'), 'a\\\\b\\;c\\,d\\ne\\nf');
  assert.strictEqual(C.icsEscape(''), '');
  assert.strictEqual(C.icsEscape(null), '');
});
t('toICS defaults: untimed 09:00-10:00, timed +1h, rolls past midnight', () => {
  const ics = C.toICS([
    { id: 'u', title: 'Untimed', date: '2026-12-20' },
    { id: 't', title: 'Timed', date: '2026-12-20', time: '14:30' },
    { id: 'n', title: 'Night', date: '2026-12-31', time: '23:30' }
  ], '20261219T100000Z');
  assert.ok(ics.includes('DTSTART:20261220T090000\r\nDTEND:20261220T100000'));
  assert.ok(ics.includes('DTSTART:20261220T143000\r\nDTEND:20261220T153000'));
  assert.ok(ics.includes('DTSTART:20261231T233000\r\nDTEND:20270101T003000'));
  assert.ok(ics.endsWith('\r\n') && !/(?<!\r)\n/.test(ics)); // CRLF only
});
t('toICS of no events is still a valid empty calendar', () => {
  const ics = C.toICS([], '20261219T100000Z');
  assert.strictEqual(ics,
    'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n' +
    'PRODID:-//Pulse Calendar//Isaac Ochagwu Ijachi//EN\r\n' +
    'CALSCALE:GREGORIAN\r\nEND:VCALENDAR\r\n');
});
t('prettyDate on leap day and Christmas', () => {
  assert.strictEqual(C.prettyDate('2028-02-29'), 'Tue, 29 February 2028');
  assert.strictEqual(C.prettyDate('2026-12-25'), 'Fri, 25 December 2026');
});
t('junk rows never crash sorting, search, stats or dueSoon', () => {
  const rows = [
    { id: '2', title: 'B', date: '2026-12-24', time: '09:00' },
    { id: '1', date: '2026-12-24', time: '09:00' },          // no title
    null, {}, { id: '3', title: 'No date', notes: 'hello' }
  ];
  assert.deepStrictEqual(C.upcoming(rows, '2026-12-24').map(e => e.id), ['1', '2']);
  assert.deepStrictEqual(C.searchEvents(rows, 'hello').map(e => e.id), ['3']);
  assert.strictEqual(C.monthStats(rows, 2026, 11).total, 2);
  assert.deepStrictEqual(C.dueSoon(rows, new Date(2026, 11, 24, 8, 30), 60).map(e => e.id), ['1', '2']);
});
t('upcoming limit is clamped: 0, negative and NaN never slice from the end', () => {
  const rows = [{ id: '1', title: 'A', date: '2026-12-24' }, { id: '2', title: 'B', date: '2026-12-25' }];
  assert.strictEqual(C.upcoming(rows, '2026-12-24', 0).length, 0);
  assert.strictEqual(C.upcoming(rows, '2026-12-24', -1).length, 0);
  assert.strictEqual(C.upcoming(rows, '2026-12-24', NaN).length, 2); // falls back to default 8
});
t('eventsOn tolerates junk rows like the other queries', () => {
  const rows = [null, undefined, {}, { id: '1', title: 'A', date: '2026-12-25', time: '09:00' }];
  assert.deepStrictEqual(C.eventsOn(rows, '2026-12-25').map(e => e.id), ['1']);
  assert.deepStrictEqual(C.eventsOn(rows, '2026-12-26'), []);
});
t('toICS skips junk rows instead of killing the whole export', () => {
  const ics = C.toICS([null, undefined, {}, { id: 'x', title: 'No date' },
    { id: 'bad', title: 'Impossible', date: '2026-02-30' },
    { id: '1', title: 'Real', date: '2026-12-25', time: '09:00' }], '20261226T000000Z');
  assert.strictEqual((ics.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(ics.includes('SUMMARY:Real'));
  assert.ok(!ics.includes('Impossible'));
  assert.ok(C.toICS(null, '20261226T000000Z').includes('END:VCALENDAR'));
});
console.log(`\n${n} tests passed`);
