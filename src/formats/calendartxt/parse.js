import { dayFromParts, formatDay, weekday, isoWeek, formatTime, partsFromDay } from '../../model/dates.js';
// Calendar.txt (Tero Karvinen, 2021): one line per day, sortable and greppable.
//   2027-03-01 w09 Mon  9-12 project groups. 17 jogging.
//   2027-03-01 w09  Weekly goal        2027-03  Monthly goal        2027  Yearly goal
// The original article is informal, so this parser accepts its own examples and
// reports deviations as warnings rather than refusing the file.
const DAY_LINE = /^(\d{4})-(\d\d)-(\d\d)[ \t]+w(\d\d)(?:([ \t])(\p{L}[\p{L}.]{0,4})(?=\s|$))?(.*)$/u;
const MONTH_GOAL = /^(\d{4})-(\d\d)[ \t]{2,}(\S.*)$/;
const PERIOD_GOAL = /^(\d{2,4})[ \t]{2,}(\S.*)$/; // year, decade (202) or century (20)

// Weekday names, Sunday first, by language. Matching ignores case and a trailing dot.
export const WEEKDAYS = {
  en: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], fi: ['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'],
  de: ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'], fr: ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'],
  es: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], sv: ['sön', 'mån', 'tis', 'ons', 'tor', 'fre', 'lör'],
};
const EN_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function weekdayMatches(token, day) {
  const value = token.toLowerCase().replace(/\.$/, ''), actual = weekday(day);
  let known = false;
  for (const names of Object.values(WEEKDAYS)) {
    const index = names.findIndex(name => value === name || (value.length >= 3 && name.startsWith(value)) || (name.length >= 3 && value.startsWith(name)));
    if (index >= 0) { known = true; if (index === actual) return { known, ok: true }; }
  }
  return { known, ok: false };
}

// A time is H, HH, HMM, HHMM or H:MM. Returns minutes or null.
function parseClock(text) {
  const match = /^(\d{1,2})(?::?(\d\d))?$/.exec(text);
  if (!match) return null;
  const hour = +match[1], minute = +(match[2] ?? 0);
  return hour <= 24 && minute <= 59 && hour * 60 + minute <= 1440 ? hour * 60 + minute : null;
}
const TIME = String.raw`(\d{1,2}(?::?\d\d)?)(?:-(\d{1,2}(?::?\d\d)?))?(Z)?`;
const LEADING_TIME = new RegExp(`^${TIME}(?=\\s|$)`);
// A range or a colon time in the middle of a segment starts another event ("9-11 John 12-16 meeting").
// So does a UTC time such as 0600Z.
const INNER_TIME = new RegExp(String.raw`\s(?=(?:(?:\d{1,2}(?::?\d\d)?-\d{1,2}(?::?\d\d)?|\d{1,2}:\d\d)Z?|\d{1,2}(?::?\d\d)?Z)(?:\s|$))`, 'g');
const IMAGE = /!\[([^\]\n]*)\]\((\S+?)\)|\bimg:(\S+)/g;
const TAG = /(?:^|\s)([+@][\p{L}\p{N}_][\p{L}\p{N}_./-]*)/gu;

function extractImages(text) {
  const images = [];
  const rest = text.replace(IMAGE, (_, alt, url, bare) => { images.push({ url: url ?? bare, alt: alt ?? '' }); return ' '; });
  return { text: rest.replace(/\s+/g, ' ').trim(), images };
}
function extractTags(text) { return [...text.matchAll(TAG)].map(match => match[1].replace(/[.,;]+$/, '')); }
function stripTags(text) { return text.replace(TAG, ' ').replace(/\s+/g, ' ').trim(); }
const clean = text => text.replace(/^[\s.;]+|[\s.;]+$/g, '').replace(/^\((.*)\)$/, '$1').trim();

// Splits a day's text into segments: full stops followed by space, semicolons,
// and ranges or colon times that begin mid-sentence.
export function splitEvents(text) {
  const segments = [];
  for (const sentence of text.split(/\.(?=\s|$)|;/)) {
    for (const piece of sentence.split(INNER_TIME)) { const value = clean(piece); if (value) segments.push(value); }
  }
  return segments;
}

function utcToLocal(day, minute) {
  const { year, month, day: date } = partsFromDay(day);
  const local = new Date(Date.UTC(year, month - 1, date, 0, minute));
  return { day: dayFromParts(local.getFullYear(), local.getMonth() + 1, local.getDate()), minute: local.getHours() * 60 + local.getMinutes() };
}
const stamp = (day, minute) => `${formatDay(day + Math.floor(minute / 1440))}T${formatTime(minute % 1440)}`;

