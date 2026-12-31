import { dayFromParts } from './model/dates.js';
import { renderMonth } from './render/month.js';
import { renderAgenda } from './render/agenda.js';
import { renderTimeline } from './render/timeline.js';
// The one table of layouts: what a document may name, in the order the menu shows.
// `step` is what Previous and Next move by, and what the heading names. `window` is
// the days a layout needs parsed, from the anchor month and its six-week grid.
// `goals` says whether the month's goals are listed above it. A layout without
// `render` is planned: its documents are valid, and are drawn as FALLBACK with a note.
// Renderers touch the DOM only when called, so the worker and Node can load this.
const gridWindow = (month, grid) => ({ fromDay: grid[0][0], toDay: grid.at(-1).at(-1) + 1 });
const yearWindow = month => ({ fromDay: dayFromParts(month.year, 1, 1), toDay: dayFromParts(month.year + 1, 1, 1) });
export const LAYOUTS = Object.freeze([
  { id: 'month', label: 'Month', step: 'month', window: gridWindow, goals: true, render: renderMonth },
  { id: 'agenda', label: 'Agenda', step: 'month', window: gridWindow, goals: true, render: renderAgenda },
  { id: 'year', label: 'Year' },
  { id: 'week', label: 'Week' },
  { id: 'timeline', label: 'Timeline', step: 'year', window: yearWindow, goals: false, render: renderTimeline },
].map(Object.freeze));
export const LAYOUT_IDS = Object.freeze(LAYOUTS.map(layout => layout.id));
const FALLBACK = 'month';
export const STEP_MONTHS = Object.freeze({ month: 1, year: 12 });
export const layoutOf = id => LAYOUTS.find(layout => layout.id === id);
// The layout that draws a document which names `id`.
export const drawnLayout = id => layoutOf(id)?.render ? layoutOf(id) : layoutOf(FALLBACK);
