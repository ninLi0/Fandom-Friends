import { expect, test } from "bun:test";
import { createRequestGate } from "../../src/host/request-gate.ts";

function signal() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}

test("ordinary requests overlap; deletion drains earlier requests and blocks later ones", async () => {
  const gate = createRequestGate();
  const firstStarted = signal(), secondStarted = signal(), deletionStarted = signal(), laterStarted = signal();
  const firstDone = signal(), secondDone = signal(), deletionDone = signal();
  const order: string[] = [];
  const first = gate.run(false, async () => { order.push("first"); firstStarted.resolve(); await firstDone.promise; });
  const second = gate.run(false, async () => { order.push("second"); secondStarted.resolve(); await secondDone.promise; });
  await Promise.all([firstStarted.promise, secondStarted.promise]);
  expect(order).toEqual(["first", "second"]);
  const deletion = gate.run(true, async () => { order.push("delete"); deletionStarted.resolve(); await deletionDone.promise; });
  const later = gate.run(false, async () => { order.push("later"); laterStarted.resolve(); });
  firstDone.resolve();
  await first;
  expect(order).toEqual(["first", "second"]);
  secondDone.resolve();
  await deletionStarted.promise;
  expect(order).toEqual(["first", "second", "delete"]);
  deletionDone.resolve();
  await Promise.all([second, deletion, laterStarted.promise, later]);
  expect(order).toEqual(["first", "second", "delete", "later"]);
});

test("a failed request releases its slot and a failed deletion releases queued requests", async () => {
  const gate = createRequestGate();
  const failingRead = gate.run(false, async () => { throw new Error("read failed"); });
  const failingDelete = gate.run(true, async () => { throw new Error("delete failed"); });
  const later = gate.run(false, async () => "still usable");
  const outcomes = await Promise.allSettled([failingRead, failingDelete, later]);
  expect(outcomes.map(row => row.status)).toEqual(["rejected", "rejected", "fulfilled"]);
  expect(await later).toBe("still usable");
  expect(await gate.run(true, async () => "retried deletion")).toBe("retried deletion");
});

test("two deletions and intervening reads keep arrival order", async () => {
  const gate = createRequestGate();
  const order: string[] = [];
  const jobs = [
    gate.run(true, async () => { order.push("delete 1"); }),
    gate.run(false, async () => { order.push("between"); }),
    gate.run(true, async () => { order.push("delete 2"); }),
    gate.run(false, async () => { order.push("after"); }),
  ];
  await Promise.all(jobs);
  expect(order).toEqual(["delete 1", "between", "delete 2", "after"]);
});
