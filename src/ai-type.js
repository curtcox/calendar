import { detect, resolveFormat } from './formats/registry.js';
import { normalize } from './document.js';
import { LAYOUT_IDS } from './layouts.js';
import { parseCalendar } from './pipeline.js';
import { dayFromParts, parseMonth, formatDay, MINUTES_PER_DAY } from './model/dates.js';
// What the optional AI is told about calendar documents, how proposals are
// checked before review, and named checks for evaluation suites (ai-suite.json).
// The model never sees anything but the document and the request; it has no tools.

export const DESCRIBE = `A calendar document. src is calendar text; calendar.format names its language ("auto" means detected). \
Keep the document's language and its syntax; never switch formats unless asked. Preserve unrelated lines exactly. \
calendar.layout is ${LAYOUT_IDS.join('|')}; calendar.anchor is YYYY-MM or null; calendar.weekStart is 0 or 1. \
To change these, return "settings":{"calendar":{…}} with all four fields (format, layout, anchor, weekStart).
Markwhen: optional "---" header (title:, timezone:, #tag: color). One event per line, "DATE: title #tag". \
Dates: 2027-03-04, 2027-03-04 9am, 2027-03-04 09:30 / 2027-03-04 11:00, ranges 2027-03-04/2027-03-06. \
Repeats: "every week for 5 weeks", "every month x3". "# Heading" starts a section; indented lines are details (location: …). \
Picture: ![alt](https://…) in the title marks the date.
Remind: lines "REM <date spec> [AT 19:00 [DURATION 1:00]] [TAG t] MSG text". Date specs: "Mon", "15", "15 Mar", "15 Mar 2027", \
"2027-03-15", "Mon 1" (first Monday), "*7" repeat, "+3" warning, "-1" back, "OMIT 25 Dec", "SKIP|BEFORE|AFTER", "UNTIL date", "THROUGH date". \
Comments start with # or ;. Color: "SPECIAL COLOR r g b text". Picture: "REM 24 Mar SPECIAL IMAGE https://… alt".
Calendar.txt: one line per day "2027-03-02 w09 Tue  event. 13-14 event +tag"; times (9, 13-14, 18:30-20) start events; \
". " separates events; goal lines "2027-03  goal" or "2027-03-01 w09  goal"; picture ![alt](https://…).
iCalendar (RFC 5545): BEGIN:VCALENDAR/VEVENT blocks with UID, DTSTAMP, DTSTART, DTEND or DURATION, SUMMARY, RRULE, EXDATE, \
CATEGORIES, COLOR, IMAGE;VALUE=URI;DISPLAY=BADGE:https://…; escape , ; \\ in text.
Pictures must be https URLs. Never add scripts, HTML or tracking links.`;

// Synchronous screening before review; the application's normalize runs first.
// A proposal whose text is clearly in another format than the one it names is refused.
export function validate(doc) {
  if (doc.calendar.format === 'auto' || !doc.src.trim()) return true;
  const detected = detect(doc.src);
  return !((detected === 'ical' || detected === 'calendartxt') && detected !== doc.calendar.format);
}

// The period checks look at: the anchor month's year, or the year of `expected.year`.
function yearOf(doc, expected) {
  const year = expected?.year ?? parseMonth(doc.calendar.anchor ?? '')?.year ?? new Date().getFullYear();
  return { fromDay: dayFromParts(year, 1, 1), toDay: dayFromParts(year + 1, 1, 1) };
}
async function parsed(doc, expected) { const window = yearOf(doc, expected); return { window, ...(await parseCalendar(normalize(doc), window)) }; }
const errors = ({ calendar, expanded }) => [...calendar.diagnostics, ...expanded.diagnostics].filter(item => item.severity === 'error');
const occurrences = ({ calendar, expanded }) => expanded.occurrences.map(item => ({ day: formatDay(Math.floor(item.start / MINUTES_PER_DAY)), title: calendar.events[item.event].title }));

export const CHECKS = {
  // The document parses with no errors.
  parses: async ({ document }) => errors(await parsed(document)).length === 0,
  // The language did not change.
  sameFormat: async ({ base, document }) => resolveFormat(document.calendar.format, document.src) === resolveFormat(base.calendar.format, base.src),
  // expected: { day: 'YYYY-MM-DD', title: 'substring' } occurs (or, with absent: true, does not).
  occurs: async ({ document, expected }) => {
    const found = occurrences(await parsed(document, expected)).some(item => item.day === expected.day && item.title.toLowerCase().includes(String(expected.title).toLowerCase()));
    return expected.absent ? !found : found;
  },
  // expected: { title, count } — that many occurrences whose title contains `title` in the year.
  count: async ({ document, expected }) => occurrences(await parsed(document, expected)).filter(item => item.title.toLowerCase().includes(String(expected.title).toLowerCase())).length === expected.count,
  // expected: { day } — a picture marks that day (a date mark or an event's picture).
  marked: async ({ document, expected }) => {
    const result = await parsed(document, expected), day = parseMonth(expected.day.slice(0, 7)) && dayFromParts(...expected.day.split('-').map(Number));
    if (result.calendar.dateImages.some(mark => mark.startDay <= day && mark.endDay > day)) return true;
    return result.expanded.occurrences.some(item => Math.floor(item.start / MINUTES_PER_DAY) === day && result.calendar.events[item.event].images.length > 0);
  },
  // Every occurrence of the base is still there (edits only add or change what was asked).
  keepsOthers: async ({ base, document, expected }) => {
    const before = occurrences(await parsed(base, expected)), after = occurrences(await parsed(document, expected)).map(item => `${item.day} ${item.title}`);
    const ignore = String(expected?.except ?? '').toLowerCase();
    return before.filter(item => !ignore || !item.title.toLowerCase().includes(ignore)).every(item => after.includes(`${item.day} ${item.title}`));
  },
};

export const AI = { describe: DESCRIBE, paths: ['/src'], settingsKeys: ['calendar'], output: 'edits', maxBytes: 256 * 1024, validate, checks: CHECKS };
