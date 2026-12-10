import { h } from './dom.js';
import { dayName, sourceAttrs, timeLabel, markImages, marksByDay, dayOf } from './shared.js';
import { dayFromParts, partsFromDay, MINUTES_PER_DAY } from '../model/dates.js';
// Timeline: the anchor's year as a horizontal axis, one row per event, rows
// grouped by section. Each occurrence is a bar placed by percentage of the year.
export function renderTimeline(model) {
  const { fromDay, toDay } = model.window, span = (toDay - fromDay) * MINUTES_PER_DAY, start = fromDay * MINUTES_PER_DAY;
  const percent = minutes => Math.min(100, Math.max(0, ((minutes - start) / span) * 100));
  // One row per written event: repetitions that parsers list separately share their source lines.
  const rows = new Map(), keyOf = index => { const event = model.events[index]; return event.source ? `${event.source.line}:${event.source.endLine}:${event.title}` : `#${index}`; };
  for (const occurrence of model.occurrences) {
    const key = keyOf(occurrence.event);
    if (!rows.has(key)) rows.set(key, { index: occurrence.event, occurrences: [] });
    rows.get(key).occurrences.push(occurrence);
  }
  if (!rows.size) return h('p', { className: 'cal-empty' }, `No events in ${partsFromDay(fromDay).year}.`);
  const marks = marksByDay(model), year = partsFromDay(fromDay).year;
  const months = Array.from({ length: 12 }, (_, index) => dayFromParts(year, index + 1, 1));
  const axis = h('div', { className: 'cal-tl-axis', 'aria-hidden': 'true' }, h('span'), h('div', { className: 'cal-tl-ticks' }, months.map(day =>
    h('span', { className: 'cal-tl-tick', vars: { '--at': `${percent(day * MINUTES_PER_DAY)}%` } }, dayName(day, { month: 'short' })))));
  const today = model.today >= fromDay && model.today < toDay ? h('div', { className: 'cal-tl-today', vars: { '--at': String(percent((model.today + 0.5) * MINUTES_PER_DAY) / 100) }, title: 'Today' }) : null;
  // Rows in source order, with a heading whenever the section changes.
  const order = [...rows.values()].sort((a, b) => (model.events[a.index].source?.line ?? 0) - (model.events[b.index].source?.line ?? 0) || a.index - b.index);
  const items = [];
  let section;
  for (const { index, occurrences } of order) {
    const event = model.events[index];
    if (event.section !== section) { section = event.section; if (section) items.push(h('li', { className: 'cal-tl-section' }, h('h4', {}, section))); }
    const first = occurrences[0], picture = marks.get(dayOf(first.start))?.filter(mark => event.images.some(item => item.url === mark.url));
    items.push(h('li', { className: 'cal-tl-row', vars: event.color ? { '--cal-event-color': event.color } : undefined },
      h('button', { type: 'button', className: 'cal-tl-label', ...sourceAttrs(event.source) }, markImages(picture, 1), h('span', { className: 'cal-title' }, event.title)),
      h('div', { className: 'cal-tl-track' }, occurrences.map(occurrence => {
        const end = occurrence.end > occurrence.start ? occurrence.end : occurrence.start;
        const label = `${event.title}: ${when(occurrence)}`;
        return h('button', { type: 'button', className: ['cal-tl-bar', end === occurrence.start ? 'is-instant' : '', occurrence.allDay ? 'is-all-day' : 'is-timed'].filter(Boolean).join(' '),
          vars: { '--from': `${percent(occurrence.start)}%`, '--to': `${percent(end)}%` }, title: label, 'aria-label': label, ...sourceAttrs(event.source) });
      }))));
  }
  return h('div', { className: 'cal-timeline' }, axis, h('div', { className: 'cal-tl-body' }, today, h('ol', { className: 'cal-tl-rows' }, items)));
}
function when(occurrence) {
  const first = dayOf(occurrence.start), last = occurrence.end > occurrence.start ? dayOf(occurrence.end - 1) : first;
  const date = day => dayName(day, { month: 'short', day: 'numeric', year: 'numeric' });
  const time = occurrence.allDay ? '' : ` ${timeLabel(occurrence)}`;
  return last > first ? `${date(first)}${time} – ${date(last)}` : `${date(first)}${time}`;
}
