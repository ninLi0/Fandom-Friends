/** Frontend view types retained from local MVP commit 89c72bf. */
import type { CommonsPictureResult } from "../catalog/commons.ts";
import type { CatalogPicture } from "../catalog/wikidata.ts";
import type { BioPicture } from "../pictures.ts";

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

export function canChooseTagArtwork(id: string): boolean {
  return isSourcedFandom(id) || isSourcedCharacter(id);
}

export interface Tag { id: string; name: string; category: Category; aliases: string[]; parents: string[]; picture?: CatalogPicture | null }

/** The category heading already identifies characters on the bio card. */
export function cardTagLabel(tag: Tag): string {
  return tag.category === 'character' ? tag.name.replace(/\s+\(character\)$/i, '') : tag.name;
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
export interface PublicCard { handle: string; displayName: string; note: string; tagIds: string[]; starredTagIds?: string[]; boundaries?: string[]; pictures?: BioPicture[]; look: Look; listed: boolean }
