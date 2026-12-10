/**
 * The sign-in page checks a new account's username and password before sending them, and shows a username or password
 * refusal under its field (src/web/pages/sign-in.ts). These tests hold the page's checks to the server's own rules.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { reason, type Refusal } from "../../src/web/api.ts";
import { setLanguage } from "../../src/web/i18n.ts";
import { refusalField, registrationProblems } from "../../src/web/pages/sign-in.ts";
import { startApp } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();

afterEach(() => setLanguage("en"));

describe("sign-in field checks", () => {
  test("the page refuses exactly the usernames and passwords that registration refuses, in the same words", async () => {
    const { visitor } = await startApp(database());
    const usernames = ["ab", "abc", "a".repeat(32), "b".repeat(33), "has space", "émile", "under_score-ok", ""];
    const passwords = ["1234567", "12345678", "x".repeat(128), "x".repeat(129), "😀😀😀😀", ""];
    let fresh = 0;
    for (const username of usernames) {
      for (const password of passwords) {
        // A username that registers once is taken afterwards, so each valid one ends in a fresh number, keeping its length.
        const suffix = String(fresh++);
        const name = /^[A-Za-z0-9_-]{3,32}$/.test(username) ? username.slice(0, username.length - suffix.length) + suffix : username;
        const problems = registrationProblems({ username: name, password });
        const answer = await visitor("/auth/register", { username: name, password });
        const label = JSON.stringify({ username: name, password: password.length });
        if (!problems.username && !problems.password) {
          expect(answer.status, label).toBe(200);
          continue;
        }
        expect(answer.status, label).toBe(400);
        if (answer.body.code === undefined) {
          // Over-long credentials stop at the request check, whose sentence names no field; the page names the field.
          expect(answer.body.detail, label).toContain("username and password must be bounded strings");
          if (name.length > 32) expect(problems.username?.code, label).toBe("INVALID_USERNAME");
          if (password.length > 128) expect(problems.password?.code, label).toBe("WEAK_PASSWORD");
          continue;
        }
        // The server stops at the first rule broken; the page shows every one, the username's first.
        const first = (problems.username ?? problems.password)!;
        expect(answer.body.code, label).toBe(first.code);
        expect(answer.body.detail, label).toBe(first.detail);
        for (const language of ["en", "zh-Hans"] as const) {
          setLanguage(language);
          expect(reason(first), label).toBe(reason(answer.body as Refusal));
        }
        setLanguage("en");
      }
    }
  });

  test("username and password refusals belong to their fields; other refusals use the page-wide line", async () => {
    const { visitor } = await startApp(database());
    await visitor("/auth/register", { username: "mika", password: "correct horse" });

    const taken = await visitor("/auth/register", { username: "mika", password: "another password" });
    expect(taken.body.code).toBe("USERNAME_TAKEN");
    expect(refusalField(taken.body.code)).toBe("username");

    const wrong = await visitor("/auth/sign-in", { username: "mika", password: "wrong horse" });
    expect(wrong.body.code).toBe("INVALID_CREDENTIALS");
    expect(refusalField(wrong.body.code)).toBe("password");

    const unknown = await visitor("/auth/sign-in", { username: "nobody", password: "correct horse" });
    expect(refusalField(unknown.body.code)).toBe("password");

    expect(refusalField("INVALID_USERNAME")).toBe("username");
    expect(refusalField("WEAK_PASSWORD")).toBe("password");
    expect(refusalField(undefined)).toBeUndefined();
    expect(refusalField("NOT_SIGNED_IN")).toBeUndefined();
  });

  test("a new account's problems are found at both fields at once", () => {
    expect(Object.keys(registrationProblems({ username: "a b", password: "short" }))).toEqual(["username", "password"]);
    expect(registrationProblems({ username: "mika", password: "long enough" })).toEqual({});
  });
});
