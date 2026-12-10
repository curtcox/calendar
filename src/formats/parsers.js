// Format parsers, by format id, loaded on first use so a document only downloads
// the parser (and libraries) its own format needs. Each module's
// `parse(src, { fromDay, toDay })` is DOM-free and returns raw calendar data;
// normalizeCalendar() validates it.
const LOADERS = Object.freeze({
  calendartxt: () => import('./calendartxt/parse.js'),
  ical: () => import('./ical/parse.js'),
  markwhen: () => import('./markwhen/parse.js'),
  remind: () => import('./remind/parse.js'),
});
export const hasParser = format => Object.hasOwn(LOADERS, format);
export async function loadParser(format) { return hasParser(format) ? LOADERS[format]() : null; }
