import { h, image } from './dom.js';
import { occurrencesByDay, marksByDay, timeLabel, dayName, sourceAttrs, markImages, isoDay } from './shared.js';
import { formatTime, MINUTES_PER_DAY } from '../model/dates.js';
// Agenda: the anchor month's days that have events or image marks, in order.
export function renderAgenda(model) {
  const byDay = occurrencesByDay(model), marks = marksByDay(model), days = [];
  for (let day = model.monthStart; day < model.monthEnd; day++) {
    const entries = byDay.get(day) ?? [], dayMarks = marks.get(day) ?? [];
    if (!entries.length && !dayMarks.length) continue;
    days.push(h('li', { className: ['cal-agenda-day', day === model.today ? 'is-today' : ''].filter(Boolean).join(' '), dataset: { day: isoDay(day) } },
      h('h3', {}, h('time', { datetime: isoDay(day) }, dayName(day, { weekday: 'short', month: 'short', day: 'numeric' }))),
      markImages(dayMarks, 6),
      entries.length ? h('ul', {}, entries.map(({ occurrence, continued }) => {
        const event = model.events[occurrence.event];
        const end = !occurrence.allDay && occurrence.end > occurrence.start ? formatTime(occurrence.end % MINUTES_PER_DAY) : '';
        const when = continued ? 'continued' : occurrence.allDay ? 'all day' : end ? `${timeLabel(occurrence)}–${end}` : timeLabel(occurrence);
        return h('li', { className: 'cal-agenda-item', vars: event.color ? { '--cal-event-color': event.color } : undefined },
          h('button', { type: 'button', className: 'cal-agenda-select', ...sourceAttrs(event.source) }, h('span', { className: 'cal-time' }, when), h('span', { className: 'cal-title' }, event.title)),
          event.location ? h('span', { className: 'cal-location' }, event.location) : null,
          event.tags.length ? h('span', { className: 'cal-tags' }, event.tags.map(tag => h('span', { className: 'cal-tag' }, tag))) : null,
          event.description ? h('p', { className: 'cal-description' }, event.description) : null,
          event.url ? h('a', { href: event.url, className: 'cal-link' }, 'Link') : null,
          event.images.filter(item => item.role === 'cover').map(item => image(item, 'cal-cover')));
      })) : null));
  }
  return days.length ? h('ol', { className: 'cal-agenda' }, days) : h('p', { className: 'cal-empty' }, `No events in ${dayName(model.monthStart, { month: 'long', year: 'numeric' })}.`);
}
