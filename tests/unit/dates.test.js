import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayFromParts, formatDay, weekday, parseMoment, monthGrid, isoWeek, addMonths } from '../../src/model/dates.js';
import { checkImageURL } from '../../src/model/images.js';

test('day numbers round-trip and know weekdays', () => {
  assert.equal(dayFromParts(1970, 1, 1), 0);
  assert.equal(formatDay(dayFromParts(2027, 3, 1)), '2027-03-01');
  assert.equal(weekday(dayFromParts(2027, 3, 1)), 1);
  assert.equal(weekday(dayFromParts(1969, 12, 31)), 3);
  assert.equal(dayFromParts(2027, 2, 29), null);
  assert.equal(parseMoment('2027-02-30'), null);
  assert.equal(parseMoment('2027-03-01T24:00'), null);
  assert.deepEqual(parseMoment('2027-03-01T09:05'), { day: dayFromParts(2027, 3, 1), minute: 545, allDay: false });
});
test('month grids start on the week start and cover the month', () => {
  const grid = monthGrid({ year: 2027, month: 3 }, 1);
  assert.equal(formatDay(grid[0][0]), '2027-03-01');
  assert.equal(formatDay(monthGrid({ year: 2027, month: 3 }, 0)[0][0]), '2027-02-28');
  assert.equal(grid.length, 6);
  assert.deepEqual(addMonths({ year: 2027, month: 12 }, 1), { year: 2028, month: 1 });
  assert.deepEqual(addMonths({ year: 2027, month: 1 }, -1), { year: 2026, month: 12 });
});
test('ISO weeks', () => {
  assert.equal(isoWeek(dayFromParts(2027, 3, 1)), 9);
  assert.equal(isoWeek(dayFromParts(2021, 1, 3)), 53);
  assert.equal(isoWeek(dayFromParts(2024, 12, 30)), 1);
});
test('image URLs', () => {
  assert.equal(checkImageURL('https://example.com/a.png').ok, true);
  assert.equal(checkImageURL('data:image/png;base64,AAAA').ok, true);
  for (const bad of ['http://example.com/a.png', 'javascript:alert(1)', 'data:text/html,<b>', '', 'https://u:p@example.com/a.png', 'not a url']) assert.equal(checkImageURL(bad).ok, false, bad);
});
