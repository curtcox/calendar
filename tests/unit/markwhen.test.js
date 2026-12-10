process.env.TZ = 'America/Chicago';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse as official } from '../../vendor/markwhen-parser@1.3.1/markwhen-parser.min.js';
import { parse } from '../../src/formats/markwhen/parse.js';
import { normalize } from '../../src/document.js';
import { buildModel } from '../../src/pipeline.js';
import { dayFromParts } from '../../src/model/dates.js';
import { localStamp } from '../../src/model/zones.js';

const march = { fromDay: dayFromParts(2027, 3, 1), toDay: dayFromParts(2027, 4, 12) };
const brief = events => events.map(({ start, end, title }) => [start, end, title]);
const flat = group => group.children.flatMap(child => Array.isArray(child.children) ? flat(child) : [child]);

// Syntax forms from docs.markwhen.com. Each event must land exactly where the official parser puts it.
const DOCS_FORMS = `---
title: Syntax tour
---
1981: A whole year
2012-05: A whole month
2022-01-30: One day
1964/2008: Years
2004-06 / 2006-08: Months
2018/6 months: A duration
01/01/2024: American date
11/11/2024-12/12/2024: American range
04/1776: Month and year
18 March 2026: Casual date
Oct 8 2012: Casual month first
2025-06-09 11am / 2025-06-09 6:40pm: Times
Sep 8 2023 9am: A time
2031-11-19T01:35:10Z-2099-08-04T18:22:48Z: ISO instants
2 weeks: Relative to the last event
`;
test('every documented date form lands where the official parser puts it', () => {
  const expected = flat(official(DOCS_FORMS).events).map(event => {
    const { fromDateTimeIso: from, toDateTimeIso: to } = event.dateRangeIso;
    const allDay = /T00:00:00\.000/.test(from) && /T00:00:00\.000/.test(to) && Date.parse(to) > Date.parse(from);
    return allDay ? [from.slice(0, 10), to.slice(0, 10)] : [localStamp(Date.parse(from)), Date.parse(to) > Date.parse(from) ? localStamp(Date.parse(to)) : null];
  });
  const result = parse(DOCS_FORMS);
  assert.deepEqual(result.diagnostics, []);
  assert.equal(result.events.length, 15);
  assert.deepEqual(result.events.map(event => [event.start, event.end]), expected);
  assert.deepEqual(brief(result.events).slice(0, 3), [['1981-01-01', '1982-01-01', 'A whole year'], ['2012-05-01', '2012-06-01', 'A whole month'], ['2022-01-30', '2022-01-31', 'One day']]);
  assert.deepEqual(result.events[11].start, '2025-06-09T11:00');
  assert.deepEqual(result.events[11].end, '2025-06-09T18:40');
});

test('repeats keep their wall-clock time across daylight saving, in any zone', () => {
  const local = parse('2027-03-02 7pm every week for 4 weeks: Choir', march);
  assert.deepEqual(local.events.map(event => event.start), ['2027-03-02T19:00', '2027-03-09T19:00', '2027-03-16T19:00', '2027-03-23T19:00']);
  // 7pm in Berlin is 12:00 in Chicago until Chicago moves its clocks on 14 March, then 13:00 until Berlin does on 28 March.
  const berlin = parse('---\ntimezone: Europe/Berlin\n---\n2027-03-02 7pm every week for 5 weeks: Choir', march);
  assert.deepEqual(berlin.events.map(event => event.start), ['2027-03-02T12:00', '2027-03-09T12:00', '2027-03-16T13:00', '2027-03-23T13:00', '2027-03-30T12:00']);
  const tokyo = parse('2027-03-10 9am / 2027-03-10 10am: Call\n  timezone: Asia/Tokyo', march);
  assert.deepEqual(brief(tokyo.events), [['2027-03-09T18:00', '2027-03-09T19:00', 'Call']]);
});

test('repeats are limited to the window and keep their dates', () => {
  const daily = parse('2020-01-01 every day: Forever', march);
  assert.equal(daily.events.length, march.toDay - march.fromDay);
  assert.equal(daily.events[0].start, '2027-03-01');
  const counted = parse('2027-02-27 every 2 weeks x3: Payday\n2027-03-06 every weekday for 3 times: Weekdays', march);
  assert.deepEqual(counted.events.map(event => event.start), ['2027-03-13', '2027-03-27', '2027-03-08', '2027-03-09', '2027-03-10']);
  const until = parse('2027-03-01 every day until 2027-03-03: Short', march);
  assert.deepEqual(until.events.map(event => event.start), ['2027-03-01', '2027-03-02', '2027-03-03']);
});

