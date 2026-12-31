import { createShell, mountMobileTabs, createStorage, LocalDrafts, RenderScheduler, HashBinStore,
  HashBinPanel, createShareDialog, createQrDialog, OfflineClient, download, element,
  openLibrary, createLibraryPanel, createDiagnosticsCollector, createFeedbackPanel, showFailure, recordStep } from '../vendor/fragment-kit-v0.12.1/src/index.js';
import { createAi, createAskPanel, createAiSettings, createSampleChooser, handleAiCallback, createFeedbackAssistant } from '../vendor/fragment-kit-v0.12.1/src/ai/index.js';
import { config, type, urlState, VIEWS } from './config.js';
import { examples } from './examples.js';
import { FORMATS, resolveFormat } from './formats/registry.js';
import { LAYOUTS, STEP_MONTHS, drawnLayout } from './layouts.js';
import { renderView } from './render/view.js';
import { createCalendarWorker } from './worker-client.js';
import { createEditor } from './editor/index.js';
import { createConvertDialog, periodOf, standaloneHtml, zone, stamp } from './convert-dialog.js';
import { parseMonth, addMonths, formatMonth, todayDay, monthOfDay } from './model/dates.js';

const diagnostics = createDiagnosticsCollector();
let aiCallback = false, aiCallbackError;
try { aiCallback = handleAiCallback(); } catch (error) { aiCallbackError = error; }
let ask, tabs, feedback;

const source = createEditor(document.getElementById('source'), { onInput: () => changed() }), format = document.getElementById('format'), layout = document.getElementById('layout');
layout.append(...LAYOUTS.map(({ id, label }) => new Option(label, id)));
const view = document.getElementById('calendar-view'), status = document.getElementById('app-status');
const workspace = document.getElementById('workspace');
let current = type.normalize(examples[0].document);
const snapshot = () => type.normalize({ src: source.value, calendar: { ...current.calendar, format: format.value, layout: layout.value } });
const fingerprint = () => JSON.stringify(snapshot());
let savedQR = null, pendingQrSave = false;

function sourceFile(doc) {
  const id = resolveFormat(doc.calendar.format, doc.src), extension = FORMATS.find(item => item.id === id).extensions[0];
  return { name: `calendar.${extension}`, type: id === 'ical' ? 'text/calendar' : 'text/plain' };
}
function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void workspace.requestFullscreen?.().catch(error => { showFailure(status, error, { doing: 'Opening full screen' }); });
}
const shell = createShell({ config, actions: [
  ...(config.ai ? [{ label: 'Ask', id: 'ask-open', onClick: () => { tabs.select(2); ask.open(); } }] : []),
  { label: 'Share', id: 'share-open', onClick: () => share.open() },
  { label: 'QR code', id: 'qr-open', onClick: () => qr.open(savedQR?.fingerprint === fingerprint() ? savedQR.href : urlState.build(snapshot()).href) },
  { label: 'Full screen', id: 'fullscreen-toggle', extra: true, onClick: toggleFullscreen },
  { label: 'Download source', id: 'download-source', extra: true, onClick: () => { const doc = snapshot(), file = sourceFile(doc); recordStep('downloaded', { as: 'source' }); download(new Blob([doc.src], { type: file.type }), file.name); } },
  { label: 'Download document', id: 'download-document', extra: true, onClick: () => download(new Blob([urlState.documents.serialize(snapshot())], { type: 'application/json' }), 'calendar.json') },
  { label: 'Convert to…', id: 'convert-open', extra: true, onClick: () => converter.open() },
  { label: 'Download .ics', id: 'download-ics', extra: true, onClick: () => void downloadIcs() },
  { label: 'Download HTML', id: 'download-html', extra: true, onClick: () => void downloadHtml() },
  { label: 'Print', id: 'print', extra: true, onClick: () => window.print() },
] });
const drafts = new LocalDrafts({ storage: createStorage({ prefix: config.storagePrefix }), key: 'document' });
const calendarWorker = createCalendarWorker();
const calendarTitle = document.getElementById('cal-title');
let shownAnchor = null; // the month on screen, which may be today's when the document has no anchor
const scheduler = new RenderScheduler({ delay: 120,
  render: (doc, { signal }) => calendarWorker.build(doc, { today: todayDay(), signal }),
  onResult: model => { source.setFormat(model.format); source.setDiagnostics(model.diagnostics); const result = renderView(model, view); shownAnchor = model.anchor; calendarTitle.textContent = result.title; showStep(result.step); },
  onStatus: (state, detail) => {
    view.setAttribute('aria-busy', String(state === 'waiting' || state === 'rendering'));
    if (state === 'error') {
      const problem = element('p', '', { className: 'cal-error' });
      view.replaceChildren(problem); view.dataset.layout = '';
      showFailure(problem, detail instanceof Error ? detail : new Error(String(detail)), { doing: 'Drawing the calendar' });
    }
  } });
