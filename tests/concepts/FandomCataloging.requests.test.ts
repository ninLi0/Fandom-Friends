/**
 * Fandom requests as moderators see them: the pending ones, oldest first, and marking one handled.
 * The catalog search itself is tested through HTTP in Fandoms.http.test.ts.
 */
import { describe, expect, test } from "bun:test";
import type { FandomCatalog } from "../../src/catalog/wikidata.ts";
import { FandomCataloging, type FandomRequestId, RequestNotFound } from "../../src/concepts/FandomCataloging/FandomCataloging.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const emptyCatalog: FandomCatalog = { search: async () => [], get: async () => undefined };

/** A cataloging concept whose clock moves one minute each time it is read. */
function cataloging() {
  let minute = 0;
  return new FandomCataloging(database(), emptyCatalog, "FandomCataloging", () => new Date(Date.UTC(2026, 11, 2, 12, minute++)));
}

const at = (minute: number) => new Date(Date.UTC(2026, 11, 2, 12, minute));
/** A request's identity: its name, normalized. */
const id = (key: string) => key as FandomRequestId;

describe("FandomCataloging requests", () => {
  test("pending requests are listed oldest first; one marked handled leaves the list", async () => {
    const concept = cataloging();
    expect(await concept._pending({})).toEqual([]);
    await concept.request({ name: "  Dungeon   Meshi " });
    await concept.request({ name: "Bocchi the Rock!" });
    expect(await concept._pending({})).toEqual([
      { request: id("dungeon meshi"), name: "Dungeon Meshi", requestedAt: at(0) },
      { request: id("bocchi the rock!"), name: "Bocchi the Rock!", requestedAt: at(1) },
    ]);

    expect(await concept.handle({ request: id("dungeon meshi") })).toEqual({ request: id("dungeon meshi") });
    expect((await concept._pending({})).map(({ name }) => name)).toEqual(["Bocchi the Rock!"]);
  });

  test("asking again for a pending work keeps the first request", async () => {
    const concept = cataloging();
    await concept.request({ name: "Dungeon Meshi" });
    await concept.request({ name: "DUNGEON MESHI" });
    expect(await concept._pending({})).toEqual([{ request: id("dungeon meshi"), name: "Dungeon Meshi", requestedAt: at(0) }]);
  });

  test("asking again for a handled work makes it pending again, as asked the second time", async () => {
    const concept = cataloging();
    await concept.request({ name: "Dungeon Meshi" });
    await concept.handle({ request: id("dungeon meshi") });
    await concept.request({ name: "dungeon meshi" });
    const [pending] = await concept._pending({});
    expect(pending).toMatchObject({ request: id("dungeon meshi"), name: "dungeon meshi" });
    expect(pending!.requestedAt.getTime()).toBeGreaterThan(at(0).getTime());
  });

  test("handling an unknown request, or one already handled, is refused", async () => {
    const concept = cataloging();
    const unknown = await refusal(() => concept.handle({ request: id("nothing") }));
    expect(unknown).toBeInstanceOf(RequestNotFound);
    expect(unknown.message).toBe("There is no such pending request.");

    await concept.request({ name: "Dungeon Meshi" });
    await concept.handle({ request: id("dungeon meshi") });
    expect(await refusal(() => concept.handle({ request: id("dungeon meshi") }))).toBeInstanceOf(RequestNotFound);
  });
});
