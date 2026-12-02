import { describe, expect, test } from "bun:test";
import { Contacting, InvalidContactLinks, InvalidContactUrl, InvalidDiscord } from "../../src/concepts/Contacting/Contacting.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const empty = { links: [], discord: "" };
const details = { links: [{ label: "Portfolio", url: "https://example.com/maya" }], discord: "maya.draws" };

describe("Contacting", () => {
  test("methods persist, replace together, remain independent, and can be cleared", async () => {
    const contacts = new Contacting(database());
    expect(await contacts._get({ owner: "maya" })).toEqual(empty);
    expect(await contacts.set({ owner: "maya", ...details })).toEqual({ owner: "maya" });
    await contacts.set({ owner: "jo", links: [], discord: "jo" });
    const restarted = new Contacting(database());
    expect(await restarted._get({ owner: "maya" })).toEqual(details);
    await restarted.set({ owner: "maya", links: [{ label: "  Art  ", url: "https://EXAMPLE.COM" }], discord: " maya.art " });
    expect(await contacts._get({ owner: "maya" })).toEqual({ links: [{ label: "Art", url: "https://example.com/" }], discord: "maya.art" });
    await contacts.set({ owner: "maya", ...empty });
    await contacts.set({ owner: "maya", ...empty });
    expect(await contacts._get({ owner: "maya" })).toEqual(empty);
    expect(await contacts._get({ owner: "jo" })).toEqual({ links: [], discord: "jo" });
  });

  test("unsafe or malformed URLs leave the entire previous set unchanged", async () => {
    const contacts = new Contacting(database());
    await contacts.set({ owner: "maya", ...details });
    for (const url of ["javascript:alert(1)", "data:text/html,hello", "http://example.com", "//example.com", "/profile", "https://", "https://user:secret@example.com", "https://example.com/with space", "https://example.com/line\nbreak", "https://example.com/" + "a".repeat(2048)]) {
      expect(await refusal(() => contacts.set({ owner: "maya", links: [details.links[0]!, { label: "Second", url }], discord: "changed" }))).toBeInstanceOf(InvalidContactUrl);
      expect(await contacts._get({ owner: "maya" })).toEqual(details);
    }
  });

  test("labels, link count, and usernames are bounded without requiring contact methods", async () => {
    const contacts = new Contacting(database());
    await contacts.set({ owner: "maya", ...details });
    for (const label of ["", "  ", "x".repeat(41), "Art\naccount"]) {
      expect(await refusal(() => contacts.set({ owner: "maya", links: [{ label, url: "https://example.com" }], discord: "" }))).toBeInstanceOf(InvalidContactLinks);
    }
    expect(await refusal(() => contacts.set({ owner: "maya", links: Array.from({ length: 6 }, () => details.links[0]!), discord: "" }))).toBeInstanceOf(InvalidContactLinks);
    for (const discord of ["x".repeat(65), "two names", "a\nb", "a\u0000b"]) {
      expect(await refusal(() => contacts.set({ owner: "maya", links: [], discord }))).toBeInstanceOf(InvalidDiscord);
    }
    expect(await contacts._get({ owner: "maya" })).toEqual(details);
    const maximum = { links: Array.from({ length: 5 }, (_, i) => ({ label: "x".repeat(40), url: `https://example.com/${i}` })), discord: "x".repeat(64) };
    await contacts.set({ owner: "maya", ...maximum });
    expect(await contacts._get({ owner: "maya" })).toEqual(maximum);
    const otherInstance = new Contacting(database(), "OtherContacts");
    expect(await otherInstance._get({ owner: "maya" })).toEqual(empty);
  });
});
