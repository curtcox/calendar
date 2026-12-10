import { test, expect } from '@playwright/test';
import { getSource, setSource, selected, caretLine, focusSource } from './editor.js';

const ready = async (page, href = './') => { await page.goto(href); await page.locator('body[data-ready="true"]').waitFor(); };
const view = page => page.locator('#calendar-view');
const settled = page => expect(view(page)).toHaveAttribute('aria-busy', 'false');
const anchorOf = page => page.evaluate(async () => {
  const { urlState } = await import('./src/config.js');
  return urlState.parse(location.href).doc?.calendar.anchor ?? null;
});

// Renders a hand-built model into the live calendar panel, so the app's own
// click handling applies. Parsers arrive in later phases.
async function inject(page, layout = 'month', extra = {}) {
  await page.evaluate(async ({ layout, extra }) => {
    const { normalizeCalendar } = await import('./src/model/calendar.js');
    const { expandCalendar } = await import('./src/model/expand.js');
    const { monthGrid, dayFromParts } = await import('./src/model/dates.js');
    const { renderView } = await import('./src/render/view.js');
    const dot = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 2"><circle cx="1" cy="1" r="1" fill="gold"/></svg>');
    const calendar = normalizeCalendar({ title: 'Injected', events: [
      { title: 'Standup <b>x</b>', start: '2027-03-01T09:00', end: '2027-03-01T09:15', recurrence: { freq: 'weekly', byDay: [{ day: 1 }, { day: 3 }] }, source: { line: 2 } },
      { title: 'Break', start: '2027-03-15', end: '2027-03-18', color: '#2a9d8f', source: { line: 3, endLine: 4 }, images: [{ url: 'http://insecure.test/a.png' }, { url: 'javascript:alert(1)' }] },
      { title: 'Meetup', start: '2027-03-04T18:00', images: [{ url: dot, alt: 'dot', role: 'mark' }, { url: 'https://example.invalid/cover.png', alt: 'cover', role: 'cover' }], url: 'javascript:alert(1)', source: { line: 1 } },
      ...extra.events ?? [],
    ], dateImages: [{ date: '2027-03-20', url: dot, alt: 'Equinox' }] });
    const grid = monthGrid({ year: 2027, month: 3 }, 1), window_ = { fromDay: grid[0][0], toDay: grid[5][6] + 1 };
    const expanded = expandCalendar(calendar, window_.fromDay, window_.toDay);
    renderView({ format: 'markwhen', layout, renderedLayout: layout, anchor: '2027-03', monthStart: dayFromParts(2027, 3, 1), monthEnd: dayFromParts(2027, 4, 1),
      weekStart: 1, grid, today: dayFromParts(2027, 3, 10), window: window_, title: calendar.title, events: calendar.events, dateImages: calendar.dateImages,
      occurrences: expanded.occurrences, diagnostics: [...calendar.diagnostics, { line: 4, severity: 'warning', message: 'Example warning' }] }, document.getElementById('calendar-view'));
  }, { layout, extra });
}

test('the worker renders an anchored six-week month', async ({ page }) => {
  await ready(page, './?example=remind-household'); await settled(page);
  await expect(page.locator('.cal-month td.cal-day')).toHaveCount(42);
  await expect(view(page)).toHaveAttribute('data-anchor', '2027-03');
  await expect(page.locator('.cal-month td[data-day="2027-03-01"]')).not.toHaveClass(/is-other-month/);
  await expect(page.locator('.cal-diagnostic')).toHaveCount(0);
  await expect(page.locator('#cal-title')).not.toBeEmpty();
});

test('month navigation edits the anchor; Today follows the current month', async ({ page }) => {
  await ready(page, './?example=ical-meetup'); await settled(page);
  if (test.info().project.use.isMobile) await page.getByRole('tab', { name: 'Calendar', exact: true }).click();
  await page.locator('#cal-next').click();
  await expect(view(page)).toHaveAttribute('data-anchor', '2027-04');
  await expect.poll(() => anchorOf(page)).toBe('2027-04');
  await page.locator('#cal-prev').click(); await page.locator('#cal-prev').click();
  await expect(view(page)).toHaveAttribute('data-anchor', '2027-02');
  await page.locator('#cal-today').click();
  const now = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
  await expect(view(page)).toHaveAttribute('data-anchor', now);
  await expect.poll(() => anchorOf(page)).toBe(null);
  await expect(page.locator(`.cal-day.is-today`)).toHaveCount(1);
});

