import ICAL from '../../../vendor/ical.js@2.2.1/ical.min.js';
import { formatDay, dayFromParts, formatTime, MINUTES_PER_DAY } from '../../model/dates.js';
import { resolveZone, wallToUTC, localStamp } from '../../model/zones.js';
// iCalendar (RFC 5545) through ical.js. Recurrences (RRULE, RDATE, EXDATE and
// RECURRENCE-ID overrides) are expanded by ical.js for the window on screen, and
// every time is converted to the viewer's zone. RFC 7986 adds NAME, COLOR and IMAGE.
export const MAX_ITERATIONS = 50000;
const MAX_INLINE_IMAGE = 48 * 1024;

// Line ranges of each top-level component, in document order, by component name.
function componentLines(src) {
  const lines = src.split(/\r?\n/), ranges = new Map(), stack = [];
  lines.forEach((text, index) => {
    const begin = /^BEGIN:([A-Z-]+)\s*$/i.exec(text), end = /^END:([A-Z-]+)\s*$/i.exec(text);
    if (begin) stack.push({ name: begin[1].toLowerCase(), line: index + 1 });
    else if (end && stack.length) {
      const open = stack.pop();
      if (stack.length === 1 || (stack.length === 0 && open.name !== 'vcalendar')) {
        if (!ranges.has(open.name)) ranges.set(open.name, []);
        ranges.get(open.name).push({ line: open.line, endLine: index + 1 });
      }
    }
  });
  return ranges;
}

function text(component, name) { const value = component.getFirstPropertyValue(name); return typeof value === 'string' ? value : value == null ? '' : String(value); }

// Converts an ICAL.Time to the IR's floating form in the viewer's zone.
function convert(time, tzidHint, warn) {
  if (time.isDate) return { value: formatDay(dayFromParts(time.year, time.month, time.day)), allDay: true };
  const zone = time.zone?.tzid;
  if (zone === 'UTC' || (zone && zone !== 'floating')) return { value: localStamp(time.toUnixTime() * 1000), allDay: false };
  if (tzidHint) {
    const iana = resolveZone(tzidHint);
    if (iana) return { value: localStamp(wallToUTC({ year: time.year, month: time.month, day: time.day, hour: time.hour, minute: time.minute, second: time.second }, iana)), allDay: false };
    warn(`Unknown time zone "${tzidHint}"; its times are shown as written.`);
  }
  return { value: `${formatDay(dayFromParts(time.year, time.month, time.day))}T${formatTime(time.hour * 60 + time.minute)}`, allDay: false };
}

