# Markwhen

[Markwhen](https://markwhen.com) is a Markdown-like text format for timelines
([syntax docs](https://docs.markwhen.com)). Calendars reads it with the official
[`@markwhen/parser`](https://github.com/markwhen/parser) 1.3.1 (MIT), bundled
with its dependencies into `vendor/markwhen-parser@1.3.1/` (licenses in
`LICENSES`). Because the same parser is used, every date form Markwhen accepts
means the same thing here.

The parser loads only when a Markwhen document is shown.

```
---
title: Garden year
timezone: America/Chicago
#planning: blue
#growing: green
---

# Spring
2027-03-01/2027-04-10: Start seedlings indoors #growing
  id: seedlings
!seedlings 2 weeks: Harden off seedlings #growing
2027-04-20: Last frost ![snowflake](https://example.com/snow.jpg)

# Summer
2027-06-01 every 2 weeks x8: Feed the tomatoes #growing
2027-06-12 9am / 2027-06-12 11:30am: Garden tour
  location: Community garden
```

## Dates and times

- **Dates:** EDTF/ISO (`2027`, `2027-05`, `2027-05-03`, ranges with `/`), US
  slash dates (`05/03/2027`), casual dates (`3 May 2027`), and durations or
  dates relative to other events (`2 weeks`, `!id 1 week`, `after !id …`).
- **End dates:** an end written as a day, month or year includes that whole
  day, month or year. A date-only event is all-day; anything with a time is
  timed.
- **Time zones:** times use the header `timezone:` (or an event's own
  `timezone:` property) and are shown in **your** zone. With no zone given they
  are taken as your local time.
- **Repeats:** `every week for 4 weeks`, `every 2 weeks x8`, `every weekday`,
  `every day until 2027-06-01` and other `every …` forms repeat the event.
  - A repeat keeps its wall-clock time across daylight-saving changes in its
    own zone. (The parser's own `expand()` steps in UTC, which would move a 7pm
    event to 8pm.)
  - Only the repeats needed for the period on screen are shown, up to 20,000
    from the start.

## Sections, tags and colors

- **Sections:** `#` … `######` headings make sections and groups. Their names
  appear as headings in the Timeline layout.
- **Tags:** `#tags` on an event become its tags.
- **Colors:** the first tag colors the event. Header colors (`#work: blue`,
  `#work: "#3366cc"`, or `#work:` with an indented `color:`) use Markwhen's own
  palette for its named colors. Tags without a color get the next palette
  color, as in Markwhen.

## Marking dates with images

Markdown images in an event, `![alt](https://…)`, mark its date. So does an
`image:` property (a Calendars extension; Markwhen keeps it as data). URLs must
use `https:`.

## Other details

- **Links:** `[text](url)` keeps the text in the title and makes the first URL
  the event's link.
- **Locations:** `location:` and `locations: [a, b]` properties are shown in
  Agenda.
- **Progress:** a percentage such as `50%` becomes a tag.
- **Descriptions:** lines under an event that are not properties become its
  description.

## Layouts

**Timeline** is Markwhen's natural view. It shows the anchor month's year with
one row per event. Repeats appear as several bars on that event's row, rows are
grouped under their sections, and a line marks today. Previous and next move a
year at a time.

Month and Agenda show the same events on a calendar.

## Problems reported

- **Unreadable dates:** the parser silently treats an unreadable date (such as
  `2027-13-40`) as "now"; Calendars reports it as an error and skips the event.
- **Parser messages:** messages from the parser (for example an invalid time
  zone) are shown at their line.
- **Insecure images:** an image URL that is not `https:` is a warning.

## Known differences

- **Not used:** Markwhen header settings for its own apps (`view`, `edit`,
  `dateFormat` rules for display, `timeline:` view settings) are read by the
  parser but not used for display.
- **Long events:** events longer than the year on screen are clipped to it in
  Timeline.
