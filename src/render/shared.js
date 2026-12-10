import { MINUTES_PER_DAY, formatTime, formatDay, isoWeek as isoWeekOf, partsFromDay } from '../model/dates.js';
import { h, image } from './dom.js';
// Helpers shared by the layouts.
export const dayOf = minutes => Math.floor(minutes / MINUTES_PER_DAY);
// Days an occurrence covers, as [first, last] inclusive.
export function daySpan(occurrence) {
  const first = dayOf(occurrence.start);
  const last = occurrence.end > occurrence.start ? dayOf(occurrence.end - 1) : first;
  return [first, Math.max(first, last)];
}
export function occurrencesByDay(model) {
  const byDay = new Map();
  for (const occurrence of model.occurrences) {
    const [first, last] = daySpan(occurrence);
    for (let day = Math.max(first, model.window.fromDay); day <= Math.min(last, model.window.toDay - 1); day++) {
      if (!byDay.has(day)) byDay.set(day, []);
      byDay.get(day).push({ occurrence, continued: day > first, continues: day < last });
    }
  }
  return byDay;
}
// Image marks per day: date images over their range, event 'mark' images on an occurrence's first day.
export function marksByDay(model) {
  const marks = new Map(), add = (day, mark) => { if (!marks.has(day)) marks.set(day, []); if (!marks.get(day).some(m => m.url === mark.url)) marks.get(day).push(mark); };
  for (const mark of model.dateImages) for (let day = Math.max(mark.startDay, model.window.fromDay); day < Math.min(mark.endDay, model.window.toDay); day++) add(day, { url: mark.url, alt: mark.alt, line: mark.source?.line });
  for (const occurrence of model.occurrences) {
    const event = model.events[occurrence.event];
    for (const picture of event.images.filter(item => item.role === 'mark')) add(dayOf(occurrence.start), { url: picture.url, alt: picture.alt || event.title, line: event.source?.line });
  }
  return marks;
}
export const timeLabel = occurrence => occurrence.allDay ? '' : formatTime(occurrence.start - dayOf(occurrence.start) * MINUTES_PER_DAY);
const dateFormat = new Map();
export function dayName(day, options) {
  const key = JSON.stringify(options);
  if (!dateFormat.has(key)) dateFormat.set(key, new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }));
  return dateFormat.get(key).format(new Date(day * 86400000));
}
export function sourceAttrs(source) {
  return source ? { dataset: { line: String(source.line), endLine: String(source.endLine) } } : {};
}
export function markImages(marks, limit = 3) {
  if (!marks?.length) return null;
  return h('div', { className: 'cal-marks' }, marks.slice(0, limit).map((mark, index) => image(mark, index === 0 ? 'cal-mark' : 'cal-mark cal-mark-extra')));
}
export const isoDay = formatDay;

// Goals for the period on screen, broadest first: century … week.
const SCOPE_ORDER = ['century', 'decade', 'year', 'month', 'week'];
export function goalLabel(goal) {
  if (goal.scope === 'week') return `Week ${isoWeekOf(goal.startDay)}`;
  if (goal.scope === 'month') return dayName(goal.startDay, { month: 'long', year: 'numeric' });
  const year = partsFromDay(goal.startDay).year;
  return goal.scope === 'year' ? String(year) : goal.scope === 'decade' ? `${year}s` : `${year}–${year + 99}`;
}
export function renderGoals(model) {
  if (!model.goals?.length) return null;
  const goals = [...model.goals].sort((a, b) => SCOPE_ORDER.indexOf(a.scope) - SCOPE_ORDER.indexOf(b.scope) || a.startDay - b.startDay);
  return h('ul', { className: 'cal-goals', 'aria-label': 'Goals' }, goals.map(goal => h('li', { className: `cal-goal is-${goal.scope}` },
    h('button', { type: 'button', className: 'cal-goal-select', ...sourceAttrs(goal.source) }, h('span', { className: 'cal-goal-period' }, goalLabel(goal)), h('span', { className: 'cal-title' }, goal.title || '(image)')),
    goal.images.map(item => image(item, 'cal-goal-image')))));
}
