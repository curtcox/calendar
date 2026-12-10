import { formatDay, formatTime, MINUTES_PER_DAY } from '../model/dates.js';
import { dayOf, lossTracker, periodText, hexOf } from './collect.js';
// Markwhen. Sections become headings, tag colors go in the header, repeats use
// `every N days|weeks|months xK`, and times carry the zone in the header.
const moment = (minutes, allDay) => allDay ? formatDay(dayOf(minutes)) : `${formatDay(dayOf(minutes))} ${formatTime(minutes % MINUTES_PER_DAY)}`;
const tagName = tag => tag.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'tag';

export function serialize(collection, { zone }) {
  const losses = lossTracker(), tagColors = new Map();
  const clean = text => { const value = String(text).replace(/\s*\n\s*/g, ' '); if (/#[\p{L}\p{N}]/u.test(value)) losses.add('A # in a title became ＃ so it is not read as a tag'); return value.replace(/#(?=[\p{L}\p{N}])/gu, '＃'); };
  const line = (range, repeat, item) => {
    const tags = item.tags.map(tagName);
    if (item.color) { if (tags.length) { if (!tagColors.has(tags[0])) tagColors.set(tags[0], hexOf(item.color) ?? item.color); } else losses.add('Colors on events without a tag were left out (Markwhen colors tags)'); }
    const pictures = item.images.map(image => ` ![${image.alt.replace(/[\]\n]/g, ' ')}](${image.url})`).join('');
    if (item.images.some(image => image.role === 'cover')) losses.add('Cover pictures became date marks');
    const title = clean(item.title);
    // Markwhen keeps a link's text in the title, so the whole title becomes the link.
    const out = [`${range}${repeat}: ${item.url ? `[${title.replace(/[[\]]/g, ' ')}](${item.url})` : title}${tags.map(tag => ` #${tag}`).join('')}${pictures}`];
    if (item.location) out.push(`  location: ${JSON.stringify(item.location)}`);
    if (item.description) { out.push(...item.description.split('\n').map(text => `  ${text}`)); losses.add('Descriptions are kept as text under their event'); }
    return out;
  };
  const sections = new Map();
  const add = (section, entry) => { if (!sections.has(section)) sections.set(section, []); sections.get(section).push(...entry); };
  for (const item of collection.items) {
    let range;
    if (item.allDay) {
      const last = dayOf(item.start + Math.max(item.duration, MINUTES_PER_DAY) - 1);
      range = last > dayOf(item.start) ? `${formatDay(dayOf(item.start))}/${formatDay(last)}` : formatDay(dayOf(item.start));
    } else range = item.duration > 0 ? `${moment(item.start, false)} / ${moment(item.start + item.duration, false)}` : moment(item.start, false);
    const s = item.series, unit = s ? `${s.unit}${s.interval > 1 ? 's' : ''}` : '';
    add(item.section ?? '', line(range, s ? ` every ${s.interval > 1 ? `${s.interval} ` : ''}${unit} x${s.count}` : '', item));
  }
  for (const goal of collection.goals) {
    losses.add('Goals became ranges tagged #goal');
    add('', line(`${formatDay(goal.startDay)}/${formatDay(goal.endDay - 1)}`, '', { title: goal.title || 'Goal', tags: ['goal', ...goal.tags], images: goal.images, color: null, url: null, location: '', description: '' }));
  }
  for (const mark of collection.dateImages) add('', line(formatDay(mark.startDay), '', { title: mark.alt, tags: [], images: [{ url: mark.url, alt: mark.alt, role: 'mark' }], color: null, url: null, location: '', description: '' }));
  if (collection.repeated) losses.add(`Repeats are written for ${periodText(collection.period)} only`);
  const header = [];
  if (collection.title) header.push(`title: ${JSON.stringify(collection.title)}`);
  if (collection.items.some(item => !item.allDay)) header.push(`timezone: ${zone}`);
  for (const [tag, color] of tagColors) header.push(`#${tag}: ${JSON.stringify(color)}`);
  const out = header.length ? ['---', ...header, '---', ''] : [];
  for (const [section, entries] of sections) {
    if (section) { out.push('', ...section.split(' › ').map((name, depth, all) => depth === all.length - 1 ? `${'#'.repeat(depth + 1)} ${name}` : null).filter(Boolean)); }
    out.push(...entries);
  }
  return { src: out.join('\n').replace(/^\n+/, '') + '\n', losses: losses.list() };
}
