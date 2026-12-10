import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, splitEvents } from '../../src/formats/calendartxt/parse.js';
import { normalizeCalendar } from '../../src/model/calendar.js';
import { buildModel } from '../../src/pipeline.js';
import { normalize } from '../../src/document.js';
import { dayFromParts } from '../../src/model/dates.js';

const brief = src => parse(src).events.map(event => [event.start, event.end ?? null, event.title, event.tags]);
const messages = src => parse(src).diagnostics.map(item => [item.line, item.severity, item.message]);

test("the article's example lines", () => {
  const src = '2021-02-15 w07  Architecture week\n2021-02-15 w07 Mon  9-12 project groups. 17 jogging. \n2021-02-17 w07 Wed  8-14 +lp. 14:15-16 +mp\n2021-02-20 w07 Sat  \n2021-04  Grand rollout\n2022  The year of foobar\n';
  const result = parse(src);
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(brief(src), [
    ['2021-02-15T09:00', '2021-02-15T12:00', 'project groups', []],
    ['2021-02-15T17:00', null, 'jogging', []],
    ['2021-02-17T08:00', '2021-02-17T14:00', '+lp', ['+lp']],
    ['2021-02-17T14:15', '2021-02-17T16:00', '+mp', ['+mp']],
  ]);
  assert.deepEqual(result.goals.map(goal => [goal.scope, goal.start, goal.end, goal.title]), [
    ['week', '2021-02-15', '2021-02-22', 'Architecture week'], ['month', '2021-04-01', '2021-05-01', 'Grand rollout'], ['year', '2022-01-01', '2023-01-01', 'The year of foobar']]);
});
test('events split on full stops, semicolons and mid-sentence ranges', async () => {
  assert.deepEqual(splitEvents('9-11 John 12-16 architecture meeting'), ['9-11 John', '12-16 architecture meeting']);
  assert.deepEqual(splitEvents('8-1345 +lp bash-db; (14-1545 +mp); 1530 FxBar'), ['8-1345 +lp bash-db', '14-1545 +mp', '1530 FxBar']);
  assert.deepEqual(splitEvents('lunch at 12:30 with Ana'), ['lunch at', '12:30 with Ana']);
  assert.deepEqual(splitEvents('version 2.5 notes. done'), ['version 2.5 notes', 'done']);
});
test('time forms, overnight ranges, untimed events and tags', async () => {
  assert.deepEqual(brief('2027-03-01 w09 Mon  0815 bus. 8-1345 +lp @W work. 22-02 night shift. call Mum'), [
    ['2027-03-01T08:15', null, 'bus', []],
    ['2027-03-01T08:00', '2027-03-01T13:45', 'work', ['+lp', '@W']],
    ['2027-03-01T22:00', '2027-03-02T02:00', 'night shift', []],
    ['2027-03-01', null, 'call Mum', []],
  ]);
  assert.deepEqual(brief('2027-03-01 w09 Mon  9'), [['2027-03-01T09:00', null, 'Busy', []]]);
});
test('UTC times are converted to local time', async () => {
  const [event] = parse('2027-03-01 w09 Mon  1200Z call').events;
  const local = new Date(Date.UTC(2027, 2, 1, 12, 0));
  const expected = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}T${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`;
  assert.equal(event.start, expected);
  assert.match(event.description, /UTC/);
});
test('weekday names in other languages; mismatches warn', async () => {
  assert.deepEqual(messages('2021-01-27 w04 ke  8 x\n2021-01-27 w04 Mi  9 y'), [[2, 'warning', 'Another line for 2021-01-27 is on line 1; Calendar.txt keeps one line per day.']]);
  assert.deepEqual(messages('2027-03-02 w09 Wed  x'), [[1, 'warning', '2027-03-02 is a Tue, not "Wed".']]);
  assert.deepEqual(messages('2027-03-02 w09 Xyz  x'), [[1, 'warning', 'Unrecognized weekday "Xyz"; expected Tue.']]);
});
test('problems are reported with lines', async () => {
  assert.deepEqual(messages('2027-03-03 w10 Wed  a\n2027-02-30 w09 Tue  b\n2027-03-01 w09 Mon  c\n2027-03-05 w09 Fri 25 hours\nNotes'), [
    [1, 'warning', '2027-03-03 is in ISO week w09, not w10.'],
    [2, 'error', '2027-02-30 is not a valid date.'],
    [3, 'warning', 'Lines are out of date order here; sort the file to keep Calendar.txt greppable.'],
    [4, 'info', 'Calendar.txt puts two spaces between the weekday and the first event.'],
    [4, 'warning', '"25" is not a valid time; read as text.'],
    [5, 'warning', 'Not a Calendar.txt line (expected "YYYY-MM-DD wWW Day  events" or a goal line); ignored.'],
  ]);
});
test('image links mark days and leave the title clean', async () => {
  const result = parse('2027-03-18 w11 Thu  19 dinner ![Cake](https://example.com/c.jpg). walk img:https://example.com/s.jpg\n2027-03  Month ![Sun](https://example.com/sun.jpg)');
  assert.deepEqual(result.events.map(event => event.title), ['dinner', 'walk']);
  assert.deepEqual(result.dateImages.map(mark => [mark.date, mark.url, mark.alt]), [['2027-03-18', 'https://example.com/c.jpg', 'Cake'], ['2027-03-18', 'https://example.com/s.jpg', 'Image for 2027-03-18']]);
  const calendar = normalizeCalendar(result);
  assert.equal(calendar.goals[0].images[0].url, 'https://example.com/sun.jpg');
  assert.deepEqual(calendar.diagnostics, []);
  assert.equal(normalizeCalendar(parse('2027-03-18 w11 Thu  x img:http://example.com/a.png')).diagnostics[0].severity, 'warning');
});
test('decade and century goals; goals on screen are filtered to the month', async () => {
  const goals = parse('202  PhD\n20  World domination').goals;
  assert.deepEqual(goals.map(goal => [goal.scope, goal.start, goal.end]), [['decade', '2020-01-01', '2030-01-01'], ['century', '2000-01-01', '2100-01-01']]);
  const model = await buildModel(normalize({ src: '2027-03  March goal\n2027-04  April goal\n2027-03-29 w13  Week spanning into April\n2027-03-01 w09 Mon  x', calendar: { anchor: '2027-04' } }), { today: dayFromParts(2027, 1, 1) });
  assert.deepEqual(model.goals.map(goal => goal.title), ['April goal', 'Week spanning into April']);
  assert.equal(model.format, 'calendartxt');
});
