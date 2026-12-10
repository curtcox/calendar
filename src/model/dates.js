// Civil (floating) dates and times without time zones. A day is an integer count
// of days since 1970-01-01; a moment is minutes since 1970-01-01T00:00 on the
// same floating clock. Time zone conversion happens in the format parsers.
export const MINUTES_PER_DAY = 1440;
const DATE = /^(\d{4})-(\d\d)-(\d\d)$/;
const DATE_TIME = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?$/;

export const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate(); // month 1-12
export function dayFromParts(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  const date = new Date(0); date.setUTCFullYear(year, month - 1, day);
  return Math.round(date.getTime() / 86400000);
}
export function partsFromDay(day) {
  const date = new Date(day * 86400000);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}
const pad = (value, width = 2) => String(value).padStart(width, '0');
export function formatDay(day) { const p = partsFromDay(day); return `${p.year < 0 ? '-' : ''}${pad(Math.abs(p.year), 4)}-${pad(p.month)}-${pad(p.day)}`; }
export const weekday = day => ((day % 7) + 7 + 4) % 7; // 1970-01-01 was a Thursday; 0 = Sunday

// Parses 'YYYY-MM-DD' or 'YYYY-MM-DDTHH:MM[:SS]' into { day, minute, allDay } or null.
export function parseMoment(text) {
  if (typeof text !== 'string') return null;
  let match = DATE.exec(text);
  if (match) { const day = dayFromParts(+match[1], +match[2], +match[3]); return day === null ? null : { day, minute: 0, allDay: true }; }
  match = DATE_TIME.exec(text);
  if (!match) return null;
  const day = dayFromParts(+match[1], +match[2], +match[3]), hour = +match[4], minute = +match[5], second = +(match[6] ?? 0);
  if (day === null || hour > 23 || minute > 59 || second > 59) return null;
  return { day, minute: hour * 60 + minute, allDay: false };
}
export const toMinutes = moment => moment.day * MINUTES_PER_DAY + moment.minute;
export const formatTime = minute => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
export function formatMinutes(total, allDay) {
  const day = Math.floor(total / MINUTES_PER_DAY);
  return allDay ? formatDay(day) : `${formatDay(day)}T${formatTime(total - day * MINUTES_PER_DAY)}`;
}

// Months are 'YYYY-MM'. Returns { year, month } or null.
export function parseMonth(text) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(text ?? '');
  return match ? { year: +match[1], month: +match[2] } : null;
}
export function addMonths({ year, month }, count) {
  const index = year * 12 + (month - 1) + count;
  return { year: Math.floor(index / 12), month: (index % 12 + 12) % 12 + 1 };
}
export const formatMonth = ({ year, month }) => `${pad(year, 4)}-${pad(month)}`;
export function monthOfDay(day) { const p = partsFromDay(day); return { year: p.year, month: p.month }; }
export const firstOfMonth = ({ year, month }) => dayFromParts(year, month, 1);

// Six full weeks covering the month, starting on weekStart (0 Sunday, 1 Monday).
export function monthGrid(month, weekStart) {
  const first = firstOfMonth(month), start = first - ((weekday(first) - weekStart + 7) % 7);
  return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (_, index) => start + week * 7 + index));
}
// ISO-8601 week number (weeks start Monday; week 1 holds the year's first Thursday).
export function isoWeek(day) {
  const thursday = day + 3 - ((weekday(day) + 6) % 7);
  const yearStart = dayFromParts(partsFromDay(thursday).year, 1, 1);
  return Math.floor((thursday - yearStart) / 7) + 1;
}
export const todayDay = (now = new Date()) => dayFromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
