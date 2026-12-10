import { dayFromParts, partsFromDay, formatDay, weekday, daysInMonth, formatTime, formatMinutes, todayDay, MINUTES_PER_DAY } from '../../model/dates.js';
import { evaluate, Unsupported } from './expr.js';
// A subset of Remind (remind(1)), interpreted the way `remind -s` fills a
// calendar: every REM is triggered on each day of the window it applies to.
// Covered: REM date specs (weekdays, day, month, year, ISO dates), back
// (-N/--N), delta (+N, ignored as in calendar mode), repeat (*N), AT, DURATION,
// SKIP/BEFORE/AFTER, local and global OMIT (with THROUGH and omit contexts),
// FROM/UNTIL/THROUGH, TAG, INFO, MSG/MSF/CAL, SPECIAL COLOR and IMAGE,
// SET/[expr] and IF/ELSE/ENDIF with a small safe expression subset, and the
// calendar meaning of % substitutions. INCLUDE, RUN and shell access are refused.
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const BODY = new Set(['MSG', 'MSF', 'CAL', 'SPECIAL', 'PS', 'PSFILE', 'RUN', 'SATISFY']);
const REFUSED = new Set(['INCLUDE', 'INCLUDECMD', 'SYSINCLUDE', 'DO', 'RUN']);
const UNSUPPORTED = new Set(['FSET', 'FUNSET', 'IFTRIG', 'TRANSLATE', 'FRENAME', 'EXPR', 'DEBUG', 'DUMPVARS', 'DUMP', 'ERRMSG', 'EXIT', 'FLUSH', 'PRESERVE']);
const IGNORED = new Set(['BANNER']);
const FLAGS = new Set(['ONCE', 'NOQUEUE', 'MAYBE-UNCOMPUTABLE', 'MAYBE', 'ADDOMIT']);
const WITH_ARGUMENT = new Set(['PRIORITY', 'SCHED', 'WARN', 'TZ']);
const MAX_BACK = 3660;
const pad = (value, width = 2) => String(value).padStart(width, '0');
const prefix = (list, word) => { const w = word.toLowerCase(); return w.length >= 3 ? list.findIndex(name => name.startsWith(w)) : -1; };

// One date-spec token: a weekday, a month, a day of the month, a year or an ISO date.
function classify(token) {
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:@(\d{1,2}):(\d{2}))?$/.exec(token);
  if (iso) return { iso: { year: +iso[1], month: +iso[2], day: +iso[3] }, time: iso[4] !== undefined ? +iso[4] * 60 + +iso[5] : null };
  if (/^\d+$/.test(token)) { const n = +token; return n >= 1 && n <= 31 ? { day: n } : n >= 1000 ? { year: n } : { bad: true }; }
  const w = prefix(WEEKDAYS, token); if (w >= 0) return { weekday: w };
  const m = prefix(MONTHS, token); if (m >= 0) return { month: m + 1 };
  return null;
}
function parseTime(text) {
  const match = /^(\d{1,2}):(\d{2})(am|pm)?$/i.exec(text ?? '');
  if (!match) return null;
  let hour = +match[1]; const minute = +match[2], half = match[3]?.toLowerCase();
  if (minute > 59 || hour > (half ? 12 : 23) || (half && hour === 0)) return null;
  if (half) hour = (hour % 12) + (half === 'pm' ? 12 : 0);
  return hour * 60 + minute;
}
function parseDuration(text) {
  if (/^\d+$/.test(text ?? '')) return +text;
  const match = /^(\d+):(\d{2})$/.exec(text ?? '');
  return match && +match[2] < 60 ? +match[1] * 60 + +match[2] : null;
}
const twelveHour = minutes => { const hour = Math.floor(minutes / 60), h = hour % 12 || 12; return `${h}:${pad(minutes % 60)}${hour < 12 ? 'am' : 'pm'}`; };

