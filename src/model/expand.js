import { parseMoment, toMinutes, MINUTES_PER_DAY, partsFromDay, dayFromParts, daysInMonth, weekday } from './dates.js';
// Expands events into occurrences overlapping a window of days [fromDay, toDay).
// Supports the normalized recurrence subset of normalizeCalendar(): an RFC 5545
// RRULE subset (FREQ, INTERVAL, COUNT, UNTIL, BYDAY with ordinals, BYMONTHDAY,
// BYMONTH; weeks start on Monday) plus RDATE and EXDATE. As in RFC 5545 the
// start always counts as the first instance.
export const MAX_CANDIDATES = 200000;

function nthWeekday(firstDay, lastDay, day, nth) {
  if (nth > 0) { const first = firstDay + ((day - weekday(firstDay) + 7) % 7) + (nth - 1) * 7; return first <= lastDay ? first : null; }
  const last = lastDay - ((weekday(lastDay) - day + 7) % 7) + (nth + 1) * 7; return last >= firstDay ? last : null;
}
function daysInSpan(firstDay, lastDay, rule, fallbackDay) {
  let days = null;
  if (rule.byMonthDay) {
    const { year, month } = partsFromDay(firstDay), length = daysInMonth(year, month);
    days = rule.byMonthDay.map(value => value > 0 ? (value <= length ? firstDay + value - 1 : null) : (-value <= length ? lastDay + value + 1 : null)).filter(day => day !== null);
  }
  if (rule.byDay) {
    const matches = [];
    for (const entry of rule.byDay) {
      if (entry.nth !== undefined) { const day = nthWeekday(firstDay, lastDay, entry.day, entry.nth); if (day !== null) matches.push(day); }
      else for (let day = firstDay + ((entry.day - weekday(firstDay) + 7) % 7); day <= lastDay; day += 7) matches.push(day);
    }
    days = days ? days.filter(day => matches.includes(day)) : matches;
  }
  return days ?? (fallbackDay === null ? [] : [fallbackDay]);
}
const monthSpan = (year, month) => { const first = dayFromParts(year, month, 1); return [first, first + daysInMonth(year, month) - 1]; };

// Candidate days for period `k`, unsorted; filtered by BYMONTH.
function candidates(rule, start, k) {
  const s = partsFromDay(start.day), byMonth = day => !rule.byMonth || rule.byMonth.includes(partsFromDay(day).month);
  let days;
  if (rule.freq === 'daily') {
    const day = start.day + k * rule.interval;
    days = daysInSpan(day, day, { ...rule, byDay: rule.byDay?.map(entry => ({ day: entry.day })) }, day).filter(value => value === day);
    if (rule.byMonthDay) { const p = partsFromDay(day), length = daysInMonth(p.year, p.month); days = rule.byMonthDay.some(value => value > 0 ? value === p.day : length + value + 1 === p.day) ? [day] : []; }
  } else if (rule.freq === 'weekly') {
    const weekBegin = start.day - ((weekday(start.day) + 6) % 7) + k * 7 * rule.interval;
    days = rule.byDay ? rule.byDay.map(entry => weekBegin + (entry.day + 6) % 7) : [weekBegin + (weekday(start.day) + 6) % 7];
  } else if (rule.freq === 'monthly') {
    const index = s.year * 12 + s.month - 1 + k * rule.interval, year = Math.floor(index / 12), month = index % 12 + 1;
    const [first, last] = monthSpan(year, month);
    days = daysInSpan(first, last, rule, s.day <= last - first + 1 ? first + s.day - 1 : null);
  } else {
    const year = s.year + k * rule.interval;
    if (rule.byDay?.some(entry => entry.nth !== undefined) && !rule.byMonth && !rule.byMonthDay) {
      days = daysInSpan(dayFromParts(year, 1, 1), dayFromParts(year, 12, 31), rule, null);
    } else {
      days = [];
      for (const month of rule.byMonth ?? [s.month]) {
        const [first, last] = monthSpan(year, month);
        days.push(...daysInSpan(first, last, (rule.byDay || rule.byMonthDay) ? rule : {}, s.day <= last - first + 1 ? first + s.day - 1 : null));
      }
    }
  }
  return days.filter(byMonth);
}
// First day a period can touch, to stop once periods pass the window.
function periodStart(rule, start, k) {
  const s = partsFromDay(start.day);
  if (rule.freq === 'daily') return start.day + k * rule.interval;
  if (rule.freq === 'weekly') return start.day - ((weekday(start.day) + 6) % 7) + k * 7 * rule.interval;
  if (rule.freq === 'monthly') { const index = s.year * 12 + s.month - 1 + k * rule.interval; return dayFromParts(Math.floor(index / 12), index % 12 + 1, 1); }
  return dayFromParts(s.year + k * rule.interval, 1, 1);
}

function excluded(event, startMinutes, exdates) {
  return exdates.some(moment => moment.allDay ? Math.floor(startMinutes / MINUTES_PER_DAY) === moment.day : toMinutes(moment) === startMinutes);
}

export function expandEvent(event, index, fromDay, toDay) {
  const start = parseMoment(event.start), end = event.end ? parseMoment(event.end) : null;
  const duration = end ? toMinutes(end) - toMinutes(start) : event.allDay ? MINUTES_PER_DAY : 0;
  const fromMinutes = fromDay * MINUTES_PER_DAY, toMinutes_ = toDay * MINUTES_PER_DAY;
  const exdates = event.exdates.map(parseMoment);
  const starts = new Set([toMinutes(start), ...event.rdates.map(value => toMinutes(parseMoment(value)))]);
  const rule = event.recurrence;
  let truncated = false;
  if (rule) {
    const until = rule.until ? parseMoment(rule.until) : null;
    const untilMinutes = until ? (until.allDay ? toMinutes(until) + MINUTES_PER_DAY - 1 : toMinutes(until)) : Infinity;
    let count = 1, seen = 0;
    outer: for (let k = 0; ; k++) {
      if (periodStart(rule, start, k) >= toDay) break;
      for (const day of candidates(rule, start, k).sort((a, b) => a - b)) {
        if (++seen > MAX_CANDIDATES) { truncated = true; break outer; }
        const minutes = day * MINUTES_PER_DAY + start.minute;
        if (minutes <= toMinutes(start)) continue;
        if (minutes > untilMinutes) break outer;
        if (rule.count !== undefined && ++count > rule.count) break outer;
        if (day >= toDay) break outer;
        starts.add(minutes);
      }
    }
  }
  const occurrences = [];
  for (const startMinutes of [...starts].sort((a, b) => a - b)) {
    if (excluded(event, startMinutes, exdates)) continue;
    const endMinutes = startMinutes + duration;
    if (startMinutes < toMinutes_ && (endMinutes > fromMinutes || (duration === 0 && startMinutes >= fromMinutes))) occurrences.push({ event: index, start: startMinutes, end: endMinutes, allDay: event.allDay });
  }
  return { occurrences, truncated };
}

export function expandCalendar(calendar, fromDay, toDay) {
  const occurrences = [], diagnostics = [];
  calendar.events.forEach((event, index) => {
    const result = expandEvent(event, index, fromDay, toDay);
    occurrences.push(...result.occurrences);
    if (result.truncated) diagnostics.push({ line: event.source?.line ?? null, severity: 'warning', message: 'Recurrence stopped early: too many repetitions before this view.' });
  });
  occurrences.sort((a, b) => a.start - b.start || (b.allDay - a.allDay) || a.event - b.event);
  return { occurrences, diagnostics };
}
