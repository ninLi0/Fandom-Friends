/** Editor markup taken from local MVP commit 89c72bf. */
import { CARD_COLOR_ROWS, paletteColor, swatchCheckColor } from "../client/color.ts";
import { catalogPictureCredit, catalogPictureImage } from "./card-pictures.ts";
import { effectiveLook, escapeHtml as e, renderCard } from "./mvp-card.ts";
import type { Bio, Catalog, CatalogPicture, Category, Draft, Publication, Tag, User } from "./mvp-types.ts";

export const categories = [
  { id: "fandom", label: "Fandoms" }, { id: "character", label: "Characters" },
  { id: "pairing", label: "Pairings" }, { id: "interest", label: "Interests & activities" },
] as const;

type CatalogChoice = { id: string; name: string; description: string; kind: "fandom" | "character"; picture: CatalogPicture | null; fandomName: string | null };
type PairingChoice = { name: string; characters: string[] };
type KnownPairing = Pick<Tag, "name" | "parents">;
type SearchResults<T> =
  | { status: "idle" | "loading" }
  | { status: "ready"; matches: T[] }
  | { status: "error"; message: string };

interface ParentChoice { id: string; name: string; description: string; picture?: CatalogPicture | null; fromCatalog: boolean }

export interface CharacterParentSearch {
  character: CatalogChoice;
  text: string;
  results: SearchResults<ParentChoice>;
}

export interface EditorTagSearch {
  query: string;
  examples: { name: string; category: Category }[];
  local: SearchResults<Tag>;
  pairings: SearchResults<PairingChoice>;
  selectedPairings: readonly KnownPairing[];
  fandoms: SearchResults<CatalogChoice>;
  parent: CharacterParentSearch | null;
  pending: "add-fandom" | "add-character" | "request-fandom" | "add-pairing" | null;
  requested: boolean;
}

export function pairingChoiceKey(characters: readonly string[]): string {
  return JSON.stringify([...characters].sort());
}

