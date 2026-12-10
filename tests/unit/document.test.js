import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, isDefault, DEFAULTS } from '../../src/document.js';

test('fills defaults and keeps source text', () => {
  assert.deepEqual(normalize({ src: 'x' }), { src: 'x', calendar: { ...DEFAULTS } });
  assert.equal(isDefault(normalize({ src: '' })), true);
});
test('keeps valid settings and drops unknown keys', () => {
  const doc = normalize({ src: 's', extra: 1, calendar: { format: 'ical', layout: 'agenda', anchor: '2027-03', weekStart: 0, junk: true } });
  assert.deepEqual(doc, { src: 's', calendar: { format: 'ical', layout: 'agenda', anchor: '2027-03', weekStart: 0 } });
  assert.equal(isDefault(doc), false);
});
test('rejects invalid documents visibly', () => {
  for (const bad of [null, [], { src: 1 }, { src: '', calendar: [] }, { src: '', calendar: { format: 'vcs' } },
    { src: '', calendar: { layout: 'gantt' } }, { src: '', calendar: { anchor: '2027-13' } }, { src: '', calendar: { anchor: 202703 } },
    { src: '', calendar: { weekStart: 2 } }]) assert.throws(() => normalize(bad), bad === null ? undefined : /./);
});