// Logical lines: backslash continues a line; comments start with # or ;.
function logicalLines(src) {
  const raw = src.split(/\r?\n/), lines = [];
  for (let i = 0; i < raw.length; i++) {
    const line = i + 1;
    let text = raw[i];
    while (/\\$/.test(text) && i + 1 < raw.length) text = text.slice(0, -1) + raw[++i];
    lines.push({ text, line, endLine: i + 1 });
  }
  return lines;
}
// Tokens with their offsets; "quoted strings" stay one token.
function tokenize(text) {
  return [...text.matchAll(/"(?:[^"\\]|\\.)*"|\S+/g)].map(match => ({ text: match[0], index: match.index }));
}

function emptyOmits() { return { days: new Set(), yearly: new Set(), weekdays: new Set() }; }
function copyOmits(omits) { return { days: new Set(omits.days), yearly: new Set(omits.yearly), weekdays: new Set(omits.weekdays) }; }

export function parse(src, { fromDay, toDay } = {}) {
  const today = todayDay();
  const window = { from: fromDay ?? today - 31, to: toDay ?? today + 62 };
  const events = [], dateImages = [], diagnostics = [], said = new Set();
  const report = (line, severity, message) => { const key = `${line}|${message}`; if (!said.has(key)) { said.add(key); diagnostics.push({ line, severity, message }); } };
  const variables = new Map();
  let omits = emptyOmits();
  const omitStack = [], ifStack = [];
  const active = () => ifStack.every(frame => frame.active);

  // [expr] substitutions, evaluated when the line is read, as remind does.
  const expand = (text, line) => text.replace(/\[([^\]]*)\]/g, (whole, inner) => {
    try { return String(evaluate(inner, variables)); } catch (error) { if (!(error instanceof Unsupported)) throw error; report(line, 'warning', `Expression [${inner}] not evaluated: ${error.message}.`); return whole; }
  });

  for (const { text: original, line, endLine } of logicalLines(src)) {
    const trimmed = original.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) continue;
    const command = trimmed.split(/\s+/, 1)[0].toUpperCase();
    // Conditionals are tracked even inside inactive blocks.
    if (command === 'IF') {
      if (!active()) { ifStack.push({ active: false, decided: true }); continue; }
      let value = 0, known = true;
      try { value = evaluate(trimmed.slice(2), variables); } catch (error) { if (!(error instanceof Unsupported)) throw error; known = false; report(line, 'warning', `IF not evaluated (${error.message}); its lines are skipped.`); }
      ifStack.push({ active: known && Boolean(value), decided: !known || Boolean(value) });
      continue;
    }
    if (command === 'ELSE') {
      const frame = ifStack.at(-1);
      if (!frame) { report(line, 'error', 'ELSE without IF.'); continue; }
      frame.active = !frame.decided; frame.decided = true;
      continue;
    }
    if (command === 'ENDIF') { if (!ifStack.pop()) report(line, 'error', 'ENDIF without IF.'); continue; }
    if (!active()) continue;

    if (REFUSED.has(command)) { report(line, 'error', `${command} is not allowed here: a shared calendar cannot read files or run programs.`); continue; }
    if (UNSUPPORTED.has(command)) { report(line, 'warning', `${command} is not supported by this Remind subset; the line is skipped.`); continue; }
    if (IGNORED.has(command)) continue;
    if (command === 'PUSH-OMIT-CONTEXT') { omitStack.push(copyOmits(omits)); continue; }
    if (command === 'POP-OMIT-CONTEXT') { if (omitStack.length) omits = omitStack.pop(); else report(line, 'error', 'POP-OMIT-CONTEXT without PUSH-OMIT-CONTEXT.'); continue; }
    if (command === 'CLEAR-OMIT-CONTEXT') { omits = emptyOmits(); continue; }
    if (command === 'SET') {
      const match = /^SET\s+(\$?[A-Za-z_][A-Za-z0-9_]*)\s*(.*)$/is.exec(trimmed);
      if (!match) { report(line, 'error', 'SET needs a variable name and a value.'); continue; }
      if (match[1].startsWith('$')) { report(line, 'info', `System variable ${match[1]} is ignored.`); continue; }
      try { variables.set(match[1].toLowerCase(), evaluate(match[2], variables)); }
      catch (error) { if (!(error instanceof Unsupported)) throw error; report(line, 'warning', `SET ${match[1]} not evaluated: ${error.message}.`); }
      continue;
    }
    if (command === 'UNSET') { for (const name of trimmed.split(/\s+/).slice(1)) variables.delete(name.toLowerCase()); continue; }
    const text = expand(trimmed, line);
    if (command === 'OMIT') { globalOmit(tokenize(text).slice(1), omits, line, report); continue; }
    const tokens = tokenize(text);
    const first = tokens[0].text.toUpperCase();
    if (first !== 'REM' && !BODY.has(first) && !classify(tokens[0].text)) { report(line, 'error', `Unknown command ${tokens[0].text}.`); continue; }
    const reminder = readReminder(text, tokens, line, report);
    if (!reminder) continue;
    const source = { line, endLine };
    for (const day of triggers(reminder, copyOmits(omits), window, line, report)) emit(reminder, day, source, events, dateImages, line, report);
  }
  if (ifStack.length) report(null, 'warning', 'IF without ENDIF.');
  return { events, dateImages, diagnostics };
}

