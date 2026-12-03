import type { Collection, Db } from "mongodb";
import { isDuplicateKey } from "../../storage/mongo.ts";

export class RoleAlreadyHeld extends Error {}
export class RoleNotHeld extends Error {}
export class RoleRequired extends Error {}

/** One user holding one role. The pair is unique. */
interface GrantDocument<User, Role> {
  holder: User;
  role: Role;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Lets some users hold a role, so that work meant only for that role is kept to them. */
export class GrantingConcept<User extends string = string, Role extends string = string> {
  private readonly grants: Collection<GrantDocument<User, Role>>;
  private indexes: Promise<unknown> | undefined;

  constructor(database: Db, name = "Granting") {
    this.grants = database.collection(`${name.toLowerCase()}.grants`);
  }

  /** Creates the index once. If creating it fails, the next action tries again. */
  #ready() {
    this.indexes ??= this.grants.createIndex({ holder: 1, role: 1 }, { unique: true }).catch((error: unknown) => {
      this.indexes = undefined;
      throw error;
    });
    return this.indexes;
  }

  async #holds(user: User, role: Role): Promise<boolean> {
    return (await this.grants.countDocuments({ holder: user, role } as GrantDocument<User, Role>, { limit: 1 })) > 0;
  }

  async grant({ user, role }: { user: User; role: Role }) {
    await this.#ready();
    try {
      await this.grants.insertOne({ holder: user, role } as GrantDocument<User, Role>);
    } catch (error) {
      if (isDuplicateKey(error)) throw new RoleAlreadyHeld("The user already holds this role.");
      throw error;
    }
    return { user, role };
  }

  async revoke({ user, role }: { user: User; role: Role }) {
    const removed = await this.grants.deleteOne({ holder: user, role } as GrantDocument<User, Role>);
    if (removed.deletedCount === 0) throw new RoleNotHeld("The user does not hold this role.");
    return { user, role };
  }

  /** Removes every role the user holds, as when their account is deleted. Holding none is not a refusal. */
  async forget({ user }: { user: User }) {
    await this.grants.deleteMany({ holder: user } as GrantDocument<User, Role>);
    return { user };
  }

  /** Changes nothing. It exists so that a flow can stop, with a refusal, when the user lacks the role. */
  async confirm({ user, role }: { user: User; role: Role }) {
    if (!(await this.#holds(user, role))) throw new RoleRequired("This needs a role the user does not hold.");
    return { user, role };
  }

  async _holds({ user, role }: { user: User; role: Role }): Promise<{ held: boolean }> {
    return { held: await this.#holds(user, role) };
  }

  async _holders({ role }: { role: Role }): Promise<Array<{ user: User }>> {
    const rows = await this.grants.find({ role } as GrantDocument<User, Role>).toArray();
    return rows.map(({ holder }) => ({ user: holder })).sort((left, right) => compareText(left.user, right.user));
  }
}
