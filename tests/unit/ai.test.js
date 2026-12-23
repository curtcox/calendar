process.env.TZ = 'America/Chicago';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { parseSuite, validateReferences } from '../../vendor/fragment-kit-v0.12.1/src/ai/index.js';
import { applyOutput, validateDocument } from '../../vendor/fragment-kit-v0.12.1/src/ai/change/apply.js';
import { changePrompt } from '../../vendor/fragment-kit-v0.12.1/src/ai/prompts.js';
import { type } from '../../src/config.js';
import { examples } from '../../src/examples.js';

const suite = JSON.parse(await fs.readFile(new URL('../../ai-suite.json', import.meta.url), 'utf8'));

test('the evaluation suite parses and its references separate good from bad', async () => {
  const parsed = parseSuite(structuredClone(suite), type);
  assert.ok(parsed.cases.length >= 6);
  await validateReferences(parsed, type);
});

test('every format has a change case with site checks', () => {
  for (const format of ['markwhen', 'remind', 'calendartxt', 'ical'])
    assert.ok(suite.cases.some(item => item.kind === 'change' && item.base.calendar.format === format && item.checks.some(check => check.type === 'site')), format);
  for (const check of suite.cases.flatMap(item => item.checks ?? []).filter(check => check.type === 'site')) assert.ok(Object.hasOwn(type.ai.checks, check.name), check.name);
});

test('proposals that switch languages behind a fixed format are refused', () => {
  const base = { src: 'REM 1 MSG Rent', calendar: { format: 'remind' } };
  assert.throws(() => validateDocument(type, { src: 'BEGIN:VCALENDAR\nEND:VCALENDAR', calendar: { format: 'remind' } }), /failed application validation/);
  assert.equal(validateDocument(type, { src: 'BEGIN:VCALENDAR\nEND:VCALENDAR', calendar: { format: 'auto' } }).src, 'BEGIN:VCALENDAR\nEND:VCALENDAR');
  const moved = applyOutput({ type, snapshot: validateDocument(type, base), output: { summary: 'Move rent', edits: [{ path: '/src', find: 'REM 1', replace: 'REM 3' }] } });
  assert.equal(moved.src, 'REM 3 MSG Rent');
  assert.throws(() => applyOutput({ type, snapshot: validateDocument(type, base), output: { summary: 'x', edits: [{ path: '/calendar/layout', find: 'month', replace: 'agenda' }] } }), /cannot be changed/);
  const agenda = applyOutput({ type, snapshot: validateDocument(type, base), output: { summary: 'Agenda', edits: [], settings: { calendar: { format: 'remind', layout: 'agenda', anchor: '2027-03', weekStart: 1 } } } });
  assert.equal(agenda.calendar.layout, 'agenda');
  assert.throws(() => applyOutput({ type, snapshot: validateDocument(type, base), output: { summary: 'x', edits: [], settings: { calendar: { layout: 'sideways' } } } }), /Unknown calendar layout/);
});

test('the prompt describes all four formats and permits calendar settings', async () => {
  const { messages } = await changePrompt({ type, snapshot: validateDocument(type, examples[0].document), request: 'Add a dentist visit.' });
  for (const name of ['Markwhen:', 'Remind:', 'Calendar.txt:', 'iCalendar (RFC 5545):']) assert.ok(messages[0].content.includes(name), name);
  assert.match(messages[0].content, /Settings keys permitted: \["calendar"\]/);
  assert.ok(new TextEncoder().encode(type.ai.describe).length < 4096);
});

test('gallery examples carry use cases for sample suggestions', () => {
  for (const example of examples) assert.ok(Array.isArray(example.useCases) && example.useCases.length >= 1 && example.useCases.every(text => typeof text === 'string' && text.length < 120), example.id);
});
