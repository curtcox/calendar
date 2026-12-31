import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUTS, LAYOUT_IDS, STEP_MONTHS, drawnLayout } from '../../src/layouts.js';
import { buildModel } from '../../src/pipeline.js';
import { DEFAULTS, normalize } from '../../src/document.js';
import { dayFromParts, formatDay } from '../../src/model/dates.js';

test('a layout is drawn by its own renderer, or by Month while it has none', () => {
  assert.equal(new Set(LAYOUT_IDS).size, LAYOUTS.length);
  assert.equal(LAYOUT_IDS[0], DEFAULTS.layout); // the menu starts on the default
  for (const layout of LAYOUTS) {
    const drawn = drawnLayout(layout.id);
    assert.equal(drawn.id, layout.render ? layout.id : 'month');
    assert.ok(STEP_MONTHS[drawn.step], `${layout.id} moves by a known step`);
  }
});
test('each layout parses the days it shows', async () => {
  const days = {
    month: ['2027-03-01', '2027-04-12'], agenda: ['2027-03-01', '2027-04-12'],
    year: ['2027-03-01', '2027-04-12'], week: ['2027-03-01', '2027-04-12'], timeline: ['2027-01-01', '2028-01-01'],
  };
  for (const id of LAYOUT_IDS) {
    const { window } = await buildModel(normalize({ src: '', calendar: { layout: id, anchor: '2027-03' } }), { today: dayFromParts(2030, 1, 1) });
    assert.deepEqual([window.fromDay, window.toDay].map(formatDay), days[id], id);
  }
});
