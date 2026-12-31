import { h } from './dom.js';
import { layoutOf } from '../layouts.js';
import { dayName, renderGoals } from './shared.js';
// Renders a pipeline model into the calendar panel, with diagnostics below.
export function renderView(model, container) {
  const notes = [], drawn = layoutOf(model.renderedLayout);
  if (model.layout !== model.renderedLayout) notes.push(h('p', { className: 'cal-note', role: 'note' }, `The ${layoutOf(model.layout).label} layout is not available yet; showing ${drawn.label}.`));
  const diagnostics = model.diagnostics.length ? h('ul', { className: 'cal-diagnostics', 'aria-label': 'Problems' }, model.diagnostics.map(item =>
    h('li', { className: `cal-diagnostic is-${item.severity}` }, item.line
      ? h('button', { type: 'button', dataset: { line: String(item.line), endLine: String(item.line) } }, `Line ${item.line}: ${item.message}`)
      : item.message))) : null;
  container.replaceChildren(...[...notes, model.title ? h('h3', { className: 'cal-doc-title' }, model.title) : null, drawn.goals ? renderGoals(model) : null, drawn.render(model), diagnostics].filter(Boolean));
  Object.assign(container.dataset, { format: model.format, layout: model.layout, renderedLayout: model.renderedLayout, anchor: model.anchor });
  return { title: dayName(model.monthStart, drawn.step === 'year' ? { year: 'numeric' } : { month: 'long', year: 'numeric' }), step: drawn.step };
}