export function tagSearchView({ query, examples, local, pairings, selectedPairings, fandoms, parent, pending, requested }: EditorTagSearch, selected: string[]) {
  function categoryLabel(category: Category) {
    return categories.find((item) => item.id === category)?.label ?? "";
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
    suggestions = examples.map(({ name, category }) => option("add-example-tag", name, name, "", categoryLabel(category))).join("");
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
      const alias = name.toLocaleLowerCase().includes(text) ? undefined : aliases[0];
      const isPairingMatch = category === "pairing" && offeredPairings.some((pairing) => matchesPairing(pairing, tag));
      return { isPairingMatch, markup: option("add-tag", id, name, alias ? `Also known as ${alias}` : "", categoryLabel(category)) };
    });
    suggestions = [
      ...existing.filter(({ isPairingMatch }) => isPairingMatch).map(({ markup }) => markup),
      ...offeredPairings.filter((pairing) => !takenPairings.some((tag) => matchesPairing(pairing, tag)))
        .map((pairing) => option("add-pairing", pairingChoiceKey(pairing.characters), pairing.name, repeatedName(pairing) ? pairing.characters.join(" + ") : "", "Pairings")),
      ...existing.filter(({ isPairingMatch }) => !isPairingMatch).map(({ markup }) => markup),
    ].slice(0, 12).join("");
  }
  const localStatus = local.status === "loading" ? "Searching tags…" : local.status === "error" ? local.message : pairings.status === "error" ? pairings.message : "No matching tags in Fandom Friends.";
  if (!suggestions) suggestions = `<p class="tag-empty" role="status">${e(localStatus)}</p>`;
  if (pending === "add-pairing") suggestions = `<p class="tag-empty" role="status">Adding pairing…</p>${suggestions}`;

  const foundFandom = local.status === "ready" && local.matches.some(({ name, aliases, category }) =>
    category === "fandom" && [name, ...aliases].some((label) => label.toLocaleLowerCase() === text),
  );
  const lookupLabel = foundFandom ? "Search for another fandom or character" : "Search for fandoms and characters";
  if (!text) return { suggestions, fandoms: "", parentOptions: "", announcement: "", lookupLabel };

  if (parent) {
    const { character, results } = parent;
    let announcement = "";
    let parentOptions = "";
    if (pending === "add-character") announcement = "Adding character…";
    else if (results.status === "loading") announcement = "Searching for fandoms…";
    else if (results.status === "error") announcement = results.message;
    else if (results.status === "ready" && !results.matches.length) announcement = "No matching fandoms. Try another title.";
    if (announcement) parentOptions += `<p class="tag-empty">${e(announcement)}</p>`;
    if (results.status === "ready" && results.matches.length) {
      parentOptions += `<div class="tag-suggestions" role="group" aria-label="Fandom choices">${results.matches.map(({ id, name, description, picture, fromCatalog }) => option(fromCatalog ? "choose-catalog-parent" : "choose-local-parent", id, name, description, fromCatalog ? "Wikidata" : "Existing fandom", picture)).join("")}</div>`;
      if (!announcement) announcement = `${results.matches.length} fandom ${results.matches.length === 1 ? "choice" : "choices"}.`;
    }
    const fandoms = `<div class="character-parent-search">
      <label class="field-label" for="editor-parent-search">Choose a fandom for ${e(character.name)}</label>
      <input class="input tag-search" id="editor-parent-search" type="search" maxlength="200" autocomplete="off" placeholder="Search for a fandom…" value="${e(parent.text)}" aria-controls="editor-parent-options"${pending ? " disabled" : ""}>
      <div id="editor-parent-options">${parentOptions}</div>
      <button type="button" class="button ghost small" data-action="cancel-character"${pending ? " disabled" : ""}>Back to catalog results</button>
    </div>`;
    return { suggestions, fandoms, parentOptions, announcement, lookupLabel };
  }

  const loading = fandoms.status === "loading";
  const button = fandoms.status === "ready" ? "" : `<button type="button" class="button secondary small" data-action="search-fandoms"${loading || pending ? " disabled" : ""}>${loading ? "Searching Wikidata…" : lookupLabel}</button>`;
  let results = "";
  if (fandoms.status === "ready") {
    results = fandoms.matches.length
      ? `<div class="tag-suggestions" role="group" aria-label="Wikidata results">${fandoms.matches.map(({ id, name, description, kind, picture }) => option(kind === "character" ? "choose-character" : "add-fandom", id, name, description, kind === "character" ? "Character" : "Fandom", picture)).join("")}</div>`
      : '<p class="tag-empty">No fandoms or characters found on Wikidata.</p>';
    results += requested
      ? '<p class="help-text">Fandom request submitted for review.</p>'
      : `<button type="button" class="button ghost small" data-action="request-fandom"${pending ? " disabled" : ""}>${pending === "request-fandom" ? "Sending request…" : "Request this fandom"}</button>`;
  } else if (fandoms.status === "error") {
    results = `<p class="tag-empty">${e(fandoms.message)}</p>`;
  }
  let announcement = "";
  if (pending === "add-fandom") {
    announcement = "Adding fandom…";
    results = `<p class="help-text">${announcement}</p>${results}`;
  } else if (pending === "request-fandom") announcement = "Sending fandom request…";
  else if (requested) announcement = "Fandom request submitted for review.";
  else if (loading) announcement = "Searching Wikidata…";
  else if (fandoms.status === "error") announcement = fandoms.message;
  else if (fandoms.status === "ready") {
    const count = fandoms.matches.length;
    announcement = count ? `${count} ${count === 1 ? "result" : "results"} found on Wikidata.` : "No fandoms or characters found on Wikidata.";
  }
  return { suggestions, fandoms: `${button}${results}`, parentOptions: "", announcement, lookupLabel };
}

export interface EditorViewState {
  draft: Draft;
  catalog: Catalog;
  bios: Bio[];
  publication: Publication | null;
  user: User;
  dirty: boolean;
  tagSearch: EditorTagSearch;
}

