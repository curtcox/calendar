import { test, expect } from '@playwright/test';
import { getSource, setSource, selected } from './editor.js';

const ready = async (page, href) => { await page.goto(href); await page.locator('body[data-ready="true"]').waitFor(); await expect(page.locator('#calendar-view')).toHaveAttribute('aria-busy', 'false'); };
const showSource = async page => { if (test.info().project.use.isMobile) await page.getByRole('tab', { name: 'Source', exact: true }).click(); };
// The token types Ace gives one line in the current mode.
const tokens = (page, line) => page.locator('#source').evaluate((node, line) => {
  const session = node.calendarEditor.editor.session;
  return session.getMode().getTokenizer().getLineTokens(line, 'start').tokens.filter(token => token.type !== 'text').map(token => `${token.type}:${token.value}`);
}, line);

test('each format gets its own highlighting', async ({ page }) => {
  await ready(page, './?example=remind-basic');
  await expect(page.locator('#source')).toHaveAttribute('data-editor', 'ace');
  const mode = () => page.locator('#source').evaluate(node => node.calendarEditor.editor.session.$modeId);
  await expect.poll(mode).toBe('calendars/remind');
  expect(await tokens(page, 'REM Mon AT 19:00 +2 MSG Take out the %"bins%" today')).toEqual(
    ['keyword:REM', 'constant.language:Mon', 'keyword:AT', 'constant.numeric:19:00', 'constant.numeric:+2', 'keyword:MSG', 'string:Take out the ', 'constant.character.escape:%"', 'string:bins', 'constant.character.escape:%"', 'string: today']);
  await setSource(page, '2027-03-02: Choir #home');
  await expect.poll(mode).toBe('calendars/markwhen');
  expect(await tokens(page, '2027-03-02 7pm every week for 5 weeks: Choir #home @Ana')).toEqual(
    ['constant.numeric:2027-03-02', 'constant.numeric:7pm', 'keyword:every', 'keyword:week', 'keyword:for', 'keyword:weeks', 'variable:#home', 'support.function:@Ana']);
  await setSource(page, '2027-03-02 w09 Tue  9-11 +guide interviews. 15 dentist');
  await expect.poll(mode).toBe('calendars/calendartxt');
  expect(await tokens(page, '2027-03-02 w09 Tue  9-11 +guide interviews. 15 dentist')).toEqual(
    ['constant.numeric:2027-03-02', 'keyword:w09', 'constant.language:Tue', 'constant.numeric:9-11', 'variable:+guide', 'punctuation.operator:.', 'constant.numeric:15']);
  await setSource(page, 'BEGIN:VCALENDAR\nEND:VCALENDAR');
  await expect.poll(mode).toBe('calendars/ical');
  expect(await tokens(page, 'DTSTART;TZID=America/Chicago:20270301T091500')).toEqual(
    ['variable:DTSTART', 'variable.parameter:;TZID=America/Chicago', 'punctuation.operator::', 'constant.numeric:20270301T091500']);
});

test('problems are marked in the gutter', async ({ page }) => {
  await ready(page, './?example=remind-problems'); await showSource(page);
  const errors = page.locator('#source .ace_gutter-cell.ace_error');
  await expect(errors.first()).toBeVisible();
  const annotations = await page.locator('#source').evaluate(node => node.calendarEditor.editor.session.getAnnotations().map(a => [a.row + 1, a.type, a.text]));
  const shown = await page.locator('.cal-diagnostic').count();
  expect(annotations.length).toBe(shown);
  expect(annotations).toContainEqual([4, 'error', expect.stringMatching(/32/)]);
  // Fixing the text clears them.
  await setSource(page, 'REM 3 Mar MSG Fine');
  await expect(errors).toHaveCount(0);
  await expect(page.locator('#source .ace_gutter-cell.ace_warning')).toHaveCount(0);
});

test('a converted source can be undone in the editor', async ({ page }) => {
  await ready(page, './?example=calendartxt-week');
  const before = await getSource(page);
  await page.evaluate(() => document.getElementById('convert-open').click());
  await page.locator('#convert-target').selectOption('ical');
  await page.getByRole('button', { name: 'Replace source' }).click();
  await expect.poll(() => getSource(page)).toMatch(/^BEGIN:VCALENDAR/);
  await page.locator('#source').evaluate(node => node.calendarEditor.editor.undo());
  await expect.poll(() => getSource(page)).toBe(before);
});

test('dark mode uses the dark theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await ready(page, './?example=markwhen-basic'); await showSource(page);
  await expect(page.locator('#source')).toHaveClass(/ace-tomorrow-night/);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('#source')).toHaveClass(/ace-tm/);
});

test('without Ace the source is a plain text box', async ({ page }) => {
  await page.route('**/vendor/ace@1.45.2/ace.js', route => route.abort());
  await ready(page, './?example=remind-basic'); await showSource(page);
  await expect(page.locator('#source')).toHaveAttribute('data-editor', 'textarea');
  await expect(page.locator('#source textarea')).toBeVisible();
  await setSource(page, 'REM 2027-03-19 MSG Plain');
  await expect.poll(() => getSource(page)).toBe('REM 2027-03-19 MSG Plain');
  if (test.info().project.use.isMobile) await page.getByRole('tab', { name: 'Calendar', exact: true }).click();
  await page.locator('.cal-chip', { hasText: 'Plain' }).click();
  await expect.poll(() => selected(page)).toBe('REM 2027-03-19 MSG Plain');
});
