process.env.TZ = 'America/Chicago';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { examples } from '../../src/examples.js';
import { normalize } from '../../src/document.js';
import { buildModel } from '../../src/pipeline.js';
import { FORMATS } from '../../src/formats/registry.js';
import { dayFromParts } from '../../src/model/dates.js';

const today = dayFromParts(2027, 3, 15);
const models = new Map();
for (const example of examples) models.set(example.id, await buildModel(normalize(example.document), { today }));
const marked = model => model.dateImages.length > 0 || model.events.some(event => event.images.length > 0);

for (const format of FORMATS) {
  test(`${format.label} has a basic-to-errors range of examples`, () => {
    const own = examples.filter(example => models.get(example.id).format === format.id);
    assert.ok(own.length >= 4, `${format.label} has ${own.length} examples`);
    const problems = own.filter(example => example.id.endsWith('-problems'));
    assert.equal(problems.length, 1, `${format.label} has one problems example`);
    assert.ok(models.get(problems[0].id).diagnostics.some(item => item.severity === 'error'), 'the problems example shows an error');
    assert.ok(own.some(example => marked(models.get(example.id))), `${format.label} has an example with image marks`);
  });
}

test('every other example renders events without any message', () => {
  for (const example of examples.filter(item => !item.id.endsWith('-problems'))) {
    const model = models.get(example.id);
    assert.deepEqual(model.diagnostics, [], example.id);
    assert.ok(model.occurrences.length > 0, `${example.id} shows events`);
    assert.equal(model.layout, model.renderedLayout, `${example.id} uses a layout that exists`);
    assert.ok(example.description && example.title, example.id);
  }
});
