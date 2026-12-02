import type { Collection, Db } from "mongodb";

export interface ContactLink { label: string; url: string }
export interface ContactDetails { links: ContactLink[]; discord: string }
interface ContactDocument extends ContactDetails { _id: string }

export class InvalidContactLinks extends Error {}
export class InvalidContactUrl extends Error {}
export class InvalidDiscord extends Error {}

/** Stores contact methods independently of accounts, public bios, or matching. */
export class Contacting<Owner extends string = string> {
  private readonly details: Collection<ContactDocument>;

  constructor(database: Db, name = "Contacting") {
    this.details = database.collection(`${name.toLowerCase()}.details`);
  }

  async set({ owner, links, discord }: { owner: Owner; links: ContactLink[]; discord: string }) {
    if (!Array.isArray(links) || links.length > 5 || links.some((link) =>
      !link || typeof link.label !== "string" || !link.label.trim() || link.label.trim().length > 40 || /[\u0000-\u001f\u007f]/u.test(link.label),
    )) throw new InvalidContactLinks("Add up to five links, each with a label of 1 to 40 characters.");

    const normalized = links.map(({ label, url }) => {
      const invalid = () => new InvalidContactUrl("Use a full https:// profile URL without spaces or embedded login details.");
      if (typeof url !== "string" || url.length > 2048 || !/^https:\/\//i.test(url) || /[\s\u0000-\u001f\u007f]/u.test(url)) throw invalid();
      let parsed: URL;
      try { parsed = new URL(url); } catch { throw invalid(); }
      if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password || parsed.href.length > 2048) throw invalid();
      return { label: label.trim(), url: parsed.href };
    });
    if (typeof discord !== "string" || discord.trim().length > 64 || /[\s\u0000-\u001f\u007f]/u.test(discord.trim())) {
      throw new InvalidDiscord("Use a Discord username of at most 64 characters, without spaces.");
    }
    if (!normalized.length && !discord.trim()) await this.details.deleteOne({ _id: owner });
    else await this.details.updateOne({ _id: owner }, { $set: { links: normalized, discord: discord.trim() } }, { upsert: true });
    return { owner };
  }

  async _get({ owner }: { owner: Owner }): Promise<ContactDetails> {
    const found = await this.details.findOne({ _id: owner });
    return { links: found?.links ?? [], discord: found?.discord ?? "" };
  }
}
