import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { examples } from '../../src/examples.js';
import { normalize } from '../../src/document.js';
import { detect } from '../../src/formats/registry.js';
import { app } from '../../src/app-config.js';

test('browser config matches the JSON the kit checks', async () => {
  assert.deepEqual(app, JSON.parse(await fs.readFile(new URL('../../app-config.json', import.meta.url), 'utf8')));
});
test('examples are valid, unique, pinned and detected as their tagged format', async () => {
  const ids = new Set();
  for (const example of examples) {
    assert.ok(!ids.has(example.id), example.id); ids.add(example.id);
    const doc = normalize(example.document);
    assert.deepEqual(doc, example.document, example.id);
    assert.match(doc.calendar.anchor, /^\d{4}-\d\d$/, `${example.id} pins its month`);
    assert.equal(detect(doc.src), example.id.split('-')[0], example.id);
    await fs.access(new URL(`../../${example.cover}`, import.meta.url));
  }
});
