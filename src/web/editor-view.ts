/** Editor markup taken from local MVP commit 89c72bf. */
import { CARD_COLOR_ROWS, paletteColor, swatchCheckColor } from "../client/color.ts";
import { catalogPictureCredit, catalogPictureImage, defaultTagPicture } from "./card-pictures.ts";
import { effectiveLook, escapeHtml as e, renderCard } from "./mvp-card.ts";
import { type Bio, type Catalog, type CatalogPicture, type Category, type Draft, type Publication, type Tag, type User } from "./mvp-types.ts";
import { fandomList } from "./tag-picker.ts";
import { starterTagLabel, tagLabel, t } from "./i18n.ts";

/** `label` names a category in the suggestion list; `title` heads a person's chosen tags, in the card's own words. */
export const categories = [
  { id: "fandom", label: "Fandoms", title: "My fandoms" }, { id: "character", label: "Characters", title: "Favorite characters" },
  { id: "pairing", label: "Pairings", title: "Pairings I love" }, { id: "interest", label: "Interests & activities", title: "Let’s connect over" },
] as const;

/** The layouts the editor offers, in the order it shows them. A bio saved with an older layout keeps it until its owner picks one of these. */
const offeredLayouts = ["poster", "columns", "minimal", "badge", "snapshot", "ticket"];

type CatalogChoice = { id: string; name: string; zhName?: string | null; description: string; zhDescription?: string; kind: "fandom" | "character"; picture: CatalogPicture | null; fandomName: string | null };
type PairingChoice = { name: string; zhName?: string | null; characters: string[] };
type KnownPairing = Pick<Tag, "name" | "parents">;
type SearchResults<T> =
  | { status: "idle" | "loading" }
  | { status: "ready"; matches: T[] }
  | { status: "error"; message: string };

export interface EditorTagSearch {
  query: string;
  examples: { name: string; category: Category }[];
  local: SearchResults<Tag>;
  pairings: SearchResults<PairingChoice>;
  selectedPairings: readonly KnownPairing[];
  fandoms: SearchResults<CatalogChoice>;
  pending: "add-fandom" | "add-character" | "request-fandom" | "add-pairing" | null;
  requested: boolean;
}

export function pairingChoiceKey(characters: readonly string[]): string {
  return JSON.stringify([...characters].sort());
}

