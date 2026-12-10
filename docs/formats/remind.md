# Remind

[Remind](https://dianne.skoll.ca/projects/remind/) is a sophisticated reminder
language ([man page](https://dianne.skoll.ca/projects/remind/man/remind.html)).
Calendars interprets a **subset** of it in JavaScript and fills the calendar
the way `remind -s` does: each reminder appears on every day it triggers. A
build of the real `remind` for exact results is planned (phase 12).

```
OMIT 26 Mar 2027
OMIT Sat Sun
REM Mon AT 19:00 MSG Take out the recycling
REM Thu 1 MSG Book club (first Thursday)
REM Mon 1 --7 MSG Last Monday of the month
REM 15 BEFORE MSG Payday (moved before weekends)
REM 1 Apr -3 MSG Report due three working days before April
REM 2027-03-06 *14 MSG Farmers market
REM 24 Mar SPECIAL COLOR 200 60 120 Grandma's birthday
REM 24 Mar SPECIAL IMAGE https://example.com/cake.jpg Birthday cake
```

## What the subset covers

- **Date specs:** weekdays, day of month, month and year in any order, plus
  ISO dates (`2027-03-06`, `2027-03-06@19:00`).
  - A weekday together with a day means "the first such weekday on or after
    that day" (`REM Thu 1`).
  - Missing parts repeat: `REM 1` is monthly, `REM 15 Mar` yearly.
  - `REM` may be left out when a line starts with a date or `MSG`.
- **Back:** `-N` counts back N days, skipping omitted days; `--N` counts back N
  plain days.
- **Delta:** `+N` advance warnings are accepted and, as in calendar mode, not
  shown.
- **Repeats:** `*N` repeats every N days from a full date.
- **Date limits:** `UNTIL`, `THROUGH` (implies `*1`) and `FROM` limit the
  dates. `SCANFROM` is accepted.
- **Omitted days:**
  - Global `OMIT` takes yearly dates, dated days, ranges (`THROUGH`) and
    weekdays.
  - `PUSH-OMIT-CONTEXT`, `POP-OMIT-CONTEXT` and `CLEAR-OMIT-CONTEXT` are
    supported.
  - A reminder can add local weekday omits (`OMIT Sat Sun`), and `SKIP`,
    `BEFORE` or `AFTER` decide what happens on an omitted day.
  - An `OMIT` applies to the reminders after it, as in `remind`.
- **Times:** `AT 19:00` or `AT 7:00pm`, and `DURATION 1:30`. Alarm deltas
  after `AT` are accepted.
- **Bodies:** `MSG`, `MSF` and `CAL`.
  - `%"…%"` selects the calendar text.
  - `%` substitutions take their calendar-mode values (`%b` is "today", `%w`
    the weekday, `%d%s` "5th", `%2` "at 2:05pm", …).
- **Extras:** `TAG` adds tags, and `INFO "…"` becomes the description.
  `ONCE`, `PRIORITY`, `SCHED`, `WARN` and similar flags are accepted.
- **Variables and conditionals:** `SET`, `UNSET`, `[expr]` and
  `IF`/`ELSE`/`ENDIF`. Expressions support numbers, strings, variables and
  operators (`+ - * / %`, comparisons, `&& || !`).
- **Specials:** `SPECIAL COLOR r g b text` colors a reminder.

## Marking dates with images

`SPECIAL IMAGE https://… [alt text]` marks the date with a picture.

- Real `remind` passes unknown specials such as this on to back ends; `remind
  -s` itself leaves them out, so they never conflict.
- URLs must use `https:`.

## Refused and unsupported

- **Refused:** `INCLUDE`, `SYSINCLUDE`, `DO`, `INCLUDECMD` and `RUN`. A shared
  calendar must not read files or run programs.
- **Not supported:** functions (`[upper(x)]`, `trigger()`, `shell()`), `FSET`,
  `SATISFY` and `IFTRIG`.
  - A line that needs them is reported and skipped.
  - An expression in a message is left as written.
- **Not shown:** `SPECIAL SHADE`, `SPECIAL MOON`, `PS` and `PSFILE` are noted.
- **Times that depend on now:** `%1`, `%@` and `%#` depend on the current
  time and are left out.

## Checked against the real remind

`tests/fixtures/remind/*.rem` cover date specs, omits with
`SKIP`/`BEFORE`/`AFTER` and back, repeats and limits, and message bodies with
specials, tags, variables and conditionals.

- `scripts/remind-reference.mjs` records what `remind -s2 -b2` 06.03.09 shows
  for March–April 2027.
- The unit tests require the same reminders on the same days at the same
  times.
- CI builds `remind` 06.03.09 from its checksummed source and re-records the
  results.
