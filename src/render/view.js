import { h } from './dom.js';
import { renderMonth } from './month.js';
import { renderAgenda } from './agenda.js';
import { renderTimeline } from './timeline.js';
import { dayName, renderGoals } from './shared.js';
// Renders a pipeline model into the calendar panel, with diagnostics below.
const LAYOUT_NAMES = { month: 'Month', agenda: 'Agenda', year: 'Year', week: 'Week', timeline: 'Timeline' };
export function renderView(model, container) {
  const notes = [];
  if (model.layout !== model.renderedLayout) notes.push(h('p', { className: 'cal-note', role: 'note' }, `The ${LAYOUT_NAMES[model.layout]} layout is not available yet; showing ${LAYOUT_NAMES[model.renderedLayout]}.`));
  const body = model.renderedLayout === 'agenda' ? renderAgenda(model) : model.renderedLayout === 'timeline' ? renderTimeline(model) : renderMonth(model);
  const diagnostics = model.diagnostics.length ? h('ul', { className: 'cal-diagnostics', 'aria-label': 'Problems' }, model.diagnostics.map(item =>
    h('li', { className: `cal-diagnostic is-${item.severity}` }, item.line
      ? h('button', { type: 'button', dataset: { line: String(item.line), endLine: String(item.line) } }, `Line ${item.line}: ${item.message}`)
      : item.message))) : null;
  container.replaceChildren(...[...notes, model.title ? h('h3', { className: 'cal-doc-title' }, model.title) : null, model.renderedLayout === 'timeline' ? null : renderGoals(model), body, diagnostics].filter(Boolean));
  Object.assign(container.dataset, { format: model.format, layout: model.layout, renderedLayout: model.renderedLayout, anchor: model.anchor });
  if (model.renderedLayout === 'timeline') return { title: dayName(model.window.fromDay, { year: 'numeric' }), step: 'year' };
  return { title: dayName(model.monthStart, { month: 'long', year: 'numeric' }), step: 'month' };
}