export function tagSearchView({ query, examples, local, pairings, selectedPairings, fandoms, pending, requested }: EditorTagSearch, selected: string[]) {
  function categoryLabel(category: Category) {
    return t(categories.find((item) => item.id === category)?.label ?? "");
  }

  function option(action: string, id: string, label: string, description: string, category: string, picture?: CatalogPicture | null) {
    const thumb = picture ? catalogPictureImage(picture, "catalog-picture") : "";
    const labelText = `<span><span class="tag-option-name">${e(label)}</span>${description ? `<span class="tag-alias">${e(description)}</span>` : ""}</span>`;
    const button = `<button type="button" class="tag-option" data-action="${action}" data-id="${e(id)}"${pending ? " disabled" : ""}><span class="tag-option-content">${thumb}${labelText}</span>${category ? `<span class="tag-category">${e(category)}</span>` : ""}<span aria-hidden="true">+</span></button>`;
    if (!picture || !thumb) return button;
    return `<div class="catalog-option">${button}<p class="help-text catalog-credit">${catalogPictureCredit(picture)}</p></div>`;
  }

  const text = query.trim().toLocaleLowerCase();
  let suggestions = "";
  if (!text) {
    suggestions = examples.map(({ name, category }) => option("add-example-tag", name, starterTagLabel(name), "", categoryLabel(category))).join("");
  } else {
    const localMatches = local.status === "ready" ? local.matches.filter(({ id }) => !selected.includes(id)) : [];
    const offeredPairings = pairings.status === "ready" ? pairings.matches : [];
    const repeatedName = (pairing: PairingChoice) => offeredPairings.some((other) => other !== pairing && other.name === pairing.name);
    const matchesPairing = (pairing: PairingChoice, tag: KnownPairing) => tag.parents.length === 2
      ? pairingChoiceKey(pairing.characters) === pairingChoiceKey(tag.parents)
      : !repeatedName(pairing) && (tag.name === pairing.name || tag.name.startsWith(`${pairing.name} (Pairing`));
    const takenPairings = [...selectedPairings, ...localMatches.filter(({ category }) => category === "pairing")];
    const existing = localMatches.map((tag) => {
      const { id, name, category, aliases } = tag;
      const label = tagLabel(name, tag.zhName);
      const ambiguous = label !== name && localMatches.some((other) => other.id !== id && tagLabel(other.name, other.zhName) === label);
      const alias = label.toLocaleLowerCase().includes(text) ? undefined : [name, ...aliases].find((other) => other.toLocaleLowerCase().includes(text));
      const precedesPairing = category === "character" && offeredPairings.length > 0;
      const isPairingMatch = category === "pairing" && offeredPairings.some((pairing) => matchesPairing(pairing, tag));
      const fandom = category === "character" ? fandomList(tag.parentLabels?.map((parent) => tagLabel(parent.name, parent.zhName)) ?? tag.parents.map(starterTagLabel)) : undefined;
      return { precedesPairing, isPairingMatch, markup: option("add-tag", id, label, [ambiguous ? name : alias && t("Also known as {name}", { name: alias }), fandom].filter(Boolean).join(" · "), categoryLabel(category)) };
    });
    suggestions = [
      ...existing.filter(({ precedesPairing }) => precedesPairing).map(({ markup }) => markup),
      ...existing.filter(({ isPairingMatch }) => isPairingMatch).map(({ markup }) => markup),
      ...offeredPairings.filter((pairing) => !takenPairings.some((tag) => matchesPairing(pairing, tag)))
        .map((pairing) => option("add-pairing", pairingChoiceKey(pairing.characters), tagLabel(pairing.name, pairing.zhName), repeatedName(pairing) ? pairing.characters.join(" + ") : "", t("Pairings"))),
      ...existing.filter(({ precedesPairing, isPairingMatch }) => !precedesPairing && !isPairingMatch).map(({ markup }) => markup),
    ].slice(0, 12).join("");
  }
  const localStatus = local.status === "loading" ? t("Searching tags…") : local.status === "error" ? local.message : pairings.status === "error" ? pairings.message : t("No matching tags in Fandom Friends.");
  if (!suggestions) suggestions = `<p class="tag-empty" role="status">${e(localStatus)}</p>`;
  if (pending === "add-pairing") suggestions = `<p class="tag-empty" role="status">${t("Adding pairing…")}</p>${suggestions}`;

  if (!text) return { suggestions, fandoms: "", announcement: "" };

  let results = "";
  let announcement = "";
  if (fandoms.status === "ready") {
    const localMatches = local.status === "ready" ? local.matches : [];
    const knownIds = new Set([...selected, ...localMatches.map(({ id }) => id)]);
    const newMatches = fandoms.matches.filter(({ id, kind }) => !knownIds.has(`source:wikidata${kind === "character" ? "-character" : ""}:${id}`));
    if (newMatches.length) {
      results = `<div class="tag-suggestions" role="group" aria-label="${t("Wikidata results")}">${newMatches.map(({ id, name, zhName, description, zhDescription, kind, picture, fandomName }) => {
        const subtitle = tagLabel(description, zhDescription);
        const fandom = kind === "character" && fandomName && !subtitle.toLowerCase().includes(fandomName.toLowerCase()) ? fandomName : "";
        return option(kind === "character" ? "add-character" : "add-fandom", id, tagLabel(name, zhName),
          [subtitle, fandom].filter(Boolean).join(" · "), kind === "character" ? t("Character") : t("Fandom"), picture);
      }).join("")}</div>`;
      const count = newMatches.length;
      announcement = t(count === 1 ? "{count} result found on Wikidata." : "{count} results found on Wikidata.", { count });
    } else if (!fandoms.matches.length && local.status === "ready" && !localMatches.length && pairings.status === "ready" && !pairings.matches.length) {
      announcement = t("No fandoms or characters found on Wikidata.");
      results = `<p class="tag-empty">${announcement}</p>`;
      if (!requested) results += `<button type="button" class="button ghost small" data-action="request-fandom"${pending ? " disabled" : ""}>${pending === "request-fandom" ? t("Sending request…") : t("Request this fandom")}</button>`;
    }
  } else if (fandoms.status === "loading") {
    announcement = t("Searching Wikidata…");
    results = `<p class="tag-empty">${announcement}</p>`;
  } else if (fandoms.status === "error") {
    announcement = fandoms.message;
    results = `<p class="tag-empty">${e(fandoms.message)}</p><button type="button" class="button secondary small" data-action="retry-fandom-search"${pending ? " disabled" : ""}>${t("Try again")}</button>`;
  }
  if (pending === "add-fandom" || pending === "add-character") {
    announcement = pending === "add-character" ? t("Adding character…") : t("Adding fandom…");
    results = `<p class="help-text">${announcement}</p>${results}`;
  } else if (pending === "request-fandom") announcement = t("Sending fandom request…");
  else if (requested) {
    announcement = t("Fandom request submitted for review.");
    results += `<p class="help-text">${announcement}</p>`;
  }
  return { suggestions, fandoms: results, announcement };
}