// OMIT day month [year] [THROUGH day month [year]], or OMIT weekday …
function globalOmit(tokens, omits, line, report) {
  const words = tokens.map(token => token.text);
  const body = words.findIndex(word => BODY.has(word.toUpperCase()));
  if (body >= 0) { report(line, 'info', 'The reminder part of OMIT … MSG is ignored; only the omitted dates are used.'); words.length = body; }
  const through = words.findIndex(word => /^THR(?:OUGH|U)$/i.test(word));
  const read = list => {
    const spec = {};
    for (const word of list) {
      const kind = classify(word);
      if (!kind || kind.bad) { report(line, 'error', `OMIT cannot use "${word}".`); return null; }
      if (kind.iso) Object.assign(spec, kind.iso);
      else if (kind.weekday !== undefined) (spec.weekdays ??= []).push(kind.weekday);
      else Object.assign(spec, kind);
    }
    return spec;
  };
  const start = read(through >= 0 ? words.slice(0, through) : words);
  if (!start) return;
  if (start.weekdays) { for (const day of start.weekdays) omits.weekdays.add(day); if (start.day || start.month || start.year) report(line, 'error', 'OMIT cannot mix weekdays and dates.'); return; }
  if (!start.day || !start.month) { report(line, 'error', 'OMIT needs at least a day and a month.'); return; }
  const end = through >= 0 ? read(words.slice(through + 1)) : start;
  if (!end || !end.day || !end.month) { report(line, 'error', 'OMIT … THROUGH needs a day and a month on both sides.'); return; }
  if (start.year !== undefined) {
    const from = dayFromParts(start.year, start.month, start.day), to = dayFromParts(end.year ?? start.year, end.month, end.day);
    if (from === null || to === null || to < from || to - from > 3660) { report(line, 'error', 'OMIT has an invalid date range.'); return; }
    for (let day = from; day <= to; day++) omits.days.add(day);
  } else {
    // Yearly: walk a leap year from start to end, wrapping past December.
    let day = dayFromParts(2000, start.month, start.day), guard = 0;
    const last = `${pad(end.month)}-${pad(end.day)}`;
    if (day === null) { report(line, 'error', 'OMIT has an invalid date.'); return; }
    for (;;) {
      const parts = partsFromDay(day), key = `${pad(parts.month)}-${pad(parts.day)}`;
      omits.yearly.add(key);
      if (key === last || ++guard > 366) break;
      day = parts.month === 12 && parts.day === 31 ? dayFromParts(2000, 1, 1) : day + 1;
    }
  }
}

