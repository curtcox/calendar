import { createDialog, element, download } from '../vendor/fragment-kit-v0.8.1/src/index.js';
import { FORMATS, formatLabel } from './formats/registry.js';
import { dayFromParts, parseMonth, formatDay } from './model/dates.js';
// "Convert to…": re-encodes the current document in another format, shows what
// could not be carried over, and replaces the source as one undoable edit.
// Dialog text is set with element(), which only ever sets textContent.
export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const stamp = (now = new Date()) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
// The period a conversion covers: the shown month or its whole year.
export function periodOf(anchor, scope) {
  const { year, month } = parseMonth(anchor);
  return scope === 'month'
    ? { fromDay: dayFromParts(year, month, 1), toDay: month === 12 ? dayFromParts(year + 1, 1, 1) : dayFromParts(year, month + 1, 1) }
    : { fromDay: dayFromParts(year, 1, 1), toDay: dayFromParts(year + 1, 1, 1) };
}

export function createConvertDialog({ worker, getSnapshot, getAnchor, getFormat, onConverted }) {
  const ui = createDialog('Convert to another format', { id: 'convert-dialog' });
  const target = element('select', null, { id: 'convert-target' }), scope = element('select', null, { id: 'convert-scope' });
  for (const item of FORMATS) target.append(element('option', item.label, { value: item.id }));
  scope.append(element('option', 'Shown year', { value: 'year' }), element('option', 'Shown month', { value: 'month' }));
  const targetLabel = element('label', 'Format ', { for: 'convert-target' }), scopeLabel = element('label', 'Repeats and day lists for ', { for: 'convert-scope' });
  targetLabel.append(target); scopeLabel.append(scope);
  const note = element('p', null, { id: 'convert-note', className: 'cal-convert-note' });
  const losses = element('ul', null, { id: 'convert-losses', className: 'cal-convert-losses', 'aria-label': 'Not carried over' });
  const preview = element('textarea', null, { id: 'convert-preview', readonly: '', rows: '10', spellcheck: 'false', 'aria-label': 'Converted text' });
  const replace = element('button', 'Replace source', { type: 'button', id: 'convert-apply' });
  const save = element('button', 'Download', { type: 'button', id: 'convert-download' });
  const buttons = element('div', null, { className: 'cal-convert-actions' }); buttons.append(replace, save);
  const controls = element('div', null, { className: 'cal-convert-controls' }); controls.append(targetLabel, scopeLabel);
  ui.body.append(controls, note, losses, preview, buttons);
  let result = null, controller = null;

  async function refresh() {
    controller?.abort(); controller = new AbortController();
    const doc = getSnapshot(), period = periodOf(getAnchor(), scope.value), signal = controller.signal;
    result = null; replace.disabled = save.disabled = true; losses.replaceChildren(); preview.value = '';
    note.textContent = 'Converting…';
    try {
      const converted = await worker.convert(doc, target.value, { ...period, zone: zone(), stamp: stamp() }, { signal });
      if (signal.aborted) return;
      result = converted;
      const same = converted.from === converted.to;
      note.textContent = `${formatLabel(converted.from)} → ${formatLabel(converted.to)}, ${formatDay(period.fromDay)} to ${formatDay(period.toDay - 1)}. ` +
        (same ? 'This rewrites the document in a normalized form.' : converted.losses.length ? 'Not carried over:' : 'Everything was carried over.');
      for (const loss of converted.losses) losses.append(element('li', loss));
      preview.value = converted.src;
      replace.disabled = save.disabled = false;
    } catch (error) { if (error?.name !== 'AbortError') note.textContent = `Conversion failed: ${error?.message ?? error}`; }
  }
  target.addEventListener('change', refresh); scope.addEventListener('change', refresh);
  replace.addEventListener('click', () => { if (!result) return; const converted = result; ui.dialog.close(); onConverted(converted); });
  save.addEventListener('click', () => {
    if (!result) return;
    const info = FORMATS.find(item => item.id === result.to);
    download(new Blob([result.src], { type: result.to === 'ical' ? 'text/calendar' : 'text/plain' }), `calendar.${info.extensions[0]}`);
  });
  return { dialog: ui.dialog, open() {
    const from = getFormat();
    // Start on a format other than the current one.
    target.value = FORMATS.find(item => item.id !== from)?.id ?? 'ical';
    ui.open(); void refresh();
  } };
}

// A standalone page of the rendered calendar: the view's DOM plus the app's
// calendar styles. Links and images keep the URLs the renderer already checked.
export async function standaloneHtml({ view, title, styleURL }) {
  let css = '';
  try { css = await (await fetch(styleURL)).text(); } catch { css = ''; }
  const page = document.implementation.createHTMLDocument(title);
  const meta = page.createElement('meta'); meta.setAttribute('charset', 'utf-8');
  const viewport = page.createElement('meta'); viewport.setAttribute('name', 'viewport'); viewport.setAttribute('content', 'width=device-width, initial-scale=1');
  const style = page.createElement('style'); style.textContent = `${css}\n.calendar-view { overflow: visible; }`;
  page.head.prepend(meta); page.head.append(viewport, style);
  const main = page.createElement('main'), heading = page.createElement('h1'), clone = view.cloneNode(true);
  heading.textContent = title; clone.removeAttribute('aria-busy');
  // Buttons only work inside the app.
  for (const button of clone.querySelectorAll('button')) { const span = page.createElement('span'); span.className = button.className; for (const [name, value] of Object.entries(button.dataset)) span.dataset[name] = value; span.setAttribute('style', button.getAttribute('style') ?? ''); span.append(...button.childNodes); button.replaceWith(span); }
  main.append(heading, page.importNode(clone, true)); page.body.append(main);
  return `<!DOCTYPE html>\n${page.documentElement.outerHTML}\n`;
}