const shownMonth = () => shownAnchor ?? formatMonth(monthOfDay(todayDay()));
const converter = createConvertDialog({ worker: calendarWorker, getSnapshot: snapshot, getAnchor: shownMonth,
  getFormat: () => resolveFormat(format.value, source.value),
  onConverted: result => {
    // Auto detection keeps the format right if the replacement is undone.
    format.value = resolveFormat('auto', result.src) === result.to ? 'auto' : result.to;
    source.replace(result.src);
    recordStep('converted', { from: result.from, to: result.to });
    status.textContent = `Converted to ${FORMATS.find(item => item.id === result.to).label}${result.losses.length ? ` (${result.losses.length} kind${result.losses.length > 1 ? 's' : ''} of detail not carried over)` : ''}. Undo restores the previous text.`;
  } });
// iCalendar sources download as written; other formats are converted over the shown year.
async function downloadIcs() {
  const doc = snapshot();
  recordStep('downloaded', { as: 'ics' });
  if (resolveFormat(doc.calendar.format, doc.src) === 'ical') { download(new Blob([doc.src], { type: 'text/calendar' }), 'calendar.ics'); return; }
  try {
    const result = await calendarWorker.convert(doc, 'ical', { ...periodOf(shownMonth(), 'year'), zone: zone(), stamp: stamp() });
    download(new Blob([result.src], { type: 'text/calendar' }), 'calendar.ics');
    status.textContent = result.losses.length ? `Downloaded calendar.ics. Not carried over: ${result.losses.join('; ')}.` : 'Downloaded calendar.ics.';
  } catch (error) { showFailure(status, error, { doing: 'Downloading .ics' }); }
}
async function downloadHtml() {
  const title = calendarTitle.textContent || 'Calendar';
  recordStep('downloaded', { as: 'html' });
  try {
    const html = await standaloneHtml({ view, title, styleURL: new URL('./style.css', import.meta.url) });
    download(new Blob([html], { type: 'text/html' }), 'calendar.html');
  } catch (error) { showFailure(status, error, { doing: 'Downloading HTML' }); }
}
let loadRevision = 0, lastNavigationEvent = location.href;
function apply(doc, cid) {
  ask?.cancel();
  current = type.normalize(doc);
  source.setValue(current.src); format.value = current.calendar.format; layout.value = current.calendar.layout;
  scheduler.schedule(current, {}, true); drafts.opened();
  if (cid) {
    const href = urlState.link(location.href, cid);
    history.replaceState(null, '', href); savedQR = { fingerprint: fingerprint(), href };
  }
}
const store = new HashBinStore({ config, type });
let libraryPanel = null;
const hashbin = new HashBinPanel({ store, urlState, getSnapshot: snapshot, getFingerprint: fingerprint, container: shell.drawer.body,
  onLoad: async (doc, cid) => { ++loadRevision; urlState.cancel(); apply(doc, cid); await libraryPanel?.opened(doc, { kind: 'cid', source: cid }); },
  onDetached: result => { void libraryPanel?.published(result); void feedback?.published(result); },
  onSaved: (cid, savedFingerprint, href) => {
    urlState.cancel();
    history.replaceState(null, '', href); savedQR = { fingerprint: savedFingerprint, href }; qr.setLink(href);
    if (pendingQrSave) { pendingQrSave = false; hashbin.dialog.close(); qr.open(href); }
  } });
