import { test, expect } from '@playwright/test';
import { getSource, setSource, selected, caretLine, focusSource } from './editor.js';

// Example images are on Wikimedia; serve a 1×1 PNG instead so tests stay offline.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
test.beforeEach(async ({ context }) => {
  await context.route('https://upload.wikimedia.org/**', route => route.fulfill({ body: PNG, contentType: 'image/png' }));
  await context.route('https://example.com/**', route => route.fulfill({ status: 404, body: '' }));
});
const ready = async (page, href) => { await page.goto(href); await page.locator('body[data-ready="true"]').waitFor(); await expect(page.locator('#calendar-view')).toHaveAttribute('aria-busy', 'false'); };
const phone = () => Boolean(test.info().project.use.isMobile);
const showCalendar = async page => { if (phone()) await page.getByRole('tab', { name: 'Calendar', exact: true }).click(); };

test('a Calendar.txt month renders goals, timed and all-day events, and overnight ranges', async ({ page }) => {
  await ready(page, './?example=calendartxt-month'); await showCalendar(page);
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'calendartxt');
  await expect(page.locator('.cal-goal')).toHaveCount(4);
  await expect(page.locator('.cal-goal').first()).toContainText('2027');
  const day = date => page.locator(`.cal-month td[data-day="${date}"]`);
  await expect(day('2027-03-01').locator('.cal-chip')).toHaveCount(2);
  await expect(day('2027-03-01').locator('.cal-chip').first()).toContainText('08:00chapter 4 outline');
  await expect(day('2027-03-05').locator('.cal-chip.is-all-day')).toHaveText('chapter 4 draft due');
  await expect(day('2027-03-12').locator('.cal-chip')).toContainText('22:00');
  await expect(day('2027-03-13').locator('.cal-chip.is-continued')).toContainText('night shift');
  await expect(page.locator('.cal-diagnostic')).toHaveCount(0);
});

test('agenda shows tags and contexts; clicking an event selects its day line', async ({ page }) => {
  await ready(page, './?example=calendartxt-month'); await showCalendar(page);
  await page.locator('#layout').selectOption('agenda');
  const monday = page.locator('.cal-agenda-day[data-day="2027-03-01"]');
  await expect(monday.locator('.cal-agenda-item')).toHaveCount(2);
  await expect(monday.locator('.cal-tag')).toHaveText(['+guide', '@W']);
  await monday.locator('.cal-agenda-select', { hasText: 'planning meeting' }).click();
  await expect(page.locator('#source')).toBeVisible();
  await expect.poll(() => selected(page)).toBe('2027-03-01 w09 Mon  8-12 +guide chapter 4 outline. 13 @W planning meeting');
});

test('editing the source re-renders, and goal clicks select their line', async ({ page }) => {
  await ready(page, './?example=calendartxt-week');
  if (phone()) await page.getByRole('tab', { name: 'Source', exact: true }).click();
  await setSource(page, '2027-03  Spring\n2027-03-02 w09 Tue  10 coffee with Lee');
  if (phone()) await showCalendar(page);
  await expect(page.locator('.cal-agenda-day[data-day="2027-03-02"]')).toContainText('coffee with Lee');
  await page.locator('.cal-goal-select').click();
  await expect.poll(() => selected(page)).toBe('2027-03  Spring');
});

test('image links mark days in month and agenda', async ({ page }) => {
  await ready(page, './?example=calendartxt-images'); await showCalendar(page);
  for (const date of ['2027-03-06', '2027-03-11', '2027-03-18', '2027-03-25']) await expect(page.locator(`.cal-month td[data-day="${date}"]`)).toHaveClass(/has-mark/);
  await expect(page.locator('td[data-day="2027-03-18"] img.cal-mark')).toHaveAttribute('alt', 'Birthday cake');
  await expect(page.locator('td[data-day="2027-03-18"] .cal-chip')).toHaveText("19:00Mia's birthday dinner");
  await expect.poll(() => page.locator('td[data-day="2027-03-18"] img.cal-mark').evaluate(img => img.complete && img.naturalWidth)).toBe(1);
  await page.locator('#layout').selectOption('agenda');
  await expect(page.locator('.cal-agenda img.cal-mark')).toHaveCount(4);
});

test('a broken image is marked, not hidden', async ({ page }) => {
  await ready(page, './?example=calendartxt-week');
  await page.goto(await page.evaluate(async () => {
    const { urlState } = await import('./src/config.js');
    return urlState.build({ src: '2027-03-02 w09 Tue  gone img:https://example.com/missing.png', calendar: { anchor: '2027-03' } }).href;
  }));
  await page.reload(); await page.locator('body[data-ready="true"]').waitFor(); await showCalendar(page);
  await expect(page.locator('td[data-day="2027-03-02"] img.cal-mark')).toHaveClass(/is-broken/);
});

test('problems are listed and select their lines', async ({ page }) => {
  await ready(page, './?example=calendartxt-problems'); await showCalendar(page);
  await expect(page.locator('.cal-diagnostic.is-warning')).toHaveCount(5);
  await expect(page.locator('.cal-diagnostic.is-error')).toHaveCount(1);
  await page.locator('.cal-diagnostic button', { hasText: 'not "Wed"' }).click();
  await expect.poll(() => selected(page)).toBe('2027-03-02 w09 Wed  The 2nd is a Tuesday');
});
