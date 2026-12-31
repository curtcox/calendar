# Calendars: work

The work list for this repository, in [Tasklines](https://github.com/curtcox/todo/blob/v0.2.0/docs/formats/tasklines.md):
the only record of what is done, in progress and left. Scope and design are in
[PLAN.md](PLAN.md); each phase below is described in its §7. Agents: see "Work tracking"
in [AGENTS.md](AGENTS.md).

Each phase ends green on `npm run check`, `npm test`, contracts and Chromium, Firefox and
WebKit browser tests, and is committed in small steps.

- @curt Owner can:decide,review,release,secrets
- @claude Coding agent can:js,tests,docs
- @fragmentkit Fragment Kit, in ../Tools-for-pages-with-state-in-URL-fragments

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
  - [ ] Year layout ^year-layout after:layout-table
  - [ ] Week layout ^week-layout after:layout-table
  - [ ] Accessibility pass ^a11y
    No automated accessibility check (axe) runs in the browser tests yet.
  - [x] Deploy to https://curtcox.github.io/calendar/ ^deploy
    Deploy workflow green since fde4b86 (2026-12-10); the site answers 200.
  - [ ] Live checks on the deployed site ^live-checks after:year-layout,week-layout,a11y
- [ ] Remind WASM engine, an optional "exact" mode ^remind-wasm after:remind

## Architecture

From the 2026-12-20 review: facts kept in more than one place, and boundaries kept only by convention.

- [ ] Keep each format and layout fact in one place ^one-place
  Parts are the fixes; the review's evidence is in their notes.
  - [ ] One descriptor per format ^format-descriptors
    src/formats/<id>/index.js exports id, label, extensions, MIME type, comment prefix, detection rule and priority, AI guide, Ace rules, lazy load and serialize; registry assembles them. Removes id checks at app.js:29,70, convert-dialog.js:56, editor/modes.js:100, ai-type.js:31.
    Keep descriptors light so parsers and libraries still load lazily. Generate the #format options instead of index.html:27-29.
  - [x] One table for layouts ^layout-table done:2026-12-31
    Replace LAYOUTS (document.js), RENDERED_LAYOUTS (pipeline.js), LAYOUT_NAMES (render/view.js), index.html options and the AI prompt list with one table: id, label, date window, nav step, renderer, shows goals.
    Removes the timeline branches in buildModel, renderView and app.js moveMonth. Do before year and week layouts.
    Done: src/layouts.js is the one table: id, label, days parsed, navigation step, goals and renderer. The menu, schema, pipeline, view and AI prompt read it, and nothing changed on screen. For ^year-layout and ^week-layout: give their entry those fields and a renderer; a week needs a step of its own, since STEP_MONTHS and the heading know only month and year, and the anchor is a month. Checked with the unit tests, npm run check, and the browser and contract tests in Chromium, WebKit, Pixel 7 and iPhone 14 on this machine; Firefox in CI only.
    commit 2fa43e7b5724779e3fee7bac376298bdf07585063fb51c741f8330924ff98ce1
  - [ ] Proposal previews hide pictures through a render option ^preview-pictures
    The AI preview strips images from the model inside app.js; make it a renderView option owned by src/render/.
  - [ ] One helper for a parse's combined diagnostics ^diagnostics-helper
    [...calendar.diagnostics, ...expanded.diagnostics] is rebuilt in pipeline.js, convert/index.js and ai-type.js.
  - [ ] Split app.js by concern ^split-app after:format-descriptors,layout-table
    Separate navigation and load state (one cancel function for the repeated loadRevision/cancelLoad/cancel sequence), shell actions, and the AI preview.
  - [ ] Tests that the format and layout tables agree ^table-tests after:format-descriptors,layout-table
    Every format has a parser, serializer, mode, guide and examples; every layout has a label and renderer; index.html and the AI prompt list the same ids.
- [ ] Tools that would have flagged these problems ^arch-tooling
  Each tool runs in npm run check, so CI and the deploy workflow refuse a build that fails it.
  - [ ] Survey and choose checking tools ^tool-survey
    Candidates: ESLint (max-len, max-statements-per-line, complexity, max-lines, no-restricted-syntax for format-id literals), jscpd (duplication), dependency-cruiser or eslint-plugin-boundaries (imports), knip (unused exports), tsc --checkJs with JSDoc for descriptor shapes, Prettier.
    Write up findings and current violations per tool; the owner approves new devDependencies.
  - [ ] Lint and format checks in npm run check ^lint after:tool-survey
  - [ ] Import-boundary rules in npm run check ^import-boundaries after:tool-survey
    render/ and model/ never import format modules; DOM code never imported by pipeline or workers; no format-id literal outside src/formats/.
  - [ ] Duplication detection in npm run check ^dup-check after:tool-survey
  - [ ] Type-check JSDoc shapes of descriptors and models ^typecheck after:tool-survey,format-descriptors
  - [ ] Release checklist runs the new checks ^release-gate after:lint,import-boundaries,dup-check,typecheck
    Confirm CI and the Pages deploy workflow run them and that README.md and AGENTS.md list them.

## Later

- [ ] Embed calendars in other fleet apps through 256t ^embedding
- [ ] Toggle rendering to the document's time zone ^zone-toggle needs:js
  Calendars render in the viewer's zone, a default chosen to revisit if needed (PLAN.md §9).
  Owner 2026-12-16 (asked in session): build it. The viewer's zone stays the default, and the choice is kept in the shared link

## Diagnostics

- [x] Fragment Kit releases "Report a problem" (its ^diag-kit) ^diag-ready who:fragmentkit #external done:2026-12-27
  Fragment Kit v0.12.0 is released (2026-12-23) with it
  Finished in Tools-for-pages-with-state-in-URL-fragments as ^diag-kit on 2026-12-23 (tasklines audit --fix)
- [x] "Report a problem": send a diagnostic log through SubEtha ^diagnostics needs:tests who:claude after:diag-ready done:2026-12-23
  Owner decisions 2026-12-22. An app sends a log only when the person agrees: they press "Report a problem", or accept the offer made after an error. They see exactly what will be sent first. Tokens, keys and message contents are always removed. Reports are encrypted on the sender's device; only the topic's owner, and agents the owner gives a read-only key, can read them. Everyone can report, signed in or not. An unpaid user can send 5 reports an hour and 20 a day from one device; a report sent in parts counts once.
  Take it from the pinned Fragment Kit release, set this app's topic in its configuration (none in a fork until its owner sets one), and record this app's own steps and errors. Leave out events, names and places. Test that reporting works signed out, that planted secrets are removed, and that nothing is sent without agreement. Disclose it where the app says what it sends.
  Claimed with --force: ^diag-ready is external and stays open here, but Fragment Kit v0.12.0 is released
  Fragment Kit v0.12.0: button, offer after errors, steps (opened a calendar, changed the view, converted, downloaded), docs/problem-reports.md. The kit's contract tests run here signed out against a fake relay: planted text, key and address are absent, nothing is sent before Send, no button without a topic. Chromium and phone size here; CI runs the rest. Off until the owner makes a topic (subetha reports init @you/calendar-reports) and sets feedback.problemReports in app-config.json.
  Now on Fragment Kit v0.12.1: an error is reported without its message when the document can't be read, and the report panel loads its QR code only when used
