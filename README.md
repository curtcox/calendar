# Calendars

Calendars that can be annotated and shared. A buildless, single-page editor for
text calendars in **Markwhen**, **Remind**, **Calendar.txt** and **iCalendar**.
The whole calendar travels in its link; HashBin gives short content-addressed
links. Built on [Fragment Kit](https://github.com/curtcox/Tools-for-pages-with-state-in-URL-fragments)
v0.12.0. See [PLAN.md](PLAN.md) for scope and phases, and [TASKS.md](TASKS.md) for what
is done and left.

Status: **phase 10 (optional AI)**. The editor, views, sharing, QR,
HashBin, drafts, library, offline copy, feedback, optional AI and the
[gallery](https://curtcox.github.io/calendar/gallery.html) of 18 examples work.
All four formats render in Month, Agenda and Timeline layouts with recurrence,
goals, image marks and click-to-source. Any document converts to any other
format with a loss report, and exports as `.ics`, standalone HTML or print.
The source editor is Ace, with highlighting for each format and problems marked
in the gutter. Optional AI proposes changes you review as a calendar before
accepting ([how it works](docs/ai.md)).

## Documentation

- [Formats compared](docs/formats/README.md): what each format can say, and
  which to choose.
- Format guides: [Markwhen](docs/formats/markwhen.md),
  [Remind](docs/formats/remind.md) (a subset), [Calendar.txt](docs/formats/calendartxt.md),
  [iCalendar](docs/formats/ical.md).
- [Links and the URL format](docs/url-format.md): what a shared link contains,
  and how to write one by hand.
- [Optional AI](docs/ai.md): connecting a model, reviewing proposals, evaluation.
- [Reporting a problem](docs/problem-reports.md): from the menu or beside an error, signed in or
  not; nothing is sent until you have seen it and choose to send it.

## Run locally

Requires Node 22.12 or newer. No build step.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:4173/>. Any static server can serve the repository.

## Views

The workspace tabs choose **Source**, **Calendar**, **Ask** or **Split**; the
choice is kept in the link as `?view=source|calendar|ask` (Split omits it; see
[the URL format](docs/url-format.md)).
**Full screen** (in the toolbar, or More on phones) fills the screen with the
workspace. **Convert to…**, **Download .ics**, **Download HTML** and **Print**
are there too (see [Converting](docs/formats/README.md#converting)).

## Verify

```sh
npm test
npm run check
npx playwright install --with-deps chromium firefox webkit
npm run test:browser
npm run test:contracts   # with npm run dev running
python -m pip install -r tests/fixtures/ical/requirements.txt
python scripts/ical-reference.py --check
```

The last check re-derives the iCalendar fixtures' expected occurrences with
Python's `icalendar`; `node scripts/remind-reference.mjs --check` does the same
for the Remind fixtures with `remind` 06.03.09. The unit tests hold Calendars to
both recorded results.

After changing public files run `npm run offline`; after changing examples or
anything rendered run `npm run gallery` (with the dev server running; covers
render in America/Chicago). `npm run vendor` re-copies pinned libraries such as
ical.js from `node_modules` and rebuilds the Markwhen parser bundle with the
pinned esbuild; `npm run check` verifies both by hash.
