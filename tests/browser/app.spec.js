import { test, expect } from '@playwright/test';
import { getSource, setSource, selected, caretLine, focusSource } from './editor.js';

const ready = async (page, href = './') => { await page.goto(href); await page.locator('body[data-ready="true"]').waitFor(); };
const build = (page, doc, view) => page.evaluate(async ({ doc, view }) => {
  const { urlState } = await import('./src/config.js');
  return urlState.build(doc, view ? { view } : {}).href;
}, { doc, view });
const isPhone = testInfo => Boolean(testInfo.project.use.isMobile);
const ical = 'BEGIN:VCALENDAR\nVERSION:2.0\nEND:VCALENDAR\n';

test.describe('desktop views', () => {
  test.beforeEach(({}, testInfo) => test.skip(isPhone(testInfo), 'Split view is desktop only.'));

  test('split by default; source and calendar each fill the workspace; view is kept in the link', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 }); await ready(page);
    const tab = name => page.getByRole('tab', { name, exact: true });
    await expect(tab('Split')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#editor-panel')).toBeVisible(); await expect(page.locator('#preview-panel')).toBeVisible();
    expect(new URL(page.url()).searchParams.has('view')).toBe(false);

    await tab('Source').click();
    await expect(page.locator('#preview-panel')).toBeHidden();
    const workspace = await page.locator('#workspace').boundingBox(), editor = await page.locator('#editor-panel').boundingBox();
    expect(Math.abs(workspace.width - editor.width)).toBeLessThan(3);
    await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('source');

    await tab('Calendar').click();
    await expect(page.locator('#editor-panel')).toBeHidden();
    const preview = await page.locator('#preview-panel').boundingBox();
    expect(Math.abs(workspace.width - preview.width)).toBeLessThan(3);
    await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('calendar');

    // Editing keeps the view; reloading the link restores it.
    await page.evaluate(() => document.querySelector('[role=tab][aria-selected=true]').focus());
    await tab('Source').click(); await setSource(page, '2027-01-01: New year');
    await expect.poll(() => new URL(page.url()).hash.startsWith('#v1.')).toBe(true);
    await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('source');
    await page.reload(); await page.locator('body[data-ready="true"]').waitFor();
    await expect(tab('Source')).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => getSource(page)).toBe('2027-01-01: New year');

    await tab('Split').click();
    await expect.poll(() => new URL(page.url()).searchParams.has('view')).toBe(false);
  });

  test('a calendar-only link opens full width on the rendered calendar', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 }); await ready(page);
    await page.goto(await build(page, { src: ical, calendar: { layout: 'agenda' } }, 'calendar'));
    await page.reload(); await page.locator('body[data-ready="true"]').waitFor();
    await expect(page.locator('#editor-panel')).toBeHidden();
    await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'ical');
    await expect(page.locator('#layout')).toHaveValue('agenda');
  });
});

test('format and layout choices render and travel in the document', async ({ page }) => {
  await ready(page);
  if (isPhone(test.info())) await page.getByRole('tab', { name: 'Source', exact: true }).click();
  await setSource(page, 'REM Mon MSG Bins');
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'remind');
  await page.locator('#format').selectOption('calendartxt');
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'calendartxt');
  if (isPhone(test.info())) await page.getByRole('tab', { name: 'Calendar', exact: true }).click();
  await page.locator('#layout').selectOption('year');
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-layout', 'year');
  // URL writes are debounced; wait until the link holds both choices.
  await expect.poll(() => page.evaluate(async () => {
    const { urlState } = await import('./src/config.js');
    const doc = urlState.parse(location.href).doc;
    return doc ? `${doc.calendar.format}/${doc.calendar.layout}` : null;
  })).toBe('calendartxt/year');
  const href = page.url();
  await page.goto('about:blank'); await ready(page, href);
  await expect(page.locator('#format')).toHaveValue('calendartxt');
  await expect(page.locator('#layout')).toHaveValue('year');
  await expect.poll(() => getSource(page)).toBe('REM Mon MSG Bins');
});

test('source text is shown as text, never as markup', async ({ page }) => {
  await ready(page);
  await page.goto(await build(page, { src: '2027-01-01: <img src=x onerror="window.pwned=1"> <b>bold</b>' }));
  await page.reload(); await page.locator('body[data-ready="true"]').waitFor();
  await expect(page.locator('#calendar-view img, #calendar-view b')).toHaveCount(0);
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();
});

test('download source uses the resolved format extension', async ({ page }) => {
  await ready(page);
  await page.goto(await build(page, { src: ical }));
  await page.reload(); await page.locator('body[data-ready="true"]').waitFor();
  // Phones show extra actions inside More rather than in the toolbar.
  if (!(await page.locator('#download-source').isVisible())) await page.locator('.fk-more').click();
  const button = page.getByRole('button', { name: 'Download source', exact: true }).locator('visible=true');
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  expect(file.suggestedFilename()).toBe('calendar.ics');
});

test('every gallery example opens in the editor', async ({ page }) => {
  await page.goto('gallery.html'); await page.locator('body[data-ready="true"]').waitFor();
  const { examples } = await page.evaluate(() => import('./src/examples.js').then(m => ({ examples: m.examples.map(e => ({ id: e.id, src: e.document.src })) })));
  expect(examples.length).toBeGreaterThanOrEqual(4);
  for (const example of examples) {
    await ready(page, `./?example=${example.id}`);
    await expect.poll(() => getSource(page)).toBe(example.src);
    await expect.poll(() => new URL(page.url()).searchParams.has('example')).toBe(false);
  }
});

test('loading the app makes no AI or HashBin request', async ({ page }) => {
  const external = [];
  page.on('request', request => { if (request.resourceType() === 'image') return; // example image marks are expected
    // Anything but the app's own origin (local server or the deployed site) counts.
    const url = new URL(request.url()), own = new URL(test.info().project.use.baseURL ?? 'http://127.0.0.1:4173/').origin;
    if (url.origin !== own && url.protocol.startsWith('http')) external.push(url.href); });
  await ready(page, './?example=ical-meetup');
  await expect(page.locator('#calendar-view')).toHaveAttribute('data-format', 'ical');
  expect(external).toEqual([]);
});
