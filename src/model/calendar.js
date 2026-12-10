import { parseMoment, toMinutes, MINUTES_PER_DAY } from './dates.js';
import { checkImageURL } from './images.js';
// The intermediate representation every format parses into and every layout
// renders from. normalizeCalendar() validates parser output into this shape;
// invalid entries become diagnostics instead of reaching a renderer.
//
// Event times are floating 'YYYY-MM-DD' (all day) or 'YYYY-MM-DDTHH:MM[:SS]'.
// `end` is exclusive, as in iCalendar DTEND: an all-day event on 1 March has
// start '2027-03-01' and end '2027-03-02' (or no end). A timed event without an
// end is an instant.
// Goals are notes about a whole period (Calendar.txt goal lines).
export const GOAL_SCOPES = Object.freeze(['week', 'month', 'year', 'decade', 'century']);
export const FREQUENCIES = Object.freeze(['daily', 'weekly', 'monthly', 'yearly']);
const COLOR = /^(?:#[0-9a-f]{3,8}|[a-z]{3,20})$/i;
const text = (value, limit = 2000) => typeof value === 'string' ? value.slice(0, limit) : '';
const strings = (value, limit = 40) => Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()).map(item => item.trim().slice(0, 80)).slice(0, limit) : [];

function source(value) {
  const line = Number.isInteger(value?.line) && value.line > 0 ? value.line : null;
  if (!line) return null;
  return { line, endLine: Number.isInteger(value.endLine) && value.endLine >= line ? value.endLine : line };
}
function images(list, at, diagnostics) {
  const result = [];
  for (const item of Array.isArray(list) ? list : []) {
    const checked = checkImageURL(item?.url);
    if (!checked.ok) { diagnostics.push({ ...at, severity: 'warning', message: checked.message }); continue; }
    result.push({ url: checked.url, alt: text(item.alt, 200), role: item.role === 'cover' ? 'cover' : 'mark' });
  }
  return result;
}
function recurrence(rule, at, diagnostics) {
  if (rule === null || rule === undefined) return null;
  const bad = message => { diagnostics.push({ ...at, severity: 'warning', message: `Recurrence ignored: ${message}` }); return null; };
  if (!FREQUENCIES.includes(rule.freq)) return bad(`unknown frequency ${String(rule.freq)}.`);
  const interval = rule.interval ?? 1;
  if (!Number.isInteger(interval) || interval < 1 || interval > 1000) return bad('interval must be a whole number from 1 to 1000.');
  const result = { freq: rule.freq, interval };
  if (rule.count !== undefined) { if (!Number.isInteger(rule.count) || rule.count < 1) return bad('count must be positive.'); result.count = rule.count; }
  if (rule.until !== undefined) { const until = parseMoment(rule.until); if (!until) return bad(`invalid until date ${String(rule.until)}.`); result.until = rule.until; }
  if (rule.byDay !== undefined) {
    if (!Array.isArray(rule.byDay) || !rule.byDay.every(entry => Number.isInteger(entry?.day) && entry.day >= 0 && entry.day <= 6 && (entry.nth === undefined || (Number.isInteger(entry.nth) && entry.nth !== 0 && Math.abs(entry.nth) <= 53)))) return bad('byDay entries need day 0-6 and an optional nonzero nth.');
    result.byDay = rule.byDay.map(entry => entry.nth === undefined ? { day: entry.day } : { day: entry.day, nth: entry.nth });
  }
  if (rule.byMonthDay !== undefined) {
    if (!Array.isArray(rule.byMonthDay) || !rule.byMonthDay.every(value => Number.isInteger(value) && value !== 0 && Math.abs(value) <= 31)) return bad('byMonthDay entries must be 1-31 or -1 to -31.');
    result.byMonthDay = [...rule.byMonthDay];
  }
  if (rule.byMonth !== undefined) {
    if (!Array.isArray(rule.byMonth) || !rule.byMonth.every(value => Number.isInteger(value) && value >= 1 && value <= 12)) return bad('byMonth entries must be 1-12.');
    result.byMonth = [...rule.byMonth];
  }
  return result;
}

