import { parse as parseMarkwhen, DateTime, RRule, COLORS, HUMAN_COLORS } from '../../../vendor/markwhen-parser@1.3.1/markwhen-parser.min.js';
import { dayFromParts, formatDay, MINUTES_PER_DAY } from '../../model/dates.js';
import { localStamp } from '../../model/zones.js';
// Markwhen through the official @markwhen/parser, so dates, relative dates,
// recurrences, sections and header time zones mean exactly what they mean in
// Markwhen's own tools. Times are shown in the viewer's zone; dates stay dates.
// Repetitions are expanded in the event's own wall clock, so a 7pm weekly event
// stays at 7pm across a daylight-saving change (the parser's expand() steps in UTC).
export const MAX_REPETITIONS = 20000;
const DAY_MS = MINUTES_PER_DAY * 60000;
const MIDNIGHT = /T00:00:00(?:\.000)?(?:[+-]\d\d:\d\d|Z)$/;
const IMAGE = /!\[([^\]]*)\]\(([^)\s]+)\)/g, LINK = /\[([^\]]*)\]\(([^)\s]+)\)/g;
const hex = rgb => '#' + rgb.split(',').map(part => Number(part.trim()).toString(16).padStart(2, '0')).join('');

// The parser rewrites header keys "#tag" as ")tag" and hex values "#abc" as ")abc".
function tagColors(header) {
  const colors = new Map();
  for (const [key, value] of Object.entries(header ?? {})) {
    if (!key.startsWith(')')) continue;
    const raw = typeof value === 'string' ? value : typeof value?.color === 'string' ? value.color : null;
    if (raw) colors.set(key.slice(1), color(raw));
  }
  return colors;
}
function color(raw) {
  const value = raw.trim().replace(/^\)/, '#');
  const human = HUMAN_COLORS.indexOf(value.toLowerCase());
  return human >= 0 ? hex(COLORS[human]) : value;
}

function lineIndex(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1);
  return offset => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= offset) lo = mid; else hi = mid - 1; } return lo + 1; };
}
function sourceOf(range, lineAt, src) {
  if (!range) return null;
  let end = Math.max(range.from, range.to - 1);
  while (end > range.from && /\s/.test(src[end])) end--;
  return { line: lineAt(range.from), endLine: lineAt(end) };
}

// One occurrence's start and end in the calendar model's floating clock.
function placement(fromIso, toIso, allDay, base) {
  const from = Date.parse(fromIso), to = Date.parse(toIso);
  if (allDay) {
    const start = base.day + Math.round((from - base.from) / DAY_MS), span = Math.max(1, Math.round((to - from) / DAY_MS));
    return { start: formatDay(start), end: formatDay(start + span), from, to };
  }
  return { start: localStamp(from), end: to > from ? localStamp(to) : null, from, to };
}
const isoDay = iso => dayFromParts(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), Number(iso.slice(8, 10)));

