// Times are compared in America/Chicago, the zone the reference was recorded in.
process.env.TZ = 'America/Chicago';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { parse } from '../../src/formats/ical/parse.js';
import { buildModel } from '../../src/pipeline.js';
import { normalize } from '../../src/document.js';
import { formatMinutes, dayFromParts } from '../../src/model/dates.js';

const fixtures = new URL('../fixtures/ical/', import.meta.url);
const model = async (src, anchor = '2027-03') => buildModel(normalize({ src, calendar: { anchor, format: 'ical' } }), { today: dayFromParts(2027, 1, 1) });
const rows = result => result.occurrences.map(o => { const event = result.events[o.event]; return [formatMinutes(o.start, o.allDay), formatMinutes(o.end, o.allDay), event.title]; }).sort();

for (const name of (await fs.readdir(fixtures)).filter(file => file.endsWith('.ics'))) {
  test(`${name} matches the Python icalendar reference`, async () => {
    const src = await fs.readFile(new URL(name, fixtures), 'utf8');
    const expected = JSON.parse(await fs.readFile(new URL(name.replace(/\.ics$/, '.expected.json'), fixtures), 'utf8'));
    const result = await model(src);
    assert.deepEqual(result.diagnostics, []);
    assert.deepEqual(rows(result), expected.occurrences);
  });
}

const wrap = body => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//t//t//EN\r\n${body.trim().split('\n').join('\r\n')}\r\nEND:VCALENDAR\r\n`;

test('RFC 7986 name, color and images; categories, status and links', async () => {
  const result = parse(wrap(`NAME:Team calendar
COLOR:navy
BEGIN:VEVENT
UID:a
DTSTART;VALUE=DATE:20270310
SUMMARY:Launch
CATEGORIES:work,release
STATUS:TENTATIVE
URL:https://example.com/launch
LOCATION:Room 4
IMAGE;VALUE=URI;DISPLAY=BADGE:https://example.com/badge.png
IMAGE;VALUE=URI;DISPLAY=FULLSIZE:https://example.com/poster.png
ATTACH;FMTTYPE=image/png:https://example.com/attached.png
ATTACH;FMTTYPE=application/pdf:https://example.com/agenda.pdf
END:VEVENT
BEGIN:VEVENT
UID:b
DTSTART;VALUE=DATE:20270311
SUMMARY:Inline
COLOR:crimson
IMAGE;ENCODING=BASE64;VALUE=BINARY;FMTTYPE=image/png:iVBORw0KGgo=
END:VEVENT`));
  assert.equal(result.title, 'Team calendar');
  const [launch, inline] = result.events;
  assert.deepEqual(launch.tags, ['work', 'release', 'tentative']);
  assert.equal(launch.color, 'navy');
  assert.equal(inline.color, 'crimson');
  assert.equal(launch.location, 'Room 4');
  assert.deepEqual(launch.images.map(image => [image.role, image.url]), [['mark', 'https://example.com/badge.png'], ['cover', 'https://example.com/poster.png'], ['mark', 'https://example.com/attached.png']]);
  assert.equal(inline.images[0].url, 'data:image/png;base64,iVBORw0KGgo=');
  assert.deepEqual(result.diagnostics, []);
});

test('to-dos, journals, Windows zone names and unknown zones', async () => {
  const result = parse(wrap(`BEGIN:VTODO
UID:t1
DUE;VALUE=DATE:20270320
SUMMARY:Taxes
END:VTODO
BEGIN:VTODO
UID:t2
DUE:20270321T170000Z
STATUS:COMPLETED
SUMMARY:Report
END:VTODO
BEGIN:VJOURNAL
UID:j
SUMMARY:Notes
END:VJOURNAL
BEGIN:VEVENT
UID:w
DTSTART;TZID=Eastern Standard Time:20270310T100000
SUMMARY:Outlook meeting
END:VEVENT
BEGIN:VEVENT
UID:m
DTSTART;TZID=Mars/Olympus:20270322T100000
DTEND;TZID=Mars/Olympus:20270322T110000
SUMMARY:Mars
END:VEVENT`));
  assert.deepEqual(result.events.map(event => [event.start, event.title, event.tags]), [
    ['2027-03-10T09:00', 'Outlook meeting', []], ['2027-03-22T10:00', 'Mars', []],
    ['2027-03-20', '☐ Taxes', ['to-do']], ['2027-03-21T12:00', '☑ Report', ['to-do']],
  ]);
  assert.deepEqual(result.diagnostics.map(item => [item.line, item.severity]), [[15, 'info'], [24, 'warning']]);
});

test('source lines point at each component; problems are reported', async () => {
  const src = wrap(`BEGIN:VEVENT
UID:x
SUMMARY:No start
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:20270310
SUMMARY:No uid
END:VEVENT`);
  const result = parse(src);
  assert.deepEqual(result.events.map(event => event.source), [{ line: 8, endLine: 11 }]);
  assert.deepEqual(result.diagnostics.map(item => [item.line, item.severity]), [[4, 'error'], [8, 'info']]);
  const broken = parse('BEGIN:VCALENDAR\nthis is not a content line\nEND:VCALENDAR');
  assert.equal(broken.diagnostics[0].severity, 'error');
  assert.equal(broken.diagnostics[0].line, 2);
});

test('recurrences are expanded only as far as the window', async () => {
  const src = wrap(`BEGIN:VEVENT
UID:daily
DTSTART;VALUE=DATE:19000101
RRULE:FREQ=DAILY
SUMMARY:Every day since 1900
END:VEVENT`);
  const result = await model(src);
  assert.equal(result.occurrences.length, 42);
  assert.deepEqual(result.diagnostics, []);
});