export function normalizeEvent(input, index, diagnostics) {
  const at = { line: source(input?.source)?.line ?? null };
  const start = parseMoment(input?.start);
  if (!start) { diagnostics.push({ ...at, severity: 'error', message: `Event has an invalid start: ${String(input?.start)}.` }); return null; }
  let end = null;
  if (input.end !== undefined && input.end !== null) {
    end = parseMoment(input.end);
    if (!end || end.allDay !== start.allDay) { diagnostics.push({ ...at, severity: 'error', message: `Event has an invalid end: ${String(input.end)}.` }); return null; }
    if (toMinutes(end) < toMinutes(start)) { diagnostics.push({ ...at, severity: 'error', message: 'Event ends before it starts.' }); return null; }
  }
  const color = typeof input.color === 'string' && COLOR.test(input.color.trim()) ? input.color.trim() : null;
  if (input.color && !color) diagnostics.push({ ...at, severity: 'warning', message: `Unsupported color: ${String(input.color).slice(0, 40)}.` });
  const exdates = [];
  for (const value of Array.isArray(input.exdates) ? input.exdates : []) { const moment = parseMoment(value); if (moment) exdates.push(value); else diagnostics.push({ ...at, severity: 'warning', message: `Invalid excluded date: ${String(value)}.` }); }
  const rdates = [];
  for (const value of Array.isArray(input.rdates) ? input.rdates : []) { const moment = parseMoment(value); if (moment && moment.allDay === start.allDay) rdates.push(value); else diagnostics.push({ ...at, severity: 'warning', message: `Invalid extra date: ${String(value)}.` }); }
  return {
    id: typeof input.id === 'string' && input.id ? input.id.slice(0, 200) : `event-${index + 1}`,
    title: text(input.title, 500) || '(untitled)', description: text(input.description),
    start: input.start, end: end ? input.end : null, allDay: start.allDay,
    recurrence: recurrence(input.recurrence, at, diagnostics), exdates, rdates,
    tags: strings(input.tags), color, location: text(input.location, 500), url: checkLink(input.url),
    images: images(input.images, at, diagnostics), section: text(input.section, 200) || null, source: source(input.source),
  };
}
function checkLink(value) {
  if (typeof value !== 'string') return null;
  try { const url = new URL(value); return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null; } catch { return null; }
}

export function normalizeCalendar(input = {}) {
  const diagnostics = [];
  for (const item of Array.isArray(input.diagnostics) ? input.diagnostics : []) {
    if (typeof item?.message !== 'string') continue;
    diagnostics.push({ line: Number.isInteger(item.line) && item.line > 0 ? item.line : null, column: Number.isInteger(item.column) ? item.column : null,
      severity: ['error', 'warning', 'info'].includes(item.severity) ? item.severity : 'error', message: item.message.slice(0, 500) });
  }
  const events = (Array.isArray(input.events) ? input.events : []).map((event, index) => normalizeEvent(event, index, diagnostics)).filter(Boolean);
  const dateImages = [];
  for (const mark of Array.isArray(input.dateImages) ? input.dateImages : []) {
    const at = { line: source(mark?.source)?.line ?? null }, start = parseMoment(mark?.start ?? mark?.date);
    if (!start || !start.allDay) { diagnostics.push({ ...at, severity: 'warning', message: `Image mark has an invalid date: ${String(mark?.start ?? mark?.date)}.` }); continue; }
    const end = mark.end ? parseMoment(mark.end) : null;
    if (mark.end && (!end || !end.allDay || end.day <= start.day)) { diagnostics.push({ ...at, severity: 'warning', message: `Image mark has an invalid end: ${String(mark.end)}.` }); continue; }
    const [image] = images([{ url: mark.url, alt: mark.alt }], at, diagnostics);
    if (image) dateImages.push({ startDay: start.day, endDay: end ? end.day : start.day + 1, url: image.url, alt: image.alt, source: source(mark.source) });
  }
  const goals = [];
  for (const goal of Array.isArray(input.goals) ? input.goals : []) {
    const at = { line: source(goal?.source)?.line ?? null }, start = parseMoment(goal?.start), end = parseMoment(goal?.end);
    if (!start?.allDay || !end?.allDay || end.day <= start.day || !GOAL_SCOPES.includes(goal.scope)) { diagnostics.push({ ...at, severity: 'warning', message: 'Goal has an invalid period.' }); continue; }
    goals.push({ scope: goal.scope, startDay: start.day, endDay: end.day, title: text(goal.title, 500), tags: strings(goal.tags), images: images(goal.images, at, diagnostics), source: source(goal.source) });
  }
  return { title: text(input.title, 300), goals, weekStart: input.weekStart === 0 || input.weekStart === 1 ? input.weekStart : null,
    sections: strings(input.sections, 200), events, dateImages, diagnostics };
}
export { MINUTES_PER_DAY };
