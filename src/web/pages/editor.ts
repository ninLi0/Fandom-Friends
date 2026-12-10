/** The local MVP editor workflow, connected to the alpha's concept API. */
import { CARD_COLOR_ROWS, normalizeColor, paletteColor } from "../../client/color.ts";
import { suggestPairings } from "../../pairings.ts";
import { tags as seedTags } from "../../seed/vocabulary.ts";
import { interestsGroup } from "../../seed/offered.ts";
import { api, codeOf, reason, refused, type SavedBio, type Suggestion, type Template } from "../api.ts";
import type { Page } from "../client.ts";
import { createContactEditor } from "../contact-editor.ts";
import { createCardExport } from "../card-export.ts";
import { createTagUpload } from "../picture-editor.ts";
import { h } from "../dom.ts";
import { tagLabel, t } from "../i18n.ts";
import { categories, editorView, pairingChoiceKey, renderEditorPreview, tagSearchView, type EditorSection, type EditorTagSearch } from "../editor-view.ts";
import { cardTagGroup } from "../card.ts";
import { effectiveLook, escapeHtml } from "../mvp-card.ts";
import { canChooseTagArtwork, isSourcedCharacter, isSourcedFandom, isSourcedPairing, type Bio, type Catalog, type Category, type Draft, type Publication, type Tag, type User } from "../mvp-types.ts";
import { chooseTagPicture, type PictureSource } from "../picture-picker.ts";

type BioID = SavedBio["bio"];
type TagID = Suggestion["tag"];
type TemplateID = Template["template"];
type Viewed = Exclude<Awaited<ReturnType<typeof api.bios.view>>, { error: unknown }>;
const maxBioNameLength = 60;
const tagSuggestionLimit = 24;
const seedByName = new Map(seedTags.map((tag) => [tag.name, tag]));

function categoryOf(parents: readonly string[]): Category {
  if (parents.includes(interestsGroup)) return "interest";
  if (parents.length > 1) return "pairing";
  return parents.length ? "character" : "fandom";
}

const examples = seedTags.filter(({ name }) => name !== interestsGroup).map(({ name, under = [] }) => ({
  name, category: categoryOf(under),
}));

/** Raise the same readable refusal the alpha API supplies. */
async function answer<Result extends object>(request: Promise<Result>): Promise<Exclude<Result, { error: unknown }>> {
  const result = await request;
  if (refused(result)) throw new Error(reason(result));
  return result as Exclude<Result, { error: unknown }>;
}

