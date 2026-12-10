import { formatDay, formatTime, MINUTES_PER_DAY } from '../model/dates.js';
import { dayOf, lossTracker, periodText } from './collect.js';
// iCalendar (RFC 5545 with RFC 7986 NAME, COLOR and IMAGE). Times are floating
// local times; X-WR-TIMEZONE names the zone they were written in.
const escape = text => String(text).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts = []; let current = '', size = 0, limit = 75;
  for (const char of line) {
    const length = new TextEncoder().encode(char).length;
    if (size + length > limit) { parts.push(current); current = ''; size = 0; limit = 74; }
    current += char; size += length;
  }
  parts.push(current);
  return parts.join('\r\n ');
}
const stampDate = minutes => formatDay(dayOf(minutes)).replaceAll('-', '');
const stampTime = minutes => `${stampDate(minutes)}T${formatTime(minutes % MINUTES_PER_DAY).replace(':', '')}00`;
const CSS_NAME = /^[a-z]{3,20}$/i;

export function serialize(collection, { zone, stamp }) {
  const losses = lossTracker(), lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Calendars//curtcox.github.io/calendar//EN', 'CALSCALE:GREGORIAN'];
  if (collection.title) lines.push(`NAME:${escape(collection.title)}`, `X-WR-CALNAME:${escape(collection.title)}`);
  if (collection.items.some(item => !item.allDay)) { lines.push(`X-WR-TIMEZONE:${zone}`); losses.add(`Times are written as local times in ${zone}, without a time zone`); }
  if (collection.repeated) losses.add(`Repeats are written for ${periodText(collection.period)} only`);
  let uid = 0;
  const event = (fields, item) => {
    lines.push('BEGIN:VEVENT', `UID:${++uid}-${fields.date}@calendars.invalid`, `DTSTAMP:${stamp}`, ...fields.lines);
    if (item?.title) lines.push(`SUMMARY:${escape(item.title)}`);
    if (item?.description) lines.push(`DESCRIPTION:${escape(item.description)}`);
    if (item?.location) lines.push(`LOCATION:${escape(item.location)}`);
    if (item?.url) lines.push(`URL:${item.url}`);
    const categories = [...(item?.tags ?? []), ...(item?.section ? [item.section] : []), ...(fields.categories ?? [])];
    if (item?.section) losses.add('Sections became categories');
    if (categories.length) lines.push(`CATEGORIES:${categories.map(escape).join(',')}`);
    if (item?.color) { if (CSS_NAME.test(item.color)) lines.push(`COLOR:${item.color.toLowerCase()}`); else losses.add('Colors other than CSS color names were left out'); }
    for (const image of item?.images ?? []) lines.push(`IMAGE;VALUE=URI;DISPLAY=${image.role === 'cover' ? 'GRAPHIC' : 'BADGE'}:${image.url}`);
    lines.push('END:VEVENT');
  };
  for (const item of collection.items) {
    const fields = [];
    if (item.allDay) {
      fields.push(`DTSTART;VALUE=DATE:${stampDate(item.start)}`, `DTEND;VALUE=DATE:${stampDate(item.start + Math.max(item.duration, MINUTES_PER_DAY))}`);
    } else {
      fields.push(`DTSTART:${stampTime(item.start)}`);
      if (item.duration > 0) fields.push(`DTEND:${stampTime(item.start + item.duration)}`);
    }
    if (item.series) fields.push(`RRULE:FREQ=${{ day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY' }[item.series.unit]};${item.series.interval > 1 ? `INTERVAL=${item.series.interval};` : ''}COUNT=${item.series.count}`);
    event({ date: stampDate(item.start), lines: fields }, item);
  }
  for (const goal of collection.goals) {
    losses.add('Goals became all-day events spanning their period');
    event({ date: formatDay(goal.startDay).replaceAll('-', ''), lines: [`DTSTART;VALUE=DATE:${formatDay(goal.startDay).replaceAll('-', '')}`, `DTEND;VALUE=DATE:${formatDay(goal.endDay).replaceAll('-', '')}`], categories: ['goal', goal.scope] },
      { title: goal.title || 'Goal', tags: goal.tags, images: goal.images });
  }
  for (const mark of collection.dateImages) {
    losses.add('Pictures marking a date became all-day events named after the picture');
    event({ date: formatDay(mark.startDay).replaceAll('-', ''), lines: [`DTSTART;VALUE=DATE:${formatDay(mark.startDay).replaceAll('-', '')}`, `DTEND;VALUE=DATE:${formatDay(mark.endDay).replaceAll('-', '')}`, 'TRANSP:TRANSPARENT'] },
      { title: mark.alt, images: [{ url: mark.url, role: 'mark' }] });
  }
  lines.push('END:VCALENDAR');
  return { src: lines.map(fold).join('\r\n') + '\r\n', losses: losses.list() };
}