test('layouts without a renderer fall back to Month with a note', async ({ page }) => {
  await ready(page, './?example=remind-household'); await settled(page);
  if (test.info().project.use.isMobile) await page.getByRole('tab', { name: 'Calendar', exact: true }).click();
  await page.locator('#layout').selectOption('week');
  await expect(view(page)).toHaveAttribute('data-rendered-layout', 'month');
  await expect(page.locator('.cal-note')).toContainText('Week');
  await page.locator('#layout').selectOption('agenda');
  await expect(view(page)).toHaveAttribute('data-rendered-layout', 'agenda');
  await expect(page.locator('.cal-note')).toHaveCount(0);
  await expect(page.locator('.cal-agenda-day').first()).toHaveAttribute('data-day', '2027-03-01');
});

test('month shows recurring chips, ranges, colors and image marks, as text only', async ({ page }) => {
  await ready(page, './?example=ical-meetup'); await settled(page);
  await inject(page);
  const day = date => page.locator(`.cal-month td[data-day="${date}"]`);
  await expect(page.locator('.cal-chip', { hasText: 'Standup' })).toHaveCount(12); // Mon+Wed across six weeks
  await expect(day('2027-03-01').locator('.cal-chip')).toContainText('09:00Standup <b>x</b>');
  await expect(page.locator('#calendar-view b')).toHaveCount(0);
  for (const date of ['2027-03-15', '2027-03-16', '2027-03-17']) await expect(day(date).locator('.cal-chip.is-all-day')).toHaveText('Break');
  await expect(day('2027-03-18').locator('.cal-chip')).toHaveCount(0);
  expect(await day('2027-03-15').locator('.cal-chip.is-all-day').evaluate(node => node.style.getPropertyValue('--cal-event-color'))).toBe('#2a9d8f');
  await expect(day('2027-03-16').locator('.cal-chip')).toHaveClass(/is-continued/);
  await expect(day('2027-03-04')).toHaveClass(/has-mark/);
  await expect(day('2027-03-20').locator('img.cal-mark')).toHaveAttribute('alt', 'Equinox');
  await expect(page.locator('#calendar-view img')).toHaveCount(2); // the insecure and javascript: images were rejected
  await expect(page.locator('.cal-diagnostic.is-warning')).toHaveCount(3);
  await expect(day('2027-03-10')).toHaveClass(/is-today/);
});

test('agenda lists days with times, locations, cover images and safe links', async ({ page }) => {
  await ready(page, './?example=ical-meetup'); await settled(page);
  await inject(page, 'agenda');
  const meetup = page.locator('.cal-agenda-day[data-day="2027-03-04"]');
  await expect(meetup.locator('.cal-agenda-select')).toContainText('18:00');
  await expect(meetup.locator('img.cal-cover')).toHaveAttribute('referrerpolicy', 'no-referrer');
  await expect(meetup.locator('a')).toHaveCount(0); // javascript: URL dropped
  const item = (date, title) => page.locator(`.cal-agenda-day[data-day="${date}"] .cal-agenda-select`, { hasText: title }).locator('.cal-time');
  await expect(item('2027-03-15', 'Break')).toHaveText('all day');
  await expect(item('2027-03-16', 'Break')).toHaveText('continued');
  await expect(item('2027-03-15', 'Standup')).toHaveText('09:00–09:15');
  await expect(page.locator('.cal-agenda-day[data-day="2027-03-20"] img.cal-mark')).toHaveCount(1);
});

test('clicking an event or a problem selects its source lines and shows the editor', async ({ page }) => {
  await ready(page, './?example=ical-meetup'); await settled(page);
  await page.getByRole('tab', { name: 'Calendar', exact: true }).click();
  await inject(page);
  await page.locator('.cal-month td[data-day="2027-03-15"] .cal-chip', { hasText: 'Break' }).click();
  await expect(page.locator('#source')).toBeVisible();
  await expect.poll(() => selected(page)).toBe('PRODID:-//calendars//example//EN\nBEGIN:VEVENT');
  await page.getByRole('tab', { name: 'Calendar', exact: true }).click();
  await expect(page.locator('#source')).toBeHidden();
  await inject(page);
  await page.locator('.cal-diagnostic button', { hasText: 'Example warning' }).click();
  await expect.poll(() => selected(page)).toBe('BEGIN:VEVENT');
});

test('the worker client stops late or cancelled jobs', async ({ page }) => {
  await ready(page);
  const result = await page.evaluate(async () => {
    const { createCalendarWorker } = await import('./src/worker-client.js');
    const url = URL.createObjectURL(new Blob(['self.onmessage = () => { while (true) {} };'], { type: 'text/javascript' }));
    const slow = createCalendarWorker({ url, deadline: 300 });
    const late = await slow.build({}, {}).then(() => 'resolved', error => error.message);
    const controller = new AbortController();
    const pending = slow.build({}, { signal: controller.signal }).then(() => 'resolved', error => error.name);
    controller.abort();
    return { late, cancelled: await pending };
  });
  expect(result.late).toContain('took longer');
  expect(result.cancelled).toBe('AbortError');
});
