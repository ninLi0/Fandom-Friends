/** Frontend view types retained from local MVP commit 89c72bf. */
import type { CommonsPictureResult } from "../catalog/commons.ts";
import type { CatalogPicture } from "../catalog/wikidata.ts";
import type { BioPicture } from "../pictures.ts";
import { tagLabel } from "./i18n.ts";

export type { CatalogPicture } from "../catalog/wikidata.ts";

export type Category = 'fandom' | 'character' | 'pairing' | 'interest';
/** Imported works have catalog identities independent of the team's starter tag names. */
export function isSourcedFandom(id: string): boolean {
  return id.startsWith("source:wikidata:");
}

export function isSourcedPairing(id: string): boolean {
  return id.startsWith("source:pairing:");
}

export function isSourcedCharacter(id: string): boolean {
  return id.startsWith("source:wikidata-character:");
}

/** Every fandom and character tag, built in or imported, can take a picture from AniList or Wikimedia Commons. */
export function canChooseTagArtwork(tag: Pick<Tag, "category">): boolean {
  return tag.category === "fandom" || tag.category === "character";
}

export interface Tag {
  id: string;
  name: string;
  zhName?: string | null;
  category: Category;
  aliases: string[];
  parents: string[];
  parentLabels?: { name: string; zhName?: string | null }[];
  picture?: CatalogPicture | null;
}

/** The category heading already identifies characters on the bio card. */
export function cardTagLabel(tag: Tag): string {
  const label = tagLabel(tag.name, tag.zhName);
  return tag.category === 'character' ? label.replace(/\s+\(character\)$/i, '') : label;
}

export interface Template { id: string; name: string; layout: string; font: string; palette: string }
export interface Catalog { tags: Tag[]; templates: Template[]; fonts: string[]; palettes: string[] }
export interface User { id: string; username: string; handle: string | null }
export interface Look { template: string; layout: string; font: string; palette: string }
export interface Bio {
  artwork: ReadonlyMap<string, CommonsPictureResult>;
  id: string; name: string; displayName: string; note: string; tagIds: string[]; starredTagIds: string[]; boundaries: string[]; pictures: BioPicture[];
  templateId: string; font: string | null; palette: string | null; look: Look; updatedAt: string;
}
export interface Draft {
  artwork: Map<string, CommonsPictureResult>;
  id: string | null; name: string; displayName: string; note: string; tagIds: string[]; starredTagIds: string[]; boundaries: string[]; pictures: BioPicture[];
  templateId: string; font: string | null; palette: string | null;
}
export interface Publication { item: string; listed: boolean }
export interface PublicCard { handle: string; displayName: string; note: string; tagIds: string[]; starredTagIds?: string[]; boundaries?: string[]; pictures?: BioPicture[]; look: Look }
