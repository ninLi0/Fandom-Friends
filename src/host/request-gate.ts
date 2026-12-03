/**
 * Ordinary requests may run together. A rare exclusive operation waits for all
 * earlier requests and delays later ones until it settles. This is an in-process
 * gate; a deployment with multiple server processes needs a distributed gate.
 */
export function createRequestGate() {
  let lastExclusive: Promise<void> = Promise.resolve();
  const shared = new Set<Promise<void>>();

  function run<T>(exclusive: boolean, action: () => Promise<T>): Promise<T> {
    const ready = exclusive ? Promise.all([lastExclusive, ...shared]) : lastExclusive;
    const result = ready.then(action);
    // Track settlement, including refusal or failure, so no request wedges the queue.
    const settled = result.then(() => undefined, () => undefined);
    if (exclusive) lastExclusive = settled;
    else {
      shared.add(settled);
      void settled.then(() => { shared.delete(settled); });
    }
    return result;
  }

  return { run };
}