test('relative dates, sections, tag colors, images, links, locations and progress', () => {
  const result = parse(`---
title: Garden
#planning: blue
#growing:
  color: "#123456"
---
# Spring #growing
2027-03-01/2027-03-14: Plan beds #planning
  id: plan
!plan 2 weeks: Sow seeds #growing #extra
## Indoors
2027-03-04 9am / 2027-03-04 11:30am: Seed swap [notes](https://example.com/n) ![swap](https://example.com/swap.png)
  location: Library
2027-03-20: Untagged 50%
`, march);
  assert.equal(result.title, 'Garden');
  assert.deepEqual(brief(result.events), [
    ['2027-03-01', '2027-03-15', 'Plan beds'], ['2027-03-15', '2027-03-29', 'Sow seeds'],
    ['2027-03-04T09:00', '2027-03-04T11:30', 'Seed swap notes'], ['2027-03-20', '2027-03-21', 'Untagged']]);
  assert.deepEqual(result.events.map(event => event.section), ['Spring', 'Spring', 'Spring › Indoors', 'Spring › Indoors']);
  assert.deepEqual(result.events.map(event => event.color), ['#0284c7', '#123456', null, null]); // Markwhen's own "blue"
  assert.deepEqual(result.events[1].tags, ['growing', 'extra']);
  assert.deepEqual(result.events[2].images, [{ url: 'https://example.com/swap.png', alt: 'swap', role: 'mark' }]);
  assert.equal(result.events[2].url, 'https://example.com/n');
  assert.equal(result.events[2].location, 'Library');
  assert.deepEqual(result.events[2].source, { line: 12, endLine: 13 });
  assert.deepEqual(result.events[3].tags, ['50%']);
});

test('untagged colors follow the Markwhen palette in order of first use', () => {
  const pictured = parse('2027-03-05: Moon\n  image: https://example.com/moon.png', march);
  assert.deepEqual(pictured.events[0].images, [{ url: 'https://example.com/moon.png', alt: 'Moon', role: 'mark' }]);
  const result = parse('2027-03-01: a #one\n2027-03-02: b #two\n2027-03-03: c #one', march);
  assert.deepEqual(result.events.map(event => event.color), ['#16a34c', '#0284c7', '#16a34c']);
});

test('problems are reported on their lines', async () => {
  const result = parse('2027-03-03: fine\n2027-13-40: bad month\n2027-03-10 9am every week for 2 weeks: Mars\n  timezone: Mars/Olympus_Mons\n2027-03-17: http ![x](http://example.com/p.png)', march);
  assert.deepEqual(result.diagnostics.map(item => [item.line, item.severity]), [[2, 'error'], [3, 'error']]);
  assert.match(result.diagnostics[0].message, /2027-13-40/);
  assert.match(result.diagnostics[1].message, /Mars\/Olympus_Mons/);
  assert.deepEqual(result.events.map(event => event.start), ['2027-03-03', '2027-03-10T09:00', '2027-03-17T09:00', '2027-03-17']);
  const model = await buildModel(normalize({ src: '2027-03-17: http ![x](http://example.com/p.png)', calendar: { anchor: '2027-03', format: 'markwhen' } }), { today: dayFromParts(2027, 1, 1) });
  assert.deepEqual(model.diagnostics.map(item => [item.line, item.severity]), [[1, 'warning']]);
});

test('Timeline shows the anchor year; other layouts the month grid', async () => {
  const src = '2027-01-10/2027-02-14: Winter\n2027-06-01 every 2 weeks x3: Feed\n2028-01-05: Next year';
  const timeline = await buildModel(normalize({ src, calendar: { anchor: '2027-03', layout: 'timeline' } }), { today: dayFromParts(2027, 1, 1) });
  assert.equal(timeline.format, 'markwhen');
  assert.equal(timeline.renderedLayout, 'timeline');
  assert.deepEqual(timeline.window, { fromDay: dayFromParts(2027, 1, 1), toDay: dayFromParts(2028, 1, 1) });
  assert.equal(timeline.occurrences.length, 4);
  const month = await buildModel(normalize({ src, calendar: { anchor: '2027-03' } }), { today: dayFromParts(2027, 1, 1) });
  assert.equal(month.occurrences.length, 0);
});
