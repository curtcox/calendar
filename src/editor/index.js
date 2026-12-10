import { createModes } from './modes.js';
// The source editor: Ace with a syntax mode per format and diagnostics in the
// gutter, or a plain textarea when Ace is unavailable. Ace runs in strict-CSP
// mode, so its styles come from the linked stylesheets, never injected ones.
const DARK = 'calendars/dark';

function aceEditor(host, ace, { label, onInput }) {
  ace.config.set('useStrictCSP', true);
  ace.config.set('basePath', new URL('../../vendor/ace@1.45.2/', import.meta.url).href);
  ace.config.set('loadWorkerFromBlob', false);
  // Themes whose CSS is linked from index.html: textmate is built in; this is tomorrow_night's class.
  if (!ace.require(`ace/theme/${DARK}`)) ace.define(`ace/theme/${DARK}`, [], (require, exports) => { exports.isDark = true; exports.cssClass = 'ace-tomorrow-night'; exports.cssText = ''; });
  const modes = createModes(ace);
  // Lines end in \n, as a textarea's value does, whatever line endings are pasted or loaded.
  const editor = ace.edit(host, { mode: modes.text, newLineMode: 'unix', useWorker: false, showPrintMargin: false, wrap: true, tabSize: 2, useSoftTabs: true,
    fontSize: '14px', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', highlightActiveLine: false, displayIndentGuides: false });
  editor.renderer.setScrollMargin(8, 8, 0, 0);
  const input = editor.textInput.getElement();
  input.setAttribute('aria-label', label); input.setAttribute('spellcheck', 'false'); input.setAttribute('autocapitalize', 'off');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const theme = () => editor.setTheme(dark.matches ? `ace/theme/${DARK}` : 'ace/theme/textmate');
  theme(); dark.addEventListener('change', theme);
  // Loading a document is not an edit; typing, pasting and replace() are.
  let silent = false;
  editor.session.on('change', () => { if (!silent) onInput(); });
  new ResizeObserver(() => editor.resize()).observe(host);
  const session = () => editor.session;
  return {
    kind: 'ace', editor,
    get value() { return session().getValue(); },
    setValue(text) {
      if (text === session().getValue()) return;
      silent = true;
      try { session().setValue(text); } finally { silent = false; }
      session().getUndoManager().reset(); editor.clearSelection(); editor.scrollToLine(0, false, false);
    },
    // One undoable edit that replaces the whole text.
    replace(text) { const range = session().getDocument().getAllLines().length; editor.session.replace(new (ace.require('ace/range').Range)(0, 0, range, 0), text); editor.clearSelection(); editor.moveCursorTo(0, 0); editor.scrollToLine(0, false, false); },
    setFormat(id) { session().setMode(modes[id] ?? modes.text); },
    setDiagnostics(list) {
      session().setAnnotations(list.filter(item => Number.isInteger(item.line) && item.line >= 1)
        .map(item => ({ row: item.line - 1, column: 0, text: item.message, type: item.severity === 'error' ? 'error' : item.severity === 'warning' ? 'warning' : 'info' })));
    },
    selectLines(line, endLine = line) {
      const count = session().getLength();
      if (!Number.isInteger(line) || line < 1 || line > count) return false;
      const last = Math.min(Math.max(endLine, line), count), Range = ace.require('ace/range').Range;
      editor.selection.setRange(new Range(line - 1, 0, last - 1, session().getLine(last - 1).length));
      editor.scrollToLine(line - 1, true, true);
      editor.focus();
      return true;
    },
    // The selected text and the caret's line (1-based).
    selection() { return { text: editor.getSelectedText(), line: editor.getCursorPosition().row + 1 }; },
    focus() { editor.focus(); },
  };
}

function textareaEditor(host, { label, onInput }) {
  const textarea = document.createElement('textarea');
  Object.assign(textarea, { className: 'cal-source-text', spellcheck: false });
  for (const [name, value] of Object.entries({ 'aria-label': label, autocapitalize: 'off', autocomplete: 'off' })) textarea.setAttribute(name, value);
  textarea.addEventListener('input', onInput);
  host.replaceChildren(textarea);
  return {
    kind: 'textarea', editor: textarea,
    get value() { return textarea.value; },
    setValue(text) { textarea.value = text; },
    replace(text) {
      textarea.focus(); textarea.select();
      let undoable = false;
      try { undoable = document.execCommand('insertText', false, text); } catch { undoable = false; }
      if (!undoable || textarea.value !== text) { textarea.value = text; onInput(); }
      textarea.setSelectionRange(0, 0); textarea.scrollTop = 0;
    },
    setFormat() {}, setDiagnostics() {},
    selectLines(line, endLine = line) {
      const lines = textarea.value.split('\n');
      if (!Number.isInteger(line) || line < 1 || line > lines.length) return false;
      const last = Math.min(Math.max(endLine, line), lines.length);
      let start = 0;
      for (let index = 0; index < line - 1; index++) start += lines[index].length + 1;
      let end = start;
      for (let index = line - 1; index < last; index++) end += lines[index].length + (index < last - 1 ? 1 : 0);
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(start, end);
      const lineHeight = parseFloat(getComputedStyle(textarea).lineHeight) || 20;
      textarea.scrollTop = Math.max(0, (line - 1) * lineHeight - textarea.clientHeight / 3);
      return true;
    },
    selection() { return { text: textarea.value.slice(textarea.selectionStart, textarea.selectionEnd), line: textarea.value.slice(0, textarea.selectionStart).split('\n').length }; },
    focus() { textarea.focus(); },
  };
}

// The editor API is also kept on the host element as `calendarEditor` for tests
// and the kit's contract adapter, which read the actual document model.
export function createEditor(host, { label = 'Calendar source text', onInput = () => {}, ace = globalThis.ace } = {}) {
  let api;
  try { api = ace?.edit ? aceEditor(host, ace, { label, onInput }) : null; } catch (error) { console.warn('Ace failed to start; using a plain text box.', error); host.replaceChildren(); }
  api ??= textareaEditor(host, { label, onInput });
  host.dataset.editor = api.kind;
  host.calendarEditor = api;
  return api;
}
