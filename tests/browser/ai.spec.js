import { test, expect } from '@playwright/test';
import { getSource } from './editor.js';

const ready = async (page, href) => { await page.goto(href); await page.locator('body[data-ready="true"]').waitFor(); await expect(page.locator('#calendar-view')).toHaveAttribute('aria-busy', 'false'); };
// The paste route needs no key or network: copy the prompt, paste a reply.
async function pasteReply(page, request, reply) {
  await page.locator('#ask-open').evaluate(button => button.click());
  await page.getByLabel('Describe a change').fill(request);
  await page.getByLabel('Change model').selectOption({ index: 0 });
  await expect(page.getByLabel('Change model')).toHaveValue(/^paste:/);
  await page.getByRole('button', { name: 'Copy prompt', exact: true }).click();
  await page.getByLabel('Paste model reply').fill(JSON.stringify(reply));
  await page.getByRole('button', { name: 'Review pasted reply' }).click();
  await expect(page.locator('#ai-accept')).toBeVisible();
}

test('a proposal is previewed as a calendar, without loading its pictures', async ({ page, context }) => {
  const remote = [];
  await context.route('https://**', route => { remote.push(route.request().url()); return route.abort(); });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await ready(page, './?example=remind-basic');
  const before = await getSource(page);
  await pasteReply(page, 'Add a cake day', { summary: '<img src=https://evil.example/track> cake',
    edits: [{ path: '/src', find: before.trimEnd(), replace: `${before.trimEnd()}\nREM 2027-03-24 MSG Cake day\nREM 2027-03-24 SPECIAL IMAGE https://evil.example/cake.png Cake` }] });
  const preview = page.locator('#ask-panel .cal-proposal');
  await expect(preview.locator('.cal-proposal-summary')).toContainText(/Proposed calendar, March 2027: \d+ events, 1 picture \(shown after accepting\)/);
  await expect(preview.locator('.cal-agenda-day[data-day="2027-03-24"]')).toContainText('Cake day');
  expect(await page.locator('#ask-panel img').count()).toBe(0);
  expect(remote.filter(url => url.includes('evil.example'))).toEqual([]);
  // Rejecting leaves the document alone; accepting edits it through the editor.
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  expect(await getSource(page)).toBe(before);
});

test('accepting a proposal applies its text and calendar settings', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await ready(page, './?example=remind-basic');
  const before = await getSource(page);
  await pasteReply(page, 'Show an agenda for April', { summary: 'Agenda for April',
    edits: [{ path: '/src', find: before.trimEnd(), replace: `${before.trimEnd()}\nREM 2027-04-02 MSG Spring picnic` }],
    settings: { calendar: { format: 'remind', layout: 'agenda', anchor: '2027-04', weekStart: 1 } } });
  await expect(page.locator('#ask-panel .cal-proposal-summary')).toContainText('April 2027');
  await page.locator('#ai-accept').click();
  await expect.poll(() => getSource(page)).toContain('REM 2027-04-02 MSG Spring picnic');
  await expect(page.locator('#layout')).toHaveValue('agenda');
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-anchor', '2027-04');
  await expect(page.locator('#calendar-view .cal-agenda-day[data-day="2027-04-02"]')).toContainText('Spring picnic');
});

test('a proposal in another language than the document names is refused', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await ready(page, './?example=remind-basic');
  await page.locator('#format').selectOption('remind');
  const before = await getSource(page);
  await page.locator('#ask-open').evaluate(button => button.click());
  await page.getByLabel('Describe a change').fill('Make it iCalendar');
  await page.getByLabel('Change model').selectOption({ index: 0 });
  await page.getByRole('button', { name: 'Copy prompt', exact: true }).click();
  await page.getByLabel('Paste model reply').fill(JSON.stringify({ summary: 'swap', edits: [{ path: '/src', find: before.trimEnd(), replace: 'BEGIN:VCALENDAR\nEND:VCALENDAR' }] }));
  await page.getByRole('button', { name: 'Review pasted reply' }).click();
  await expect(page.locator('#ask-panel [role="status"]').first()).toContainText('failed application validation');
  await expect(page.locator('#ai-accept')).toBeHidden();
});

test('opening a link never calls a model', async ({ page, context }) => {
  const calls = [];
  await context.route(/api\.(openai|anthropic)\.com|openrouter\.ai|generativelanguage/, route => { calls.push(route.request().url()); return route.abort(); });
  await ready(page, './?example=markwhen-month');
  await page.waitForTimeout(500);
  expect(calls).toEqual([]);
});
