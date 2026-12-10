import { resolveFormat, formatLabel } from './formats/registry.js';
import { loadParser } from './formats/parsers.js';
import { normalizeCalendar } from './model/calendar.js';
import { expandCalendar } from './model/expand.js';
import { parseMonth, monthOfDay, formatMonth, monthGrid, firstOfMonth, addMonths, dayFromParts } from './model/dates.js';
// Source text → render model. DOM-free so it runs in the worker and in Node tests.
// The model is plain data: it crosses postMessage and never contains markup.
export const RENDERED_LAYOUTS = Object.freeze(['month', 'agenda', 'timeline']);

// Parses a document for a window of days: the normalized calendar and its occurrences.
// Conversion uses this too, with the period being converted as the window.
export async function parseCalendar(doc, { format = resolveFormat(doc.calendar.format, doc.src), fromDay, toDay }) {
  let raw, parser = null;
  try { parser = await loadParser(format); } catch (error) { raw = { diagnostics: [{ severity: 'error', message: `The ${formatLabel(format)} parser could not load: ${error?.message ?? error}` }] }; }
  // Parsers get the window so formats that expand their own recurrences can stop early.
  if (!raw && parser) {
    try { raw = parser.parse(doc.src, { fromDay, toDay }); } catch (error) { raw = { diagnostics: [{ severity: 'error', message: `The ${formatLabel(format)} parser failed: ${error?.message ?? error}` }] }; }
  } else if (!raw) raw = { diagnostics: [{ severity: 'error', message: `There is no parser for ${formatLabel(format)}.` }] };
  const calendar = normalizeCalendar(raw);
  return { format, calendar, expanded: expandCalendar(calendar, fromDay, toDay) };
}

export async function buildModel(doc, { today }) {
  const format = resolveFormat(doc.calendar.format, doc.src);
  const month = parseMonth(doc.calendar.anchor) ?? monthOfDay(today);
  const weekStart = doc.calendar.weekStart;
  const grid = monthGrid(month, weekStart);
  // Month and Agenda show the six-week grid around the anchor month; Timeline shows its whole year.
  const timeline = doc.calendar.layout === 'timeline';
  const fromDay = timeline ? dayFromParts(month.year, 1, 1) : grid[0][0], toDay = timeline ? dayFromParts(month.year + 1, 1, 1) : grid[5][6] + 1;
  const { calendar, expanded } = await parseCalendar(doc, { format, fromDay, toDay });
  return {
    format, formatLabel: formatLabel(format), detected: doc.calendar.format === 'auto',
    layout: doc.calendar.layout, renderedLayout: RENDERED_LAYOUTS.includes(doc.calendar.layout) ? doc.calendar.layout : 'month',
    anchor: formatMonth(month), monthStart: firstOfMonth(month), monthEnd: firstOfMonth(addMonths(month, 1)),
    weekStart, grid, today, window: { fromDay, toDay },
    title: calendar.title, events: calendar.events,
    goals: calendar.goals.filter(goal => goal.startDay < firstOfMonth(addMonths(month, 1)) && goal.endDay > firstOfMonth(month)), dateImages: calendar.dateImages,
    occurrences: expanded.occurrences,
    diagnostics: [...calendar.diagnostics, ...expanded.diagnostics].sort((a, b) => (a.line ?? Infinity) - (b.line ?? Infinity)),
  };
}
