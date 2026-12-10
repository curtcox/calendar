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
const showSource = async page => { if (phone()) await page.getByRole('tab', { name: 'Source', exact: true }).click(); };
const day = (page, date) => page.locator(`.cal-month td[data-day="${date}"]`);

test('the timeline shows a year of sections, rows and repeated bars', async ({ page }) => {
  await ready(page, './?example=markwhen-project'); await showCalendar(page);
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'markwhen');
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-rendered-layout', 'timeline');
  await expect(page.locator('#cal-title')).toHaveText('2027');
  await expect(page.locator('.cal-tl-section h4')).toHaveText(['Spring', 'Summer', 'Autumn']);
  await expect(page.locator('.cal-tl-row')).toHaveCount(10);
  const feed = page.locator('.cal-tl-row', { hasText: 'Feed the tomatoes' });
  await expect(feed.locator('.cal-tl-bar')).toHaveCount(8);
  await expect(page.locator('.cal-tl-row', { hasText: 'Harden off' }).locator('.cal-tl-bar')).toHaveAttribute('aria-label', /Apr 11, 2027 – Apr 24, 2027/);
  expect(await feed.evaluate(node => node.style.getPropertyValue('--cal-event-color'))).toBe('#16a34c');
  await expect(page.locator('.cal-tl-row', { hasText: 'Sunflowers' }).locator('img.cal-mark')).toHaveAttribute('alt', 'sunflower');
  await expect(page.locator('.cal-note')).toHaveCount(0);
  await expect(page.locator('.cal-diagnostic')).toHaveCount(0);
});

test('timeline bars select their source; previous and next move a year', async ({ page }) => {
  await ready(page, './?example=markwhen-project'); await showCalendar(page);
  await page.locator('.cal-tl-row', { hasText: 'Tomato harvest' }).locator('.cal-tl-bar').click();
  await expect.poll(() => selected(page)).toBe('2027-07-15/2027-09-30: Tomato harvest #harvest');
  await showCalendar(page);
  await expect(page.locator('#cal-next[aria-label="Next year"]')).toBeVisible();
  await page.locator('#cal-next[aria-label="Next year"]').click();
  await expect(page.locator('#cal-title')).toHaveText('2028');
  await expect(page.locator('.cal-empty')).toHaveText('No events in 2028.');
  await page.locator('#cal-prev[aria-label="Previous year"]').click();
  await expect(page.locator('#cal-title')).toHaveText('2027');
});

test('a month of Markwhen: repeats, a Tokyo call in local time, image marks', async ({ page }) => {
  await ready(page, './?example=markwhen-month'); await showCalendar(page);
  await expect(page.locator('.cal-doc-title')).toHaveText('March plans');
  for (const date of ['2027-03-02', '2027-03-16', '2027-03-30']) await expect(day(page, date).locator('.cal-chip', { hasText: 'Choir' })).toContainText('19:00');
  await expect(day(page, '2027-03-09').locator('.cal-chip', { hasText: 'Tokyo' })).toContainText('18:00');
  await expect(day(page, '2027-03-06').locator('.cal-chip', { hasText: 'Write' })).toHaveCount(0);
  await expect(day(page, '2027-03-20')).toHaveClass(/has-mark/);
  await page.locator('#layout').selectOption('agenda');
  await expect(page.locator('.cal-agenda-day[data-day="2027-03-12"] .cal-location')).toHaveText('Lake cabin');
  await expect(page.locator('.cal-agenda-day[data-day="2027-03-26"] a.cal-link')).toHaveAttribute('href', 'https://example.com/books');
});

test('problems are listed with their lines', async ({ page }) => {
  await ready(page, './?example=markwhen-problems'); await showCalendar(page);
  await expect(page.locator('.cal-diagnostic.is-error')).toHaveCount(2);
  await expect(page.locator('.cal-diagnostic.is-error').first()).toContainText('2027-13-40');
  await expect(page.locator('.cal-diagnostic.is-warning')).toContainText('https');
  await expect(day(page, '2027-03-17').locator('img')).toHaveCount(0);
  await page.locator('.cal-diagnostic button', { hasText: '2027-13-40' }).click();
  await expect.poll(() => selected(page)).toBe('2027-13-40: A month that does not exist');
});

test('typing Markwhen is detected and rendered', async ({ page }) => {
  await ready(page, './?example=ical-meetup'); await showSource(page);
  await setSource(page, '---\ntitle: Typed\n---\n2027-03-19: Typed in #new');
  await showCalendar(page);
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'markwhen');
  await expect(day(page, '2027-03-19').locator('.cal-chip')).toHaveText('Typed in');
});
