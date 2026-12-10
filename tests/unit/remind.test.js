import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { parse } from '../../src/formats/remind/parse.js';
import { normalize } from '../../src/document.js';
import { buildModel } from '../../src/pipeline.js';
import { dayFromParts, parseMoment, formatDay, MINUTES_PER_DAY } from '../../src/model/dates.js';

const fixtures = new URL('../fixtures/remind/', import.meta.url);
const window = { fromDay: dayFromParts(2027, 3, 1), toDay: dayFromParts(2027, 4, 12) };
const order = (a, b) => a.date.localeCompare(b.date) || a.body.localeCompare(b.body) || a.time.localeCompare(b.time);

// Our parse result in the shape of `remind -s -b2` lines: timed reminders that
// run past midnight continue on the next day with the remaining duration.
function asRemindLines(result) {
  const lines = [];
  for (const event of result.events) {
    const start = parseMoment(event.start), body = event.color ? `${[1, 3, 5].map(i => parseInt(event.color.slice(i, i + 2), 16)).join(' ')} ${event.title}` : event.title;
    const base = { special: event.color ? 'COLOR' : '*', tags: event.tags.length ? event.tags.join(',') : '*', body };
    if (start.allDay) { lines.push({ date: event.start, ...base, duration: '*', time: '*' }); continue; }
    let day = start.day, minute = start.minute, left = event.end ? (parseMoment(event.end).day * MINUTES_PER_DAY + parseMoment(event.end).minute) - (day * MINUTES_PER_DAY + minute) : null;
    for (;;) {
      lines.push({ date: formatDay(day), ...base, duration: left === null ? '*' : String(left), time: String(minute) });
      if (left === null || minute + left <= MINUTES_PER_DAY) break;
      left -= MINUTES_PER_DAY - minute; day++; minute = 0;
    }
  }
  return lines.filter(line => line.date < '2027-04-12').sort(order);
}

for (const name of (await fs.readdir(fixtures)).filter(file => file.endsWith('.rem'))) {
  test(`${name} matches remind -s`, async () => {
    const src = await fs.readFile(new URL(name, fixtures), 'utf8');
    const expected = JSON.parse(await fs.readFile(new URL(name.replace(/\.rem$/, '.expected.json'), fixtures), 'utf8'));
    // remind -s lists SHADE and MOON, which are not drawn here, and leaves IMAGE out.
    const entries = expected.entries.filter(entry => !['SHADE', 'MOON'].includes(entry.special));
    assert.deepEqual(asRemindLines(parse(src, window)), entries);
  });
}

test('SPECIAL IMAGE marks the date; the alt text may follow the URL', () => {
  const result = parse('REM 13 Mar SPECIAL IMAGE https://example.com/a.png\nREM 14 Mar SPECIAL IMAGE https://example.com/b.png Spring moon', window);
  assert.deepEqual(result.events, []);
  assert.deepEqual(result.dateImages.map(image => [image.date, image.url, image.alt]), [['2027-03-13', 'https://example.com/a.png', 'Image for 2027-03-13'], ['2027-03-14', 'https://example.com/b.png', 'Spring moon']]);
});

test('file and program access is refused; unsupported parts are reported', () => {
  const result = parse(['INCLUDE /etc/passwd', 'REM 2 Mar RUN rm -rf ~', 'REM 3 Mar MSG [shell("ls")]', 'FSET double(x) x*2', 'REM 4 Mar SATISFY [1] MSG x',
    'IF trigger(today())', 'REM 5 Mar MSG hidden', 'ENDIF', 'REM 6 Mar SPECIAL MOON 0', 'REM 32 MSG bad day', 'REM Tue *2 MSG bad repeat', 'REM 7 Mar AT 7pm MSG bad time', 'FOO bar'].join('\n'), window);
  assert.deepEqual(result.events.map(event => [event.start, event.title]), [['2027-03-03', '[shell("ls")]']]);
  assert.deepEqual(result.diagnostics.map(item => [item.line, item.severity]), [
    [1, 'error'], [2, 'error'], [3, 'warning'], [4, 'warning'], [5, 'warning'], [6, 'warning'], [9, 'info'], [10, 'error'], [11, 'error'], [12, 'error'], [13, 'error']]);
  assert.match(result.diagnostics[0].message, /cannot read files or run programs/);
});

test('source lines include continuations; events carry tags, info and color', () => {
  const result = parse('# heading\nREM 9 Mar \\\n  TAG home INFO "Bring: snacks" \\\n  SPECIAL COLOR 0 128 255 Picnic', window);
  assert.deepEqual(result.events, [{ id: 'line-2@2027-03-09', title: 'Picnic', description: 'Bring: snacks', tags: ['home'], color: '#0080ff', start: '2027-03-09', end: null, source: { line: 2, endLine: 4 } }]);
});

test('the pipeline renders Remind in the month grid', async () => {
  const model = await buildModel(normalize({ src: 'REM 1 MSG Pay rent\nREM Mon AT 19:00 DURATION 0:30 MSG Bins', calendar: { anchor: '2027-03' } }), { today: dayFromParts(2027, 1, 1) });
  assert.equal(model.format, 'remind');
  assert.equal(model.occurrences.filter(item => model.events[item.event].title === 'Pay rent').length, 2);
  assert.equal(model.occurrences.filter(item => model.events[item.event].title === 'Bins').length, 6);
});