function readReminder(text, tokens, line, report) {
  const r = { weekdays: [], back: 0, backCountsOmits: true, repeat: 0, time: null, duration: null, omitWeekdays: [], mode: null, tags: [], info: [], kind: 'MSG', body: '' };
  let i = tokens[0].text.toUpperCase() === 'REM' ? 1 : 0, bodyStart = null;
  const setPart = (target, kind, word) => {
    for (const key of ['day', 'month', 'year']) if (kind[key] !== undefined) {
      if (target[key] !== undefined) { report(line, 'error', `${key[0].toUpperCase()}${key.slice(1)} given twice ("${word}").`); return false; }
      target[key] = kind[key];
    }
    return true;
  };
  const readDate = label => {
    const spec = {};
    while (i < tokens.length) {
      const kind = classify(tokens[i].text);
      if (!kind || kind.weekday !== undefined || kind.bad) break;
      if (!setPart(spec, kind.iso ?? kind, tokens[i].text)) return null;
      i++;
      if (spec.day && spec.month && spec.year) break;
    }
    const day = spec.year && spec.month && spec.day ? dayFromParts(spec.year, spec.month, spec.day) : null;
    if (day === null) report(line, 'error', `${label} needs a full date (day, month and year).`);
    return day;
  };
  while (i < tokens.length) {
    const word = tokens[i].text, upper = word.toUpperCase();
    if (BODY.has(upper)) {
      r.kind = upper;
      if (upper === 'SPECIAL') { r.special = (tokens[i + 1]?.text ?? '').toUpperCase(); bodyStart = tokens[i + 2]?.index ?? text.length; }
      else bodyStart = tokens[i + 1]?.index ?? text.length;
      break;
    }
    const kind = classify(word);
    if (kind?.bad) { report(line, 'error', `"${word}" is not a day (1-31) or a year.`); return null; }
    if (kind?.weekday !== undefined) { r.weekdays.push(kind.weekday); i++; continue; }
    if (kind) { if (!setPart(r, kind.iso ?? kind, word)) return null; if (kind.time !== null && kind.time !== undefined) r.time = kind.time; i++; continue; }
    let match;
    if ((match = /^(--?)(\d+)$/.exec(word))) { r.back = +match[2]; r.backCountsOmits = match[1] === '-'; i++; continue; }
    if (/^\+\+?\d+$/.test(word)) { i++; continue; } // advance warning: not shown in a calendar
    if ((match = /^\*(\d+)$/.exec(word))) { r.repeat = +match[1]; i++; continue; }
    if (upper === 'AT') {
      const time = parseTime(tokens[i + 1]?.text);
      if (time === null) { report(line, 'error', `AT needs a time like 19:00 or 7:00pm, not "${tokens[i + 1]?.text ?? ''}".`); return null; }
      r.time = time; i += 2;
      while (i < tokens.length && /^(?:\+\+?|\*)\d+$/.test(tokens[i].text)) i++; // alarm delta and repeat
      continue;
    }
    if (upper === 'DURATION') {
      const duration = parseDuration(tokens[i + 1]?.text);
      if (duration === null) { report(line, 'error', `DURATION needs hours:minutes, not "${tokens[i + 1]?.text ?? ''}".`); return null; }
      r.duration = duration; i += 2; continue;
    }
    if (upper === 'SKIP' || upper === 'BEFORE' || upper === 'AFTER') { r.mode = upper; i++; continue; }
    if (upper === 'OMIT') {
      i++;
      while (i < tokens.length && classify(tokens[i].text)?.weekday !== undefined) r.omitWeekdays.push(classify(tokens[i++].text).weekday);
      continue;
    }
    if (upper === 'UNTIL' || upper === 'THROUGH' || upper === 'FROM' || upper === 'SCANFROM') {
      i++;
      const day = readDate(upper);
      if (day === null) return null;
      if (upper === 'FROM') r.from = day; else if (upper !== 'SCANFROM') r.until = day;
      if (upper === 'THROUGH' && !r.repeat) r.repeat = 1;
      continue;
    }
    if (upper === 'TAG') { if (tokens[i + 1]) r.tags.push(tokens[i + 1].text); i += 2; continue; }
    if (upper === 'INFO') { const value = tokens[i + 1]?.text ?? ''; r.info.push(value.replace(/^"|"$/g, '').replace(/\\(.)/g, '$1')); i += 2; continue; }
    if (WITH_ARGUMENT.has(upper)) { i += 2; continue; }
    if (FLAGS.has(upper)) { i++; continue; }
    report(line, 'warning', 'Missing REM type; assuming MSG.');
    bodyStart = tokens[i].index;
    break;
  }
  if (bodyStart === null) { report(line, 'warning', 'Missing REM type; assuming MSG.'); bodyStart = text.length; }
  r.body = text.slice(bodyStart);
  if (r.kind === 'RUN') { report(line, 'error', 'RUN is not allowed here: a shared calendar cannot run programs.'); return null; }
  if (r.kind === 'SATISFY') { report(line, 'warning', 'SATISFY is not supported by this Remind subset; the reminder is skipped.'); return null; }
  if (r.kind === 'PS' || r.kind === 'PSFILE') { report(line, 'info', `${r.kind} reminders draw on PostScript calendars only and are not shown.`); return null; }
  if (r.kind === 'SPECIAL' && !['COLOR', 'COLOUR', 'IMAGE'].includes(r.special)) { report(line, 'info', `SPECIAL ${r.special || '(none)'} is not shown.`); return null; }
  if (r.repeat && !(r.day && r.month && r.year)) { report(line, 'error', 'A repeat (*N) needs a full date (day, month and year).'); return null; }
  if (r.back > MAX_BACK) { report(line, 'error', `Back (-${r.back}) is more than ${MAX_BACK} days.`); return null; }
  if (r.day && r.month && r.year && dayFromParts(r.year, r.month, r.day) === null) { report(line, 'error', `${r.year}-${pad(r.month)}-${pad(r.day)} is not a date.`); return null; }
  return r;
}

