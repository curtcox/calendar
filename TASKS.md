# Calendars: work

The work list for this repository, in [Tasklines](https://github.com/curtcox/todo/blob/v0.1.0/docs/formats/tasklines.md):
the only record of what is done, in progress and left. Scope and design are in
[PLAN.md](PLAN.md); each phase below is described in its §7. Agents: see "Work tracking"
in [AGENTS.md](AGENTS.md).

Each phase ends green on `npm run check`, `npm test`, contracts and Chromium, Firefox and
WebKit browser tests, and is committed in small steps.

- @curt Owner can:decide,review,release,secrets
- @claude Coding agent can:js,tests,docs

## Phases

- [x] Scaffold ^scaffold
  Phase 1: package.json, Fragment Kit v0.8.1, config and DocumentType, shell, views, drafts, library, HashBin, offline, CI.
- [x] IR and renderers ^ir-renderers after:scaffold
  Phase 2: month and agenda views, worker with deadline, click-to-source, image marks.
- [x] Calendar.txt ^calendar-txt after:ir-renderers
- [x] iCalendar ^icalendar after:ir-renderers
  Five fixtures match Python icalendar and recurring-ical-events, rechecked in CI.
- [x] Markwhen ^markwhen after:ir-renderers
  Official parser 1.3.1, bundled and hash-checked; timeline layout.
- [x] Remind ^remind after:ir-renderers
  JS subset interpreter; four fixtures match real remind -s 06.03.09.
- [x] Gallery and docs ^gallery-docs after:calendar-txt,icalendar,markwhen,remind
- [x] Conversion and exports ^conversion after:gallery-docs
- [x] Ace modes ^ace after:calendar-txt,icalendar,markwhen,remind
- [x] Optional AI ^ai after:gallery-docs
  See docs/ai.md.
- [ ] Year and week layouts, polish, accessibility pass, deployment and live checks ^phase-11
  Year and week still fall back to Month with a note. "Polish" is not itemized: add parts for it as they are found.
  - [ ] Year layout ^year-layout
  - [ ] Week layout ^week-layout
  - [ ] Accessibility pass ^a11y
    No automated accessibility check (axe) runs in the browser tests yet.
  - [x] Deploy to https://curtcox.github.io/calendar/ ^deploy
    Deploy workflow green since fde4b86 (2026-12-10); the site answers 200.
  - [ ] Live checks on the deployed site ^live-checks after:year-layout,week-layout,a11y
- [ ] Remind WASM engine, an optional "exact" mode ^remind-wasm after:remind

## Later

- [ ] Embed calendars in other fleet apps through 256t ^embedding
- [ ] Toggle rendering to the document's time zone ^zone-toggle needs:js
  Calendars render in the viewer's zone, a default chosen to revisit if needed (PLAN.md §9).
  Owner 2026-12-16 (asked in session): build it. The viewer's zone stays the default, and the choice is kept in the shared link