export function parse(src, { fromDay, toDay } = {}) {
  const diagnostics = [], events = [];
  let timeline;
  try { timeline = parseMarkwhen(src); }
  catch (error) { return { events, diagnostics: [{ severity: 'error', message: `Not valid Markwhen: ${error?.message ?? error}` }] }; }
  const lineAt = lineIndex(src), colors = tagColors(timeline.header), headerZone = timeline.header?.timezone ?? timeline.header?.tz;
  for (const message of timeline.parseMessages ?? []) diagnostics.push({ line: lineAt(message.pos?.[0] ?? 0), severity: message.type === 'error' ? 'error' : 'warning', message: message.message });
  // Markwhen gives each tag without a header color the next color of its palette.
  let nextColor = 0;
  const tagColor = tag => { if (!colors.has(tag)) colors.set(tag, hex(COLORS[nextColor++ % COLORS.length])); return colors.get(tag); };
  const windowStart = fromDay === undefined ? -Infinity : new Date(...ymd(fromDay)).getTime();
  const windowEnd = toDay === undefined ? Infinity : new Date(...ymd(toDay)).getTime();

  const visit = (group, path) => {
    for (const child of group.children ?? []) {
      if (Array.isArray(child.children)) { visit(child, child.title ? [...path, child.title.trim()] : path); continue; }
      const event = child, source = sourceOf(event.textRanges?.whole, lineAt, src), at = { line: source?.line ?? null };
      const datePart = event.firstLine?.datePart ?? '';
      const { fromDateTimeIso: fromIso, toDateTimeIso: toIso } = event.dateRangeIso;
      // The parser falls back to "now" for a date it cannot read; "now" written in the text is fine.
      if (!/now/i.test(datePart) && /\.\d{3}/.test(fromIso) && !/\.000/.test(fromIso)) {
        diagnostics.push({ ...at, severity: 'error', message: `Markwhen could not read the date "${datePart.trim()}".` });
        continue;
      }
      const allDay = MIDNIGHT.test(fromIso) && MIDNIGHT.test(toIso) && Date.parse(toIso) > Date.parse(fromIso);
      const base = { day: isoDay(fromIso), from: Date.parse(fromIso) };
      let ranges = [{ fromIso, toIso }];
      if (event.recurrence) {
        const zone = zoneOf(event.properties, headerZone);
        // An unknown zone is already reported by the parser; repeat in the viewer's zone.
        const repeats = repeat(fromIso, toIso, event.recurrence, zone.zone);
        if (repeats.truncated && repeats.last < windowEnd) diagnostics.push({ ...at, severity: 'warning', message: `Repetitions stop after ${MAX_REPETITIONS}.` });
        ranges = repeats.ranges;
      }
      const info = details(event, path, tagColor, at, diagnostics);
      ranges.forEach(({ fromIso: f, toIso: t }, index) => {
        const placed = placement(f, t, allDay, base);
        if (event.recurrence && (Math.max(placed.to, placed.from + 1) <= windowStart || placed.from >= windowEnd)) return;
        events.push({ id: `${info.id}${event.recurrence ? `#${index + 1}` : ''}`, start: placed.start, end: placed.end, ...info.fields, source });
      });
    }
  };
  visit(timeline.events, []);
  const title = typeof timeline.header?.title === 'string' ? timeline.header.title : '';
  diagnostics.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  return { title, events, diagnostics };
}
// The zone an event's wall clock runs in: its own timezone property, the header's, or the viewer's.
function zoneOf(properties, headerZone) {
  let name = properties?.timezone ?? properties?.tz ?? headerZone;
  if (name && typeof name === 'object') name = name.from;
  if (name === undefined || name === null || name === '') return { ok: true, zone: 'local' };
  const zone = typeof name === 'number' || /^[+-]?\d{1,2}(?::?\d\d)?$/.test(String(name)) ? `UTC${String(name).startsWith('-') ? '' : '+'}${String(name).replace(/^\+/, '')}` : String(name);
  return DateTime.now().setZone(zone).isValid ? { ok: true, zone } : { ok: false, name: String(name), zone: 'local' };
}
// rrule works on floating times written as UTC; those are the event's wall-clock times.
const floating = time => new Date(Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute, time.second));
function repeat(fromIso, toIso, recurrence, zone) {
  const start = DateTime.fromISO(fromIso, { zone }), length = Date.parse(toIso) - Date.parse(fromIso);
  const options = { ...recurrence, dtstart: floating(start) };
  if (recurrence.until) options.until = floating(DateTime.fromISO(recurrence.until, { zone }));
  const ranges = [];
  let last = -Infinity;
  new RRule(options).all((date, index) => {
    if (index >= MAX_REPETITIONS) return false;
    const wall = DateTime.fromObject({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(), hour: date.getUTCHours(), minute: date.getUTCMinutes(), second: date.getUTCSeconds() }, { zone });
    last = wall.toMillis();
    ranges.push({ fromIso: wall.toISO(), toIso: DateTime.fromMillis(last + length, { zone }).toISO() });
    return true;
  });
  return { ranges: ranges.length ? ranges : [{ fromIso, toIso }], truncated: ranges.length >= MAX_REPETITIONS, last };
}
const ymd = day => { const date = new Date(Date.UTC(1970, 0, 1) + day * DAY_MS); return [date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()]; };

function details(event, path, tagColor, at, diagnostics) {
  let title = (event.firstLine?.rest ?? '').trim();
  const images = [];
  title = title.replace(IMAGE, (_, alt, url) => { images.push({ url, alt, role: 'mark' }); return ''; });
  let url = null;
  title = title.replace(LINK, (_, text, link) => { url ??= link; return text; });
  title = title.replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, '').replace(/\s+/g, ' ').trim();
  const description = [];
  for (const block of event.supplemental ?? []) {
    if (block.type === 'image') { if (!images.some(image => image.url === block.link)) images.push({ url: block.link, alt: block.altText ?? '', role: 'mark' }); }
    else if (typeof block.raw === 'string' && block.raw.trim()) description.push(block.type === 'checkbox' ? `${block.value ? '☑' : '☐'} ${block.raw.trim()}` : block.raw.trim());
  }
  const props = event.properties ?? {};
  // Calendars extension: an `image:` property (a URL, or a list of them) marks the date too.
  for (const url of [props.image, ...(Array.isArray(props.images) ? props.images : [])].flat()) if (typeof url === 'string' && url.trim() && !images.some(image => image.url === url.trim())) images.push({ url: url.trim(), alt: '', role: 'mark' });
  for (const image of images) if (!image.alt) image.alt = title;
  const locations = [props.location, ...(Array.isArray(props.locations) ? props.locations : [props.locations])].filter(value => typeof value === 'string' && value.trim());
  const tags = [...(event.tags ?? [])];
  if (typeof event.completed === 'boolean') { title = `${event.completed ? '☑' : '☐'} ${title}`; tags.push('to-do'); }
  if (typeof event.percent === 'number') { tags.push(`${event.percent}%`); title = title.replace(/\s*\b\d{1,3}%(?=\s|$)/, '').trim(); }
  const id = typeof event.id === 'string' && event.id ? event.id : `line-${at.line ?? 0}`;
  return { id, fields: {
    title: title || '(untitled)', description: description.join('\n'), tags, color: event.tags?.length ? tagColor(event.tags[0]) : null,
    location: locations.join('; '), url, images, section: path.join(' › ') || null,
  } };
}
