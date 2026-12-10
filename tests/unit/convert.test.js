process.env.TZ = 'America/Chicago';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { examples } from '../../src/examples.js';
import { normalize } from '../../src/document.js';
import { buildModel, parseCalendar } from '../../src/pipeline.js';
import { convert, SERIALIZERS } from '../../src/convert/index.js';
import { dayFromParts, formatDay, formatTime, MINUTES_PER_DAY } from '../../src/model/dates.js';

const today = dayFromParts(2027, 3, 15), zone = 'America/Chicago', stamp = '20270101T000000Z';
// What a reader sees: each occurrence's day, time, length and title, plus marked days.
const titleKey = text => text.replace(/^– /, '').replace(/[.;,]/g, '').replace(/＃/g, '#').replace(/\s+\(.*\)$/, '').replace(/\s+/g, ' ').trim();
async function seen(doc, window) {
  const { calendar, expanded } = await parseCalendar(doc, window);
  // An all-day range counts as each of its days: Remind and Calendar.txt write ranges that way.
  const occurrences = expanded.occurrences.filter(item => item.start < window.toDay * MINUTES_PER_DAY).flatMap(item => {
    const event = calendar.events[item.event], first = Math.floor(item.start / MINUTES_PER_DAY);
    if (!item.allDay) return [`${formatDay(first)} ${formatTime(item.start % MINUTES_PER_DAY)} ${item.end - item.start} ${titleKey(event.title)}`];
    const days = Math.max(1, Math.round((item.end - item.start) / MINUTES_PER_DAY));
    return Array.from({ length: days }, (_, index) => first + index).filter(day => day >= window.fromDay && day < window.toDay).map(day => `${formatDay(day)} all-day ${titleKey(event.title)}`);
  });
  const marks = new Set();
  for (const mark of calendar.dateImages) for (let day = mark.startDay; day < mark.endDay; day++) if (day >= window.fromDay && day < window.toDay) marks.add(`${formatDay(day)} ${mark.url}`);
  for (const item of expanded.occurrences) for (const image of calendar.events[item.event].images) marks.add(`${formatDay(Math.floor(item.start / MINUTES_PER_DAY))} ${image.url}`);
  return { occurrences: occurrences.sort(), marks: [...marks].sort(), diagnostics: [...calendar.diagnostics, ...expanded.diagnostics] };
}

for (const example of examples.filter(item => !item.id.endsWith('-problems'))) {
  test(`${example.id} converts to every format and back`, async () => {
    const doc = normalize(example.document), { window } = await buildModel(doc, { today });
    const original = await seen(doc, window);
    // Untitled image-only events and pictures marking dates may become named events in some formats.
    for (const target of Object.keys(SERIALIZERS)) {
      const result = await convert(doc, target, { ...window, zone, stamp });
      const back = await seen(normalize({ src: result.src, calendar: { ...doc.calendar, format: target } }), window);
      assert.deepEqual(back.diagnostics, [], `${example.id} → ${target} parses cleanly:\n${result.src}`);
      const missing = original.occurrences.filter(item => !back.occurrences.includes(item));
      // Pictures that mark a date and goals become events in formats without them (a reported loss).
      const parsed = (await parseCalendar(doc, window)).calendar;
      const pictures = new Set([...parsed.dateImages.map(mark => titleKey(mark.alt)), ...parsed.goals.map(goal => titleKey(goal.title))]);
      const extra = back.occurrences.filter(item => !original.occurrences.includes(item) && !pictures.has(item.replace(/^\S+ all-day /, '')));
      assert.deepEqual({ missing, extra }, { missing: [], extra: [] }, `${example.id} → ${target}\n${result.src}`);
      assert.deepEqual(back.marks.filter(mark => original.marks.includes(mark)), original.marks, `${example.id} → ${target} keeps its picture marks`);
    }
  });
}

test('series become one rule where the target has rules', async () => {
  const doc = normalize({ src: 'REM Mon AT 19:00 DURATION 1:00 MSG Bins\nREM 1 MSG Rent', calendar: { format: 'remind' } });
  const window = { fromDay: dayFromParts(2027, 1, 1), toDay: dayFromParts(2028, 1, 1), zone, stamp };
  const ical = await convert(doc, 'ical', window);
  assert.match(ical.src, /DTSTART:20270104T190000\r\nDTEND:20270104T200000\r\nRRULE:FREQ=WEEKLY;COUNT=52\r\n/);
  assert.match(ical.src, /DTSTART;VALUE=DATE:20270101\r\nDTEND;VALUE=DATE:20270102\r\nRRULE:FREQ=MONTHLY;COUNT=12\r\n/);
  assert.ok(ical.losses.some(loss => loss.startsWith('Repeats are written for 2027-01-01 to 2027-12-31 only')));
  const markwhen = await convert(doc, 'markwhen', window);
  assert.match(markwhen.src, /^2027-01-04 19:00 \/ 2027-01-04 20:00 every week x52: Bins$/m);
  assert.match(markwhen.src, /^2027-01-01 every month x12: Rent$/m);
  const remind = await convert(normalize({ src: 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:a\nDTSTART;VALUE=DATE:20270101\nRRULE:FREQ=MONTHLY\nSUMMARY:Rent\nEND:VEVENT\nEND:VCALENDAR' }), 'remind', window);
  assert.match(remind.src, /^REM 1 FROM 2027-01-01 UNTIL 2027-12-01 MSG Rent$/m);
});

test('text that means something in the target is escaped', async () => {
  const window = { fromDay: dayFromParts(2027, 3, 1), toDay: dayFromParts(2027, 3, 8), zone, stamp };
  const doc = normalize({ src: 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:a\nDTSTART;VALUE=DATE:20270302\nSUMMARY:100% [sure]\\; Dr. Who\\, 3 kids\nCATEGORIES:team\nEND:VEVENT\nEND:VCALENDAR', calendar: { format: 'ical' } });
  const remind = await convert(doc, 'remind', window);
  assert.match(remind.src, /TAG team MSG 100%% \["\["\]sure\]; Dr\. Who, 3 kids$/m);
  const back = await parseCalendar(normalize({ src: remind.src, calendar: { format: 'remind' } }), window);
  assert.equal(back.calendar.events[0].title, '100% [sure]; Dr. Who, 3 kids');
  const ical = await convert(doc, 'ical', window);
  assert.match(ical.src, /SUMMARY:100% \[sure\]\; Dr\. Who\\, 3 kids/);
  const txt = await convert(doc, 'calendartxt', window);
  assert.match(txt.src, /^2027-03-02 w09 Tue {2}– 100% \[sure\], Dr, Who, 3 kids \+team$/m);
  assert.ok(txt.losses.some(loss => loss.startsWith('Full stops and semicolons')));
});

test('long iCalendar lines are folded at 75 octets', async () => {
  const doc = normalize({ src: `2027-03-02: ${'é'.repeat(80)}`, calendar: { format: 'markwhen' } });
  const { src } = await convert(doc, 'ical', { fromDay: dayFromParts(2027, 3, 1), toDay: dayFromParts(2027, 3, 8), zone, stamp });
  for (const line of src.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, line);
});