const library = await openLibrary({ config, type }).catch(error => { showFailure(status, error, { doing: 'Opening the library' }); return null; });
const reopen = doc => { ++loadRevision; hashbin.cancelLoad(); urlState.cancel(); apply(doc); history.replaceState(null, '', urlState.build(doc, { view: currentView() }).href); };
if (library) libraryPanel = createLibraryPanel({ library, store, urlState, getSnapshot: snapshot, getFingerprint: fingerprint, shell, drafts, onLoad: reopen });
const share = createShareDialog({ urlState, getSnapshot: snapshot, onSave: () => hashbin.openSave() });
const qr = createQrDialog({ config, urlState, onLoad: outcome => outcome.kind === 'cid' ? hashbin.load(outcome.cid) : navigate(outcome.href),
  onSave: () => { pendingQrSave = true; qr.dialog.close(); void hashbin.openSave(); } });
hashbin.dialog.addEventListener('close', () => { pendingQrSave = false; });
drafts.mount(shell.drawer.body, doc => { reopen(doc); status.textContent = 'Saved work restored.'; void libraryPanel?.opened(doc, { record: false }); });

function changed() {
  ask?.refreshSnapshot();
  lastNavigationEvent = null;
  ++loadRevision; hashbin.cancelLoad(); libraryPanel?.changed();
  try { current = snapshot(); } catch (error) { showFailure(status, error, { doing: 'Reading the calendar' }); return; }
  status.textContent = '';
  scheduler.schedule(current); urlState.write(current, { view: currentView() });
  const saved = drafts.attempt(current, true); shell.draftStatus.textContent = saved ? 'Draft saved on this device' : 'Draft could not be saved';
}
for (const chosen of [format, layout]) chosen.addEventListener('change', () => { recordStep('changed the view', { format: format.value, layout: layout.value }); changed(); });

// Month navigation edits the document's anchor; Today clears it so the calendar follows the date.
// Previous/next move by the drawn layout's step.
function showStep(unit) {
  document.getElementById('cal-prev').setAttribute('aria-label', `Previous ${unit}`);
  document.getElementById('cal-next').setAttribute('aria-label', `Next ${unit}`);
  document.querySelector('.cal-nav').setAttribute('aria-label', unit === 'year' ? 'Year' : 'Month');
}
function moveMonth(step) {
  const month = parseMonth(current.calendar.anchor ?? shownAnchor) ?? monthOfDay(todayDay());
  current = { ...current, calendar: { ...current.calendar, anchor: step === 0 ? null : formatMonth(addMonths(month, step * STEP_MONTHS[drawnLayout(current.calendar.layout).step])) } };
  changed();
}
document.getElementById('cal-prev').addEventListener('click', () => moveMonth(-1));
document.getElementById('cal-next').addEventListener('click', () => moveMonth(1));
document.getElementById('cal-today').addEventListener('click', () => moveMonth(0));

// Clicking an event or a problem selects its source lines, showing the editor if it is hidden.
view.addEventListener('click', event => {
  const target = event.target.closest('[data-line]');
  if (!target || !view.contains(target)) return;
  const selected = tabs?.getView();
  if (selected !== 'split' && selected !== 0) tabs.select(0);
  source.selectLines(Number(target.dataset.line), Number(target.dataset.endLine));
});