export type EditorSection = "content" | "layout";

export interface EditorViewState {
  draft: Draft;
  catalog: Catalog;
  bios: Bio[];
  publication: Publication | null;
  user: User;
  dirty: boolean;
  section: EditorSection;
  tagSearch: EditorTagSearch;
  previewColor?: string;
  /** The tag whose panel is open below its group, if any. */
  openTag?: string | null;
}

export function renderEditorPreview(draft: Draft, catalog: Catalog, handle: string | null, previewColor?: string): string {
  const look = effectiveLook(previewColor ? { ...draft, palette: previewColor } : draft, catalog);
  const pictureHint = t("Add a tag, then click it to choose a picture or upload your own.");
  return renderCard({ ...draft, look, handle }, catalog, pictureHint);
}

export function editorView({ draft, catalog, bios, publication, user, dirty, section, tagSearch, previewColor, openTag = null }: EditorViewState) {
function bioTab(id: string, name: string, active: boolean, published: boolean, unsaved = false): string {
  return `<button type="button" class="bio-tab${active ? ' active' : ''}${published ? ' published' : ''}"
    data-action="select-bio" data-id="${e(id)}" ${unsaved ? 'data-unsaved-tab' : ''} aria-pressed="${active}" aria-keyshortcuts="F2" title="${e(t("{name} · Double-click to rename", { name }))}">
    <span class="bio-tab-name">${e(name)}</span>${published || unsaved ? `<span class="bio-status">${published ? t('Public') : t('Unsaved')}</span>` : ''}
  </button>`;
}

function renderBioTabs(): string {
  const tabs = bios.map((bio) => bioTab(bio.id, bio.id === draft.id ? draft.name : bio.name, bio.id === draft.id, publication?.item === bio.id));
  if (!bios.some((bio) => bio.id === draft.id)) tabs.push(bioTab(draft.id ?? '', draft.name, true, false, true));
  return `<div class="saved-toolbar">
    <div class="bio-tabs" role="group" aria-label="${t("Saved bios")}">${tabs.join('')}</div>
    <button type="button" class="new-bio-tab" data-action="new-bio"><span aria-hidden="true">+</span> ${t("New bio")}</button>
  </div>`;
}

function cardColorPicker(palette: string): string {
  const color = paletteColor(palette);
  const colors = CARD_COLOR_ROWS.flat();
  const start = colors.includes(color) ? color : colors[0];
  const swatches = colors.map((swatch) => {
    const name = catalog.palettes.find((preset) => paletteColor(preset) === swatch);
    const label = name ? `${t(name)} (${swatch})` : swatch;
    const selected = swatch === color;
    const check = selected ? `; --swatch-check: ${swatchCheckColor(swatch)}` : "";
    return `<button type="button" class="card-color-swatch" data-action="pick-card-color" data-id="${swatch}"
        aria-label="${e(label)}" title="${e(label)}" aria-pressed="${selected}" tabindex="${swatch === start ? 0 : -1}">
      <span class="card-color-sample" style="--swatch-color: ${swatch}${check}" aria-hidden="true"></span>
    </button>`;
  }).join("");
  return `<div id="card-color-picker" class="card-color-picker">
    <button type="button" id="card-color-toggle" class="choice-button card-color-toggle" data-action="toggle-card-color"
      aria-label="${t("Color, {color}", { color })}" aria-controls="card-color-popover" aria-expanded="false">
      <span class="card-color-sample" style="--swatch-color: ${color}" aria-hidden="true"></span>${t("Color")}
    </button>
    <div id="card-color-popover" class="card-color-popover" hidden>
      <div class="card-color-swatches" role="group" aria-label="${t("Preset colors")}" aria-describedby="card-color-keys"
        style="--swatch-columns: ${CARD_COLOR_ROWS[0]!.length}">${swatches}</div>
      <span class="sr-only" id="card-color-keys">${t("Use the arrow keys to move between colors.")}</span>
      <form id="card-color-form" class="card-color-custom">
        <label class="field-label" for="card-color-input">${t("Custom color")}</label>
        <input class="input" id="card-color-input" type="text" value="${color}" maxlength="96" autocomplete="off" autocapitalize="off"
          spellcheck="false" enterkeyhint="done" aria-describedby="card-color-hint card-color-error">
        <p id="card-color-hint" class="card-color-hint">${t("HEX, RGB, or HSL · Press Enter")}</p>
        <p id="card-color-error" class="card-color-error" role="status" hidden></p>
      </form>
    </div>
  </div>`;
}

function renderFields(search: ReturnType<typeof tagSearchView>): string {
  const current = publication?.item === draft.id;
  const look = effectiveLook(draft, catalog);
  const sectionTab = (id: EditorSection, label: string) =>
    `<button type="button" class="editor-section-tab" id="editor-tab-${id}" role="tab" aria-selected="${section === id}" aria-controls="editor-panel-${id}" tabindex="${section === id ? 0 : -1}" data-action="editor-section" data-id="${id}">${e(label)}</button>`;
  return `<div class="editor-section-tabs" role="tablist" aria-label="${t("Bio editor")}">
    ${sectionTab("content", t("Bio & tags"))}${sectionTab("layout", t("Layout"))}
  </div>
  <div id="editor-panel-content" class="editor-section-panel" role="tabpanel" aria-labelledby="editor-tab-content"${section === "content" ? "" : " hidden"}>
    <section class="panel editor-intro">
    ${current ? `<p class="editor-public-note">${t("Saving updates your public card.")}</p>` : ''}
    <div class="field"><label class="field-label" for="display-name">${t("Display name")}</label><input class="input" id="display-name" data-field="displayName" value="${e(draft.displayName)}" maxlength="60" required autocomplete="nickname"></div><div class="field"><label class="field-label" for="bio-note">${t("A little about you")} <span class="help-inline">${t("Optional")}</span></label><textarea class="textarea" id="bio-note" data-field="note" rows="3" maxlength="280" placeholder="${t("Currently thinking about…")}">${e(draft.note)}</textarea><p class="help-text">${t("Skip sensitive details such as your exact age or location.")} <span id="note-count">${draft.note.length}</span>/280</p></div>
    <div class="section-heading"><h2>${t("Your very specific interests")}</h2><p class="panel-description">${t("Click a tag to choose its picture, upload your own, or mark it as a current favorite.")}</p></div><div id="editor-tags">${tagSelection(draft.tagIds, 'editor')}</div>
    <div class="tag-picker">
      <label class="field-label" for="editor-search">${t("Find a tag")}</label>
      <input class="input tag-search" id="editor-search" type="search" maxlength="200" autocomplete="off" placeholder="${t("Try Anna Frozen, Fern Stark, or sketch swaps…")}" value="${e(tagSearch.query)}" aria-controls="editor-suggestions editor-fandoms">
      <div id="editor-suggestions" class="tag-suggestions" role="group" aria-label="${t("Suggested tags")}">${search.suggestions}</div>
      <div id="editor-fandoms" class="fandom-search">${search.fandoms}</div>
      <span id="editor-fandom-status" class="sr-only" role="status">${e(search.announcement)}</span>
    </div>
    <div class="section-heading">
      <h2>${t("Do Not Interact")} <span class="help-inline">${t("Optional")}</span></h2>
      <p class="panel-description">${t("State your boundaries in a separate public section of this bio. This list does not block people or filter recommendations.")}</p>
    </div>
    <label class="field-label" for="bio-boundaries">${t("Boundary tags")}</label>
    <textarea class="textarea" id="bio-boundaries" data-field="boundaries" rows="3" maxlength="649" aria-describedby="bio-boundaries-help" placeholder="${t("One short boundary per line")}">${e(draft.boundaries.join('\n'))}</textarea>
    <p class="help-text" id="bio-boundaries-help">${t("Up to 10 tags, one per line; 64 characters each. Save bio to publish your changes.")}</p>
    </section>
  </div>
    <section id="editor-panel-layout" class="panel editor-section-panel" role="tabpanel" aria-labelledby="editor-tab-layout"${section === "layout" ? "" : " hidden"}>
      <div class="panel-heading"><h2>${t("Card layout")}</h2><button class="button ghost small" data-action="reset-style">${t("Reset font & color")}</button></div>
      <div class="template-options" role="group" aria-label="${t("Card layout")}">${offeredLayouts.flatMap((layout) => catalog.templates.filter((item) => item.layout === layout)).map((item) => `<button id="template-${e(item.id)}" class="template-option ${draft.templateId === item.id ? 'selected' : ''}" data-action="template" data-id="${e(item.id)}" aria-pressed="${draft.templateId === item.id}"><span class="template-mini ${e(item.layout)}" aria-hidden="true"><span></span><span></span><span></span></span><span class="template-name">${e(t(item.name))}</span></button>`).join('')}</div>
      <p class="field-label">${t("Font")}</p><div class="choice-row font-choices" role="group" aria-label="${t("Card font")}">${catalog.fonts.map((font) => `<button id="font-${e(font)}" class="choice-button ${look.font === font ? 'selected' : ''}" data-action="font" data-id="${e(font)}" data-font="${e(font)}" aria-pressed="${look.font === font}">${e(t(font))}</button>`).join('')}</div>
      ${cardColorPicker(look.palette)}
      <p class="help-text">${t("Your font and color choices carry over when you switch layouts.")}</p>
    </section>
    <div class="save-bar">
      <span class="save-status" id="save-status" role="status">${dirty ? t('Unsaved changes') : ''}</span>
      <div class="save-actions">${draft.id ? `<button class="button ghost small" data-action="delete-bio">${t("Delete")}</button><button class="button secondary" data-action="save-as-new">${t("Save as new")}</button>` : ''}<button class="button primary" data-action="save" aria-keyshortcuts="Meta+S Control+S">${t("Save bio")}</button></div>
    </div>`;
}

function publishingPanel(): string {
  if (!user || !draft) return '';
  const isCurrent = publication?.item === draft.id;
  const publishedBio = bios.find((bio) => bio.id === publication?.item);
  // Two numbered steps: choose the link, then publish a bio at it. The link becomes a link, with Copy, only once a bio is public.
  const step = (number: number, title: string, body: string) =>
    `<li class="publish-step"><h3 class="publish-step-title"><span class="publish-step-number">${number}</span> ${title}</h3>${body}</li>`;
  const link = !user.handle
    ? `<form id="handle-form"><div class="field"><label class="field-label" for="public-handle">${t("Public handle")}</label><input class="input" id="public-handle" name="handle" placeholder="your-fandom-corner" pattern="[a-z0-9\\-]+" minlength="3" maxlength="30" required autocapitalize="none" spellcheck="false" aria-describedby="handle-help"><p class="help-text" id="handle-help">${t("3–30 lowercase letters, numbers, or hyphens. Your link will be /u/ followed by this handle, and it stays the same.")}</p></div><button class="button secondary wide" type="submit">${t("Use this handle")}</button></form>`
    : publication
      ? `<p class="public-link"><a data-nav href="/u/${e(user.handle)}">/u/${e(user.handle)}</a><button class="button ghost small" data-action="copy-link" aria-label="${t("Copy public card link")}">${t("Copy link")}</button></p><p class="help-text publish-link-state">${t("Anyone with this link can read your public bio now.")}</p>`
      : `<p class="public-link"><span>/u/${e(user.handle)}</span></p><p class="help-text publish-link-state">${t("Not public yet. Visitors to this link see no bio until you publish one.")}</p>`;
  const replaces = publication && !isCurrent
    ? `<div class="notice info">${t("Your link currently shows {name}. Publishing this bio replaces it.", { name: `<strong>${e(publishedBio?.name ?? t('another saved bio'))}</strong>` })}</div>` : '';
  const publish = !user.handle
    ? `<p class="help-text">${t("Choose your link first. Then publish this bio to make it readable there.")}</p>`
    : `${replaces}<button class="button ${isCurrent && !dirty ? 'secondary' : 'primary'} wide" data-action="publish">${isCurrent ? dirty ? t('Save public changes') : t('Your bio is public') : dirty || !draft.id ? t('Save & publish this bio') : t('Publish this bio')}</button>${publication ? '' : `<p class="help-text">${t("Publishing doesn’t list you in Find friends or Match. You can turn on Open to New Friends after you publish.")}</p>`}`;
  const listingHelp = !isCurrent && publishedBio
    ? t("Turn this on so other fans can find “{name}” in Find friends and Match, and you can match with them. Turning it off stops new matches; existing matches stay.", { name: e(publishedBio.name) })
    : t("Turn this on so other fans can find your public bio in Find friends and Match, and you can match with them. Turning it off stops new matches; existing matches stay.");
  const listing = publication ? `<div class="toggle-row"><div><label class="field-label" for="listing-toggle">${t("Open to New Friends")}</label><p class="help-text" id="listing-help">${listingHelp}</p></div><label class="switch"><input id="listing-toggle" type="checkbox" role="switch" aria-describedby="listing-help" ${publication.listed ? 'checked' : ''}><span class="switch-track" aria-hidden="true"></span><span class="sr-only">${t("Open to New Friends")}</span></label></div><button class="button ghost small" data-action="unpublish">${t("Unpublish public bio")}</button>` : '';
  return `<h2>${t("Share at your own pace")}</h2><p class="panel-description">${t("Publishing makes a bio readable by anyone with its link.")}</p><ol class="publish-steps">${step(1, user.handle ? t("Your link") : t("Choose your link"), link)}${step(2, t("Publish this bio"), publish)}</ol>${listing}<p class="help-text">${t("You can unpublish at any time. Your link then shows no bio.")}</p>`;
}

function tagSelection(ids: string[], context: 'editor' | 'discover'): string {
  const favorites = new Set(draft.starredTagIds);
  const caret = '<svg class="tag-chip-caret" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const groups = categories.map((category) => {
    const tags = catalog.tags.filter((tag) => tag.category === category.id && ids.includes(tag.id));
    if (!tags.length) return '';
    let panel = '';
    const chips = tags.map((tag) => {
      const id = e(tag.id);
      const name = e(tagLabel(tag.name, tag.zhName));
      const favorite = favorites.has(tag.id);
      // This bio's own picture for the tag: an upload, or a picture chosen from AniList or Wikimedia Commons.
      const upload = draft.pictures.find((picture) => picture.tag === tag.id);
      const chosen = draft.artwork.get(tag.id);
      const own = upload?.url ?? chosen?.picture.url;
      const open = openTag === tag.id;
      if (open) panel = tagPanel(tag, name, favorite, upload ? 'upload' : chosen ? 'chosen' : null, own, context);
      const thumb = own ? `<img class="tag-chip-thumb" src="${e(own)}" alt="">` : '';
      const star = favorite ? `<span class="tag-chip-star" aria-hidden="true">★</span><span class="sr-only">${t(", current favorite")}</span>` : '';
      return `<span class="tag-chip ${tag.category}${open ? ' open' : ''}${own ? ' has-thumb' : ''}">
        <button type="button" class="tag-chip-name" data-action="open-tag" data-id="${id}" aria-expanded="${open}"${open ? ' aria-controls="tag-panel"' : ''}>${thumb}<span class="tag-chip-label">${name}</span>${star}${caret}</button>
        <button type="button" class="tag-remove" data-action="remove-tag" data-context="${context}" data-id="${id}" aria-label="${t("Remove {name}", { name })}"><span aria-hidden="true">×</span></button>
      </span>`;
    }).join('');
    return `<div class="tag-group"><h3 class="tag-group-label">${e(t(category.title))}</h3><div class="selected-tags">${chips}</div>${panel}</div>`;
  }).join('');
  return groups || `<p class="tag-empty">${context === 'editor' ? t('Pick a few tags below.') : t('All open bios, until you narrow things down.')}</p>`;
}

