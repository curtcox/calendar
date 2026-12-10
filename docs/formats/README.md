# Formats compared

Calendars reads four plain-text calendar formats and draws them all with the
same layouts (Month, Agenda and Timeline). With **Format: Auto** the format is
detected in this order:

1. iCalendar: a `BEGIN:VCALENDAR` line.
2. Calendar.txt: day or goal lines.
3. Remind: lines starting with `REM`, `OMIT`, `SET`, …
4. Markwhen: anything else.

Pick the format in the editor to override detection.

| | [Markwhen](markwhen.md) | [Remind](remind.md) | [Calendar.txt](calendartxt.md) | [iCalendar](ical.md) |
| --- | --- | --- | --- | --- |
| **Made for** | Timelines and project plans | Rule-based personal reminders | A grep-able diary, one line per day | Exchange between calendar apps |
| **File** | `.mw` | `.rem` | `.txt` | `.ics` |
| **Read by** | Official `@markwhen/parser` 1.3.1 | Calendars' JS subset interpreter | Calendars' own parser | `ical.js` 2.2.1 |
| **Checked against** | The official parser's own dates | Real `remind -s` 06.03.09 | The Calendar.txt article's examples | Python `icalendar` + `recurring-ical-events` |
| **Dates** | ISO/EDTF, US slashes, casual ("3 May 2027") | Any mix of weekday, day, month, year; ISO | ISO, one per line | `DATE` / `DATE-TIME` |
| **Relative dates** | `after !id 2 weeks`, durations | Back `-N`/`--N`; "first Monday on or after" | – | – |
| **Times** | `9am`, `9:30am / 11am` | `AT 19:00 DURATION 1:30` | `9`, `0930`, `13-14`, `18:30-20` | `DTSTART`/`DTEND`/`DURATION` |
| **Time zones** | Header or event `timezone:` | – (floating) | `Z` for UTC | `TZID`, `VTIMEZONE`, Windows names |
| **Repeats** | `every week for 4 weeks`, `x8`, `until` | `*N`, missing date parts, `UNTIL`/`THROUGH` | – (one line per day) | Full `RRULE`, `RDATE` |
| **Exceptions** | – | `OMIT` with `SKIP`/`BEFORE`/`AFTER` | – | `EXDATE`, `RECURRENCE-ID` overrides |
| **Grouping** | `#` sections | – | Week/month/year goals | `CATEGORIES` |
| **Tags** | `#tag` | `TAG` | `+project`, `@context` | `CATEGORIES`, `STATUS` |
| **Colors** | Header tag colors | `SPECIAL COLOR r g b` | – | RFC 7986 `COLOR` |
| **Image marks** | `![alt](https://…)`, `image:` | `SPECIAL IMAGE https://…` | `![alt](https://…)`, `img:https://…` | RFC 7986 `IMAGE`, image `ATTACH` |
| **Logic** | – | `SET`, `[expr]`, `IF`/`ELSE` (safe subset) | – | – |
| **To-dos** | `- [ ]` lists in descriptions | – | – | `VTODO` (☐/☑) |
| **Natural layout** | Timeline | Month | Agenda | Month |

## Choosing a format

- **Markwhen:** a plan or history where ranges and their order matter.
- **Remind:** rules like "the last Monday of the month, moved off holidays".
- **Calendar.txt:** a journal you can `grep` and `sort`.
- **iCalendar:** to bring in or check what another calendar app exported.

## Converting

**Convert to…** (in the toolbar, or More on phones) re-encodes the current document in another format. The
dialog shows the converted text and a list of what the target could not carry
over; **Replace source** puts it in the editor as one edit (Undo restores the
original), and **Download** saves it instead.

Conversion works on what the calendar shows, not on the source's syntax: the
document is parsed and expanded over a stated period (the shown month or its
whole year), and the occurrences are written back out.

- **Repeats.** Evenly spaced repeats (every N days or weeks, or every N months on
  the same day) become one rule where the target has rules: `RRULE` with `COUNT`
  in iCalendar, `every … xN` in Markwhen, `*N UNTIL` or a day of the month with
  `FROM … UNTIL` in Remind. Weekday patterns become one weekly rule per weekday.
  Anything else (Remind `OMIT` and `SKIP` logic, nth-weekday rules, exceptions)
  is written as separate dated items. Either way the rules cover only the
  period, and the loss report says so.
- **Calendar.txt** has no rules or ranges, so every repeat and every day of a
  multi-day event is a line of its own, and every day of the period gets a line.
- **Times** are written as local wall-clock times in your time zone. iCalendar
  output names the zone with `X-WR-TIMEZONE`; Markwhen with `timezone:`; Remind in
  a comment.
- **Goals** (Calendar.txt) become all-day ranges tagged `goal` in iCalendar and
  Markwhen, and comments in Remind. **Pictures marking a date** stay date marks
  in Remind (`SPECIAL IMAGE`), Markwhen and Calendar.txt, and become all-day
  events with an `IMAGE` in iCalendar.
- **Sections** become categories (iCalendar), headings (Markwhen), comments
  (Remind) or `+tags` (Calendar.txt). **Colors** need a tag in Markwhen, red,
  green and blue in Remind, and a CSS color name in iCalendar; Calendar.txt drops
  them.
- Text that means something in the target is escaped: `%` and `[` in Remind,
  `;` `,` `\` in iCalendar, `#` in Markwhen titles, full stops and semicolons in
  Calendar.txt (which separate events there).
- Lines with errors in the source are not converted; the report counts them.

**Download .ics** exports any format as iCalendar over the shown year
(an iCalendar source downloads unchanged). **Download HTML** saves the rendered
view as a standalone page with its styles and no scripts, and **Print** uses a
print stylesheet that keeps only the calendar (month weeks and agenda days are
not split across pages).

The round trip is tested: every gallery example is converted to every format,
parsed back, and must show the same occurrences and picture marks
(`tests/unit/convert.test.js`). Exported `.ics` files are also read back by
Python `icalendar` with `recurring-ical-events`.
