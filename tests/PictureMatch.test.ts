import { describe, expect, test } from "bun:test";
import { isCloseLabel } from "../src/web/picture-match.ts";

describe("isCloseLabel", () => {
  test("a spelling that differs by a letter still matches", () => {
    expect(isCloseLabel("Satoru Gojou", "Satoru Gojo")).toBe(true);
    expect(isCloseLabel("Satoru Gojo", "Satoru Gojo")).toBe(true);
  });

  test("a work's label that contains the name matches, without its (anime) or (manga)", () => {
    expect(isCloseLabel("Frieren: Beyond Journey’s End (anime)", "Frieren")).toBe(true);
    expect(isCloseLabel("Frieren: Beyond Journey’s End (manga)", "Frieren")).toBe(true);
    expect(isCloseLabel("Frieren (manga)", "Frieren")).toBe(true);
  });

  test("an unrelated result does not match", () => {
    expect(isCloseLabel("Arobrock", "Gandalf")).toBe(false);
  });

  test("a short name allows one letter of difference", () => {
    expect(isCloseLabel("Rem", "Rem")).toBe(true);
    expect(isCloseLabel("Ren", "Rem")).toBe(true);
    expect(isCloseLabel("Emilia", "Rem")).toBe(false);
  });

  test("a label of fewer than three letters inside the name does not count", () => {
    expect(isCloseLabel("Go", "Satoru Gojo")).toBe(false);
    expect(isCloseLabel("Gojo", "Satoru Gojo")).toBe(true);
  });
});
