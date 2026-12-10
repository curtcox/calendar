import { MINUTES_PER_DAY, partsFromDay, weekday, formatDay } from '../model/dates.js';
// Turns a parsed calendar and its occurrences in a period into the items every
// serializer writes. Repetitions of one written event are grouped, and an evenly
// spaced group becomes a series (every N days, or every N months on the same
// day), so targets that have repeat rules can write one rule instead of N items.
export const dayOf = minutes => Math.floor(minutes / MINUTES_PER_DAY);

function seriesOf(starts) {
  if (starts.length < 2) return null;
  const gaps = starts.slice(1).map((start, index) => start - starts[index]);
  if (gaps.every(gap => gap === gaps[0]) && gaps[0] % MINUTES_PER_DAY === 0) {
    const days = gaps[0] / MINUTES_PER_DAY;
    return days % 7 === 0 ? { unit: 'week', interval: days / 7, count: starts.length } : { unit: 'day', interval: days, count: starts.length };
  }
  const parts = starts.map(start => ({ ...partsFromDay(dayOf(start)), minute: start % MINUTES_PER_DAY }));
  const months = parts.map(p => p.year * 12 + p.month);
  const steps = months.slice(1).map((month, index) => month - months[index]);
  if (parts.every(p => p.day === parts[0].day && p.minute === parts[0].minute) && steps.every(step => step === steps[0]) && steps[0] > 0) return { unit: 'month', interval: steps[0], count: starts.length };
  return null;
}

export function collect({ calendar, occurrences }, period) {
  const groups = new Map();
  for (const occurrence of occurrences) {
    const event = calendar.events[occurrence.event];
    const duration = occurrence.end - occurrence.start;
    // Parsers that expand repeats list each one as an event; they share their source lines.
    const key = JSON.stringify([event.source ? [event.source.line, event.source.endLine] : occurrence.event, event.title, event.allDay, duration, event.allDay ? 0 : occurrence.start % MINUTES_PER_DAY,
      event.color, event.tags, event.location, event.url, event.description, event.section, event.images]);
    if (!groups.has(key)) groups.set(key, { event, duration, starts: [] });
    groups.get(key).starts.push(occurrence.start);
  }
  const items = [];
  let repeated = false;
  for (const { event, duration, starts } of groups.values()) {
    starts.sort((a, b) => a - b);
    const unique = [...new Set(starts)];
    if (unique.length > 1) repeated = true;
    const base = { title: event.title, description: event.description, tags: event.tags, color: event.color, location: event.location, url: event.url,
      images: event.images, section: event.section, allDay: event.allDay, duration, line: event.source?.line ?? null };
    let series = seriesOf(unique);
    // Weekday patterns (Mon, Wed, Fri) are one weekly series per weekday.
    if (!series && unique.length > 2) {
      const byWeekday = new Map();
      for (const start of unique) { const day = weekday(dayOf(start)); if (!byWeekday.has(day)) byWeekday.set(day, []); byWeekday.get(day).push(start); }
      const parts = [...byWeekday.values()].map(list => ({ list, series: seriesOf(list) }));
      if (parts.every(part => part.list.length === 1 || part.series?.unit === 'week')) {
        for (const part of parts) items.push({ ...base, start: part.list[0], series: part.series });
        continue;
      }
    }
    if (series) items.push({ ...base, start: unique[0], series });
    else for (const start of unique) items.push({ ...base, start, series: null });
  }
  items.sort((a, b) => a.start - b.start || a.title.localeCompare(b.title));
  const inPeriod = (start, end) => start < period.toDay && end > period.fromDay;
  return {
    title: calendar.title, items, repeated, period,
    goals: calendar.goals.filter(goal => inPeriod(goal.startDay, goal.endDay)),
    dateImages: calendar.dateImages.filter(mark => inPeriod(mark.startDay, mark.endDay)),
  };
}

// The minutes of a series' later instances, in order.
export function instances(item) {
  if (!item.series) return [item.start];
  const result = [];
  for (let index = 0; index < item.series.count; index++) {
    if (item.series.unit === 'month') {
      const p = partsFromDay(dayOf(item.start)), months = p.year * 12 + (p.month - 1) + index * item.series.interval;
      const day = Date.UTC(Math.floor(months / 12), months % 12, p.day) / 86400000;
      result.push(day * MINUTES_PER_DAY + (item.start % MINUTES_PER_DAY));
    } else result.push(item.start + index * item.series.interval * (item.series.unit === 'week' ? 7 : 1) * MINUTES_PER_DAY);
  }
  return result;
}
export const periodText = period => `${formatDay(period.fromDay)} to ${formatDay(period.toDay - 1)}`;

// Losses are collected once per kind with how many items they affect.
export function lossTracker() {
  const counts = new Map();
  return { add(message, count = 1) { counts.set(message, (counts.get(message) ?? 0) + count); },
    list() { return [...counts].map(([message, count]) => (count > 1 ? `${message} (${count}×)` : message)); } };
}
const NAMED = { black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0], green: [0, 128, 0], blue: [0, 0, 255], yellow: [255, 255, 0], orange: [255, 165, 0], purple: [128, 0, 128],
  teal: [0, 128, 128], navy: [0, 0, 128], maroon: [128, 0, 0], olive: [128, 128, 0], gray: [128, 128, 128], grey: [128, 128, 128], silver: [192, 192, 192], lime: [0, 255, 0], aqua: [0, 255, 255],
  fuchsia: [255, 0, 255], firebrick: [178, 34, 34], pink: [255, 192, 203], brown: [165, 42, 42], gold: [255, 215, 0], crimson: [220, 20, 60], indigo: [75, 0, 130], coral: [255, 127, 80] };
// [r, g, b] for #rgb, #rrggbb or a common CSS color name; null otherwise.
export function rgb(color) {
  if (!color) return null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color);
  if (hex) { const h = hex[1].length === 3 ? [...hex[1]].map(c => c + c).join('') : hex[1]; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
  return NAMED[color.toLowerCase()] ?? null;
}
export const hexOf = color => { const value = rgb(color); return value ? '#' + value.map(n => n.toString(16).padStart(2, '0')).join('') : null; };
