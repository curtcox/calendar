import { h } from './dom.js';
import { occurrencesByDay, marksByDay, timeLabel, dayName, sourceAttrs, markImages, isoDay } from './shared.js';
// Month grid: six weeks from the week start. Each day shows image marks and up
// to MAX_CHIPS events; chips are buttons that select their source lines.
export const MAX_CHIPS = 3;
export function renderMonth(model) {
  const byDay = occurrencesByDay(model), marks = marksByDay(model);
  const head = h('tr', {}, model.grid[0].map(day => h('th', { scope: 'col', title: dayName(day, { weekday: 'long' }) }, dayName(day, { weekday: 'short' }))));
  const rows = model.grid.map(week => h('tr', {}, week.map(day => {
    const entries = byDay.get(day) ?? [], dayMarks = marks.get(day) ?? [];
    const classes = ['cal-day', day < model.monthStart || day >= model.monthEnd ? 'is-other-month' : '', day === model.today ? 'is-today' : '', dayMarks.length ? 'has-mark' : ''].filter(Boolean).join(' ');
    const chips = entries.slice(0, MAX_CHIPS).map(({ occurrence, continued, continues }) => {
      const event = model.events[occurrence.event], time = continued ? '' : timeLabel(occurrence);
      return h('li', {}, h('button', { type: 'button', className: ['cal-chip', occurrence.allDay ? 'is-all-day' : 'is-timed', continued ? 'is-continued' : '', continues ? 'continues' : ''].filter(Boolean).join(' '),
        title: [time, event.title, event.location].filter(Boolean).join(' · '), vars: event.color ? { '--cal-event-color': event.color } : undefined, ...sourceAttrs(event.source) },
        time ? h('span', { className: 'cal-time' }, time) : null, h('span', { className: 'cal-title' }, event.title)));
    });
    const more = entries.length > MAX_CHIPS ? h('li', { className: 'cal-more', title: entries.slice(MAX_CHIPS).map(entry => model.events[entry.occurrence.event].title).join('\n') }, `+${entries.length - MAX_CHIPS} more`) : null;
    return h('td', { className: classes, dataset: { day: isoDay(day) }, 'aria-label': dayName(day, { weekday: 'long', month: 'long', day: 'numeric' }) + (entries.length ? `, ${entries.length} ${entries.length === 1 ? 'event' : 'events'}` : '') },
      h('div', { className: 'cal-day-head' }, h('time', { className: 'cal-date', datetime: isoDay(day) }, dayName(day, { day: 'numeric' }))),
      markImages(dayMarks), entries.length ? h('ul', { className: 'cal-chips' }, chips, more) : null);
  })));
  return h('table', { className: 'cal-month' }, h('caption', { className: 'cal-sr' }, dayName(model.monthStart, { month: 'long', year: 'numeric' })), h('thead', {}, head), h('tbody', {}, rows));
}
