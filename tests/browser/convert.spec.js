import { test, expect } from '@playwright/test';
import { getSource, setSource, selected, caretLine, focusSource } from './editor.js';
import fs from 'node:fs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
test.beforeEach(async ({ context }) => {
  await context.route('https://upload.wikimedia.org/**', route => route.fulfill({ body: PNG, contentType: 'image/png' }));
});
const ready = async (page, href) => { await page.goto(href); await page.locator('body[data-ready="true"]').waitFor(); await expect(page.locator('#calendar-view')).toHaveAttribute('aria-busy', 'false'); };
const action = async (page, id, name) => {
  // Phones show extra actions inside More rather than in the toolbar.
  if (!(await page.locator(`#${id}`).isVisible())) await page.locator('.fk-more').click();
  return page.getByRole('button', { name, exact: true }).locator('visible=true');
};
const showCalendar = async page => { if (test.info().project.use.isMobile) await page.getByRole('tab', { name: 'Calendar', exact: true }).click(); };

test('convert replaces the source, reports losses and can be undone', async ({ page }) => {
  await ready(page, './?example=markwhen-month');
  const before = await getSource(page);
  await (await action(page, 'convert-open', 'Convert to…')).click();
  const dialog = page.locator('#convert-dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('#convert-target').selectOption('remind');
  await expect(dialog.locator('#convert-note')).toContainText('Markwhen → Remind, 2027-01-01 to 2027-12-31');
  await expect(dialog.locator('#convert-losses li').first()).toBeVisible();
  await expect(dialog.locator('#convert-preview')).toHaveValue(/^REM 2027-03-02 \*7 UNTIL/m);
  await dialog.locator('#convert-scope').selectOption('month');
  await expect(dialog.locator('#convert-note')).toContainText('2027-03-01 to 2027-03-31');
  await dialog.getByRole('button', { name: 'Replace source' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => getSource(page)).toMatch(/^# March plans\n/);
  await expect(page.locator('#app-status')).toContainText('Converted to Remind');
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'remind');
  await showCalendar(page);
  await expect(page.locator('.cal-month td[data-day="2027-03-02"] .cal-chip', { hasText: 'Choir rehearsal' })).toHaveCount(1);
  await expect(page.locator('.cal-diagnostic')).toHaveCount(0);
  // The replacement is one edit in the textarea's undo history.
  if (!test.info().project.use.isMobile) {
    await focusSource(page);
    // Ace picks Mac or PC shortcuts from the user agent, not the host system.
    const mac = await page.evaluate(() => globalThis.ace?.require('ace/lib/useragent').isMac ?? navigator.platform.startsWith('Mac'));
    await page.keyboard.press(mac ? 'Meta+z' : 'Control+z');
    await expect.poll(() => getSource(page)).toBe(before);
    await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'markwhen');
  }
});

test('.ics export converts other formats', async ({ page }) => {
  await ready(page, './?example=remind-household');
  const [file] = await Promise.all([page.waitForEvent('download'), (await action(page, 'download-ics', 'Download .ics')).click()]);
  expect(file.suggestedFilename()).toBe('calendar.ics');
  const text = fs.readFileSync(await file.path(), 'utf8');
  expect(text).toMatch(/^BEGIN:VCALENDAR\r\n/);
  expect(text).toMatch(/RRULE:FREQ=WEEKLY;COUNT=\d+/);
  await expect(page.locator('#app-status')).toContainText('Downloaded calendar.ics');
});

test('HTML export is a standalone page of the rendered view', async ({ page }) => {
  await ready(page, './?example=markwhen-month');
  const [file] = await Promise.all([page.waitForEvent('download'), (await action(page, 'download-html', 'Download HTML')).click()]);
  expect(file.suggestedFilename()).toBe('calendar.html');
  const html = fs.readFileSync(await file.path(), 'utf8');
  expect(html).toMatch(/^<!DOCTYPE html>/);
  expect(html).toContain('<style>');
  expect(html).toContain('Choir rehearsal');
  expect(html).not.toMatch(/<script/i);
  expect(html).not.toMatch(/<button/i);
  await page.setContent(html);
  await expect(page.locator('h1')).toHaveText('March 2027');
  await expect(page.locator('.cal-month td[data-day="2027-03-02"]')).toContainText('Choir rehearsal');
});

test('print shows only the calendar', async ({ page }) => {
  await ready(page, './?example=markwhen-month');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#editor-panel')).toBeHidden();
  await expect(page.locator('.fk-header')).toBeHidden();
  await expect(page.locator('#calendar-view .cal-month')).toBeVisible();
  await expect(page.locator('#cal-title')).toHaveText('March 2027');
});
