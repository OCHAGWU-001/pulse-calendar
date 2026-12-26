/* Pulse Calendar — pure date/event logic (browser + Node). No dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PulseCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const sameDay = (a, b) => keyOf(a) === keyOf(b);
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  /* 42-cell (6×7) month grid, weeks starting Sunday. */
  function monthGrid(year, month) {
    const first = new Date(year, month, 1);
    const start = addDays(first, -first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const date = addDays(start, i);
      return { date, key: keyOf(date), inMonth: date.getMonth() === month, day: date.getDate() };
    });
  }
  function weekOf(date) {
    const start = addDays(date, -date.getDay());
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }
  function shiftMonth(year, month, delta) {
    const d = new Date(year, month + delta, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  }
  /* Fixed-date Nigerian public holidays. Movable feasts (Eid, Easter) are
     announced yearly and intentionally not hard-coded. */
  const NG_HOLIDAYS = {
    '01-01': "New Year's Day", '05-01': 'Workers\u2019 Day', '06-12': 'Democracy Day',
    '10-01': 'Independence Day', '12-25': 'Christmas Day', '12-26': 'Boxing Day'
  };
  const holidayFor = key => NG_HOLIDAYS[key.slice(5)] || null;

  const CATEGORIES = {
    work:     { label: 'Work',     color: '#38bdf8' },
    study:    { label: 'Study',    color: '#a78bfa' },
    personal: { label: 'Personal', color: '#34d399' },
    health:   { label: 'Health',   color: '#fb7185' },
    money:    { label: 'Money',    color: '#fbbf24' },
    social:   { label: 'Social',   color: '#f472b6' }
  };

  function validateEvent(e) {
    const errors = [];
    if (!e || typeof e !== 'object') return ['Title is required.', 'A valid date is required.'];
    if (!String(e.title || '').trim()) errors.push('Title is required.');
    // Shape alone is not enough: reject impossible dates (2026-02-30,
    // 2026-13-01) that Date would silently roll into another month.
    const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.date || '');
    if (!dm || keyOf(new Date(+dm[1], +dm[2] - 1, +dm[3])) !== e.date)
      errors.push('A valid date is required.');
    const validTime = t => {
      const m = /^(\d{2}):(\d{2})$/.exec(t || '');
      return !!m && +m[1] <= 23 && +m[2] <= 59;
    };
    if (e.time && !validTime(e.time)) errors.push('Time must be HH:MM.');
    if (e.endTime && !validTime(e.endTime)) errors.push('End time must be HH:MM.');
    if (e.endTime && e.time && validTime(e.time) && validTime(e.endTime) && e.endTime <= e.time)
      errors.push('End time must be after start time.');
    if (e.category && !CATEGORIES[e.category]) errors.push('Unknown category.');
    return errors;
  }
  // Tolerate junk/imported rows (missing title/date) instead of throwing
  // mid-sort, which used to break upcoming/search for the whole list.
  const byDateTime = (a, b) =>
    String(a.date || '').localeCompare(String(b.date || '')) ||
    (a.time || '99:99').localeCompare(b.time || '99:99') ||
    String(a.title || '').localeCompare(String(b.title || ''));
  // Guard junk rows like upcoming/searchEvents do: a null imported row used
  // to throw here and blank the whole month/day view.
  const eventsOn = (events, key) => events.filter(e => e && e.date === key).sort(byDateTime);
  function upcoming(events, fromKey, limit = 8) {
    const n = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 8;
    return events.filter(e => e && e.date >= fromKey).sort(byDateTime).slice(0, n);
  }
  function searchEvents(events, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    return events.filter(e => e && [e.title, e.notes, e.location, CATEGORIES[e.category]?.label]
      .some(v => String(v || '').toLowerCase().includes(q))).sort(byDateTime);
  }
  /* Events starting within `withinMinutes` of `now` (for in-app reminders). */
  function dueSoon(events, now, withinMinutes = 60) {
    return events.filter(e => {
      if (!e || !e.time || !e.date) return false;
      const start = parseKey(e.date);
      const [h, m] = e.time.split(':').map(Number);
      start.setHours(h, m, 0, 0);
      const diff = (start - now) / 60000;
      return diff >= 0 && diff <= withinMinutes;
    }).sort(byDateTime);
  }
  function monthStats(events, year, month) {
    const prefix = `${year}-${pad(month + 1)}-`;
    const inMonth = events.filter(e => e && typeof e.date === 'string' && e.date.startsWith(prefix));
    const byCategory = {};
    for (const e of inMonth) byCategory[e.category || 'personal'] = (byCategory[e.category || 'personal'] || 0) + 1;
    return { total: inMonth.length, busyDays: new Set(inMonth.map(e => e.date)).size, byCategory };
  }
  // iCalendar (RFC 5545) export so events import into Google/Apple Calendar.
  const icsEscape = t => String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;')
    .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  function toICS(events, stamp) {
    const dt = (date, time) => date.replace(/-/g, '') + 'T' + (time || '09:00').replace(':', '') + '00';
    // No end time: default to one hour after the start (09:00-10:00 when
    // untimed) instead of a zero-duration event; rolls past midnight.
    const endOf = e => {
      if (e.endTime) return dt(e.date, e.endTime);
      if (!e.time) return dt(e.date, '10:00');
      const d = parseKey(e.date);
      const [h, m] = e.time.split(':').map(Number);
      d.setHours(h + 1, m, 0, 0);
      return dt(keyOf(d), `${pad(d.getHours())}:${pad(d.getMinutes())}`);
    };
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pulse Calendar//Isaac Ochagwu Ijachi//EN',
      'CALSCALE:GREGORIAN'];
    // Skip junk/imported rows (null, missing or impossible date) like the
    // other queries do: one bad row used to throw and kill the whole export.
    const valid = (Array.isArray(events) ? events : []).filter(e => {
      if (!e || typeof e !== 'object') return false;
      const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.date || '');
      return !!dm && keyOf(new Date(+dm[1], +dm[2] - 1, +dm[3])) === e.date;
    });
    for (const e of valid.sort(byDateTime)) {
      lines.push('BEGIN:VEVENT', `UID:${e.id || 'event'}@pulse-calendar`,
        `DTSTAMP:${stamp || '20260101T000000Z'}`,
        `DTSTART:${dt(e.date, e.time)}`,
        `DTEND:${endOf(e)}`,
        `SUMMARY:${icsEscape(e.title)}`);
      if (e.location) lines.push(`LOCATION:${icsEscape(e.location)}`);
      if (e.notes) lines.push(`DESCRIPTION:${icsEscape(e.notes)}`);
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }
  const prettyDate = key => {
    const d = parseKey(key);
    return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  };
  return { pad, keyOf, parseKey, addDays, sameDay, MONTHS, DAYS, monthGrid, weekOf,
           shiftMonth, holidayFor, NG_HOLIDAYS, CATEGORIES, validateEvent, byDateTime,
           eventsOn, upcoming, searchEvents, dueSoon, monthStats, prettyDate, toICS, icsEscape };
});
