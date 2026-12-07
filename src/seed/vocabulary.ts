/**
 * The starter vocabulary: the tags, their other names, what lies under what, and the templates.
 *
 * The team maintains the characters and interests. At startup, apply.ts adds missing tags.
 * Editing a name here adds a new tag alongside the previous one.
 *
 * How the list is shaped:
 * - A fandom (a series) has nothing above it.
 * - A character lies under its series.
 * - An interest lies under the one tag "Interests".
 * Groups are placed between main tags only, never on another name of a tag.
 */
import { interestsGroup } from "./offered.ts";

// The fonts, color schemes, and layouts a look may use are in offered.ts, so the pages can import them alone.
export { fonts, interestsGroup, layouts, palettes } from "./offered.ts";

export interface SeedTag {
  /** The main name, shown on bios. Names in this file must all differ. */
  readonly name: string;
  /** Simplified Chinese display label for the same tag. */
  readonly zhName?: string;
  /** Other names that mean the same tag. Picking one adds the main tag. */
  readonly alsoCalled?: readonly string[];
  /** The main names of the broader tags this one lies directly under. */
  readonly under?: readonly string[];
}

export interface SeedCharacter extends SeedTag {
  /** A shorter pairing label when the character's tag needs disambiguation from the series. */
  readonly pairingName?: string;
}

export interface SeedTemplate {
  readonly name: string;
  readonly layout: string;
  readonly font: string;
  readonly palette: string;
  /** The template a bio shows before its owner picks one. Exactly one template has this. */
  readonly default?: true;
}

export const templates: readonly SeedTemplate[] = [
  { name: "Classic", layout: "Stacked", font: "Serif", palette: "Parchment", default: true },
  { name: "Side by side", layout: "Two columns", font: "Sans", palette: "Midnight" },
  { name: "Favorites first", layout: "Spotlight", font: "Rounded", palette: "Sakura" },
  // Keep existing alpha templates intact while restoring the MVP editor's choices.
  { name: "Convention poster", layout: "poster", font: "Sans", palette: "Ocean" },
  { name: "Side by side (MVP)", layout: "columns", font: "Serif", palette: "Sunset" },
  { name: "Quiet notes", layout: "minimal", font: "Mono", palette: "Forest" },
  { name: "Con badge", layout: "badge", font: "Sans", palette: "Sakura" },
  { name: "Snapshot", layout: "snapshot", font: "Serif", palette: "Parchment" },
  { name: "Ticket stub", layout: "ticket", font: "Mono", palette: "Midnight" },
];

const SERIES = "Frieren";

const INTERESTS = interestsGroup;

const character = (name: string, zhName: string, ...alsoCalled: string[]): SeedTag => ({ name, zhName, alsoCalled, under: [SERIES] });
const interest = (name: string, zhName: string, ...alsoCalled: string[]): SeedTag => ({ name, zhName, alsoCalled, under: [INTERESTS] });

/** The characters in the starter fandom. */
export const characters: readonly SeedCharacter[] = [
  // The elf's tag is disambiguated, while her existing pairing names stay "Frieren/...".
  { ...character("Frieren (character)", "芙莉莲", "フリーレン"), pairingName: "Frieren" },
  character("Fern", "菲伦", "フェルン"),
  character("Stark", "休塔尔克", "シュタルク"),
  character("Himmel", "辛美尔", "ヒンメル"),
  character("Heiter", "海塔", "ハイター"),
  character("Eisen", "艾泽", "アイゼン"),
  character("Sein", "赞因", "ザイン"),
  character("Flamme", "芙拉梅", "フランメ"),
  character("Serie", "赛丽艾", "ゼーリエ"),
  character("Übel", "尤贝尔", "Ubel", "ユーベル"),
  character("Land", "兰托", "ラント"),
  character("Denken", "邓肯", "デンケン"),
  character("Wirbel", "维亚贝鲁", "ヴィアベル"),
  character("Kanne", "康涅", "カンネ"),
  character("Lawine", "拉比涅", "ラヴィーネ"),
  character("Methode", "梅特蒂", "メトーデ"),
  character("Aura", "阿乌拉", "Aura the Guillotine", "アウラ"),
  character("Lügner", "琉古纳", "Lugner", "リュグナー"),
  character("Linie", "里尼厄", "リーニエ"),
  character("Kraft", "克拉伏特", "クラフト"),
  character("Mimic", "宝箱怪", "ミミック"),
];

export const tags: readonly SeedTag[] = [
  // The series.
  {
    name: SERIES,
    zhName: "葬送的芙莉莲",
    alsoCalled: ["Sousou no Frieren", "Frieren: Beyond Journey's End", "葬送のフリーレン"],
  },

  ...characters.map(({ pairingName: _pairingName, ...tag }) => tag),

  // Interests: what a person wants to do with other fans.
  { name: INTERESTS, zhName: "兴趣" },
  interest("Sketch swaps", "互绘", "Art trades"),
  interest("Episode discussions", "剧集讨论"),
  interest("Manga discussions", "漫画讨论"),
  interest("Fan art", "同人绘画", "Fanart"),
  interest("Fanfiction", "同人小说", "Fanfic"),
  interest("Cosplay", "角色扮演"),
  interest("Watch parties", "一起追番"),
  interest("Rewatch parties", "一起重温"),
  interest("Theories", "剧情考据"),
  interest("Edits and AMVs", "剪辑与动画音乐视频", "AMVs"),
  interest("Figure collecting", "手办收藏"),
];
