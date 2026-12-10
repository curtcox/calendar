# Calendar.txt

[Calendar.txt](https://terokarvinen.com/2021/calendar-txt/) (Tero Karvinen,
2021) keeps a calendar as one plain-text line per day, so `sort` and `grep`
work on it. Calendars reads the format as the original article describes it.
The article is informal; where it is silent, the choices below are this app's.

## Lines

| Line | Example | Meaning |
| --- | --- | --- |
| Day | `2027-03-01 w09 Mon  9-12 standup. 17 run` | Events on one day |
| Week goal | `2027-03-01 w09  Chapter 4 week` | A goal for that ISO week (no weekday) |
| Month goal | `2027-03  Draft chapters 4 and 5` | A goal for the month |
| Year goal | `2027  Ship the field guide` | A goal for the year |
| Decade, century | `202  PhD`, `20  World domination` | Goals for longer periods |

A day line is an ISO date, an ISO week number (`w01`–`w53`, weeks start on
Monday), a weekday, two spaces, then the day's events. Days with nothing on them
may be left as `2027-03-02 w09 Tue  ` or omitted. Goals appear above the grid
in Month and Agenda, broadest first; click one to select its line.

## Events

- Events end with a full stop (`.`), or are separated by `;`. The last full
  stop is optional.
- An event may start with a time: `9`, `09`, `0915`, `9:15`, or a range
  `9-12`, `14:15-16`, `8-1345`. A range that ends earlier than it starts runs
  past midnight (`22-02`).
- A range or a `H:MM` time in the middle of a sentence also starts a new event,
  as in the article's `9-11 John 12-16 architecture meeting`.
- `Z` marks a UTC time (`0600Z call`); it is shown in your local time.
- An event with no time is shown as an all-day event.
- Parentheses around an event, as in `(14-1545 +mp)`, are accepted.
- `+tags` and `@contexts` are kept as tags and shown in Agenda; `#` is not a
  tag marker in Calendar.txt.

## Marking days with images

Add an image link anywhere in a day line to mark that day. Either form works:

```
2027-03-18 w11 Thu  19 Mia's birthday dinner ![Birthday cake](https://example.com/cake.jpg)
2027-03-11 w10 Thu  Last snow walk img:https://example.com/snow.jpg
```

The image shows behind the day in Month and as a thumbnail in Agenda. The
image text is removed from the event's title. Images on goal lines are shown
next to the goal. Image URLs must use `https:` (or be a small `data:image`).

## Problems reported

Problems are listed under the calendar; click one to select its line.

- An invalid date (`2027-02-30`) is an error and the line is skipped.
- A week number or weekday that does not match the date is a warning; the date
  wins. Weekday names are recognized in English, Finnish, German, French,
  Spanish and Swedish abbreviations.
- A second line for the same day, and lines out of date order, are warnings
  (both stop `sort`/`grep` from working well). Both lines' events are shown.
- A number that is not a valid time (`25 hours`) is a warning and is read as text.
- Any other line is a warning and is ignored. Calendar.txt has no comments.
- A missing double space after the weekday is noted, not an error.

## Known differences

- A leading number is always read as a time, so write `three friends`, not
  `3 friends`, at the start of an event.
- A full stop followed by a space always ends an event, so `Dr. Lee` splits.
- Recurring events have no Calendar.txt syntax; write each day's line.
