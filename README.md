# Pulse Calendar 📅

A fast, beautiful, **fully offline** calendar and planner — no account, no
tracking, your events never leave your device.


## Features

- **Month, week and agenda views** with colour-coded event chips
- **Create / edit / delete events** — title, date, start & end time, location, notes
- **Six colour categories** — Work, Study, Personal, Health, Money, Social
- **Nigerian public holidays** (fixed dates: New Year, Workers' Day, Democracy
  Day, Independence Day, Christmas, Boxing Day) marked with 🎉
- **Search** across titles, notes, locations and categories
- **Coming-up list** and an **in-app reminder banner** for events starting
  within the hour
- **Monthly stats** — event count, busy days and a per-category breakdown
- **Export / import JSON** so you can back up or move your events
- **Export .ics** (iCalendar) to import events into Google/Apple Calendar
- **Keyboard shortcut:** press `N` for a new event; double-click a day to add
  an event on it
- Responsive layout with a dot view on small screens

## Run it

Open `index.html` in any browser — that's it. No build step, no dependencies.
Events are stored in `localStorage` on your device.

An Android build (WebView wrapper, same offline app) lives in `android/`;
build it with `android/build-apk.sh` (needs JDK 17 + Android SDK build-tools 34).

## Tests

```bash
node tests/test_core.js     # 30 tests for the pure date/event logic
node tests/test_seasonal.js # 18 tests for the seasonal theme windows
```

All date maths (month grids, week boundaries, leap years, holidays, search,
due-soon reminders, stats) lives in `calendar-core.js`, shared by the web UI,
the Android app and the Node tests.

## Roadmap

- Recurring events (weekly classes, monthly bills)
- Movable-feast holidays (Eid, Easter) from an announced-dates list
- Notifications in the Android build
- Home-screen widget

Built by **Isaac Ochagwu Ijachi** 🇳🇬

## Portfolio
Part of Isaac Ochagwu Ijachi's daily app builds (Dec 2026): vanilla JS offline-first app, shared core logic, Node tests, Android APK.

## Version 1.1 — Christmas seasonal theme

A festive Christmas theme (seasonal banner with countdown, holiday colours
and gentle falling snow) appears automatically from **1 to 27 December** and
switches itself off on **28 December** — same shared `seasonal.js` on
Android and Windows, respecting reduced-motion settings. Core behaviour is
unchanged. Version notes: "New in version 1.1: a festive Christmas theme with a seasonal banner, holiday colours and gentle falling snow from 1 to 27 December. It switches off automatically on 28 December. Everything else works exactly as before."
