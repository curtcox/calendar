// Writes ai-suite.json, the evaluation suite for the optional AI (see the kit's docs/ai.md).
// Cases are data; site checks name functions in src/ai-type.js. Run `npm run ai:suite`; `--check` compares.
import fs from 'node:fs/promises';
const doc = (format, src, calendar = {}) => ({ src, calendar: { format, layout: 'month', anchor: '2027-03', weekStart: 1, ...calendar } });
const site = (name, expected) => (expected === undefined ? { type: 'site', name } : { type: 'site', name, expected });
const markwhen = '---\ntitle: March\n---\n2027-03-02 7pm: Choir #home\n2027-03-12/2027-03-14: Cabin weekend\n';
const remind = '# Household\nREM Mon AT 19:00 MSG Take out the bins\nREM 1 MSG Rent due\n';
const txt = '2027-03-01 w09 Mon  9 Team standup\n2027-03-02 w09 Tue\n2027-03-03 w09 Wed  18:30-20 Choir practice\n';
const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//calendars//suite//EN', 'BEGIN:VEVENT', 'UID:standup@example.invalid', 'DTSTAMP:20270101T000000Z',
  'DTSTART:20270303T090000', 'DURATION:PT15M', 'RRULE:FREQ=WEEKLY;COUNT=4', 'SUMMARY:Standup', 'END:VEVENT', 'END:VCALENDAR', ''].join('\n');
const icsWith = (find, replace) => ics.replace(find, replace);

const cases = [
  { id: 'markwhen-add-event', kind: 'change', base: doc('markwhen', markwhen), request: 'Add a dentist appointment on 18 March 2027 at 2pm.',
    checks: [site('parses'), site('sameFormat'), site('occurs', { day: '2027-03-18', title: 'dentist' }), site('keepsOthers'), { type: 'maxChangedRatio', ratio: 0.6 }],
    reference: { good: doc('markwhen', `${markwhen}2027-03-18 2pm: Dentist\n`), bad: doc('markwhen', `${markwhen}2027-03-19 2pm: Dentist\n`) } },
  { id: 'remind-move-rent', kind: 'change', base: doc('remind', remind), request: 'Rent is due on the 3rd of each month now, not the 1st.',
    checks: [site('parses'), site('sameFormat'), site('occurs', { day: '2027-03-03', title: 'rent' }), site('occurs', { day: '2027-03-01', title: 'rent', absent: true }), site('keepsOthers', { except: 'rent' })],
    reference: { good: doc('remind', remind.replace('REM 1 MSG', 'REM 3 MSG')), bad: doc('remind', `${remind}REM 3 MSG Rent due\n`) } },
  { id: 'calendartxt-picture', kind: 'change', base: doc('calendartxt', txt), request: 'Mark Tuesday 2 March with the picture https://example.org/cake.png (a birthday cake).',
    checks: [site('parses'), site('sameFormat'), site('marked', { day: '2027-03-02' }), site('keepsOthers'), { type: 'contains', text: 'https://example.org/cake.png' }],
    reference: { good: doc('calendartxt', txt.replace('2027-03-02 w09 Tue', '2027-03-02 w09 Tue  ![Birthday cake](https://example.org/cake.png)')),
      bad: doc('calendartxt', txt.replace('2027-03-03 w09 Wed  18:30-20 Choir practice', '2027-03-03 w09 Wed  18:30-20 Choir practice ![Birthday cake](https://example.org/cake.png)')) } },
  { id: 'ical-cancel-one', kind: 'change', base: doc('ical', ics), request: 'Cancel the standup on 10 March 2027 only.',
    checks: [site('parses'), site('sameFormat'), site('occurs', { day: '2027-03-10', title: 'standup', absent: true }), site('count', { title: 'standup', count: 3 }), { type: 'contains', text: 'RRULE:FREQ=WEEKLY;COUNT=4' }],
    reference: { good: doc('ical', icsWith('SUMMARY:Standup', 'EXDATE:20270310T090000\nSUMMARY:Standup')), bad: doc('ical', icsWith('COUNT=4', 'COUNT=3')) } },
  { id: 'settings-agenda', kind: 'change', base: doc('markwhen', markwhen), request: 'Show this calendar as an agenda.',
    checks: [{ type: 'fieldEquals', path: '/calendar/layout', value: 'agenda' }, { type: 'unchangedFields', fields: ['/src', '/calendar/anchor', '/calendar/format'] }],
    reference: { good: doc('markwhen', markwhen, { layout: 'agenda' }), bad: doc('markwhen', markwhen, { layout: 'agenda', anchor: null }) } },
  { id: 'choose-household-sample', kind: 'decision', question: { type: 'choice', instructions: 'Which sample best matches this request?', criteria: {
    'remind-household': 'Household reminders in Remind: bin day, rent and book club reminders; birthdays with a picture.',
    'ical-team': 'A team across time zones: team standups across time zones; meetings with moved or cancelled instances.',
    'markwhen-project': 'A garden year in Markwhen: plan a project or a season on a timeline.' } },
    state: 'I want weekly reminders for bin day and when the rent is due.', expected: ['remind-household'] },
];
const file = new URL('../ai-suite.json', import.meta.url), text = JSON.stringify({ format: 'fragment-kit-eval-suite', version: 1, app: 'calendar', cases }, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if ((await fs.readFile(file, 'utf8').catch(() => '')) !== text) { console.error('ai-suite.json is stale. Run npm run ai:suite.'); process.exitCode = 1; } else console.log('ai-suite.json is current.');
} else { await fs.writeFile(file, text); console.log(`Wrote ai-suite.json (${cases.length} cases).`); }
