# iCalendar

[iCalendar](https://datatracker.ietf.org/doc/html/rfc5545) (RFC 5545, `.ics`) is
the format calendar apps exchange. Calendars parses it with
[ical.js](https://github.com/kewisch/ical.js) 2.2.1 (MPL-2.0, vendored in
`vendor/ical.js@2.2.1`) and shows every time in **your** time zone.

## What is shown

| Component | Shown as |
| --- | --- |
| `VEVENT` | An event. `DTEND` or `DURATION` gives its length; a date-only `DTSTART` with no end lasts one day; a timed one with no end is an instant. |
| `VTODO` | A to-do on its `DUE` date (or `DTSTART`), titled ☐ or ☑ (`STATUS:COMPLETED`) and tagged `to-do`. |
| `VJOURNAL` | Skipped, with a note: it has no date to show. |
| `VTIMEZONE` | Used to convert times written in that zone. |

Event properties used: `SUMMARY` (title), `DESCRIPTION`, `LOCATION`, `URL`,
`CATEGORIES` (tags), `STATUS` (`CANCELLED` and `TENTATIVE` become tags), and
RFC 7986 `COLOR`. The calendar's `NAME` (or `X-WR-CALNAME`) is shown as a title,
and a calendar-level `COLOR` is the default event color.

## Repeating events

`RRULE`, `RDATE`, `EXDATE` and `RECURRENCE-ID` overrides are expanded by ical.js,
so the whole RFC 5545 rule language works, including `BYSETPOS`. Only the
repetitions needed for the month on screen are computed, so a daily rule that
began in 1900 is still fast. An override with a `RECURRENCE-ID` replaces its
occurrence and selects its own lines when clicked.

## Time zones

- `Z` (UTC) times and times with a `TZID` are converted to your zone.
- A `TZID` with a `VTIMEZONE` in the file uses that definition.
- A `TZID` without one is looked up in your browser's IANA zone data
  (`America/Chicago`, `Asia/Tokyo`, …). Common Windows names from Outlook
  (`Eastern Standard Time`, `W. Europe Standard Time`, …) are mapped to IANA.
- An unknown `TZID` is a warning, and its times are shown as written.
- Floating times (no `Z`, no `TZID`) and dates are shown as written.

## Marking dates with images

RFC 7986 `IMAGE` marks an event's date:

```
IMAGE;VALUE=URI;DISPLAY=BADGE:https://example.com/moon.jpg
```

`DISPLAY=BADGE` (the default) marks the day behind the event in Month and as a
thumbnail in Agenda. `GRAPHIC`, `FULLSIZE` and `THUMBNAIL` images are shown with
the event in Agenda. An inline `IMAGE;ENCODING=BASE64;VALUE=BINARY;FMTTYPE=image/png:…`
up to 48 KiB also works. `ATTACH;FMTTYPE=image/…:https://…` marks the date too.
URLs must use `https:`.

## Problems reported

- Text that is not iCalendar is an error at the offending line.
- A `VEVENT` without `DTSTART` is an error; it is skipped.
- A missing `UID` is noted. Both `DTEND` and `DURATION` is a warning.
- An unknown time zone, an insecure image URL, or an inline image without an
  image `FMTTYPE` is a warning.
- A recurring `VTODO` is shown once, with a note.

## Checked against an independent implementation

`tests/fixtures/ical/*.ics` cover dates, floating and UTC times, multi-day
events, weekly/monthly/yearly/daily rules with `COUNT`, `UNTIL`, `INTERVAL`,
`BYSETPOS`, `EXDATE` and `RDATE`, moved and shortened overrides, an embedded
`VTIMEZONE`, IANA zones and a DST change. `scripts/ical-reference.py` records
what Python's `icalendar` and `recurring-ical-events` expand them to, and the
unit tests require Calendars to produce the same occurrences.

## Known differences

- Alarms (`VALARM`), attendees and organizers are not shown.
- The document's own time zone cannot be chosen for display yet; times are
  always shown in yours.
