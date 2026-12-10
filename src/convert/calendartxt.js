import { formatDay, formatTime, partsFromDay, weekday, isoWeek, MINUTES_PER_DAY } from '../model/dates.js';
import { dayOf, lossTracker, periodText, instances } from './collect.js';
// Calendar.txt: one line per day of the period, events joined by ". ".
// Every repeat and every day of a range is written out.
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = n => String(n).padStart(2, '0');
const dayLine = day => `${formatDay(day)} w${pad(isoWeek(day))} ${DAYS[weekday(day)]}`;
const tagName = tag => tag.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'tag';

export function serialize(collection) {
  const losses = lossTracker(), byDay = new Map(), { fromDay, toDay } = collection.period;
  const put = (day, text) => { if (!byDay.has(day)) byDay.set(day, []); byDay.get(day).push(text); };
  const clean = text => {
    let value = String(text).replace(/\s*\n\s*/g, ' ');
    if (/[.;](\s|$)|;/.test(value)) { losses.add('Full stops and semicolons inside titles became commas'); value = value.replace(/\.(?=\s|$)|;/g, ','); }
    if (/^\d/.test(value)) { losses.add('Titles starting with a number got a leading dash so they are not read as times'); value = `– ${value}`; }
    return value;
  };
  if (collection.title) losses.add('The calendar title was left out');
  if (collection.repeated) losses.add(`Repeats are written for ${periodText(collection.period)} only`);
  for (const item of collection.items) {
    const extras = [...item.tags.map(tag => `+${tagName(tag)}`).filter(tag => !item.title.split(/\s+/).includes(tag)), ...(item.section ? [`+${tagName(item.section)}`] : []), ...item.images.map(image => `![${image.alt.replace(/[\]\n]/g, ' ')}](${image.url})`)];
    if (item.section) losses.add('Sections became +tags');
    if (item.color) losses.add('Colors were left out');
    if (item.description || item.url) losses.add('Descriptions and links were left out');
    const title = `${clean(item.title)}${item.location ? ` (${clean(item.location)})` : ''}`;
    for (const start of instances(item)) {
      if (item.allDay) {
        const days = Math.max(1, Math.round(item.duration / MINUTES_PER_DAY));
        if (days > 1) losses.add('Multi-day events are written on each of their days');
        for (let day = dayOf(start); day < dayOf(start) + days; day++) put(day, [title, ...extras].join(' '));
      } else {
        const end = start + item.duration;
        if (item.duration >= MINUTES_PER_DAY) losses.add('Timed events of a day or more keep only their start time');
        const time = item.duration > 0 && item.duration < MINUTES_PER_DAY ? `${formatTime(start % MINUTES_PER_DAY)}-${formatTime(end % MINUTES_PER_DAY)}` : formatTime(start % MINUTES_PER_DAY);
        put(dayOf(start), [time, title, ...extras].join(' '));
      }
    }
  }
  for (const mark of collection.dateImages) for (let day = mark.startDay; day < mark.endDay; day++) put(day, `![${mark.alt.replace(/[\]\n]/g, ' ')}](${mark.url})`);
  // Year, month and week goals go where Calendar.txt puts them: before their days.
  const goalLines = new Map(), addGoal = (day, text) => { if (!goalLines.has(day)) goalLines.set(day, []); goalLines.get(day).push(text); };
  for (const goal of collection.goals) {
    const p = partsFromDay(goal.startDay), text = clean(goal.title);
    if (goal.scope === 'week') addGoal(goal.startDay, `${formatDay(goal.startDay)} w${pad(isoWeek(goal.startDay))}  ${text}`);
    else if (goal.scope === 'month') addGoal(goal.startDay, `${p.year}-${pad(p.month)}  ${text}`);
    else if (goal.scope === 'year') addGoal(goal.startDay, `${p.year}  ${text}`);
    else if (goal.scope === 'decade') addGoal(goal.startDay, `${Math.floor(p.year / 10)}  ${text}`);
    else addGoal(goal.startDay, `${Math.floor(p.year / 100)}  ${text}`);
  }
  const lines = [];
  for (const [day, texts] of [...goalLines].filter(([day]) => day < fromDay)) lines.push(...texts);
  for (let day = fromDay; day < toDay; day++) {
    lines.push(...(goalLines.get(day) ?? []));
    const texts = byDay.get(day);
    lines.push(texts ? `${dayLine(day)}  ${texts.join('. ')}` : dayLine(day));
  }
  return { src: lines.join('\n') + '\n', losses: losses.list() };
}