export function editorView({ draft, catalog, bios, publication, user, dirty, tagSearch }: EditorViewState) {
function bioTab(id: string, name: string, active: boolean, published: boolean, unsaved = false): string {
  return `<button type="button" class="bio-tab${active ? ' active' : ''}${published ? ' published' : ''}"
    data-action="select-bio" data-id="${e(id)}" ${unsaved ? 'data-unsaved-tab' : ''} aria-pressed="${active}" aria-keyshortcuts="F2" title="${e(name)} · Double-click to rename">
    <span class="bio-tab-name">${e(name)}</span>${published || unsaved ? `<span class="bio-status">${published ? 'Public' : 'Unsaved'}</span>` : ''}
  </button>`;
}

function renderBioTabs(): string {
  const tabs = bios.map((bio) => bioTab(bio.id, bio.id === draft.id ? draft.name : bio.name, bio.id === draft.id, publication?.item === bio.id));
  if (!bios.some((bio) => bio.id === draft.id)) tabs.push(bioTab(draft.id ?? '', draft.name, true, false, true));
  return `<div class="saved-toolbar">
    <div class="bio-tabs" role="group" aria-label="Saved bios">${tabs.join('')}</div>
    <button type="button" class="new-bio-tab" data-action="new-bio"><span aria-hidden="true">+</span> New bio</button>
  </div>`;
}

function cardColorPicker(palette: string): string {
  const color = paletteColor(palette);
  const colors = CARD_COLOR_ROWS.flat();
  const start = colors.includes(color) ? color : colors[0];
  const swatches = colors.map((swatch) => {
    const name = catalog.palettes.find((preset) => paletteColor(preset) === swatch);
    const label = name ? `${name} (${swatch})` : swatch;
    const selected = swatch === color;
    const check = selected ? `; --swatch-check: ${swatchCheckColor(swatch)}` : "";
    return `<button type="button" class="card-color-swatch" data-action="pick-card-color" data-id="${swatch}"
        aria-label="${e(label)}" title="${e(label)}" aria-pressed="${selected}" tabindex="${swatch === start ? 0 : -1}">
      <span class="card-color-dot" style="--swatch-color: ${swatch}${check}" aria-hidden="true"></span>
    </button>`;
  }).join("");
  return `<div id="card-color-picker" class="card-color-picker">
    <button type="button" id="card-color-toggle" class="choice-button card-color-toggle" data-action="toggle-card-color"
      aria-label="Color, ${color}" aria-controls="card-color-popover" aria-expanded="false">
      <span class="card-color-dot" style="--swatch-color: ${color}" aria-hidden="true"></span>Color
    </button>
    <div id="card-color-popover" class="card-color-popover" hidden>
      <div class="card-color-swatches" role="group" aria-label="Preset colors" aria-describedby="card-color-keys"
        style="--swatch-columns: ${CARD_COLOR_ROWS[0]!.length}">${swatches}</div>
      <span class="sr-only" id="card-color-keys">Use the arrow keys to move between colors.</span>
      <form id="card-color-form" class="card-color-custom">
        <label class="field-label" for="card-color-input">Custom color</label>
        <input class="input" id="card-color-input" type="text" value="${color}" maxlength="96" autocomplete="off" autocapitalize="off"
          spellcheck="false" enterkeyhint="done" aria-describedby="card-color-hint card-color-error">
        <p id="card-color-hint" class="card-color-hint">HEX, RGB, or HSL · Press Enter</p>
        <p id="card-color-error" class="card-color-error" role="status" hidden></p>
      </form>
    </div>
  </div>`;
}

function renderFields(search: ReturnType<typeof tagSearchView>): string {
  const current = publication?.item === draft.id;
  const look = effectiveLook(draft, catalog);
  return `<section class="panel editor-intro">
    ${current ? '<p class="editor-public-note">Saving updates your public card.</p>' : ''}
    <div class="field"><label class="field-label" for="display-name">Display name</label><input class="input" id="display-name" data-field="displayName" value="${e(draft.displayName)}" maxlength="60" required autocomplete="nickname"></div><div class="field"><label class="field-label" for="bio-note">A little about you <span class="help-inline">Optional</span></label><textarea class="textarea" id="bio-note" data-field="note" rows="3" maxlength="280" placeholder="Currently thinking about…">${e(draft.note)}</textarea><p class="help-text">Skip sensitive details such as your exact age or location. <span id="note-count">${draft.note.length}</span>/280</p></div>
    <div class="section-heading"><h2>Your very specific interests</h2><p class="panel-description">Choose the things you’d love to talk about.</p></div><div id="editor-tags">${tagSelection(draft.tagIds, 'editor')}</div>
    <div class="tag-picker">
      <label class="field-label" for="editor-search">Find a tag</label>
      <input class="input tag-search" id="editor-search" type="search" maxlength="200" autocomplete="off" placeholder="Try Fern Stark, sketch swaps, or 葬送…" value="${e(tagSearch.query)}" aria-controls="editor-suggestions editor-fandoms">
      <div id="editor-suggestions" class="tag-suggestions" role="group" aria-label="Suggested tags">${search.suggestions}</div>
      <div id="editor-fandoms" class="fandom-search">${search.fandoms}</div>
      <span id="editor-fandom-status" class="sr-only" role="status">${e(search.announcement)}</span>
    </div></section>
    <section class="panel">
      <div class="panel-heading"><div><h2>Layout</h2></div><button class="button ghost small" data-action="reset-style">Reset font & color</button></div>
      <p class="field-label">Layout</p><div class="template-options" role="group" aria-label="Card layout">${catalog.templates.filter((item) => ["poster", "columns", "minimal"].includes(item.layout)).map((item) => `<button id="template-${e(item.id)}" class="template-option ${draft.templateId === item.id ? 'selected' : ''}" data-action="template" data-id="${e(item.id)}" aria-pressed="${draft.templateId === item.id}"><span class="template-mini ${e(item.layout)}" aria-hidden="true"><span></span><span></span><span></span></span><span class="template-name">${e(item.name)}</span></button>`).join('')}</div>
      <p class="field-label">Font</p><div class="choice-row" role="group" aria-label="Card font">${catalog.fonts.map((font) => `<button id="font-${e(font)}" class="choice-button ${look.font === font ? 'selected' : ''}" data-action="font" data-id="${e(font)}" aria-pressed="${look.font === font}">${e(font)}</button>`).join('')}</div>
      ${cardColorPicker(look.palette)}
      <p class="help-text">Your font and color choices carry over when you switch layouts.</p>
    </section>
    <div class="save-bar">
      <span class="save-status" id="save-status" role="status">${dirty ? 'Unsaved changes' : ''}</span>
      <div class="save-actions">${draft.id ? '<button class="button ghost small" data-action="delete-bio">Delete</button><button class="button secondary" data-action="save-as-new">Save as new</button>' : ''}<button class="button primary" data-action="save" aria-keyshortcuts="Meta+S Control+S">Save bio</button></div>
    </div>`;
}

function previewCard(): string {
  return renderCard({ ...draft!, look: effectiveLook(draft!, catalog), handle: user?.handle, listed: publication?.item === draft?.id && publication?.listed }, catalog);
}

function publishingPanel(): string {
  if (!user || !draft) return '';
  const isCurrent = publication?.item === draft.id;
  const publishedBio = bios.find((bio) => bio.id === publication?.item);
  return `<h2>Share at your own pace</h2><p class="panel-description">Publishing makes a bio readable by anyone with its link.</p>${!user.handle ? `<form id="handle-form"><div class="field"><label class="field-label" for="public-handle">Choose your public handle</label><input class="input" id="public-handle" name="handle" placeholder="your-fandom-corner" pattern="[a-z0-9\\-]+" minlength="3" maxlength="30" required autocapitalize="none" spellcheck="false" aria-describedby="handle-help"><p class="help-text" id="handle-help">3–30 lowercase letters, numbers, or hyphens. This becomes your stable public address.</p></div><button class="button secondary wide" type="submit">Claim this handle</button></form>` : `<p class="public-link"><a data-nav href="/u/${e(user.handle)}">/u/${e(user.handle)}</a><button class="button ghost small" data-action="copy-link" aria-label="Copy public card link">Copy link</button></p>${!publication ? '<p class="help-text">Your handle is reserved. Publish a bio to make this link work.</p>' : !isCurrent ? `<div class="notice info">Your link currently displays <strong>${e(publishedBio?.name ?? 'another saved bio')}</strong>. Displaying this bio replaces it.</div>` : ''}<button class="button ${isCurrent && !dirty ? 'secondary' : 'primary'} wide" data-action="publish">${isCurrent ? dirty ? 'Save public changes' : 'Your bio is public' : dirty || !draft.id ? 'Save & display this bio' : 'Display this bio'}</button>${publication ? `<div class="toggle-row"><div><label class="field-label" for="listing-toggle">Open to New Friends</label><p class="help-text">List ${!isCurrent && publishedBio ? `“${e(publishedBio.name)}”` : 'your public bio'} in discovery. People can find it by its tags.</p></div><label class="switch"><input id="listing-toggle" type="checkbox" role="switch" ${publication.listed ? 'checked' : ''}><span class="switch-track" aria-hidden="true"></span><span class="sr-only">Open to New Friends</span></label></div><button class="button ghost small" data-action="unpublish">Unpublish public bio</button>` : '<p class="help-text">Publishing won’t list you in discovery. You can opt in after publishing.</p>'}`}<p class="help-text">Unpublishing removes your hosted card.</p>`;
}

function tagSelection(ids: string[], context: 'editor' | 'discover'): string {
  const groups = categories.map((category) => {
    const tags = catalog.tags.filter((tag) => tag.category === category.id && ids.includes(tag.id));
    if (!tags.length) return '';
    return `<div class="tag-group"><h3 class="tag-group-label">${e(category.label)}</h3><div class="selected-tags">${tags.map((tag) => `<span class="tag-chip ${tag.category}">${e(tag.name)}<button class="tag-remove" data-action="remove-tag" data-context="${context}" data-id="${e(tag.id)}" aria-label="Remove ${e(tag.name)}">×</button></span>`).join('')}</div></div>`;
  }).join('');
  return groups || `<p class="tag-empty">${context === 'editor' ? 'Your favorites go here. Pick a few tags below.' : 'All open bios, until you narrow things down.'}</p>`;
}

  const search = tagSearchView(tagSearch, draft.tagIds);
  const fields = renderFields(search);
  const preview = previewCard();
  const aside = `<div class="preview-label"><span>LIVE PREVIEW</span></div><div id="card-preview" class="preview-stage">${preview}</div><p class="preview-footer">Only one saved bio is public at a time. The rest stay yours.</p><section class="panel publish-panel">${publishingPanel()}</section>`;
  return {
    html: `<div class="page editor-page"><div class="editor-layout"><div class="editor-main">${renderBioTabs()}<div class="editor-fields">${fields}</div></div><aside class="editor-aside">${aside}</aside></div></div>`,
    fields,
    aside,
    preview,
    tags: tagSelection(draft.tagIds, "editor"),
    search,
  };
}
