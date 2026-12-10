import { parseCalendar } from '../pipeline.js';
import { collect } from './collect.js';
import { serialize as markwhen } from './markwhen.js';
import { serialize as remind } from './remind.js';
import { serialize as calendartxt } from './calendartxt.js';
import { serialize as ical } from './ical.js';
// Converts a document to another format over a period of days. The result is
// text plus the list of things the target could not carry over.
export const SERIALIZERS = Object.freeze({ markwhen, remind, calendartxt, ical });

export async function convert(doc, target, { fromDay, toDay, zone = 'UTC', stamp = '19700101T000000Z' }) {
  if (!Object.hasOwn(SERIALIZERS, target)) throw new Error(`Cannot convert to ${target}.`);
  const parsed = await parseCalendar(doc, { fromDay, toDay });
  const problems = [...parsed.calendar.diagnostics, ...parsed.expanded.diagnostics].filter(item => item.severity === 'error').length;
  const result = SERIALIZERS[target](collect({ calendar: parsed.calendar, occurrences: parsed.expanded.occurrences }, { fromDay, toDay }), { zone, stamp });
  if (problems) result.losses.unshift(`${problems} line${problems > 1 ? 's' : ''} with errors in the source were not converted`);
  return { from: parsed.format, to: target, ...result };
}