function parseSegment(segment, day, line, diagnostics) {
  const unwrapped = segment.replace(/^\((.*)\)$/, '$1').trim();
  const match = LEADING_TIME.exec(unwrapped);
  let body = unwrapped, start = null, end = null, utc = false;
  if (match) {
    start = parseClock(match[1]); end = match[2] !== undefined ? parseClock(match[2]) : null; utc = Boolean(match[3]);
    if (start === null || start === 1440 || (match[2] !== undefined && end === null)) {
      diagnostics.push({ line, severity: 'warning', message: `"${match[0]}" is not a valid time; read as text.` });
      start = end = null;
    } else body = unwrapped.slice(match[0].length).trim();
  }
  const tags = extractTags(body), withoutTags = stripTags(body);
  const title = clean(withoutTags) || clean(body) || (start !== null ? 'Busy' : '');
  if (!title) return null;
  const event = { title, tags, source: { line } };
  if (start === null) { event.start = formatDay(day); return event; }
  let startDay = day, startMinute = start;
  if (utc) ({ day: startDay, minute: startMinute } = utcToLocal(day, start));
  event.start = stamp(startDay, startMinute);
  if (end !== null) {
    let length = end - start;
    if (length <= 0) length += 1440; // 22-02 runs past midnight
    event.end = stamp(startDay, startMinute + length);
  }
  if (utc) event.description = `Written as ${match[0]} (UTC).`;
  return event;
}

function goalFrom(scope, startDay, endDay, text, line) {
  const { text: withoutImages, images } = extractImages(text);
  return { scope, start: formatDay(startDay), end: formatDay(endDay), title: stripTags(withoutImages) || withoutImages, tags: extractTags(withoutImages), images, source: { line } };
}

export function parse(src) {
  const events = [], goals = [], dateImages = [], diagnostics = [], seen = new Map();
  let previousDay = null, orderWarned = false;
  src.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1, text = raw.replace(/\s+$/, '');
    if (!text.trim()) return;
    const dayMatch = DAY_LINE.exec(text);
    if (dayMatch) {
      const [, y, m, d, week, gap, token, rest] = dayMatch;
      const day = dayFromParts(+y, +m, +d);
      if (day === null) { diagnostics.push({ line, severity: 'error', message: `${y}-${m}-${d} is not a valid date.` }); return; }
      const expectedWeek = isoWeek(day);
      if (+week !== expectedWeek) diagnostics.push({ line, severity: 'warning', message: `${formatDay(day)} is in ISO week w${String(expectedWeek).padStart(2, '0')}, not w${week}.` });
      if (!token || gap !== ' ') {
        // No weekday after the week number: a weekly goal.
        const goalText = ((token ?? '') + rest).trim();
        if (!goalText) return;
        const monday = day - ((weekday(day) + 6) % 7);
        goals.push(goalFrom('week', monday, monday + 7, goalText, line));
        return;
      }
      const check = weekdayMatches(token, day);
      if (!check.ok) diagnostics.push({ line, severity: 'warning', message: check.known ? `${formatDay(day)} is a ${EN_NAMES[weekday(day)]}, not "${token}".` : `Unrecognized weekday "${token}"; expected ${EN_NAMES[weekday(day)]}.` });
      if (seen.has(day)) diagnostics.push({ line, severity: 'warning', message: `Another line for ${formatDay(day)} is on line ${seen.get(day)}; Calendar.txt keeps one line per day.` });
      else seen.set(day, line);
      if (previousDay !== null && day < previousDay && !orderWarned) { diagnostics.push({ line, severity: 'warning', message: 'Lines are out of date order here; sort the file to keep Calendar.txt greppable.' }); orderWarned = true; }
      previousDay = day;
      const body = rest.replace(/^[ \t]+/, '');
      if (body && !/^[ \t]{2}/.test(rest) && !/^\t/.test(rest)) diagnostics.push({ line, severity: 'info', message: 'Calendar.txt puts two spaces between the weekday and the first event.' });
      const { text: withoutImages, images } = extractImages(body);
      for (const image of images) dateImages.push({ date: formatDay(day), url: image.url, alt: image.alt || `Image for ${formatDay(day)}`, source: { line } });
      for (const segment of splitEvents(withoutImages)) { const event = parseSegment(segment, day, line, diagnostics); if (event) events.push(event); }
      return;
    }
    let goal = MONTH_GOAL.exec(text);
    if (goal) {
      const month = +goal[2];
      if (month < 1 || month > 12) { diagnostics.push({ line, severity: 'error', message: `${goal[1]}-${goal[2]} is not a valid month.` }); return; }
      const start = dayFromParts(+goal[1], month, 1), next = month === 12 ? dayFromParts(+goal[1] + 1, 1, 1) : dayFromParts(+goal[1], month + 1, 1);
      goals.push(goalFrom('month', start, next, goal[3], line));
      return;
    }
    goal = PERIOD_GOAL.exec(text);
    if (goal) {
      const digits = goal[1], span = 10 ** (4 - digits.length), first = +digits * span;
      goals.push(goalFrom(digits.length === 4 ? 'year' : digits.length === 3 ? 'decade' : 'century', dayFromParts(first, 1, 1), dayFromParts(first + span, 1, 1), goal[2], line));
      return;
    }
    diagnostics.push({ line, severity: 'warning', message: 'Not a Calendar.txt line (expected "YYYY-MM-DD wWW Day  events" or a goal line); ignored.' });
  });
  return { events, goals, dateImages, diagnostics };
}
