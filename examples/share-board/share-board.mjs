// One instance per fixed request and authorization context.
// read() must return parsed JSON or a promise for it.
export function shareInFlight(read) {
  if (typeof read !== 'function') throw new TypeError('Expected a read function');
  let pending;

  return async function readBoard(...args) {
    if (args.length) throw new TypeError('This board takes no arguments');
    if (!pending) {
      // Register the flight before calling read, even if it throws synchronously.
      pending = Promise.resolve()
        .then(() => read())
        .finally(() => { pending = undefined; });
    }
    return structuredClone(await pending);
  };
}
