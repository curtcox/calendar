import { test, expect } from '@playwright/test';
import { getSource, setSource, selected, caretLine, focusSource } from './editor.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
test.use({ timezoneId: 'America/Chicago' });
test.beforeEach(async ({ context }) => {
  await context.route('https://upload.wikimedia.org/**', route => route.fulfill({ body: PNG, contentType: 'image/png' }));
});
const ready = async (page, href) => { await page.goto(href); await page.locator('body[data-ready="true"]').waitFor(); await expect(page.locator('#calendar-view')).toHaveAttribute('aria-busy', 'false'); };
const phone = () => Boolean(test.info().project.use.isMobile);
const showCalendar = async page => { if (phone()) await page.getByRole('tab', { name: 'Calendar', exact: true }).click(); };
const day = (page, date) => page.locator(`.cal-month td[data-day="${date}"]`);

test('time zones, overrides and exclusions render in the viewer zone', async ({ page }) => {
  await ready(page, './?example=ical-team'); await showCalendar(page);
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'ical');
  await expect(page.locator('.cal-doc-title')).toHaveText('Field guide team');
  await expect(day(page, '2027-03-08').locator('.cal-chip', { hasText: 'Tokyo' })).toContainText('18:00'); // 09:00 JST on the 9th
  await expect(day(page, '2027-03-22').locator('.cal-chip', { hasText: 'Tokyo' })).toContainText('19:00'); // after US DST starts
  await expect(day(page, '2027-03-24').locator('.cal-chip', { hasText: 'Berlin' })).toContainText('10:00');
  await expect(day(page, '2027-03-10').locator('.cal-chip', { hasText: 'Standup' })).toContainText('13:00Standup (afternoon)');
  await expect(day(page, '2027-03-17').locator('.cal-chip', { hasText: 'Standup' })).toHaveCount(0);
  for (const date of ['2027-03-16', '2027-03-17', '2027-03-18']) await expect(day(page, date).locator('.cal-chip.is-all-day', { hasText: "Writers' conference" })).toHaveCount(1);
  expect(await day(page, '2027-03-16').locator('.cal-chip.is-all-day').evaluate(node => node.style.getPropertyValue('--cal-event-color'))).toBe('teal');
  await expect(day(page, '2027-03-26').locator('.cal-chip', { hasText: '☐ Chapter 5 draft' })).toHaveCount(1);
  await expect(page.locator('.cal-diagnostic')).toHaveCount(0);
});

test('clicking a moved occurrence selects its override', async ({ page }) => {
  await ready(page, './?example=ical-team'); await showCalendar(page);
  await day(page, '2027-03-10').locator('.cal-chip', { hasText: 'afternoon' }).click();
  await expect.poll(() => selected(page)).toMatch(/^BEGIN:VEVENT\nUID:standup@example.invalid\nDTSTAMP:20270101T000000Z\nRECURRENCE-ID/);
  await expect.poll(() => selected(page)).toMatch(/END:VEVENT$/);
});

test('IMAGE marks the meetup dates; agenda shows location', async ({ page }) => {
  await ready(page, './?example=ical-meetup'); await showCalendar(page);
  await expect(day(page, '2027-03-04')).toHaveClass(/has-mark/);
  await expect(day(page, '2027-04-01')).toHaveClass(/has-mark/);
  await expect(day(page, '2027-03-04').locator('img.cal-mark')).toHaveAttribute('alt', 'Text-calendar meetup');
  await page.locator('#layout').selectOption('agenda');
  await expect(page.locator('.cal-agenda-day[data-day="2027-03-04"] .cal-location')).toHaveText('Public library, room 2');
});

test('problems are listed with their lines', async ({ page }) => {
  await ready(page, './?example=ical-problems'); await showCalendar(page);
  await expect(page.locator('.cal-diagnostic.is-error')).toContainText('no DTSTART');
  await expect(page.locator('.cal-diagnostic.is-warning')).toHaveCount(2);
  await expect(page.locator('.cal-diagnostic.is-info')).toContainText('VJOURNAL');
  await expect(day(page, '2027-03-12').locator('img')).toHaveCount(0);
  await page.locator('.cal-diagnostic button', { hasText: 'Mars' }).click();
  await expect.poll(() => caretLine(page)).toBe(8);
  await expect.poll(() => selected(page)).toBe('BEGIN:VEVENT');
});

test('editing iCalendar text re-renders and invalid text reports its line', async ({ page }) => {
  await ready(page, './?example=ical-meetup');
  if (phone()) await page.getByRole('tab', { name: 'Source', exact: true }).click();
  await setSource(page, 'BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:x\nDTSTART;VALUE=DATE:20270319\nSUMMARY:Typed in\nEND:VEVENT\nEND:VCALENDAR');
  if (phone()) await showCalendar(page);
  await expect(day(page, '2027-03-19').locator('.cal-chip')).toHaveText('Typed in');
  if (phone()) await page.getByRole('tab', { name: 'Source', exact: true }).click();
  await setSource(page, 'BEGIN:VCALENDAR\nnot a content line\nEND:VCALENDAR');
  if (phone()) await showCalendar(page);
  await expect(page.locator('.cal-diagnostic.is-error button')).toContainText('Line 2');
});