export const editorPage: Page = (context) => {
  const root = document.createElement("div");
  root.className = "bio-editor";
  let loadFailed = false;
  function drawLoadState() {
    root.innerHTML = loadFailed
      ? `<div class="page editor-page empty-state"><h1>${t("We couldn’t load this page.")}</h1><p>${t("Please try again.")}</p><button class="button primary" data-action="retry">${t("Try again")}</button></div>`
      : `<div class="page editor-page loading-state" role="status"><span class="spinner" aria-hidden="true"></span>${t("Getting things ready…")}</div>`;
  }
  drawLoadState();
  const lifetime = new AbortController();
  context.onLeave(() => lifetime.abort());
  const contacts = createContactEditor();
  context.onLeave(contacts.dispose);
  let scrollToContacts = location.hash === "#contact-details";
  let catalog: Catalog;
  const user: User = { id: "", username: context.username ?? "", handle: null };
  let bios: Bio[] = [];
  let publication: Publication | null = null;
  let draft: Draft | null = null;
  const exports = createCardExport(() => ({ draft: draft!, catalog, preview: root.querySelector<HTMLElement>("#card-preview [data-bio-card]") }));
  context.onLeave(exports.dispose);
  let dirty = false;
  let busy = false;
  let editorQuery = "";
  let searchRevision = 0;
  let suggestionTimer: ReturnType<typeof setTimeout> | undefined;
  let catalogTimer: ReturnType<typeof setTimeout> | undefined;
  const characterFandoms = new Map<string, NonNullable<Tag["parentLabels"]>>();
  let localTags: EditorTagSearch["local"] = { status: "idle" };
  let pairingMatches: EditorTagSearch["pairings"] = { status: "idle" };
  let fandomMatches: EditorTagSearch["fandoms"] = { status: "idle" };
  let pendingTagAction: EditorTagSearch["pending"] = null;
  let fandomRequested = false;
  let pendingSaveID: string | null = null;
  let previewColor: string | undefined;
  let section: EditorSection = "content";
  /** The tag whose panel is open: its picture, its star, and removing it. */
  let openTag: string | null = null;
  let nameInput: HTMLInputElement | undefined;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const toastRegion = document.createElement("div");
  toastRegion.className = "mvp-editor-toast";
  toastRegion.setAttribute("aria-live", "polite");
  toastRegion.setAttribute("aria-atomic", "true");
  document.body.append(toastRegion);
  context.onLeave(() => { clearTimeout(toastTimer); clearTimeout(suggestionTimer); clearTimeout(catalogTimer); toastRegion.remove(); });

  function toast(message: string, error = false, duration = 6000) {
    if (!root.isConnected) return;
    clearTimeout(toastTimer);
    toastRegion.innerHTML = `<div class="toast ${error ? "error" : "success"}" role="status"><span>${escapeHtml(message)}</span><button class="toast-close" aria-label="${t("Dismiss notification")}">×</button></div>`;
    toastRegion.querySelector("button")?.addEventListener("click", () => { toastRegion.innerHTML = ""; });
    toastTimer = setTimeout(() => { toastRegion.innerHTML = ""; }, duration);
  }

  const hasUnsavedChanges = () => dirty || (nameInput !== undefined && nameInput.value.trim() !== draft?.name);
  const mayDiscard = () => !hasUnsavedChanges() || window.confirm(t("You have unsaved changes. Leave without saving them?"));
  context.beforeLeave(() => {
    if (busy || contacts.isSaving()) return false;
    nameInput?.blur();
    return !(hasUnsavedChanges() || contacts.isDirty()) || window.confirm(t("You have unsaved changes. Leave without saving them?"));
  });
  window.addEventListener("beforeunload", (event) => {
    if (hasUnsavedChanges() || contacts.isDirty() || busy || contacts.isSaving()) { event.preventDefault(); event.returnValue = ""; }
  }, { signal: lifetime.signal });

  function newDraft(): Draft {
    return { id: null, name: bios.length ? t("Untitled bio") : t("My first bio"), displayName: user.username, note: "", tagIds: [], starredTagIds: [], artwork: new Map(), boundaries: [], pictures: [], templateId: catalog.templates[0]!.id, font: null, palette: null };
  }

  function fromBio(bio: Bio): Draft {
    return { id: bio.id, name: bio.name, displayName: bio.displayName, note: bio.note, tagIds: [...bio.tagIds], starredTagIds: [...bio.starredTagIds], artwork: new Map(bio.artwork), boundaries: [...bio.boundaries], pictures: bio.pictures.map(picture => ({ ...picture })), templateId: bio.templateId, font: bio.font, palette: bio.palette };
  }

  function fromViewed(viewed: Viewed): Bio {
    const { bio, name, card, overrides } = viewed;
    const currentTemplate = card.look.template ?? catalog.templates[0]!.id;
    const templateId = currentTemplate;
    return { id: bio, name, displayName: card.displayName, note: card.note, tagIds: card.tags.map((tag) => tag.tag),
      starredTagIds: card.tags.filter(tag => tag.favorite).map(tag => tag.tag),
      artwork: new Map(card.tags.flatMap(({ tag, artwork }) => artwork ? [[tag, artwork] as const] : [])),
      boundaries: [...card.boundaries],
      pictures: card.pictures.map(picture => ({ ...picture })),
      templateId, font: overrides.font, palette: overrides.palette,
      look: effectiveLook({ templateId, font: overrides.font, palette: overrides.palette }, catalog), updatedAt: "" };
  }

  function tagFromSuggestion({ main, mainName, zhName }: Pick<Suggestion, "main" | "mainName"> & { zhName?: string | null }, knownParents?: string[]): Tag {
    // Keep parent names so the card can show a pairing's character pictures.
    const inferredPairingParents = () => mainName.includes("/")
      ? suggestPairings(mainName).find(({ name }) => name === mainName)?.characters : undefined;
    const parents = knownParents ?? (isSourcedFandom(main) || isSourcedCharacter(main)
      ? [] : [...(seedByName.get(mainName)?.under ?? inferredPairingParents() ?? [])]);
    const category = isSourcedCharacter(main) ? "character" : isSourcedPairing(main) ? "pairing" : categoryOf(parents);
    return { id: main, name: mainName, zhName, parents, category, aliases: [] };
  }

  function loadCatalog(offered: Template[]) {
    const wanted = ["Convention poster", "Side by side (MVP)", "Quiet notes"];
    const templates = wanted.map((name) => {
      const template = offered.find((item) => item.name === name);
      if (!template) throw new Error(t("The bio templates could not be loaded. Try again."));
      return { id: template.template, name: name === "Side by side (MVP)" ? "Side by side" : name, layout: template.layout, font: template.font, palette: template.palette };
    });
    // Existing alpha bios keep their saved template until their owner selects another layout.
    templates.push(...offered.filter((template) => !wanted.includes(template.name)).map((template) => ({
      id: template.template, name: template.name, layout: template.layout, font: template.font, palette: template.palette,
    })));
    catalog = { tags: [], templates, fonts: ["Sans", "Serif", "Mono"], palettes: ["Ocean", "Sunset", "Forest"] };
  }

  async function loadAll() {
    const [list, templates, sharing] = await Promise.all([
      answer(api.bios.list({})), answer(api.templates.list({})), answer(api.sharing.status({})),
    ]);
    loadCatalog(templates.templates);
    user.handle = sharing.sharing.handle;
    publication = sharing.sharing.displayed ? { item: sharing.sharing.displayed, listed: sharing.sharing.open === true } : null;
    bios = [];
    for (const entry of list.bios) {
      const viewed = await answer(api.bios.view({ bio: entry.bio }));
      // Load saved tags with the bio, including tags added from Wikidata.
      for (const tag of viewed.card.tags) {
        if (catalog.tags.some((item) => item.id === tag.tag) || (tag.name === interestsGroup && !isSourcedFandom(tag.tag) && !isSourcedCharacter(tag.tag))) continue;
        const parentLabels = tag.under.filter((parent) => parent.direct);
        catalog.tags.push({ id: tag.tag, name: tag.name, zhName: tag.zhName, aliases: [], parentLabels, parents: parentLabels.map(({ name }) => name), category: cardTagGroup(tag), picture: tag.picture });
      }
      bios.push(fromViewed(viewed));
    }
    draft = bios.length ? fromBio(bios.find((bio) => bio.id === publication?.item) ?? bios[0]!) : newDraft();
    dirty = false;
    render();
  }

  function tagSearch(): EditorTagSearch {
    const selected = catalog.tags.filter(({ id }) => draft!.tagIds.includes(id) && !isSourcedFandom(id) && !isSourcedCharacter(id));
    const selectedNames = new Set(selected.map(({ name }) => name));
    return {
      query: editorQuery,
      examples: editorQuery.trim() ? [] : categories.flatMap(({ id }) => examples.filter(({ category, name }) => category === id && !selectedNames.has(name)).slice(0, 2)),
      local: localTags,
      pairings: pairingMatches,
      selectedPairings: selected.filter(({ category }) => category === "pairing"),
      fandoms: fandomMatches,
      pending: pendingTagAction,
      requested: fandomRequested,
    };
  }

  function state() {
    return { draft: draft!, catalog, bios, publication, user, dirty, section, tagSearch: tagSearch(), previewColor, openTag };
  }

  function selectSection(next: EditorSection) {
    if (next === section) return;
    const fields = root.querySelector<HTMLElement>(".editor-fields")!;
    const tabList = fields.querySelector<HTMLElement>(".editor-section-tabs")!;
    const scrolledPastStart = fields.getBoundingClientRect().top < tabList.getBoundingClientRect().top - 1;
    setCardColorOpen(false);
    section = next;
    for (const tab of fields.querySelectorAll<HTMLButtonElement>(".editor-section-tab")) {
      const active = tab.dataset.id === section;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      fields.querySelector<HTMLElement>(`#${tab.getAttribute("aria-controls")}`)!.hidden = !active;
    }
    fields.querySelector<HTMLButtonElement>(`#editor-tab-${section}`)!.focus({ preventScroll: true });
    if (scrolledPastStart) fields.scrollIntoView({ block: "start" });
  }

  function drawTagSearch(view: ReturnType<typeof tagSearchView>, section?: "local" | "fandoms") {
    if (section !== "fandoms") root.querySelector("#editor-suggestions")!.innerHTML = view.suggestions;
    // Shared results can arrive after Wikidata and supersede a duplicate catalog option.
    if (section !== "local" || fandomMatches.status === "ready") {
      root.querySelector("#editor-fandoms")!.innerHTML = view.fandoms;
      root.querySelector("#editor-fandom-status")!.textContent = view.announcement;
    }
  }

  function updateTagSearch(section?: "local" | "fandoms") {
    if (!draft || lifetime.signal.aborted) return;
    drawTagSearch(tagSearchView(tagSearch(), draft.tagIds), section);
  }

  function searchInput() {
    return root.querySelector<HTMLInputElement>("#editor-search")!;
  }

  function resetTagSearch(query = "") {
    searchRevision += 1;
    clearTimeout(suggestionTimer);
    clearTimeout(catalogTimer);
    editorQuery = query;
    localTags = { status: query.trim() ? "loading" : "idle" };
    pairingMatches = { status: "idle" };
    fandomMatches = { status: "idle" };
    fandomRequested = false;
  }

  async function suggestTags(text: string, revision: number) {
    const [tags, pairings] = await Promise.allSettled([
      answer(api.tags.suggest({ text, limit: tagSuggestionLimit })),
      /[\s/×]/u.test(text.normalize("NFKC")) ? answer(api.pairings.suggest({ text })) : Promise.resolve({ candidates: [] }),
    ]);
    if (revision !== searchRevision || lifetime.signal.aborted) return;
    if (tags.status === "fulfilled") {
      const matches = new Map<string, Tag>();
      for (const suggestion of tags.value.tags) {
        if (suggestion.mainName === interestsGroup && !isSourcedFandom(suggestion.main) && !isSourcedCharacter(suggestion.main)) continue;
        const tag = matches.get(suggestion.main) ?? tagFromSuggestion(suggestion);
        if (suggestion.name !== suggestion.mainName) tag.aliases.push(suggestion.name);
        matches.set(tag.id, tag);
      }
      // An imported character's fandom tells characters with the same name apart in the list.
      await Promise.all([...matches.values()].filter(({ id, parents }) => isSourcedCharacter(id) && !parents.length).slice(0, 12).map(async (tag) => {
        const known = characterFandoms.get(tag.id) ?? await answer(api.tags.details({ tag: tag.id as TagID })).then(({ parents }) => parents, () => undefined);
        if (known) {
          characterFandoms.set(tag.id, known);
          tag.parentLabels = known;
          tag.parents = known.map(({ name }) => name);
        }
      }));
      if (revision !== searchRevision || lifetime.signal.aborted) return;
      localTags = { status: "ready", matches: [...matches.values()] };
    } else {
      const error: unknown = tags.reason;
      localTags = { status: "error", message: error instanceof Error ? error.message : t("Tags couldn’t be loaded. Try the search again.") };
    }
    pairingMatches = pairings.status === "fulfilled"
      ? { status: "ready", matches: pairings.value.candidates }
      : { status: "error", message: t("Pairing suggestions couldn’t be loaded. Try the search again.") };
    updateTagSearch("local");
  }

  function changeTagQuery(query: string, isComposing = false) {
    resetTagSearch(query);
    updateTagSearch();
    const text = query.trim();
    if (!text || isComposing) return;
    const revision = searchRevision;
    suggestionTimer = setTimeout(() => void suggestTags(text, revision), 180);
    catalogTimer = setTimeout(() => {
      if (revision === searchRevision) void searchFandoms();
    }, 500);
  }

  async function searchFandoms() {
    const text = editorQuery.trim();
    if (!text || fandomMatches.status === "loading" || lifetime.signal.aborted) return;
    clearTimeout(catalogTimer);
    const revision = searchRevision;
    fandomMatches = { status: "loading" };
    updateTagSearch("fandoms");
    try {
      const { candidates } = await answer(api.fandoms.search({ text }));
      if (revision !== searchRevision || lifetime.signal.aborted) return;
      fandomMatches = { status: "ready", matches: candidates };
    } catch (error) {
      if (revision !== searchRevision || lifetime.signal.aborted) return;
      fandomMatches = { status: "error", message: error instanceof Error ? error.message : t("Wikidata couldn’t be reached. Try again.") };
    }
    updateTagSearch("fandoms");
  }

  function addTag(tag: Tag, clearSearch = true) {
    const known = catalog.tags.find(({ id }) => id === tag.id);
    if (!known) catalog.tags.push(tag);
    else {
      if (tag.picture) known.picture = tag.picture;
      if (tag.zhName) known.zhName = tag.zhName;
    }
    if (!draft!.tagIds.includes(tag.id)) {
      draft!.tagIds.push(tag.id);
      dirty = true;
    }
    if (clearSearch) resetTagSearch();
    updateEditor(true, clearSearch);
  }

  async function addExistingTag(tag: Tag) {
    const revision = searchRevision;
    if ((isSourcedFandom(tag.id) || isSourcedCharacter(tag.id) || isSourcedPairing(tag.id)) && !catalog.tags.some(({ id }) => id === tag.id)) {
      const details = await answer(api.tags.details({ tag: tag.id as TagID }));
      tag = { ...tag, picture: details.picture, parentLabels: details.parents, parents: details.parents.map(({ name }) => name) };
    }
    if (!lifetime.signal.aborted) addTag(tag, revision === searchRevision);
  }

  async function addPairing(key: string) {
    const choice = pairingMatches.status === "ready" && pairingMatches.matches.find((pairing) => pairingChoiceKey(pairing.characters) === key);
    if (!choice) return;
    const revision = searchRevision;
    pendingTagAction = "add-pairing";
    searchInput().focus({ preventScroll: true });
    updateTagSearch();
    try {
      const { tag } = await answer(api.pairings.add({ characters: choice.characters }));
      if (!lifetime.signal.aborted) {
        addTag(tagFromSuggestion(tag, choice.characters), revision === searchRevision);
        toast(t("“{name}” is in your bio draft.", { name: tagLabel(tag.mainName, tag.zhName) }));
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : t("The pairing couldn’t be added. Try again."), true);
    } finally {
      pendingTagAction = null;
      updateTagSearch();
    }
  }

  async function addFandom(id: string) {
    if (fandomMatches.status !== "ready" || !fandomMatches.matches.some((candidate) => candidate.id === id && candidate.kind === "fandom")) return;
    const revision = searchRevision;
    pendingTagAction = "add-fandom";
    searchInput().focus({ preventScroll: true });
    updateTagSearch();
    try {
      const { tag, picture } = await answer(api.fandoms.add({ id }));
      if (!lifetime.signal.aborted) {
        addTag({ ...tagFromSuggestion(tag), picture }, revision === searchRevision);
        toast(t("“{name}” is in your bio draft.", { name: tagLabel(tag.mainName, tag.zhName) }));
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : t("The fandom couldn’t be added. Try again."), true);
    } finally {
      pendingTagAction = null;
      updateTagSearch();
    }
  }

  async function addCharacter(id: string) {
    if (fandomMatches.status !== "ready" || !fandomMatches.matches.some((candidate) => candidate.id === id && candidate.kind === "character")) return;
    const revision = searchRevision;
    pendingTagAction = "add-character";
    searchInput().focus({ preventScroll: true });
    updateTagSearch();
    try {
      const { tag, fandomTag } = await answer(api.characters.add({ id }));
      if (lifetime.signal.aborted) return;
      let parentLabels: Tag["parentLabels"];
      if (fandomTag) {
        const known = catalog.tags.find(({ id: tagId }) => tagId === tag.main);
        parentLabels = known?.parentLabels ?? (await answer(api.tags.details({ tag: tag.main }))).parents;
      }
      if (lifetime.signal.aborted) return;
      addTag({ ...tagFromSuggestion(tag, parentLabels?.map(({ name }) => name)), parentLabels, category: "character" }, revision === searchRevision);
      toast(t("“{name}” is in your bio draft.", { name: tagLabel(tag.mainName, tag.zhName) }));
    } catch (error) {
      toast(error instanceof Error ? error.message : t("The character couldn’t be added. Try again."), true);
    } finally {
      pendingTagAction = null;
      updateTagSearch();
      if (revision === searchRevision && !lifetime.signal.aborted && document.activeElement === searchInput()) {
        root.querySelector<HTMLButtonElement>(`[data-action="add-character"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
      }
    }
  }

  async function requestFandom() {
    const name = editorQuery.trim();
    if (!name || fandomMatches.status !== "ready" || fandomRequested) return;
    const revision = searchRevision;
    pendingTagAction = "request-fandom";
    searchInput().focus({ preventScroll: true });
    updateTagSearch();
    try {
      await answer(api.fandoms.request({ name }));
      if (revision === searchRevision) fandomRequested = true;
      else toast(t("Fandom request submitted."));
    } catch (error) {
      toast(error instanceof Error ? error.message : t("The request couldn’t be sent. Try again."), true);
    } finally {
      pendingTagAction = null;
      updateTagSearch();
    }
  }

  function showTabName(tab: HTMLButtonElement, name: string) {
    tab.querySelector(".bio-tab-name")!.textContent = name;
    tab.title = t("{name} · Double-click to rename", { name });
  }

  function render(focusId?: string, selectedTab?: HTMLButtonElement) {
    if (!draft || lifetime.signal.aborted) return;
    previewColor = undefined;
    document.title = t("My bios · Fandom Friends");
    const view = editorView(state());
    const leftScroll = root.querySelector<HTMLElement>(".editor-main")?.scrollTop ?? 0;
    const rightScroll = root.querySelector<HTMLElement>(".editor-aside")?.scrollTop ?? 0;
    if (selectedTab) {
      // Keep the clicked tab and its label mounted so the second click can land on the same element.
      const previous = root.querySelector<HTMLButtonElement>('.bio-tab[aria-pressed="true"]');
      if (previous?.hasAttribute("data-unsaved-tab")) previous.remove();
      else if (previous) {
        previous.classList.remove("active");
        previous.setAttribute("aria-pressed", "false");
        const saved = bios.find((bio) => bio.id === previous.dataset.id);
        if (saved) showTabName(previous, saved.name);
      }
      selectedTab.classList.add("active");
      selectedTab.setAttribute("aria-pressed", "true");
      root.querySelector(".editor-fields")!.innerHTML = view.fields;
      root.querySelector(".editor-aside")!.innerHTML = view.aside;
    } else {
      root.innerHTML = view.html;
    }
    const aside = root.querySelector<HTMLElement>(".editor-aside")!;
    aside.append(contacts.element);
    root.querySelector("#card-preview")!.after(exports.element);
    root.querySelector<HTMLElement>(".editor-main")!.scrollTop = leftScroll;
    aside.scrollTop = rightScroll;
    if (scrollToContacts) {
      scrollToContacts = false;
      contacts.element.scrollIntoView({ block: "start" });
    }
    const tabs = root.querySelector<HTMLElement>(".bio-tabs");
    const active = tabs?.querySelector(".bio-tab.active");
    if (tabs && active) {
      const overflow = active.getBoundingClientRect().right - tabs.getBoundingClientRect().right;
      if (overflow > 0) tabs.scrollLeft += Math.ceil(overflow);
    }
    if (focusId) root.querySelector<HTMLElement>(`[id="${CSS.escape(focusId)}"]`)?.focus({ preventScroll: true });
  }

  context.onLanguageChange(() => {
    contacts.refreshLanguage();
    exports.refreshLanguage();
    toastRegion.replaceChildren();
    if (!draft) return drawLoadState();
    const boundaries = root.querySelector<HTMLTextAreaElement>("#bio-boundaries")?.value;
    const handle = root.querySelector<HTMLInputElement>("#public-handle")?.value;
    const colorOpen = root.querySelector("#card-color-toggle")?.getAttribute("aria-expanded") === "true";
    const color = root.querySelector<HTMLInputElement>("#card-color-input")?.value;
    nameInput?.blur();
    render();
    const boundaryInput = root.querySelector<HTMLTextAreaElement>("#bio-boundaries");
    if (boundaryInput && boundaries !== undefined) boundaryInput.value = boundaries;
    const newHandle = root.querySelector<HTMLInputElement>("#public-handle");
    if (newHandle && handle !== undefined) newHandle.value = handle;
    if (colorOpen) {
      setCardColorOpen(true);
      const input = root.querySelector<HTMLInputElement>("#card-color-input");
      if (input && color !== undefined) {
        input.value = color;
        const normalized = normalizeColor(color);
        if (normalized) previewCardColor(normalized);
      }
    }
  });

  function selectBio(tab: HTMLButtonElement) {
    if (tab.getAttribute("aria-pressed") === "true") return true;
    const bio = bios.find((item) => item.id === tab.dataset.id);
    nameInput?.blur();
    if (!bio || !mayDiscard()) return false;
    draft = fromBio(bio);
    openTag = null;
    pendingSaveID = null;
    dirty = false;
    resetTagSearch();
    render(undefined, tab);
    tab.focus({ preventScroll: true });
    return true;
  }

  function renameTab(tab: HTMLButtonElement) {
    if (!draft || busy || nameInput || tab.getAttribute("aria-pressed") !== "true") return;
    const editing = draft;
    const input = h("input", {
      className: `${tab.className} bio-tab-rename`, type: "text", value: editing.name,
      maxLength: maxBioNameLength, ariaLabel: t("Private bio name"),
    });
    nameInput = input;

    function finish(apply: boolean, restoreFocus: boolean) {
      if (nameInput !== input) return;
      nameInput = undefined;
      if (!root.contains(input)) return;
      input.replaceWith(tab);
      const name = input.value.trim();
      if (apply && name && name.length <= maxBioNameLength && name !== editing.name) {
        editing.name = name;
        dirty = true;
        showTabName(tab, name);
        updateEditor();
      }
      if (restoreFocus) tab.focus({ preventScroll: true });
    }

    input.addEventListener("blur", () => finish(true, false));
    input.addEventListener("input", () => input.setCustomValidity(""));
    input.addEventListener("keydown", (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape") {
        event.preventDefault();
        finish(false, true);
      } else if (event.key === "Enter") {
        event.preventDefault();
        const name = input.value.trim();
        if (!name) input.setCustomValidity(t("Enter a bio name."));
        else if (name.length > maxBioNameLength) input.setCustomValidity(t("Use at most {count} characters.", { count: maxBioNameLength }));
        if (input.reportValidity()) finish(true, true);
      }
    });
    tab.replaceWith(input);
    input.focus();
    input.select();
  }

  function updateEditor(tagsChanged = false, focusSearch = true) {
    if (!draft) return;
    const view = editorView(state());
    root.querySelector("#card-preview")!.innerHTML = view.preview;
    root.querySelector("#save-status")!.textContent = dirty ? t("Unsaved changes") : "";
    root.querySelector("#note-count")!.textContent = String(draft.note.length);
    if (tagsChanged) {
      root.querySelector("#editor-tags")!.innerHTML = view.tags;
      drawTagSearch(view.search);
      searchInput().value = editorQuery;
      if (focusSearch) searchInput().focus({ preventScroll: true });
    }
    const publish = root.querySelector<HTMLButtonElement>('[data-action="publish"]');
    if (publish) {
      publish.textContent = publication?.item === draft.id ? t("Save public changes") : t("Save & publish this bio");
      // "Your bio is public" is drawn as a quiet button; once there is something to save, it is the main action again.
      if (dirty) publish.classList.replace("secondary", "primary");
    }
  }

  function previewCardColor(color?: string) {
    const preview = root.querySelector("#card-preview");
    if (!draft || !preview) return;
    previewColor = color;
    const swatchColor = color ?? paletteColor(effectiveLook(draft, catalog).palette);
    const toggle = root.querySelector<HTMLButtonElement>("#card-color-toggle");
    toggle?.querySelector<HTMLElement>(".card-color-sample")?.style.setProperty("--swatch-color", swatchColor);
    toggle?.setAttribute("aria-label", t("Color, {color}", { color: swatchColor }));
    preview.innerHTML = renderEditorPreview(draft, catalog, user.handle, color);
  }

  function setCardColorOpen(open: boolean, restoreFocus = false) {
    const toggle = root.querySelector<HTMLButtonElement>("#card-color-toggle");
    const popover = root.querySelector<HTMLElement>("#card-color-popover");
    if (!toggle || !popover || popover.hidden === !open) return;
    toggle.setAttribute("aria-expanded", String(open));
    popover.hidden = !open;
    if (!open) {
      const input = popover.querySelector<HTMLInputElement>("#card-color-input")!;
      input.value = input.defaultValue;
      clearCardColorError(input);
      previewCardColor();
      if (restoreFocus) toggle.focus({ preventScroll: true });
    }
  }

  function clearCardColorError(input: HTMLInputElement) {
    input.removeAttribute("aria-invalid");
    const error = root.querySelector<HTMLElement>("#card-color-error")!;
    error.hidden = true;
    error.textContent = "";
  }

  function applyCardColor(palette: string) {
    if (!draft) return;
    if (effectiveLook(draft, catalog).palette === palette) {
      setCardColorOpen(false, true);
      return;
    }
    draft.palette = palette;
    dirty = true;
    render("card-color-toggle");
  }

  /** Returns focus to a control for the tag after the tag list is drawn again: the tag itself, or one in its panel. */
  function focusTagAction(action: "open-tag" | "toggle-favorite" | "choose-tag-picture", id: string) {
    const selector = action === "open-tag" ? `.tag-chip-name[data-id="${CSS.escape(id)}"]` : `#tag-panel [data-action="${action}"][data-id="${CSS.escape(id)}"]`;
    root.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }

  /** Opens a tag's panel below its group, or closes it, and keeps focus where the person was. */
  function setOpenTag(id: string | null, focus: "open-tag" | null = "open-tag") {
    const previous = openTag;
    openTag = id;
    updateEditor(true, false);
    const target = id ?? previous;
    if (focus && target) focusTagAction(focus, target);
  }

  /** One picture dialog per tag: a catalog picture where one is allowed, or the person's own upload. */
  async function findTagArtwork(tag: Tag, returnTo: "toggle-favorite" | "choose-tag-picture") {
    const active = draft;
    if (!active) return;
    const searchCatalog = async (text: string, source: PictureSource) =>
      (await answer(api.fandoms.pictures.search({ text, source }))).pictures;
    const name = tagLabel(tag.name, tag.zhName);
    const selected = await chooseTagPicture({
      name,
      query: tag.name.replace(/\s+\([^()]+\)$/u, ""),
      signal: lifetime.signal,
      search: canChooseTagArtwork(tag.id) ? searchCatalog : undefined,
      upload: createTagUpload({ id: tag.id, name }, () => active, () => { dirty = true; updateEditor(); }),
      startOnUpload: active.pictures.some(picture => picture.tag === tag.id),
    });
    if (draft !== active || lifetime.signal.aborted) return;
    if (selected) {
      active.artwork.set(tag.id, selected);
      dirty = true;
    }
    updateEditor(true, false);
    focusTagAction(returnTo, tag.id);
  }

  /** Keep the original explicit Save workflow; API calls happen only after Save or Publish. */
  async function save(asNew = false): Promise<Bio> {
    if (!draft) throw new Error(t("Choose a bio first."));
    if (!draft.name.trim() || !draft.displayName.trim()) {
      section = "content";
      throw new Error(t("Give your bio a saved name and a display name first."));
    }
    if (draft.name.length > maxBioNameLength || draft.displayName.length > 60 || draft.note.length > 280) {
      section = "content";
      throw new Error(t("Check the length of your bio fields."));
    }
    if (draft.boundaries.length > 10 || draft.boundaries.some(label => label.length > 64)) {
      section = "content";
      throw new Error(t("Use up to ten Do Not Interact tags, with at most 64 characters each."));
    }
    const input = { ...draft, tagIds: [...draft.tagIds], starredTagIds: [...draft.starredTagIds], artwork: new Map(draft.artwork), boundaries: [...draft.boundaries], pictures: draft.pictures.map(picture => ({ ...picture })) };
    // The alpha's Drafting concept requires unique saved names. A copy keeps a distinct private name.
    if (asNew && !pendingSaveID && bios.some((bio) => bio.name === input.name)) {
      let number = 1;
      do { const suffix = number === 1 ? t(" (copy)") : t(" (copy {number})", { number }); input.name = `${draft.name.slice(0, maxBioNameLength - suffix.length)}${suffix}`; number += 1; }
      while (bios.some((bio) => bio.name === input.name));
    }
    let id = pendingSaveID ?? (asNew ? null : input.id);
    if (!id) {
      id = (await answer(api.bios.start({ name: input.name }))).bio;
      // Remember a created draft if a later request fails, so Retry Save edits it rather than creating another.
      draft.id = id;
      draft.name = input.name;
      pendingSaveID = id;
      dirty = true;
    }
    const bio = id as BioID;
    // Re-read after a failed save: earlier requests may already have persisted part of it.
    const before = await answer(api.bios.view({ bio }));
    if (before?.name !== input.name) await answer(api.bios.rename({ bio, name: input.name }));
    await answer(api.bios.details({ bio, displayName: input.displayName, note: input.note }));
    if (JSON.stringify(before.card.boundaries) !== JSON.stringify(input.boundaries)) await answer(api.bios.boundaries({ bio, boundaries: input.boundaries }));
    const previous = new Map(before.card.tags.map(entry => [entry.tag, entry]));
    for (const tag of previous.keys()) if (!input.tagIds.includes(tag)) await answer(api.bios.tags.remove({ bio, tag }));
    const replacedTags = new Set<string>();
    for (const id of input.tagIds) {
      const tag = id as TagID;
      if (previous.get(tag)?.artwork && !input.artwork.has(id)) {
        // Removing and re-adding a tag in this draft also discards its old per-bio image choice.
        await answer(api.bios.tags.remove({ bio, tag }));
        previous.delete(tag);
        replacedTags.add(id);
      }
    }
    for (const id of input.tagIds) {
      const tag = id as TagID;
      const oldTag = previous.get(tag);
      if (!oldTag) await answer(api.bios.tags.add({ bio, tag }));
      const artwork = input.artwork.get(id);
      // Keep a chosen catalog image when copying a bio, even if the tag is currently unstarred.
      if (artwork && artwork.title !== oldTag?.artwork?.title) {
        await answer(api.bios.tags.picture({ bio, tag, title: artwork.title }));
      }
      const favorite = input.starredTagIds.includes(id);
      if (favorite !== (oldTag?.favorite ?? false)) await answer(api.bios.tags.favorite({ bio, tag, favorite }));
    }
    for (const picture of before.card.pictures) {
      if (!input.pictures.some(row => row.tag === picture.tag)) await answer(api.bios.pictures.remove({ bio, tag: picture.tag as TagID }));
    }
    for (const picture of input.pictures) {
      const previousPicture = replacedTags.has(picture.tag) ? undefined : before.card.pictures.find(row => row.tag === picture.tag);
      if (previousPicture?.url !== picture.url || previousPicture.credit !== picture.credit) {
        await answer(api.bios.pictures.set({ bio, tag: picture.tag as TagID, data: picture.url, credit: picture.credit }));
      }
    }
    if (before?.card.look.template !== input.templateId) await answer(api.bios.look.template({ bio, template: input.templateId as TemplateID }));
    if (before?.overrides.font !== input.font || before?.overrides.palette !== input.palette) {
      // Only a look with its own font or palette can be reset; asking for any other is refused.
      if (before?.overrides.font != null || before?.overrides.palette != null) {
        const reset = await api.bios.look.reset({ bio });
        if (refused(reset) && codeOf(reset) !== "LOOK_NOT_CUSTOMIZED") throw new Error(reason(reset));
      }
      if (input.font !== null) await answer(api.bios.look.font({ bio, font: input.font }));
      if (input.palette !== null) await answer(api.bios.look.palette({ bio, palette: input.palette }));
    }
    const viewed = await answer(api.bios.view({ bio }));
    const persisted = fromViewed(viewed);
    const index = bios.findIndex((item) => item.id === id);
    if (index < 0) bios.push(persisted); else bios[index] = persisted;
    draft = fromBio(persisted);
    pendingSaveID = null;
    dirty = false;
    return persisted;
  }

  async function refreshSharing() {
    const { sharing } = await answer(api.sharing.status({}));
    user.handle = sharing.handle;
    publication = sharing.displayed ? { item: sharing.displayed, listed: sharing.open === true } : null;
  }

  async function action(name: string, id: string) {
    if (!draft) return;
    if (name === "new-bio") {
      if (!mayDiscard()) return;
      draft = newDraft();
      openTag = null;
      section = "content";
      pendingSaveID = null;
      dirty = false; resetTagSearch(); render();
      root.querySelector<HTMLButtonElement>('.bio-tab[aria-pressed="true"]')?.focus({ preventScroll: true });
      return;
    }
    if (name === "add-example-tag") {
      const revision = searchRevision;
      const { tags } = await answer(api.tags.suggest({ text: id, limit: tagSuggestionLimit }));
      if (lifetime.signal.aborted) return;
      const match = tags.find((tag) => tag.name === id && tag.mainName === id && !isSourcedFandom(tag.main) && !isSourcedCharacter(tag.main));
      if (!match) throw new Error(t("The tag “{name}” couldn’t be found. Try searching by name.", { name: id }));
      addTag(tagFromSuggestion(match), revision === searchRevision);
      return;
    }
    if (name === "add-tag" && localTags.status === "ready") {
      const tag = localTags.matches.find((match) => match.id === id);
      if (tag) await addExistingTag(tag);
      return;
    }
    if (name === "open-tag") { setOpenTag(openTag === id ? null : id); return; }
    if (name === "close-tag") { setOpenTag(null); return; }
    if (name === "remove-tag") {
      if (openTag === id) openTag = null;
      draft.tagIds = draft.tagIds.filter((tag) => tag !== id);
      draft.starredTagIds = draft.starredTagIds.filter(tag => tag !== id);
      draft.pictures = draft.pictures.filter(picture => picture.tag !== id);
      draft.artwork.delete(id);
      dirty = true;
      resetTagSearch();
      updateEditor(true);
      return;
    }
    if (name === "toggle-favorite") {
      const tag = catalog.tags.find(tag => tag.id === id);
      if (!tag || !draft.tagIds.includes(id)) return;
      // The star only marks a current favorite; the tag keeps its picture either way.
      const wasFavorite = draft.starredTagIds.includes(id);
      draft.starredTagIds = wasFavorite
        ? draft.starredTagIds.filter(tag => tag !== id) : [...draft.starredTagIds, id];
      dirty = true;
      updateEditor(true, false);
      focusTagAction("toggle-favorite", id);
      return;
    }
    if (name === "choose-tag-picture") {
      const tag = catalog.tags.find(tag => tag.id === id);
      if (!tag || !draft.tagIds.includes(id)) return;
      await findTagArtwork(tag, "choose-tag-picture");
      return;
    }
    if (name === "add-pairing") return addPairing(id);
    if (name === "add-fandom") return addFandom(id);
    if (name === "add-character") return addCharacter(id);
    if (name === "request-fandom") return requestFandom();
    if (["template", "font", "reset-style"].includes(name)) {
      if (name === "template") draft.templateId = id;
      if (name === "font") draft.font = id;
      if (name === "reset-style") { draft.font = null; draft.palette = null; }
      dirty = true; const focused = (document.activeElement as HTMLElement | null)?.id; render(focused); return;
    }
    if (name === "save" || name === "save-as-new") {
      await save(name === "save-as-new"); render(); toast(t("Bio saved."), false, 3000); return;
    }
    if (name === "publish") {
      if (dirty || !draft.id) await save();
      if (publication?.item !== draft!.id) await answer(api.sharing.display({ bio: draft!.id as BioID }));
      await refreshSharing(); render(); toast(t("Published. Anyone with your link can read this bio now.")); return;
    }
    if (name === "unpublish") {
      if (!window.confirm(t("Unpublish your public bio? Your saved bios will stay private, and Open to New Friends will turn off."))) return;
      await answer(api.sharing.hide({})); publication = null; render(); toast(t("Your bio is now private.")); return;
    }
    if (name === "delete-bio") {
      if (!draft.id || !window.confirm(t("Delete “{name}”?{publicEffect} This cannot be undone.", { name: draft.name, publicEffect: publication?.item === draft.id ? t(" This also removes your public card and discovery listing.") : "" }))) return;
      await answer(api.bios.discard({ bio: draft.id as BioID }));
      if (publication?.item === draft.id) publication = null;
      bios = bios.filter((bio) => bio.id !== draft!.id);
      draft = bios.length ? fromBio(bios[0]!) : newDraft(); openTag = null; dirty = false; resetTagSearch(); render(); toast(t("Bio deleted.")); return;
    }
    if (name === "copy-link") {
      const link = `${location.origin}/u/${user.handle}`;
      try { await navigator.clipboard.writeText(link); toast(t("Public link copied.")); }
      catch { toast(t("Your public link: {link}", { link })); }
    }
  }

  async function run(task: () => Promise<void>, lock = true) {
    if (busy) return;
    // Some browsers leave a text input focused when the user clicks a button.
    nameInput?.blur();
    busy = true;
    if (lock) { root.inert = true; root.setAttribute("aria-busy", "true"); }
    try { await task(); }
    catch (error) {
      if (draft) render();
      else {
        loadFailed = true;
        drawLoadState();
      }
      toast(error instanceof Error ? error.message : t("Please try again."), true);
    }
    finally { busy = false; root.inert = false; root.removeAttribute("aria-busy"); }
  }

  root.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLAnchorElement>("a[data-nav]");
    if (anchor && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault(); if (!busy) context.go(anchor.pathname); return;
    }
    const control = event.target.closest<HTMLElement>("[data-action]");
    if (!control || busy || control instanceof HTMLButtonElement && control.disabled) return;
    event.preventDefault();
    const name = control.dataset.action ?? "";
    if (name === "editor-section") {
      if (control.dataset.id === "content" || control.dataset.id === "layout") selectSection(control.dataset.id);
      return;
    }
    if (name === "retry") { void run(loadAll); return; }
    if (name === "retry-fandom-search") {
      searchInput().focus({ preventScroll: true });
      void searchFandoms();
      return;
    }
    if (name === "toggle-card-color") {
      setCardColorOpen(control.getAttribute("aria-expanded") !== "true");
      return;
    }
    if (name === "pick-card-color") {
      const color = normalizeColor(control.dataset.id);
      if (color) applyCardColor(catalog.palettes.find((preset) => paletteColor(preset) === color) ?? color);
      return;
    }
    if (name === "select-bio" && control instanceof HTMLButtonElement) {
      if (event.detail < 2) selectBio(control);
      return;
    }
    void run(() => action(name, control.dataset.id ?? ""), ["save", "save-as-new", "publish", "unpublish", "delete-bio", "copy-link"].includes(name));
  });

  root.addEventListener("dblclick", (event) => {
    if (!(event.target instanceof Element)) return;
    const tab = event.target.closest<HTMLButtonElement>("button.bio-tab");
    if (tab) renameTab(tab);
  });

  root.addEventListener("keydown", (event) => {
    const button = event.target;
    if (event.isComposing || busy || !(button instanceof HTMLButtonElement)) return;
    if (button.dataset.action === "editor-section") {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "Home") selectSection("content");
      else if (event.key === "End") selectSection("layout");
      else selectSection(section === "content" ? "layout" : "content");
    } else if (button.dataset.action === "pick-card-color") {
      const swatches = Array.from(root.querySelectorAll<HTMLButtonElement>(".card-color-swatch"));
      const index = swatches.indexOf(button);
      const columns = CARD_COLOR_ROWS[0]!.length;
      let next = index;
      switch (event.key) {
        case "ArrowLeft": if (index % columns > 0) next -= 1; break;
        case "ArrowRight": if (index % columns < columns - 1) next += 1; break;
        case "ArrowUp": next -= columns; break;
        case "ArrowDown": next += columns; break;
        default: return;
      }
      event.preventDefault();
      const target = swatches[next];
      if (target && target !== button) {
        button.tabIndex = -1;
        target.tabIndex = 0;
        target.focus({ preventScroll: true });
      }
    } else if (event.key === "F2" && button.classList.contains("bio-tab")) {
      event.preventDefault();
      if (selectBio(button)) renameTab(button);
    }
  });

  function dismissCardColorOutside(event: Event) {
    if (event.target instanceof Element && !event.target.closest("#card-color-picker")) setCardColorOpen(false);
  }
  document.addEventListener("pointerdown", dismissCardColorOutside, { signal: lifetime.signal });
  document.addEventListener("focusin", dismissCardColorOutside, { signal: lifetime.signal });

  root.addEventListener("input", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) || !draft) return;
    if (input.id === "editor-search") {
      changeTagQuery(input.value, event instanceof InputEvent && event.isComposing);
      return;
    }
    if (input instanceof HTMLInputElement && input.id === "card-color-input") {
      clearCardColorError(input);
      const color = normalizeColor(input.value);
      if (color) previewCardColor(color);
      return;
    }
    if (input.dataset.field === "displayName" || input.dataset.field === "note") {
      draft[input.dataset.field] = input.value; dirty = true; updateEditor();
    }
    if (input.dataset.field === "boundaries") {
      draft.boundaries = input.value.split(/\r?\n/u).map(label => label.trim()).filter(Boolean);
      dirty = true; updateEditor();
    }
  });

  root.addEventListener("compositionend", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.id === "editor-search") changeTagQuery(event.target.value);
  });

  root.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.id === "card-color-form") {
      event.preventDefault();
      if (busy) return;
      const input = form.querySelector<HTMLInputElement>("#card-color-input")!;
      const color = normalizeColor(input.value);
      if (color) applyCardColor(color);
      else {
        input.setAttribute("aria-invalid", "true");
        const error = form.querySelector<HTMLElement>("#card-color-error")!;
        error.hidden = false;
        error.textContent = t("Enter a valid HEX, RGB, or HSL color.");
        input.focus();
      }
      return;
    }
    if (form.id !== "handle-form") return;
    event.preventDefault();
    void run(async () => {
      await answer(api.sharing.claim({ handle: String(new FormData(form).get("handle") ?? "") }));
      await refreshSharing(); render(); toast(t("Handle saved. Next, publish a bio to make your link work."));
    });
  });

  root.addEventListener("change", (event) => {
    if (!(event.target instanceof HTMLInputElement) || event.target.id !== "listing-toggle") return;
    const input = event.target; const requested = input.checked;
    if (busy) { input.checked = publication?.listed ?? false; return; }
    void run(async () => {
      try {
        if (requested) await answer(api.sharing.open({})); else await answer(api.sharing.close({}));
        await refreshSharing(); render(); toast(requested ? t("You’re open to new friends.") : t("Open to New Friends is off. Your public link still works."));
      } catch (error) { input.checked = !requested; throw error; }
    });
  });

  window.addEventListener("keydown", (event) => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape" && root.querySelector('#card-color-toggle[aria-expanded="true"]')) {
      event.preventDefault();
      setCardColorOpen(false, true);
      return;
    }
    // Escape closes an open tag panel and returns to its tag, unless a dialog (such as the picture dialog) is open.
    if (event.key === "Escape" && openTag && !document.querySelector("dialog[open]")) {
      event.preventDefault();
      setOpenTag(null);
      return;
    }
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "s") {
      event.preventDefault();
      if (!event.repeat && !busy) {
        root.querySelector<HTMLButtonElement>('[data-action="save"]')?.click();
      }
    } else if (event.target instanceof HTMLInputElement && event.target.id === "editor-search" && !busy) {
      const local = root.querySelector<HTMLButtonElement>("#editor-suggestions button:not(:disabled)");
      const candidate = root.querySelector<HTMLButtonElement>('[data-action="add-fandom"]:not(:disabled), [data-action="add-character"]:not(:disabled)');
      const retry = root.querySelector<HTMLButtonElement>('[data-action="retry-fandom-search"]:not(:disabled)');
      const request = root.querySelector<HTMLButtonElement>('[data-action="request-fandom"]:not(:disabled)');
      if (event.key === "ArrowDown") {
        event.preventDefault();
        (local ?? candidate ?? retry ?? request)?.focus();
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (local) local.click();
        else if (candidate) candidate.focus();
        else if (fandomMatches.status === "idle") void searchFandoms();
        else (retry ?? request)?.focus();
      }
    }
  }, { signal: lifetime.signal });

  void run(loadAll);
  return root;
};
