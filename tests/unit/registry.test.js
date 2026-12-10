import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detect, resolveFormat, FORMAT_IDS, formatLabel } from '../../src/formats/registry.js';

test('detects each format', () => {
  assert.equal(detect('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n'), 'ical');
  assert.equal(detect('2027-03-01 w09 Mon standup\n2027-03-02 w09 Tue\n'), 'calendartxt');
  assert.equal(detect('# chores\nREM Mon MSG bins\n'), 'remind');
  assert.equal(detect('omit 25 Dec\n'), 'remind');
  assert.equal(detect('2027-03-01: Spring\n'), 'markwhen');
  assert.equal(detect(''), 'markwhen');
});
test('an explicit format wins over detection', () => {
  assert.equal(resolveFormat('ical', 'REM Mon MSG x'), 'ical');
  assert.equal(resolveFormat('auto', 'REM Mon MSG x'), 'remind');
});
test('labels cover every id', () => {
  for (const id of FORMAT_IDS) assert.ok(formatLabel(id));
});
