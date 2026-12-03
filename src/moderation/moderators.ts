/**
 * Who the moderators are: the usernames in the MODERATORS setting, separated by commas.
 *
 * The list is applied on every start, so it is the one place moderators are named: a name added to it gains the
 * role, and a name removed from it loses the role. A name with no account yet holds the role as soon as someone
 * registers that username, because an account is its username.
 */
import type { Instances } from "../assembly.ts";

export const moderatorRole = "moderator" as const;

/** The same rule Authenticating holds a username to. */
const username = /^[A-Za-z0-9_-]{3,32}$/;

/** The usernames in a MODERATORS value, each once, and the entries that cannot be usernames. */
export function moderatorNames(value: string | undefined): { names: string[]; skipped: string[] } {
  const entries = (value ?? "").split(",").map((entry) => entry.trim()).filter((entry) => entry !== "");
  return {
    names: [...new Set(entries.filter((entry) => username.test(entry)))],
    skipped: entries.filter((entry) => !username.test(entry)),
  };
}

/** Grants the role to every listed name and revokes it from everyone else. */
export async function applyModerators({ Granting }: Pick<Instances, "Granting">, names: readonly string[]) {
  const current = new Set((await Granting._holders({ role: moderatorRole })).map(({ user }) => user));
  const granted = names.filter((name) => !current.has(name));
  const revoked = [...current].filter((name) => !names.includes(name));
  for (const user of granted) await Granting.grant({ user, role: moderatorRole });
  for (const user of revoked) await Granting.revoke({ user, role: moderatorRole });
  return { granted, revoked };
}
