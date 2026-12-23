// Fragment Kit contract adapter for Calendars (see the kit's docs/tooling.md).
import { getSource, setSource } from '../tests/browser/editor.js';
export default {
  ready: 'body[data-ready="true"]', editor: '#source', status: '#app-status', draftKey: 'calendars:document',
  kitURL: './vendor/fragment-kit-v0.12.0/src/index.js', example: 'markwhen-project', tabs: ['Source', 'Calendar', 'Ask'], cachePrefix: 'calendars-',
  offlineAsset: 'src/app.js',
  configureHashBin: async (context, clientId) => {
    await context.route('**/src/app-config.js', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace('"hashbinClientId": ""', `"hashbinClientId": ${JSON.stringify(clientId)}`) });
    });
  },
  build: async (page, doc, canonical = false) => page.evaluate(async ({ doc, canonical }) => {
    const { urlState, config } = await import('./src/config.js');
    return urlState.build(doc, canonical ? { url: config.canonicalOrigin } : {}).href;
  }, { doc, canonical }),
  getDocument: page => page.evaluate(async () => {
    const { type } = await import('./src/config.js');
    return type.normalize({ src: document.getElementById('source').calendarEditor.value, calendar: { format: document.getElementById('format').value, layout: document.getElementById('layout').value } });
  }),
  // The source editor is Ace; edits go through its own input, read through its document.
  getSource: page => getSource(page),
  edit: async (page, src) => { await setSource(page, src); },
  openMore: async page => { await page.locator('.fk-more').click(); },
};
