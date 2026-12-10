// One parse at a time in a module worker, with an AbortSignal and a deadline.
// A cancelled or late job terminates the worker; the next job starts a fresh one,
// so a stale result can never be applied.
export function createCalendarWorker({ url = new URL('./workers/calendar.worker.js', import.meta.url), deadline = 5000, Worker: WorkerClass = globalThis.Worker } = {}) {
  let worker = null, nextId = 0;
  const reset = () => { worker?.terminate(); worker = null; };
  function request(payload, signal) {
    if (signal?.aborted) return Promise.reject(new DOMException('Cancelled', 'AbortError'));
    worker ??= new WorkerClass(url, { type: 'module', name: 'calendars-parse' });
    const id = ++nextId, current = worker;
    return new Promise((resolve, reject) => {
      const done = () => { clearTimeout(timer); signal?.removeEventListener('abort', abort); current.removeEventListener('message', message); current.removeEventListener('error', failure); };
      const abort = () => { done(); reset(); reject(new DOMException('Cancelled', 'AbortError')); };
      const timer = setTimeout(() => { done(); reset(); reject(new Error(`Rendering took longer than ${deadline / 1000} seconds and was stopped.`)); }, deadline);
      const message = ({ data }) => { if (data?.id !== id) return; done(); data.error ? reject(new Error(data.error)) : resolve(data.model); };
      const failure = event => { done(); reset(); event.preventDefault?.(); reject(new Error(event.message || 'The calendar worker failed to start.')); };
      signal?.addEventListener('abort', abort, { once: true });
      current.addEventListener('message', message); current.addEventListener('error', failure);
      current.postMessage({ id, ...payload });
    });
  }
  const build = (doc, { today, signal } = {}) => request({ doc, today }, signal);
  // Converts doc to the target format over options.fromDay … options.toDay.
  const convert = (doc, target, options, { signal } = {}) => request({ kind: 'convert', doc, target, options }, signal);
  return { build, convert, terminate: reset };
}
