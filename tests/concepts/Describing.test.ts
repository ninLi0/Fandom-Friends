import { describe, expect, test } from "bun:test";
import {
  DescribingConcept,
  InvalidDescriptionName,
  InvalidDescriptionText,
  InvalidBoundaries,
} from "../../src/concepts/Describing/Describing.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();

describe("Describing", () => {
  test("public boundary lists persist independently, normalize labels, and clear with their description", async () => {
    const descriptions = new DescribingConcept(database());
    expect(await descriptions._boundaries({ item: "first" })).toEqual({ boundaries: [] });
    await descriptions.setBoundaries({ item: "first", boundaries: [" Spoilers ", "spoilers", "Ship arguments"] });
    await descriptions.set({ item: "first", name: "Mika", text: "Hello" });
    const restored = new DescribingConcept(database());
    expect(await restored._boundaries({ item: "first" })).toEqual({ boundaries: ["Spoilers", "Ship arguments"] });
    expect(await restored._boundaries({ item: "second" })).toEqual({ boundaries: [] });
    await restored.setBoundaries({ item: "first", boundaries: [] });
    expect(await restored._get({ item: "first" })).toEqual({ name: "Mika", text: "Hello" });
    await restored.setBoundaries({ item: "first", boundaries: ["Spoilers"] });
    await restored.remove({ item: "first" });
    expect(await restored._boundaries({ item: "first" })).toEqual({ boundaries: [] });
  });

  test("invalid boundary lists leave saved boundaries unchanged", async () => {
    const descriptions = new DescribingConcept(database());
    await descriptions.setBoundaries({ item: "first", boundaries: ["Spoilers"] });
    for (const boundaries of [[""], ["   "], ["a".repeat(65)], ["two\nlines"], Array.from({ length: 11 }, (_, i) => String(i))]) {
      expect(await refusal(() => descriptions.setBoundaries({ item: "first", boundaries }))).toBeInstanceOf(InvalidBoundaries);
      expect(await descriptions._boundaries({ item: "first" })).toEqual({ boundaries: ["Spoilers"] });
    }
    const longest = Array.from({ length: 10 }, (_, i) => String(i).padEnd(64, "a"));
    await descriptions.setBoundaries({ item: "first", boundaries: longest });
    expect(await descriptions._boundaries({ item: "first" })).toEqual({ boundaries: longest });
  });

  test("bulk cleanup removes descriptions and boundaries for selected items only", async () => {
    const descriptions = new DescribingConcept(database());
    for (const item of ["first", "second", "retained"]) {
      await descriptions.set({ item, name: item, text: "Hello" });
      await descriptions.setBoundaries({ item, boundaries: ["Spoilers"] });
    }
    await descriptions.clearItems({ items: ["first", "second", "missing"] });
    await descriptions.clearItems({ items: ["first"] });
    expect(await descriptions._get({ item: "first" })).toEqual({ name: "", text: "" });
    expect(await descriptions._boundaries({ item: "second" })).toEqual({ boundaries: [] });
    expect(await descriptions._get({ item: "retained" })).toEqual({ name: "retained", text: "Hello" });
    expect(await descriptions._boundaries({ item: "retained" })).toEqual({ boundaries: ["Spoilers"] });
  });
  test("public details survive a new instance, revise together, and are independent between items", async () => {
    const descriptions = new DescribingConcept(database());
    expect(await descriptions._get({ item: "first" })).toEqual({ name: "", text: "" });
    await descriptions.set({ item: "first", name: "Mika", text: "Let’s trade sketches.\nフリーレン" });
    await descriptions.set({ item: "second", name: "Fern fan", text: "" });

    const restarted = new DescribingConcept(database());
    expect(await restarted._get({ item: "first" })).toEqual({ name: "Mika", text: "Let’s trade sketches.\nフリーレン" });
    await restarted.set({ item: "first", name: "Mika draws", text: "A new introduction." });
    expect(await descriptions._get({ item: "first" })).toEqual({ name: "Mika draws", text: "A new introduction." });
    expect(await descriptions._get({ item: "second" })).toEqual({ name: "Fern fan", text: "" });

    expect(await descriptions.remove({ item: "first" })).toEqual({ item: "first" });
    expect(await descriptions._get({ item: "first" })).toEqual({ name: "", text: "" });
    expect(await descriptions.remove({ item: "first" })).toEqual({ item: "first" });
    expect(await descriptions._get({ item: "second" })).toEqual({ name: "Fern fan", text: "" });
  });

  test("blank and excessive names and excessive notes leave saved details unchanged", async () => {
    const descriptions = new DescribingConcept(database());
    const before = { name: "Mika", text: "Saved introduction." };
    await descriptions.set({ item: "first", ...before });
    for (const name of ["", "  \n", "a".repeat(61)]) {
      expect(await refusal(() => descriptions.set({ item: "first", name, text: "Changed" }))).toBeInstanceOf(InvalidDescriptionName);
      expect(await descriptions._get({ item: "first" })).toEqual(before);
    }
    expect(await refusal(() => descriptions.set({ item: "first", name: "Changed", text: "a".repeat(281) }))).toBeInstanceOf(InvalidDescriptionText);
    expect(await descriptions._get({ item: "first" })).toEqual(before);

    const longest = { item: "first", name: "a".repeat(60), text: "b".repeat(280) };
    expect(await descriptions.set(longest)).toEqual({ item: "first" });
    expect(await descriptions.set(longest)).toEqual({ item: "first" });
    expect(await descriptions._get({ item: "first" })).toEqual({ name: longest.name, text: longest.text });
  });

  test("two concept instances keep separate descriptions", async () => {
    const bios = new DescribingConcept(database(), "BioDescriptions");
    const posts = new DescribingConcept(database(), "PostDescriptions");
    await bios.set({ item: "same", name: "Mika", text: "Bio" });
    await posts.set({ item: "same", name: "Post", text: "Post details" });
    await posts.remove({ item: "same" });
    expect(await bios._get({ item: "same" })).toEqual({ name: "Mika", text: "Bio" });
    expect(await posts._get({ item: "same" })).toEqual({ name: "", text: "" });
  });
});
