import { FORMAT_IDS } from './formats/registry.js';
// The calendar document: text source plus app-owned presentation choices.
// Envelope `format` is kit metadata, so the language choice lives in `calendar`.
export const LAYOUTS = Object.freeze(['month', 'agenda', 'year', 'week', 'timeline']);
export const DEFAULTS = Object.freeze({ format: 'auto', layout: 'month', anchor: null, weekStart: 1 });
const ANCHOR = /^\d{4}-(?:0[1-9]|1[0-2])$/;

export function normalize(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('A calendar document must be an object.');
  if (typeof value.src !== 'string') throw new Error('Source must be text.');
  const input = value.calendar ?? {};
  if (typeof input !== 'object' || Array.isArray(input)) throw new Error('Calendar settings must be an object.');
  const calendar = { ...DEFAULTS };
  if (input.format !== undefined) {
    if (!FORMAT_IDS.includes(input.format)) throw new Error(`Unknown calendar format: ${String(input.format)}.`);
    calendar.format = input.format;
  }
  if (input.layout !== undefined) {
    if (!LAYOUTS.includes(input.layout)) throw new Error(`Unknown calendar layout: ${String(input.layout)}.`);
    calendar.layout = input.layout;
  }
  if (input.anchor !== undefined && input.anchor !== null) {
    if (typeof input.anchor !== 'string' || !ANCHOR.test(input.anchor)) throw new Error('Calendar anchor must be YYYY-MM.');
    calendar.anchor = input.anchor;
  }
  if (input.weekStart !== undefined) {
    if (input.weekStart !== 0 && input.weekStart !== 1) throw new Error('Week start must be 0 (Sunday) or 1 (Monday).');
    calendar.weekStart = input.weekStart;
  }
  return { src: value.src, calendar };
}
export const isDefault = doc => Object.entries(DEFAULTS).every(([key, value]) => doc.calendar[key] === value);
