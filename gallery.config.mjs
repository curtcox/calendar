import { examples } from './src/examples.js';
export default {
  catalog: examples,
  baseURL: process.env.GALLERY_BASE_URL ?? 'http://127.0.0.1:4173/',
  output: 'covers',
  dependencies: ['src/app.js', 'src/style.css', 'src/config.js', 'src/examples.js', 'src/document.js', 'src/layouts.js', 'src/formats/registry.js', 'src/render/view.js', 'src/render/month.js', 'src/render/agenda.js', 'src/render/timeline.js', 'src/render/shared.js', 'src/render/dom.js', 'src/pipeline.js', 'src/model/calendar.js', 'src/model/expand.js', 'src/model/dates.js', 'src/formats/parsers.js', 'src/model/zones.js', 'src/formats/calendartxt/parse.js', 'src/formats/ical/parse.js', 'src/formats/markwhen/parse.js', 'src/formats/remind/parse.js', 'src/formats/remind/expr.js'],
  async renderCover(page, example) {
    await page.goto(new URL('?example=' + example.id, this.baseURL).href);
    await page.waitForSelector('body[data-ready="true"]');
    await page.waitForFunction(layout => document.getElementById('calendar-view').dataset.layout === layout && document.getElementById('calendar-view').getAttribute('aria-busy') === 'false', example.document.calendar.layout);
    // Image marks load lazily; scroll them in and wait so covers show them.
    await page.locator('#calendar-view img').evaluateAll(images => images.forEach(image => { image.loading = 'eager'; }));
    await page.waitForFunction(() => [...document.querySelectorAll('#calendar-view img')].every(image => image.complete), null, { timeout: 15000 });
    return page.locator('#preview-panel');
  },
};
