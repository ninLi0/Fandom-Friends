/** Editor markup taken from local MVP commit 89c72bf. */
import { effectiveLook, escapeHtml as e, renderCard } from "./mvp-card.ts";
import type { Bio, Catalog, Category, Draft, Publication, Tag, User } from "./mvp-types.ts";

export const categories = [
  { id: "fandom", label: "Fandoms" }, { id: "character", label: "Characters" },
  { id: "pairing", label: "Pairings" }, { id: "interest", label: "Interests & activities" },
] as const;

type FandomChoice = { id: string; name: string; description: string };
type PairingChoice = { name: string; characters: string[] };
type SearchResults<T> =
  | { status: "idle" | "loading" }
  | { status: "ready"; matches: T[] }
  | { status: "error"; message: string };

export interface EditorTagSearch {
  query: string;
  examples: { name: string; category: Category }[];
  local: SearchResults<Tag>;
  pairings: SearchResults<PairingChoice>;
  selectedPairings: readonly string[];
  fandoms: SearchResults<FandomChoice>;
  pending: "add-fandom" | "request-fandom" | "add-pairing" | null;
  requested: boolean;
}

export function tagSearchView({ query, examples, local, pairings, selectedPairings, fandoms, pending, requested }: EditorTagSearch, selected: string[]) {
  function option(action: string, id: string, label: string, description: string, category?: Category) {
    const categoryLabel = categories.find((item) => item.id === category)?.label;
    return `<button type="button" class="tag-option" data-action="${action}" data-id="${e(id)}"${pending ? " disabled" : ""}><span><span class="tag-option-name">${e(label)}</span>${description ? `<span class="tag-alias">${e(description)}</span>` : ""}</span>${categoryLabel ? `<span class="tag-category">${e(categoryLabel)}</span>` : ""}<span aria-hidden="true">+</span></button>`;
  }

  const text = query.trim().toLocaleLowerCase();
  let suggestions = "";
  if (!text) {
    suggestions = examples.map(({ name, category }) => option("add-example-tag", name, name, "", category)).join("");
  } else {
    const localMatches = local.status === "ready" ? local.matches.filter(({ id }) => !selected.includes(id)) : [];
    const offeredPairings = pairings.status === "ready" ? pairings.matches : [];
    const pairingNames = new Set(offeredPairings.map(({ name }) => name));
    const takenPairings = new Set([...selectedPairings, ...localMatches.filter(({ category }) => category === "pairing").map(({ name }) => name)]);
    const existing = localMatches.map(({ id, name, category, aliases }) => {
      const alias = name.toLocaleLowerCase().includes(text) ? undefined : aliases[0];
      const isPairingMatch = category === "pairing" && pairingNames.has(name);
      return { isPairingMatch, markup: option("add-tag", id, name, alias ? `Also known as ${alias}` : "", category) };
    });
    suggestions = [
      ...existing.filter(({ isPairingMatch }) => isPairingMatch).map(({ markup }) => markup),
      ...offeredPairings.filter(({ name }) => !takenPairings.has(name)).map(({ name }) => option("add-pairing", name, name, "", "pairing")),
      ...existing.filter(({ isPairingMatch }) => !isPairingMatch).map(({ markup }) => markup),
    ].slice(0, 12).join("");
  }
  const localStatus = local.status === "loading" ? "Searching tags…" : local.status === "error" ? local.message : pairings.status === "error" ? pairings.message : "No matching tags in Fandom Friends.";
  if (!suggestions) suggestions = `<p class="tag-empty" role="status">${e(localStatus)}</p>`;
  if (pending === "add-pairing") suggestions = `<p class="tag-empty" role="status">Adding pairing…</p>${suggestions}`;

  const foundFandom = local.status === "ready" && local.matches.some(({ name, aliases, category }) =>
    category === "fandom" && [name, ...aliases].some((label) => label.toLocaleLowerCase() === text),
  );
  const lookupLabel = foundFandom ? "Search for another fandom" : "Search for more fandoms";
  if (!text) return { suggestions, fandoms: "", announcement: "", lookupLabel };

  const loading = fandoms.status === "loading";
  const button = fandoms.status === "ready" ? "" : `<button type="button" class="button secondary small" data-action="search-fandoms"${loading || pending ? " disabled" : ""}>${loading ? "Searching Wikidata…" : lookupLabel}</button>`;
  let results = "";
  if (fandoms.status === "ready") {
    results = fandoms.matches.length
      ? `<div class="tag-suggestions" role="group" aria-label="Wikidata results">${fandoms.matches.map(({ id, name, description }) => option("add-fandom", id, name, description)).join("")}</div>`
      : '<p class="tag-empty">No fandoms found on Wikidata.</p>';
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
    announcement = count ? `${count} ${count === 1 ? "fandom" : "fandoms"} found on Wikidata.` : "No fandoms found on Wikidata.";
  }
  return { suggestions, fandoms: `${button}${results}`, announcement, lookupLabel };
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

function renderFields(search: ReturnType<typeof tagSearchView>): string {
  const current = publication?.item === draft.id;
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
    <section class="panel"><div class="panel-heading"><div><h2>Layout</h2></div><button class="button ghost small" data-action="reset-style">Reset font & color</button></div><p class="field-label">Layout</p><div class="template-options" role="group" aria-label="Card layout">${catalog.templates.filter((item) => ["poster", "columns", "minimal"].includes(item.layout)).map((item) => `<button id="template-${e(item.id)}" class="template-option ${draft!.templateId === item.id ? 'selected' : ''}" data-action="template" data-id="${e(item.id)}" aria-pressed="${draft!.templateId === item.id}"><span class="template-mini ${e(item.layout)}" aria-hidden="true"><span></span><span></span><span></span></span><span class="template-name">${e(item.name)}</span></button>`).join('')}</div><p class="field-label">Font</p><div class="choice-row" role="group" aria-label="Card font">${catalog.fonts.map((font) => `<button id="font-${e(font)}" class="choice-button ${effectiveLook(draft!, catalog).font === font ? 'selected' : ''}" data-action="font" data-id="${e(font)}" aria-pressed="${effectiveLook(draft!, catalog).font === font}">${e(font)}</button>`).join('')}</div><p class="field-label">Color story</p><div class="choice-row" role="group" aria-label="Card palette">${catalog.palettes.map((palette) => `<button id="palette-${e(palette)}" class="choice-button ${effectiveLook(draft!, catalog).palette === palette ? 'selected' : ''}" data-action="palette" data-id="${e(palette)}" aria-pressed="${effectiveLook(draft!, catalog).palette === palette}"><span class="palette-swatch ${e(palette)}" aria-hidden="true"></span>${e(palette)}</button>`).join('')}</div><p class="help-text">Your font and color choices carry over when you switch layouts.</p></section>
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
