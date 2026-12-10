import { buildModel } from '../pipeline.js';
import { convert } from '../convert/index.js';
// Parses, expands and converts off the main thread. The client terminates this
// worker on cancellation or deadline, so a runaway parse never blocks the editor.
self.onmessage = async ({ data }) => {
  try {
    const result = data.kind === 'convert'
      ? await convert(data.doc, data.target, data.options)
      : await buildModel(data.doc, { today: data.today });
    self.postMessage({ id: data.id, model: result });
  } catch (error) { self.postMessage({ id: data.id, error: String(error?.message ?? error) }); }
};
