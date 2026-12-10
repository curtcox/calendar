// Format metadata and dependency-free detection. Parsers live in parsers.js;
// each format registers here, in its guide, its examples and its tests together.
export const FORMATS = Object.freeze([
  { id: 'markwhen', label: 'Markwhen', extensions: ['mw'] },
  { id: 'remind', label: 'Remind', extensions: ['rem'] },
  { id: 'calendartxt', label: 'Calendar.txt', extensions: ['txt'] },
  { id: 'ical', label: 'iCalendar', extensions: ['ics', 'ical'] },
]);
export const FORMAT_IDS = Object.freeze(['auto', ...FORMATS.map(format => format.id)]);
export const formatLabel = id => FORMATS.find(format => format.id === id)?.label ?? 'Auto';

// Calendar.txt day lines ("2027-03-01 w09 Mon") and goal lines ("2027-03-01 w09  …", "2027-03  …", "2027  …").
const CALENDAR_TXT = /^(?:\d{4}-\d\d-\d\d[ \t]+w\d\d(?:[ \t]|$)|\d{4}(?:-\d\d)?[ \t]{2,}\S)/u;
const REMIND = /^\s*(?:REM|OMIT|SET|FSET|PUSH-OMIT-CONTEXT|POP-OMIT-CONTEXT|IF|BANNER|MSG)\b/i;

// Order matters: iCalendar is unambiguous, Calendar.txt day lines are strict,
// Remind keywords next, and Markwhen accepts nearly any text.
export function detect(src) {
  const lines = src.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#') && !line.startsWith('//'));
  if (/^\s*BEGIN:VCALENDAR\s*$/im.test(src)) return 'ical';
  if (lines.length && lines.filter(line => CALENDAR_TXT.test(line)).length >= Math.ceil(lines.length / 2)) return 'calendartxt';
  if (lines.some(line => REMIND.test(line))) return 'remind';
  return 'markwhen';
}
export const resolveFormat = (format, src) => format === 'auto' ? detect(src) : format;