// The `view` query flag names the panel that fills the workspace: split, source,
// calendar or ask. It is presentation, so it travels in the URL but not the document.
const panelViews = ['source', 'calendar', 'ask'];
function currentView() {
  const selected = tabs?.getView();
  return selected === undefined ? undefined : selected === 'split' ? undefined : panelViews[selected];
}
function showView(name) {
  if (!tabs || !VIEWS.includes(name ?? 'split')) return;
  const index = panelViews.indexOf(name);
  if (index >= 0 && index < panelCount) tabs.select(index); else tabs.select('split');
}
let viewsReady = false; // tabs report a view on mount, before the link's own view is read
function recordView(index) {
  if (!viewsReady) return;
  const url = new URL(location.href), name = index === -1 ? null : panelViews[index];
  if (name) url.searchParams.set('view', name); else url.searchParams.delete('view');
  if (url.href !== location.href) { history.replaceState(history.state, '', url.href); lastNavigationEvent = location.href; }
}

async function navigate(href = location.href) {
  ask?.cancel();
  const revision = ++loadRevision; urlState.cancel(); hashbin.cancelLoad(); libraryPanel?.cancelLoad(); scheduler.cancel();
  status.textContent = '';
  try {
    const intent = urlState.parse(href);
    if (intent.kind === 'publish') {
      const result = await hashbin.published(intent.hash);
      if (result?.snapshot && result.error) history.replaceState(null, '', urlState.build(result.snapshot).href);
      return;
    }
    if (intent.kind === 'report') {
      apply(examples[0].document, null);
      void libraryPanel?.opened(examples[0].document, { record: false });
      feedback?.openViewer(intent.cid);
      return;
    }
    let doc;
    if (intent.kind === 'cid') doc = await store.load(intent.cid);
    else if (intent.kind === 'example') {
      const example = examples.find(value => value.id === intent.id);
      if (!example) throw new Error('This example could not be found.');
      doc = example.document;
    } else doc = intent.doc ?? examples[0].document;
    if (revision !== loadRevision) return;
    apply(doc, intent.kind === 'cid' ? intent.cid : null);
    recordStep('opened a calendar', { from: intent.kind, format: resolveFormat(format.value, source.value), layout: layout.value });
    if (intent.view) showView(intent.view);
    if (intent.kind === 'cid') void libraryPanel?.opened(doc, { kind: 'cid', source: intent.cid });
    else if (intent.doc) void libraryPanel?.opened(doc, { kind: 'link' });
    else void libraryPanel?.opened(doc, { record: false });
    if (intent.kind === 'example') history.replaceState(null, '', urlState.build(doc, { run: intent.run, view: intent.view }).href);
    else if (href !== location.href) {
      const incoming = new URL(href), here = new URL(location.href);
      // Canonical/recovery QR links load in place even on the other deployment.
      here.search = incoming.search; here.hash = incoming.hash;
      history.replaceState(null, '', here.href);
    }
  } catch (error) { if (revision === loadRevision) showFailure(status, error, { doing: 'Opening the link' }); }
}