// Days in the window on which the reminder is triggered.
function triggers(r, globalOmits, window, line, report) {
  const omitted = day => globalOmits.days.has(day) || globalOmits.weekdays.has(weekday(day)) || r.omitWeekdays.includes(weekday(day))
    || globalOmits.yearly.has((p => `${pad(p.month)}-${pad(p.day)}`)(partsFromDay(day)));
  const weekdayOk = day => !r.weekdays.length || r.weekdays.includes(weekday(day));
  const nextWeekday = day => { for (let d = day; d < day + 7; d++) if (weekdayOk(d)) return d; return day; };
  const margin = 62 + r.back, from = window.from - margin, to = window.to + margin;
  const bases = [];
  if (r.repeat) {
    const start = nextWeekday(dayFromParts(r.year, r.month, r.day));
    for (let day = start + Math.max(0, Math.ceil((from - start) / r.repeat)) * r.repeat; day < to; day += r.repeat) bases.push(day);
  } else if (r.day) {
    const first = partsFromDay(from - 7), last = partsFromDay(to);
    for (let year = first.year, month = first.month; year < last.year || (year === last.year && month <= last.month); month === 12 ? (year++, month = 1) : month++) {
      if ((r.month && r.month !== month) || (r.year && r.year !== year) || r.day > daysInMonth(year, month)) continue;
      const anchor = dayFromParts(year, month, r.day), base = r.weekdays.length ? nextWeekday(anchor) : anchor;
      if (base >= from && base < to) bases.push(base);
    }
  } else {
    for (let day = from; day < to; day++) {
      const parts = partsFromDay(day);
      if ((r.month && r.month !== parts.month) || (r.year && r.year !== parts.year) || !weekdayOk(day)) continue;
      bases.push(day);
    }
  }
  const days = new Set();
  for (const base of bases) {
    let day = base;
    if (r.back) {
      if (r.backCountsOmits) { for (let steps = 0, guard = 0; steps < r.back && guard < MAX_BACK * 2; guard++) { day--; if (!omitted(day)) steps++; } }
      else day -= r.back;
    }
    if (omitted(day)) {
      if (r.mode === 'SKIP') continue;
      const step = r.mode === 'BEFORE' ? -1 : r.mode === 'AFTER' ? 1 : 0;
      for (let guard = 0; step && omitted(day) && guard < 366; guard++) day += step;
    }
    if ((r.from !== undefined && day < r.from) || (r.until !== undefined && day > r.until)) continue;
    if (day >= window.from && day < window.to) days.add(day);
  }
  return [...days].sort((a, b) => a - b);
}