function images(component, at, diagnostics) {
  const result = [];
  for (const property of component.getAllProperties('image')) {
    const display = String(property.getParameter('display') ?? 'BADGE').toUpperCase().split(',');
    const role = display.includes('BADGE') ? 'mark' : 'cover', alt = property.getParameter('altrep') ? '' : text(component, 'summary');
    const value = property.getFirstValue();
    if (property.type === 'binary' || String(property.getParameter('encoding') ?? '').toUpperCase() === 'BASE64') {
      const type = String(property.getParameter('fmttype') ?? '');
      const data = typeof value === 'string' ? value : value?.toString?.() ?? '';
      if (!/^image\//i.test(type)) { diagnostics.push({ ...at, severity: 'warning', message: 'An inline IMAGE needs FMTTYPE=image/…; ignored.' }); continue; }
      if (data.length > MAX_INLINE_IMAGE) { diagnostics.push({ ...at, severity: 'warning', message: 'Inline IMAGE is too large; use a https: URL.' }); continue; }
      result.push({ url: `data:${type};base64,${data.replace(/\s+/g, '')}`, alt, role });
    } else result.push({ url: String(value), alt, role });
  }
  for (const property of component.getAllProperties('attach')) {
    if (/^image\//i.test(String(property.getParameter('fmttype') ?? '')) && property.type !== 'binary') result.push({ url: String(property.getFirstValue()), alt: text(component, 'summary'), role: 'mark' });
  }
  return result;
}

function details(component, at, diagnostics, calendarColor) {
  const categories = component.getAllProperties('categories').flatMap(property => property.getValues()).map(String);
  const status = text(component, 'status').toUpperCase();
  const tags = [...categories];
  if (status === 'CANCELLED') tags.push('cancelled');
  if (status === 'TENTATIVE') tags.push('tentative');
  return { title: text(component, 'summary'), description: text(component, 'description'), location: text(component, 'location'),
    url: text(component, 'url') || null, tags, color: text(component, 'color') || calendarColor || undefined, images: images(component, at, diagnostics) };
}

export function parse(src, { fromDay, toDay } = {}) {
  const diagnostics = [], events = [];
  let roots;
  try {
    const parsed = ICAL.parse(src);
    roots = (Array.isArray(parsed[0]) ? parsed : [parsed]).map(jcal => new ICAL.Component(jcal));
  } catch (error) {
    // ical.js quotes the offending line last in its message.
    const quoted = [...String(error.message ?? '').matchAll(/"([^"]*)"/g)].at(-1)?.[1];
    const line = quoted ? src.split(/\r?\n/).findIndex(text => text === quoted) + 1 : 0;
    return { events, diagnostics: [{ line: line || null, severity: 'error', message: `Not valid iCalendar: ${error.message}` }] };
  }
  const lines = componentLines(src), counters = new Map(), warned = new Set();
  const nextLines = name => { const index = counters.get(name) ?? 0; counters.set(name, index + 1); return lines.get(name)?.[index] ?? null; };
  ICAL.TimezoneService.reset();
  let title = '';
  for (const root of roots) {
    if (root.name !== 'vcalendar') { diagnostics.push({ line: 1, severity: 'error', message: `Expected BEGIN:VCALENDAR, found ${root.name.toUpperCase()}.` }); continue; }
    title ||= text(root, 'name') || text(root, 'x-wr-calname');
    const calendarColor = text(root, 'color');
    for (const zone of root.getAllSubcomponents('vtimezone')) { try { ICAL.TimezoneService.register(zone); } catch (error) { diagnostics.push({ line: null, severity: 'warning', message: `A VTIMEZONE could not be read: ${error.message}` }); } }
    // Assign source lines in document order before grouping overrides.
    const components = root.getAllSubcomponents().filter(item => item.name !== 'vtimezone').map(component => ({ component, source: nextLines(component.name) }));
    for (const { component, source } of components.filter(item => item.component.name === 'vjournal')) diagnostics.push({ line: source?.line ?? null, severity: 'info', message: 'VJOURNAL entries have no date to show and are skipped.' });
    const events_ = components.filter(item => item.component.name === 'vevent');
    const overrides = new Map();
    for (const item of events_) if (item.component.hasProperty('recurrence-id')) { const uid = text(item.component, 'uid'); if (!overrides.has(uid)) overrides.set(uid, []); overrides.get(uid).push(item); }
    for (const item of events_) {
      const { component, source } = item, at = { line: source?.line ?? null };
      const warn = message => { if (!warned.has(message)) { warned.add(message); diagnostics.push({ ...at, severity: 'warning', message }); } };
      if (!component.hasProperty('dtstart')) { diagnostics.push({ ...at, severity: 'error', message: 'VEVENT has no DTSTART; skipped.' }); continue; }
      const uid = text(component, 'uid');
      if (component.hasProperty('recurrence-id')) {
        if (!events_.some(other => other !== item && !other.component.hasProperty('recurrence-id') && text(other.component, 'uid') === uid)) expandOne({ component, source, overrides: [] });
        continue;
      }
      if (!uid) diagnostics.push({ ...at, severity: 'info', message: 'VEVENT has no UID (required by RFC 5545).' });
      if (component.hasProperty('dtend') && component.hasProperty('duration')) warn('VEVENT has both DTEND and DURATION; DTEND is used.');
      expandOne({ component, source, overrides: overrides.get(uid) ?? [] });

      function expandOne({ component, source, overrides }) {
        let event;
        try { event = new ICAL.Event(component, { strictExceptions: false, exceptions: overrides.map(override => override.component) }); }
        catch (error) { diagnostics.push({ line: source?.line ?? null, severity: 'error', message: `VEVENT could not be read: ${error.message}` }); return; }
        const baseTz = component.getFirstProperty('dtstart').getParameter('tzid');
        const overrideBySource = new Map(overrides.map(override => [override.component, override]));
        const emit = (start, end, item, itemSource) => {
          const itemComponent = item.component, at_ = { line: itemSource?.line ?? null };
          const tz = itemComponent.getFirstProperty('dtstart')?.getParameter('tzid') ?? baseTz;
          const tzEnd = itemComponent.getFirstProperty('dtend')?.getParameter('tzid') ?? tz;
          const s = convert(start, tz, warn), e = end ? convert(end, tzEnd, warn) : null;
          if (!s.allDay && e && e.allDay) e.allDay = false;
          events.push({ id: `${uid || 'event'}@${s.value}`, start: s.value, end: e && e.value > s.value ? e.value : null, ...details(itemComponent, at_, diagnostics, calendarColor), source: itemSource });
        };
        const dayOf = time => dayFromParts(time.year, time.month, time.day);
        if (!event.isRecurring()) { emit(event.startDate, event.endDate, event, source); return; }
        const iterator = event.iterator();
        for (let count = 0, next; (next = iterator.next()); count++) {
          if (count >= MAX_ITERATIONS) { diagnostics.push({ line: source?.line ?? null, severity: 'warning', message: 'Recurrence stopped early: too many repetitions before this view.' }); break; }
          const day = dayOf(next);
          if (toDay !== undefined && day > toDay + 1) break; // one day of slack for zone shifts
          const occurrence = event.getOccurrenceDetails(next);
          const endDay = dayOf(occurrence.endDate);
          if (fromDay !== undefined && endDay < fromDay - 1) continue;
          const itemSource = occurrence.item === event ? source : overrideBySource.get(occurrence.item.component)?.source ?? source;
          emit(occurrence.startDate, occurrence.endDate, occurrence.item, itemSource);
        }
      }
    }
    for (const { component, source } of components.filter(item => item.component.name === 'vtodo')) {
      const at = { line: source?.line ?? null }, when = component.getFirstPropertyValue('due') ?? component.getFirstPropertyValue('dtstart');
      if (!when) { diagnostics.push({ ...at, severity: 'info', message: 'VTODO without DUE or DTSTART is not shown.' }); continue; }
      if (component.hasProperty('rrule')) diagnostics.push({ ...at, severity: 'info', message: 'Recurring VTODOs are shown once, on their first date.' });
      const tz = (component.getFirstProperty('due') ?? component.getFirstProperty('dtstart')).getParameter('tzid');
      const start = convert(when, tz, message => { if (!warned.has(message)) { warned.add(message); diagnostics.push({ ...at, severity: 'warning', message }); } });
      const info = details(component, at, diagnostics, calendarColor), done = text(component, 'status').toUpperCase() === 'COMPLETED';
      events.push({ id: `${text(component, 'uid') || 'todo'}@${start.value}`, start: start.value, ...info, title: `${done ? '☑' : '☐'} ${info.title || 'To-do'}`, tags: [...info.tags, 'to-do'], source });
    }
  }
  return { title, events, diagnostics };
}
export { MINUTES_PER_DAY };