/**
 * The panel below a tag's group: its picture, whether it is a current favorite, and removing it. A picture and a star
 * are separate: any tag may have a picture, and the star only marks what the person is into right now.
 */
function tagPanel(tag: Tag, name: string, favorite: boolean, kind: 'upload' | 'chosen' | null, own: string | undefined, context: 'editor' | 'discover'): string {
  const id = e(tag.id);
  // Only fandom and character tags show their default artwork on the card.
  const fallback = tag.category === 'fandom' || tag.category === 'character' ? defaultTagPicture(tag) : undefined;
  const shown = own ?? fallback;
  const status = kind === 'upload' ? t('your own picture') : kind === 'chosen' ? t('a picture you chose') : fallback ? t('default artwork') : t('none yet');
  const picture = shown
    ? `<img src="${e(shown)}" alt="">`
    : '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="9" cy="10" r="1.8" fill="currentColor"/><path d="m5 18 5-5 3.5 3.5L16 14l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  return `<div class="tag-panel ${tag.category}" id="tag-panel" role="group" aria-labelledby="tag-panel-title">
    <div class="tag-panel-picture">${picture}</div>
    <div class="tag-panel-body">
      <p class="tag-panel-title" id="tag-panel-title">${name}</p>
      <p class="tag-panel-status">${t("Picture: {status}", { status })}</p>
      <button type="button" class="button secondary tag-panel-choose" data-action="choose-tag-picture" data-id="${id}">${kind ? t("Change picture") : t("Choose a picture or upload your own")}</button>
      <label class="tag-panel-favorite"><input type="checkbox" data-action="toggle-favorite" data-id="${id}"${favorite ? ' checked' : ''}> <span>${t("Current favorite")}</span></label>
      <p class="tag-panel-hint">${t("Your card highlights it and lists it first.")}</p>
      <div class="tag-panel-actions">
        <button type="button" class="tag-panel-link" data-action="remove-tag" data-context="${context}" data-id="${id}">${t("Remove tag")}</button>
        <button type="button" class="tag-panel-link" data-action="close-tag" data-id="${id}">${t("Done")}</button>
      </div>
    </div>
  </div>`;
}

  const search = tagSearchView(tagSearch, draft.tagIds);
  const fields = renderFields(search);
  const preview = renderEditorPreview(draft, catalog, user.handle, previewColor);
  const aside = `<div class="preview-label"><span>${t("Live preview")}</span></div><div id="card-preview" class="preview-stage">${preview}</div><p class="preview-footer">${t("Only one saved bio is public at a time. The rest stay yours.")}</p><section class="panel publish-panel">${publishingPanel()}</section>`;
  return {
    html: `<div class="page editor-page"><div class="editor-layout"><section class="editor-main" aria-label="${t("Bio editor")}" tabindex="0">${renderBioTabs()}<div class="editor-fields">${fields}</div></section><aside class="editor-aside" aria-label="${t("Live preview and publishing")}" tabindex="0">${aside}</aside></div></div>`,
    fields,
    aside,
    preview,
    tags: tagSelection(draft.tagIds, "editor"),
    search,
  };
}