// The calendar text of a reminder on a given day: %" selects the calendar
// part, and % substitutions take their calendar-mode values.
function bodyText(r, day, line, report) {
  let body = r.body;
  const quote = body.indexOf('%"');
  if (quote >= 0) { const close = body.indexOf('%"', quote + 2); body = close >= 0 ? body.slice(quote + 2, close) : body.slice(quote + 2); }
  const parts = partsFromDay(day), name = WEEKDAYS[weekday(day)], month = MONTHS[parts.month - 1];
  const title = word => word[0].toUpperCase() + word.slice(1);
  const ordinal = n => (n % 100 >= 11 && n % 100 <= 13) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  const values = {
    a: 'today', b: 'today', c: 'today', e: 'today', f: 'today', g: 'today', i: 'today', j: 'today', k: 'today', l: 'today', u: 'today', v: 'today',
    d: String(parts.day), m: title(month), n: String(parts.month), r: pad(parts.day), t: pad(parts.month), y: String(parts.year), z: pad(parts.year % 100),
    w: title(name), s: ordinal(parts.day), o: '', p: 's', q: "s'", x: '0', '!': 'is', '?': 'are', '%': '%', _: ' ',
  };
  if (r.time !== null) Object.assign(values, { 2: `at ${twelveHour(r.time)}`, 3: `at ${formatTime(r.time)}` });
  return body.replace(/%(.)/gs, (whole, code) => {
    const lower = code.toLowerCase();
    if (Object.hasOwn(values, lower)) { const value = values[lower]; return code !== lower && value ? value[0].toUpperCase() + value.slice(1) : value; }
    if ('1@#23'.includes(code)) { report(line, 'info', `%${code} depends on the current time and is left out.`); return ''; }
    return whole;
  }).replace(/\s+/g, ' ').trim();
}

function emit(r, day, source, events, dateImages, line, report) {
  const text = bodyText(r, day, line, report);
  if (r.kind === 'SPECIAL' && r.special === 'IMAGE') {
    const [url, ...alt] = text.split(' ');
    if (!url) { report(line, 'error', 'SPECIAL IMAGE needs a URL.'); return; }
    dateImages.push({ date: formatDay(day), url, alt: alt.join(' ') || `Image for ${formatDay(day)}`, source });
    return;
  }
  let title = text, color = null;
  if (r.kind === 'SPECIAL') {
    const match = /^(\d{1,3}) (\d{1,3}) (\d{1,3})(?: (.*))?$/.exec(text);
    if (!match || [match[1], match[2], match[3]].some(value => +value > 255)) { report(line, 'error', 'SPECIAL COLOR needs red, green and blue values from 0 to 255.'); return; }
    color = '#' + [match[1], match[2], match[3]].map(value => (+value).toString(16).padStart(2, '0')).join('');
    title = match[4] ?? '';
  }
  const start = day * MINUTES_PER_DAY + (r.time ?? 0);
  events.push({
    id: `line-${source.line}@${formatDay(day)}`, title: title || '(untitled)', description: r.info.join('\n'), tags: r.tags, color,
    start: r.time === null ? formatDay(day) : formatMinutes(start, false),
    end: r.time !== null && r.duration ? formatMinutes(start + r.duration, false) : null, source,
  });
}
