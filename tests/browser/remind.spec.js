import { test, expect } from '@playwright/test';
import { getSource, setSource, selected, caretLine, focusSource } from './editor.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
test.beforeEach(async ({ context }) => {
  await context.route('https://upload.wikimedia.org/**', route => route.fulfill({ body: PNG, contentType: 'image/png' }));
});
const ready = async (page, href) => { await page.goto(href); await page.locator('body[data-ready="true"]').waitFor(); await expect(page.locator('#calendar-view')).toHaveAttribute('aria-busy', 'false'); };
const phone = () => Boolean(test.info().project.use.isMobile);
const showCalendar = async page => { if (phone()) await page.getByRole('tab', { name: 'Calendar', exact: true }).click(); };
const showSource = async page => { if (phone()) await page.getByRole('tab', { name: 'Source', exact: true }).click(); };
const day = (page, date) => page.locator(`.cal-month td[data-day="${date}"]`);

test('household reminders land on the days remind(1) gives them', async ({ page }) => {
  await ready(page, './?example=remind-household'); await showCalendar(page);
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'remind');
  for (const date of ['2027-03-01', '2027-03-08', '2027-03-29']) await expect(day(page, date).locator('.cal-chip', { hasText: 'recycling' })).toContainText('19:00');
  await expect(day(page, '2027-03-04').locator('.cal-chip', { hasText: 'Book club' })).toHaveCount(1);
  await expect(day(page, '2027-03-29').locator('.cal-chip', { hasText: 'last Monday' })).toHaveCount(1);
  for (const date of ['2027-03-06', '2027-03-20', '2027-04-03']) await expect(day(page, date).locator('.cal-chip', { hasText: 'Farmers market' })).toHaveCount(1);
  await expect(day(page, '2027-03-13').locator('.cal-chip', { hasText: 'Farmers market' })).toHaveCount(0);
  await expect(day(page, '2027-03-24')).toHaveClass(/has-mark/);
  await expect(day(page, '2027-03-24').locator('img.cal-mark')).toHaveAttribute('alt', 'Birthday cake');
  expect(await day(page, '2027-03-24').locator('.cal-chip').evaluate(node => node.style.getPropertyValue('--cal-event-color'))).toBe('#c83c78');
  await expect(page.locator('.cal-diagnostic')).toHaveCount(0);
});

test('omitted days move, skip and shorten reminders', async ({ page }) => {
  await ready(page, './?example=remind-work'); await showCalendar(page);
  const agenda = date => page.locator(`.cal-agenda-day[data-day="${date}"]`);
  await expect(agenda('2027-03-26')).toContainText('Company holiday');
  await expect(agenda('2027-03-26')).not.toContainText('standup');
  await expect(agenda('2027-03-25')).toContainText('09:15–09:30Field guide standup');
  await expect(agenda('2027-03-29')).toContainText('Quarterly report due');
  await expect(agenda('2027-03-29')).toContainText('Sprint ends');
  await expect(agenda('2027-03-10')).toContainText('13:00–15:00Design review');
  await expect(agenda('2027-03-10').locator('.cal-tag')).toHaveText('review');
  await expect(page.locator('.cal-agenda-day[data-day="2027-03-27"]')).toHaveCount(0);
});

test('problems are listed with their lines and select them', async ({ page }) => {
  await ready(page, './?example=remind-problems'); await showCalendar(page);
  await expect(page.locator('.cal-diagnostic.is-error')).toHaveCount(5);
  await expect(page.locator('.cal-diagnostic.is-error').first()).toContainText('cannot read files or run programs');
  await expect(page.locator('.cal-diagnostic.is-warning')).toHaveCount(2);
  await page.locator('.cal-diagnostic button', { hasText: '32' }).click();
  await expect.poll(() => selected(page)).toBe('REM 32 MSG There is no 32nd');
});

test('clicking a reminder selects its REM line; typing Remind is detected', async ({ page }) => {
  await ready(page, './?example=remind-household'); await showCalendar(page);
  await day(page, '2027-03-15').locator('.cal-chip', { hasText: 'Spring cleaning' }).click();
  await expect.poll(() => selected(page)).toBe('REM 15 Mar MSG Spring cleaning weekend');
  await showSource(page);
  await setSource(page, 'OMIT 19 Mar 2027\nREM 19 Mar AFTER MSG Moved past the omit');
  await showCalendar(page);
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'remind');
  await expect(day(page, '2027-03-20').locator('.cal-chip')).toHaveText(['Moved past the omit']);
});
