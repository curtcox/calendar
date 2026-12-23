# Calendars — development plan

A buildless, single-page editor that renders textual calendar descriptions,
the way [Sheets](https://github.com/curtcox/sheets) does for calculation
formats. The source, format, and view live in the URL; HashBin gives CID links.
It is built on [Fragment Kit](https://github.com/curtcox/Tools-for-pages-with-state-in-URL-fragments)
and follows its 256t principles (PRINCIPLES.md there).

Status: **agreed draft**. Decisions taken are recorded in §9; progress is tracked in
[TASKS.md](TASKS.md).

## 1. Goals

- Edit and render four formats: **Markwhen**, **Remind (`.rem`)**,
  **Calendar.txt**, and **iCalendar (`.ics`, RFC 5545)**.
- Mark dates with images given by URL, in every format, using each format's own
  idiom where one exists.
- Every standard Fragment Kit feature: URL state, full-screen source view,
  full-screen rendered view, split view, mobile tabs, local drafts, document
  library, Share, QR, HashBin Publish/CID loads, download, offline/PWA,
  feedback, and the gallery.
- A gallery of examples for each format, with rendered covers.
- Candid per-format guides that say which subset is supported.

- Convert any document between the four formats, and export to `.ics`.
- ACE editor with per-format highlighting; optional AI (Ask) from Fragment Kit's
  separate opt-in entry point.

Non-goals for v1: syncing with live calendar services (Google, CalDAV), editing
events by dragging in the rendered view, notifications/reminders that fire.

## 2. Architecture (mirrors Sheets)

```
index.html          app shell (Fragment Kit createShell + workspace panels)
gallery.html        Fragment Kit gallery page
src/app.js          wiring: editor, URL state, scheduler, views, share, HashBin
src/config.js       createConfig + DocumentType 'calendar'
src/formats/
  registry.js       metadata + dependency-free detect(); plugin()
  markwhen/  remind/  calendartxt/  ical/
src/model/
  calendar.js       normalized intermediate representation (IR)
  expand.js         recurrence expansion within a window
  images.js         image-URL validation and per-date resolution
src/render/
  month.js  agenda.js  year.js  timeline.js  week.js
src/convert/        IR → markwhen | remind | calendartxt | ical serializers
src/render/dom.js   the only DOM builder: text nodes, allowlisted attributes
src/workers/        parse/expand off the main thread, with deadline + abort
examples/<format>/{basic,typical,edge,error,images}.<ext>  + catalog.json
docs/formats/<format>.md, docs/url-format.md, docs/images.md
vendor/fragment-kit-v0.12.0/   pinned with tools/vendor-sync.mjs
vendor/<parsers>/             pinned, licensed, integrity-listed
tests/  (node unit, conformance, Playwright contracts + app specs)
```

### Format plugin contract

Each plugin exports `{ id, label, extensions, aceMode, detect, load, parse, docs }`.
`parse(src, { window, timeZone })` returns:

```js
{ calendar: IR, diagnostics: [{ line, column, severity, message }] }
```

Parsers are DOM-free and run in a worker. Renderers consume only the IR, so all
four formats get every view; a format may add a native view (Markwhen timeline).

### Intermediate representation

```js
{
  title, timeZone, weekStart,
  events: [{
    id, title, description,          // plain text; never raw HTML
    start, end, allDay,              // Temporal-like ISO strings
    recurrence,                      // normalized rule or null; expanded lazily
    tags: [], color, location, url,
    images: [{ url, alt, role }],    // role: 'mark' (date badge) | 'cover'
    source: { line, endLine },       // for click-to-source and diagnostics
  }],
  dateImages: [{ date | range, url, alt }],  // images that mark dates directly
  sections: [],                      // Markwhen groups/sections
}
```

### Rendered views

`?layout=` picks one, stored with the document:

| Layout | Notes |
| --- | --- |
| `month` (default) | Grid; image marks show as a cell background or badge |
| `agenda` | Chronological list, good on phones and for print |
| `year` | 12 mini-months; image marks as thumbnails |
| `week` | Time-of-day columns for timed events |
| `timeline` | Gantt-like ranges; the natural view for Markwhen |

Clicking an event or day selects its source lines in the editor (split view).

## 3. Formats

| Format | Engine | Image idiom |
| --- | --- | --- |
| Markwhen | Vendored official parser `@markwhen/parser` (MIT) as ESM | Event property `image: https://…`; frontmatter map for tags |
| Remind | Own JS subset interpreter now; WASM build of real `remind` later as an optional "exact" engine | `SPECIAL IMAGE https://…` (Remind passes unknown `SPECIAL`s to back ends) |
| Calendar.txt | Own parser (the spec is small) | Inline `![alt](https://…)` or `img:https://…` token on the day line |
| iCalendar | Vendored `ical.js` (MPL-2.0) for parsing and RRULE/TZ | RFC 7986 `IMAGE;VALUE=URI:https://…` (also read `ATTACH` with image FMTTYPE) |

Detection order for Auto: `BEGIN:VCALENDAR` → iCal; lines matching
`^\d{4}-\d\d-\d\d w\d\d ` → Calendar.txt; leading `REM`/`OMIT`/`SET` keywords →
Remind; otherwise Markwhen (its date-range-colon lines, or frontmatter).

Per-format notes:

- **Markwhen**: frontmatter, sections/groups, tags and colors, relative dates
  (`after !id`), recurrence (`every`), properties. Timeline view is the default
  layout for Markwhen documents.
- **Remind**: the language is large (expressions, functions, `SATISFY`, `IF`,
  `INCLUDE`). A JS subset would cover `REM` date specs, `*N` repeats, `+N`/`-N`
  deltas, `OMIT`, `SKIP/BEFORE/AFTER`, `UNTIL`/`THROUGH`, `AT`/`DURATION`,
  `MSG`/`MSF`/`CAL`, `SPECIAL COLOR`/`SHADE`/`MOON`, `SET` of simple values.
  `INCLUDE`, `RUN`, `shell()` are refused with a diagnostic. Conformance is
  checked against the real `remind -s`/`-p` output in CI. A later WASM build
  (GPL-2.0, sandboxed worker, loaded on demand) gives full fidelity; the subset
  stays the default so links never force the large download.
- **Calendar.txt**: one line per day, ISO-8601 date + `wNN` + weekday, free text
  with optional times. Diagnostics for wrong week number or weekday, unsorted or
  missing days. Supports the spec's "sort/grep" behaviors in the agenda view.
- **iCalendar**: VEVENT (and VTODO with DUE as a marker), RRULE/RDATE/EXDATE,
  VTIMEZONE, RECURRENCE-ID overrides, RFC 7986 `IMAGE`/`COLOR`/`NAME`.
  Line unfolding and escapes handled by ical.js.

## 4. Images marking dates

- Only `https:` URLs (and `data:image/*` under a size cap) are accepted; others
  produce a diagnostic. Rendered as `<img loading="lazy" referrerpolicy="no-referrer">`
  with `alt` text, never as CSS from source text.
- CSP: `img-src 'self' https: data:`; no other relaxation.
- Placement: per layout (cell background, badge, thumbnail on agenda rows).
  A broken image falls back to its alt text and a visible marker.
- Images load automatically, including in shared links and CIDs.
- Offline mode does not cache foreign images; gallery covers capture them at
  render time.

## 5. Document type and URL state

```js
type = { type: 'calendar', fileName: 'calendar.json',
  normalize(v) → { src, format: 'auto'|'markwhen'|'remind'|'calendartxt'|'ical',
                   view: 'split'|'source'|'preview',
                   calendar: { layout, anchor /* YYYY-MM or null */, weekStart, timeZone } } }
```

Loading precedence (as Sheets): **CID → fragment source → query source →
example → starter**. `anchor` null means "today"; examples and gallery covers
pin it so renders are deterministic. Unknown formats/layouts fall back with a
visible notice; invalid compressed links fail visibly; decode is size-bounded.

## 6. Cross-format conversion

Every plugin also gets `serialize(IR) → { src, losses }`. A **Convert to…** menu
re-encodes the current document and shows what could not be carried over
(e.g. Markwhen sections → Calendar.txt, Remind `OMIT` logic → ICS EXDATEs
expanded over a window, ICS time zones → Calendar.txt local times). Conversion
replaces the source as an ordinary, undoable edit. Recurrences are kept as rules
where the target can express them, otherwise expanded over a stated window.
Round-trip tests: each example → every format → back, comparing expanded
occurrences.

## 7. Phases

Whether each phase is done is tracked in [TASKS.md](TASKS.md), one task per
phase (`^scaffold` … `^remind-wasm`). Each phase ends green on `npm run check`, `npm test`, contracts and
Chromium/Firefox/WebKit browser tests, and is committed in small steps.

1. **Scaffold.** `package.json` (Node 22.12+), vendor Fragment Kit v0.12.0 with
   `vendor-sync`, config + DocumentType, shell with Share/QR/Download, split /
   source-only / preview-only views, mobile tabs, drafts, library, HashBin panel,
   offline service worker, feedback, file-size check, CI using the kit's
   reusable `test.yml@v4` and `pages.yml@v2`. Plain-text placeholder renderer.
2. **IR + renderers.** Month and agenda views, worker with deadline,
   click-to-source, image marks, month navigation. Rendering builds DOM only
   through `src/render/dom.js` (text nodes, allowlisted attributes, re-checked
   URLs) instead of sanitizing HTML. Year/week/timeline fall back to Month with a
   note until their phases. Unit tests on hand-built IR.
3. **Calendar.txt.** Parser, diagnostics, examples, guide. First end-to-end format.
   Goal lines (week/month/year/decade/century) became a `goals` list in the IR.
4. **iCalendar.** Vendored ical.js 2.2.1, expansion within the window
   (parsers now receive it), IANA/Windows/VTIMEZONE zones shown in the viewer's
   zone, RFC 7986 `IMAGE`/`COLOR`/`NAME`, VTODO. Five fixtures match Python
   `icalendar` + `recurring-ical-events`, rechecked in CI.
5. **Markwhen.** Official parser 1.3.1 bundled with the pinned esbuild
   (hash-checked), loaded only for Markwhen documents (all parsers now load
   lazily). Timeline layout (year axis, sections, repeated bars). Tag colors in
   Markwhen's palette, markdown and `image:` marks, links, locations, header and
   event time zones, repeats kept in wall-clock time, unreadable dates reported.
   Checked against the official parser's own placement of every documented form.
6. **Remind.** JS subset interpreter (date specs, back/delta/repeat,
   OMIT with SKIP/BEFORE/AFTER and contexts, FROM/UNTIL/THROUGH, AT/DURATION,
   bodies with calendar-mode % substitutions, SPECIAL COLOR/IMAGE, TAG/INFO,
   SET/[expr]/IF with a safe expression subset). INCLUDE/RUN refused. Four
   fixtures match real `remind -s` 06.03.09, built from checksummed source in CI.
7. **Gallery + docs.** 18 examples (4–5 per format: basic, typical,
   edge, problems, images), covers by the kit's gallery tool, four format guides,
   [format comparison](docs/formats/README.md), [URL format](docs/url-format.md).
   `tests/unit/gallery.test.js` keeps every format's range and clean rendering.
8. **Conversion + exports.** Serializers in `src/convert/` work from
   parsed occurrences over a stated period (shown month or year), grouping
   evenly spaced repeats back into rules. Convert dialog with loss report and an
   undoable replace, `.ics` export from any format, standalone HTML of the
   rendered view, print stylesheet. Every example round-trips through every
   format; exported `.ics` is checked with Python `icalendar`.
9. **ACE modes.** Ace 1.45.2 vendored (hash-pinned, strict-CSP mode with
   linked stylesheets, light and dark themes), modes for all four formats in
   `src/editor/modes.js`, diagnostics as gutter annotations, click-to-source
   selects in Ace, a plain textarea if Ace cannot load.
10. **Optional AI.** Ask panel with a per-format syntax guide in the
    DocumentType (`src/ai-type.js`), calendar settings as proposal settings, a
    calendar preview of proposals that never loads their pictures, refusal of
    proposals in another language, gallery suggestions from use cases, and
    `ai-suite.json` with site checks and good/bad references. Opt-in only; never
    called on link load. See [docs/ai.md](docs/ai.md).
11. **Year/week layouts, polish, accessibility pass**, deployment to
    `https://curtcox.github.io/calendar/` and live checks.
12. **Remind WASM engine** (optional "exact" mode).

Later: 256t embedding of calendars in other fleet apps.

## 8. Testing

- Node unit tests per parser and renderer, with golden IR snapshots.
- Conformance suites that run the reference tool on each example and compare
  expanded occurrences for a fixed window (remind, `mw`, python icalendar).
- Fragment Kit contract adapter: URL identity, sharing, QR round trip, drafts,
  HashBin callback, mobile layout, offline.
- Playwright app specs: views, layouts, images (including broken/blocked URLs),
  diagnostics, gallery links.

## 9. Decisions

- **Remind:** JS subset first; real `remind` as WASM later (phase 12).
- **Images:** load automatically; no click-to-load gate.
- **Deployment:** GitHub Pages, canonical `https://curtcox.github.io/calendar/`.
- **First release includes:** ACE editor, `.ics` export, full cross-format
  conversion, optional AI.
- **Time zones (default chosen, revisit if needed):** render in the viewer's
  zone. The toggle to the document's zone is not built yet.
