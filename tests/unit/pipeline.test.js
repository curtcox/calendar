import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildModel } from '../../src/pipeline.js';
import { normalize } from '../../src/document.js';
import { dayFromParts, formatDay } from '../../src/model/dates.js';

test('layouts without a renderer fall back to an anchored month grid', async () => {
  const model = await buildModel(normalize({ src: 'REM Mon MSG bins', calendar: { anchor: '2027-03', layout: 'year' } }), { today: dayFromParts(2030, 1, 1) });
  assert.equal(model.format, 'remind');
  assert.equal(model.anchor, '2027-03');
  assert.equal(model.renderedLayout, 'month');
  assert.equal(formatDay(model.grid[0][0]), '2027-03-01');
  assert.equal(model.occurrences.length, 6); // Mondays from 1 March to 5 April
  assert.deepEqual(model.diagnostics, []);
  assert.doesNotThrow(() => structuredClone(model));
});
test('no anchor follows today', async () => {
  const model = await buildModel(normalize({ src: '' }), { today: dayFromParts(2028, 7, 4) });
  assert.equal(model.anchor, '2028-07');
});
