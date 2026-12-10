import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCalendar } from '../../src/model/calendar.js';
import { expandCalendar } from '../../src/model/expand.js';
import { dayFromParts, formatMinutes } from '../../src/model/dates.js';

const window = (from, to) => [dayFromParts(...from), dayFromParts(...to)];
const starts = (event, from = [2027, 1, 1], to = [2028, 1, 1]) => {
  const calendar = normalizeCalendar({ events: [event] });
  assert.deepEqual(calendar.diagnostics, []);
  return expandCalendar(calendar, ...window(from, to)).occurrences.map(o => formatMinutes(o.start, o.allDay));
};

test('single all-day and timed events', () => {
  assert.deepEqual(starts({ title: 'a', start: '2027-03-01' }), ['2027-03-01']);
  assert.deepEqual(starts({ title: 'b', start: '2027-03-01T09:30', end: '2027-03-01T10:00' }), ['2027-03-01T09:30']);
  assert.deepEqual(starts({ title: 'c', start: '2026-03-01' }), []);
});
test('multi-day events overlapping the window start are included', () => {
  assert.deepEqual(starts({ title: 'trip', start: '2026-12-30', end: '2027-01-03' }), ['2026-12-30']);
  assert.deepEqual(starts({ title: 'done', start: '2026-12-30', end: '2027-01-01' }), []);
});
test('daily with interval, count and until', () => {
  assert.deepEqual(starts({ title: 'd', start: '2027-03-01', recurrence: { freq: 'daily', interval: 2, count: 3 } }), ['2027-03-01', '2027-03-03', '2027-03-05']);
  assert.deepEqual(starts({ title: 'd', start: '2027-03-01', recurrence: { freq: 'daily', until: '2027-03-03' } }), ['2027-03-01', '2027-03-02', '2027-03-03']);
});
test('weekly by weekday (Mon/Wed) and exdates', () => {
  assert.deepEqual(starts({ title: 'w', start: '2027-03-01T18:00', recurrence: { freq: 'weekly', byDay: [{ day: 1 }, { day: 3 }], count: 4 }, exdates: ['2027-03-03T18:00'] }),
    ['2027-03-01T18:00', '2027-03-08T18:00', '2027-03-10T18:00']);
});
test('monthly first Thursday and last Friday; 31st skips short months', () => {
  assert.deepEqual(starts({ title: 'm', start: '2027-03-04', recurrence: { freq: 'monthly', byDay: [{ day: 4, nth: 1 }], count: 3 } }), ['2027-03-04', '2027-04-01', '2027-05-06']);
  assert.deepEqual(starts({ title: 'm', start: '2027-01-29', recurrence: { freq: 'monthly', byDay: [{ day: 5, nth: -1 }], count: 2 } }), ['2027-01-29', '2027-02-26']);
  assert.deepEqual(starts({ title: 'm', start: '2027-01-31', recurrence: { freq: 'monthly', count: 3 } }), ['2027-01-31', '2027-03-31', '2027-05-31']);
  assert.deepEqual(starts({ title: 'm', start: '2027-01-31', recurrence: { freq: 'monthly', byMonthDay: [-1], count: 2 } }), ['2027-01-31', '2027-02-28']);
});
test('yearly birthdays, Feb 29 and US Thanksgiving', () => {
  assert.deepEqual(starts({ title: 'y', start: '2020-02-29', recurrence: { freq: 'yearly' } }, [2023, 1, 1], [2029, 1, 1]), ['2024-02-29', '2028-02-29']);
  assert.deepEqual(starts({ title: 't', start: '2026-11-26', recurrence: { freq: 'yearly', byMonth: [11], byDay: [{ day: 4, nth: 4 }] } }, [2027, 1, 1], [2029, 1, 1]), ['2027-11-25', '2028-11-23']);
});
test('count is counted from the start, not the window', () => {
  assert.deepEqual(starts({ title: 'c', start: '2026-12-30', recurrence: { freq: 'daily', count: 4 } }), ['2027-01-01', '2027-01-02']);
});
test('rdates add occurrences', () => {
  assert.deepEqual(starts({ title: 'r', start: '2027-03-01', rdates: ['2027-03-09'] }), ['2027-03-01', '2027-03-09']);
});
test('invalid input becomes diagnostics, not events', () => {
  const calendar = normalizeCalendar({ events: [{ start: 'soon' }, { start: '2027-03-02', end: '2027-03-01' }, { start: '2027-03-01', images: [{ url: 'http://x.test/a.png' }, { url: 'javascript:alert(1)' }], recurrence: { freq: 'hourly' }, color: 'red;background:url(x)' }],
    dateImages: [{ date: '2027-03-01', url: 'https://x.test/a.png', alt: 'a' }, { date: 'nope', url: 'https://x.test/a.png' }] });
  assert.equal(calendar.events.length, 1);
  assert.equal(calendar.events[0].images.length, 0);
  assert.equal(calendar.events[0].recurrence, null);
  assert.equal(calendar.events[0].color, null);
  assert.equal(calendar.dateImages.length, 1);
  assert.equal(calendar.diagnostics.length, 7);
});
