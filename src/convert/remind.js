import { formatDay, formatTime, partsFromDay, MINUTES_PER_DAY } from '../model/dates.js';
import { dayOf, lossTracker, periodText, rgb, instances } from './collect.js';
// Remind. Dates are ISO; daily and weekly series use *N UNTIL, monthly ones a
// day of the month with FROM/UNTIL; multi-day dates use THROUGH.
const body = text => String(text).replace(/\s*\n\s*/g, ' ').replace(/%/g, '%%').replace(/\[/g, '["["]');
const quoted = text => `"${String(text).replace(/\s*\n\s*/g, ' ').replace(/[\\"]/g, '\\$&').replace(/\[/g, '["["]')}"`;
const tagName = tag => tag.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'tag';
const duration = minutes => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

export function serialize(collection, { zone }) {
  const losses = lossTracker(), out = [];
  if (collection.title) { out.push(`# ${collection.title.replace(/\n/g, ' ')}`); losses.add('The title is kept as a comment'); }
  if (collection.items.some(item => !item.allDay)) out.push(`# Times are local times in ${zone}.`);
  if (collection.repeated) losses.add(`Repeats are written for ${periodText(collection.period)} only`);
  for (const goal of collection.goals) { out.push(`# Goal for ${formatDay(goal.startDay)} to ${formatDay(goal.endDay - 1)}: ${goal.title}`); losses.add('Goals are kept as comments'); }
  const when = (item, start) => {
    const parts = [];
    const s = item.series;
    if (s && (s.unit !== 'month' || s.interval === 1) && !(item.allDay && item.duration > MINUTES_PER_DAY)) {
      const last = dayOf(instances(item).at(-1));
      if (s.unit === 'month') parts.push(String(partsFromDay(dayOf(start)).day), 'FROM', formatDay(dayOf(start)), 'UNTIL', formatDay(last));
      else parts.push(formatDay(dayOf(start)), `*${s.interval * (s.unit === 'week' ? 7 : 1)}`, 'UNTIL', formatDay(last));
    } else {
      parts.push(formatDay(dayOf(start)));
      if (item.allDay && item.duration > MINUTES_PER_DAY) parts.push('THROUGH', formatDay(dayOf(start + item.duration - 1)));
    }
    if (!item.allDay) { parts.push('AT', formatTime(start % MINUTES_PER_DAY)); if (item.duration > 0) parts.push('DURATION', duration(item.duration)); }
    return parts.join(' ');
  };
  let section = null;
  for (const item of collection.items) {
    if ((item.section ?? null) !== section) { section = item.section ?? null; if (section) { out.push('', `# ${section}`); losses.add('Sections became comments'); } }
    const starts = item.series && !(item.series.unit !== 'month' || item.series.interval === 1) || (item.series && item.allDay && item.duration > MINUTES_PER_DAY) ? instances(item) : [item.start];
    if (starts.length > 1) losses.add('Repeats Remind cannot write as one rule became separate reminders');
    for (const start of starts) {
      const spec = when(starts.length > 1 ? { ...item, series: null } : item, start);
      const extras = [...item.tags.map(tag => `TAG ${tagName(tag)}`)];
      if (item.description) extras.push(`INFO ${quoted(`Description: ${item.description}`)}`);
      if (item.location) extras.push(`INFO ${quoted(`Location: ${item.location}`)}`);
      if (item.url) extras.push(`INFO ${quoted(`Url: ${item.url}`)}`);
      if (item.description || item.location || item.url) losses.add('Descriptions, locations and links became INFO lines');
      const color = rgb(item.color);
      if (item.color && !color) losses.add('Colors Remind cannot express as red, green and blue were left out');
      out.push(`REM ${[spec, ...extras].join(' ')} ${color ? `SPECIAL COLOR ${color.join(' ')}` : 'MSG'} ${body(item.title)}`);
      for (const image of item.images) out.push(`REM ${spec.replace(/ AT .*$/, '')} SPECIAL IMAGE ${image.url} ${body(image.alt || item.title)}`);
      if (item.images.some(image => image.role === 'cover')) losses.add('Cover pictures became date marks');
    }
  }
  for (const mark of collection.dateImages) {
    const span = mark.endDay - mark.startDay > 1 ? ` THROUGH ${formatDay(mark.endDay - 1)}` : '';
    out.push(`REM ${formatDay(mark.startDay)}${span} SPECIAL IMAGE ${mark.url} ${body(mark.alt)}`);
  }
  return { src: out.join('\n').replace(/^\n+/, '') + '\n', losses: losses.list() };
}
