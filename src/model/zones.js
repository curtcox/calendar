import { dayFromParts, formatDay, formatTime } from './dates.js';
// Wall-clock ↔ instant conversion for IANA zones through Intl, used when an
// iCalendar TZID has no VTIMEZONE in the file. Results are in the viewer's zone.
const WINDOWS_ZONES = {
  'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago', 'Mountain Standard Time': 'America/Denver',
  'Pacific Standard Time': 'America/Los_Angeles', 'GMT Standard Time': 'Europe/London', 'W. Europe Standard Time': 'Europe/Berlin',
  'Central Europe Standard Time': 'Europe/Budapest', 'Romance Standard Time': 'Europe/Paris', 'FLE Standard Time': 'Europe/Helsinki',
  'Tokyo Standard Time': 'Asia/Tokyo', 'China Standard Time': 'Asia/Shanghai', 'India Standard Time': 'Asia/Kolkata',
  'AUS Eastern Standard Time': 'Australia/Sydney', 'UTC': 'UTC',
};
const formatters = new Map();
function formatter(zone) {
  if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  return formatters.get(zone);
}
// Returns an IANA name Intl accepts, or null.
export function resolveZone(tzid) {
  if (typeof tzid !== 'string' || !tzid) return null;
  const name = WINDOWS_ZONES[tzid] ?? tzid.replace(/^\/(?:[^/]+\/){0,2}?(?=[A-Z][a-z]+\/)/, ''); // strip "/mozilla.org/20070129_1/" style prefixes
  try { formatter(name); return name; } catch { return null; }
}
function offsetMinutes(utcMillis, zone) {
  const parts = Object.fromEntries(formatter(zone).formatToParts(new Date(utcMillis)).map(part => [part.type, part.value]));
  const asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUTC - Math.floor(utcMillis / 1000) * 1000) / 60000);
}
// Wall time in `zone` → UTC milliseconds. Gaps resolve forward, overlaps to the earlier instant.
export function wallToUTC({ year, month, day, hour, minute, second = 0 }, zone) {
  const guess = Date.UTC(year, month - 1, day, hour, minute, second);
  let utc = guess - offsetMinutes(guess, zone) * 60000;
  const second_ = guess - offsetMinutes(utc, zone) * 60000;
  if (second_ !== utc) utc = Math.min(utc, second_);
  return utc;
}
// UTC milliseconds → the viewer's floating 'YYYY-MM-DDTHH:MM'.
export function localStamp(utcMillis) {
  const date = new Date(utcMillis);
  return `${formatDay(dayFromParts(date.getFullYear(), date.getMonth() + 1, date.getDate()))}T${formatTime(date.getHours() * 60 + date.getMinutes())}`;
}