const ai = await createAi({ config, type, storage: createStorage({ prefix: config.storagePrefix }) });
const panels = [{ label: 'Source', panel: document.getElementById('editor-panel') }, { label: 'Calendar', panel: document.getElementById('preview-panel') }];
if (ai) {
  // Accepting follows the ordinary edit path; settings (layout, anchor…) come along.
  const applyProposal = doc => { current = type.normalize({ src: current.src, calendar: doc.calendar }); format.value = doc.calendar.format; layout.value = doc.calendar.layout; source.replace(doc.src); changed(); };
  // The review shows the proposed calendar as an agenda of the shown month, built in its own worker.
  const previewWorker = createCalendarWorker();
  let previewing = null;
  type.ai.renderProposal = ({ document: doc, container }) => {
    previewing?.abort(); previewing = new AbortController();
    const box = element('div', 'Drawing the proposed calendar…', { className: 'calendar-view cal-proposal', 'aria-label': 'Proposed calendar' });
    container.append(box);
    const preview = { ...doc, calendar: { ...doc.calendar, layout: 'agenda', anchor: doc.calendar.anchor ?? shownMonth() } };
    previewWorker.build(preview, { today: todayDay(), signal: previewing.signal }).then(model => {
      // Model output never loads remote media before acceptance: pictures are counted, not drawn.
      const pictures = model.dateImages.length + [...model.events, ...model.goals].reduce((n, item) => n + item.images.length, 0);
      const { title } = renderView({ ...model, dateImages: [], events: model.events.map(event => ({ ...event, images: [] })), goals: model.goals.map(goal => ({ ...goal, images: [] })) }, box);
      const counts = [`${model.occurrences.length} event${model.occurrences.length === 1 ? '' : 's'}`];
      if (pictures) counts.push(`${pictures} picture${pictures === 1 ? '' : 's'} (shown after accepting)`);
      if (model.diagnostics.length) counts.push(`${model.diagnostics.length} problem${model.diagnostics.length === 1 ? '' : 's'}`);
      box.prepend(element('p', `Proposed calendar, ${title}: ${counts.join(', ')}.`, { className: 'cal-proposal-summary' }));
    }).catch(error => { if (error?.name !== 'AbortError') box.textContent = `The proposal could not be drawn: ${error?.message ?? error}`; });
  };
  ask = createAskPanel({ ai, type, getSnapshot: snapshot, getFingerprint: fingerprint, urlState, onApply: applyProposal });
  const chooser = createSampleChooser({ ai, catalog: examples, urlState, container: ask.panel });
  workspace.append(ask.panel); panels.push({ label: 'Ask', panel: ask.panel });
  createAiSettings({ ai, container: shell.drawer.body, onChange: () => { ask.refreshModels(); void chooser.refresh(); void feedback?.refreshModels(); } });
}
const panelCount = panels.length;
tabs = mountMobileTabs({ desktop: true, panels, container: workspace, onChange: recordView });

const offline = new OfflineClient({ onStatus: result => { shell.offlineStatus.textContent = result.ready ? 'Available offline' : result.unsupported ? 'Offline setup unavailable in this browser' : result.error ?? 'Offline copy incomplete'; }, onUpdate: () => { update.hidden = false; } });
feedback = createFeedbackPanel({
  config, type, urlState, store, collector: diagnostics,
  getSnapshot: snapshot,
  getExtra: () => ({ loadRevision, format: format.value, layout: layout.value, view: currentView() ?? 'split' }),
  appVersion: 'calendars-0.1.0',
  assistant: ai ? createFeedbackAssistant({ ai, config, type }) : undefined,
  shell, autoOpenReport: false, onOpenDocument: reopen,
});
const repair = element('button', 'Repair offline copy', { type: 'button', id: 'offline-repair' });
repair.onclick = () => offline.repair().catch(error => { showFailure(status, error, { doing: 'Repairing the offline copy' }); });
const update = element('button', 'Update and reload', { type: 'button', id: 'offline-update' }); update.hidden = true;
update.onclick = () => { drafts.attempt(snapshot()); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); offline.activateUpdate(); };
shell.drawer.body.append(repair, update);

function navigateFromEvent(event) {
  // WebKit emits both popstate and hashchange for a fragment navigation. Consume
  // a one-use Publish callback once, and ignore events for URLs already replaced.
  if (event.type === 'hashchange' && event.newURL !== location.href) return;
  if (lastNavigationEvent === location.href) return;
  lastNavigationEvent = location.href;
  void navigate();
}
window.addEventListener('hashchange', navigateFromEvent);
window.addEventListener('popstate', navigateFromEvent);
if (!aiCallback && !aiCallbackError) await navigate();
viewsReady = true; recordView(tabs.getView() === 'split' ? -1 : tabs.getView());
if (aiCallbackError) showFailure(status, aiCallbackError, { doing: 'Connecting an AI account' });
document.body.dataset.ready = 'true';
void offline.init().catch(error => { showFailure(shell.offlineStatus, error, { doing: 'Setting up the offline copy' }); });
