/**
 * The moderators' page at /moderate: suggestions from the tag review, the shared tag list, and the fandoms people
 * asked for. Only a moderator sees its link, in the account menu. Anyone else who opens the address is told the page is
 * not for them, and the server refuses every request here from them anyway.
 *
 * A merge or a retirement cannot be undone, so each asks in place before it is sent.
 */
import { type ChangeKind, tagPageSize } from "../../moderation/vocabulary.ts";
import { api, reason, refused } from "../api.ts";
import type { Page } from "../client.ts";
import { button as makeButton, fill, h as makeElement } from "../dom.ts";
import { getLanguage, t, tagLabel } from "../i18n.ts";
import { moderateStyles } from "../moderate-styles.ts";

type Output<Call extends (...input: never[]) => Promise<object>> = Exclude<Awaited<ReturnType<Call>>, { error: unknown }>;
type ListedTag = Output<typeof api.moderation.tags.list>["tags"][number];
type Suggestions = Output<typeof api.moderation.suggestions.list>;
type PendingSuggestion = Suggestions["suggestions"][number];
type Review = NonNullable<Suggestions["review"]>;
type FandomRequest = Output<typeof api.moderation.requests.list>["requests"][number];

/** Whether the signed-in person is a moderator. Any refusal counts as no. */
export async function isModerator(): Promise<boolean> {
  const status = await api.moderation.status({});
  return !refused(status) && status.moderator;
}

let styled = false;
let nextId = 0;
const fresh = (name: string) => `moderate-${name}-${(nextId += 1)}`;

// Keep mounted inputs, selected targets and confirmation handlers while refreshing their labels.
const languageUpdates = new WeakMap<Node, () => void>();
type Copy = string | (() => string);
function refreshLanguage(root: Node) {
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_ALL);
  do { languageUpdates.get(nodes.currentNode)?.(); } while (nodes.nextNode());
}
function bindText(element: Element, read: Copy) {
  if (typeof read === "string") {
    languageUpdates.delete(element);
    element.textContent = read;
  } else {
    const apply = () => { element.textContent = read(); };
    languageUpdates.set(element, apply);
    apply();
  }
}
function liveText(read: () => string): Text {
  const node = document.createTextNode(read());
  languageUpdates.set(node, () => { node.data = read(); });
  return node;
}
function h<K extends keyof HTMLElementTagNameMap>(tag: K,
  props: Omit<Partial<HTMLElementTagNameMap[K]>, "textContent" | "ariaLabel" | "placeholder"> & { textContent?: Copy; ariaLabel?: Copy; placeholder?: Copy },
  ...children: Array<Node | string | null | undefined | false>) {
  const { textContent, ariaLabel, placeholder, ...rest } = props;
  const element = makeElement(tag, rest as Partial<HTMLElementTagNameMap[K]>, ...children);
  const apply = () => {
    if (textContent !== undefined) element.textContent = typeof textContent === "string" ? textContent : textContent();
    if (ariaLabel !== undefined) element.ariaLabel = typeof ariaLabel === "string" ? ariaLabel : ariaLabel();
    if (placeholder !== undefined) element.setAttribute("placeholder", typeof placeholder === "string" ? placeholder : placeholder());
  };
  apply();
  if ([textContent, ariaLabel, placeholder].some(value => typeof value === "function")) languageUpdates.set(element, apply);
  return element;
}
function button(label: string, act: () => unknown, props: Omit<Partial<HTMLButtonElement>, "ariaLabel"> & { ariaLabel?: () => string }) {
  const { ariaLabel, ...rest } = props;
  const control = makeButton(t(label), act, rest);
  const apply = () => { control.textContent = t(label); if (ariaLabel) control.ariaLabel = ariaLabel(); };
  apply();
  languageUpdates.set(control, apply);
  return control;
}

const kindNames: Record<string, string> = { fandom: "Fandom", character: "Character", pairing: "Pairing", interest: "Interest" };
const kindLabel = (kind: string) => t(kindNames[kind] ?? kind);
const counted = (count: number, one: "tag" | "bio" | "possible fix", many = `${one}s`) =>
  t(`{count} ${count === 1 ? one : many}`, { count });
const displayName = (tag: { name: string; zhName?: string | null }) => tagLabel(tag.name, tag.zhName);
const quoted = (name: string) => `“${name}”`;
const gone = () => t("a tag that no longer exists");

function when(value: string | Date): string {
  return new Date(value).toLocaleString(getLanguage(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function day(value: string | Date): string {
  return new Date(value).toLocaleDateString(getLanguage(), { month: "short", day: "numeric", year: "numeric" });
}

/** What a suggestion would change, with the tag names in bold. */
function describe({ kind, subjectName, otherName, value }: PendingSuggestion): Array<Node | string> {
  const template = {
    merge: "Merge {subject} into {other}", name: "Add {value} as another name of {subject}",
    move: "Move {subject} under {other}", place: "Also place {subject} under {other}",
    rename: "Rename {subject} to {value}", retire: "Retire {subject}",
  }[kind as ChangeKind];
  const fields: Record<string, string | null> = { subject: subjectName, other: otherName, value };
  return t(template ?? "{subject}").split(/(\{\w+\})/u).map(part => {
    if (!part.startsWith("{")) return part;
    const name = fields[part.slice(1, -1)];
    return name == null ? gone() : h("strong", { textContent: quoted(name) });
  });
}

/**
 * Asks before a change that cannot be undone. The question replaces the buttons in `place` until the person
 * confirms or cancels.
 */
function confirmFirst(place: HTMLElement, question: () => string, label: string, act: () => Promise<unknown>) {
  const before = [...place.childNodes];
  const yes = button(label, act, { className: "moderate-button danger confirm" });
  const no = button("Cancel", () => {
    fill(place, ...before);
    refreshLanguage(place);
    (before.find((node): node is HTMLElement => node instanceof HTMLElement) ?? place).focus();
  }, { className: "moderate-button" });
  fill(place, h("p", { className: "moderate-confirm", textContent: question }), h("div", { className: "moderate-actions" }, yes, no));
  yes.focus();
}

function section(title: string, intro: string, ...rest: Array<Node | null>) {
  const id = fresh("heading");
  const heading = h("h2", { id, textContent: () => t(title) });
  const element = h("section", { className: "moderate-section" }, h("header", {}, heading), h("p", { className: "moderate-intro", textContent: () => t(intro) }), ...rest);
  element.setAttribute("aria-labelledby", id);
  return { element, header: element.querySelector("header")! };
}

/** A note just above a list, which takes focus when something in the list it describes went away. */
function sectionNote() {
  const note = h("p", { className: "moderate-note", role: "status", tabIndex: -1 });
  return {
    note,
    tell(message: Copy, focus = false) {
      bindText(note, message);
      if (focus && note.textContent) note.focus();
    },
  };
}

export const moderatePage: Page = ({ onLeave, onLanguageChange }) => {
  if (!styled) {
    document.head.append(h("style", { textContent: moderateStyles }));
    styled = true;
  }
  let active = true;
  let poll: ReturnType<typeof setTimeout> | undefined;
  onLeave(() => {
    active = false;
    clearTimeout(poll);
  });

  // ——— Suggestions ———
  const suggestionNote = sectionNote();
  const reviewLine = h("p", { className: "moderate-review", role: "status" });
  const suggestionList = h("ul", { className: "moderate-list", ariaLabel: () => t("Pending suggestions") });
  const reviewButton = h("button", { type: "button", className: "moderate-button primary", textContent: () => t("Review tags with Claude") });
  let reviewRunning = false;
  let starting = false;
  const syncReviewButton = () => { reviewButton.disabled = starting || reviewRunning; };
  reviewButton.addEventListener("click", async () => {
    if (starting || reviewRunning) return;
    starting = true;
    syncReviewButton();
    try {
      const result = await api.moderation.review({});
      if (!active) return;
      if (refused(result)) suggestionNote.tell(() => reason(result));
      else suggestionNote.tell(() => t("The review has started. It reads up to 600 tags and can take a few minutes."));
      await loadSuggestions();
    } finally {
      starting = false;
      syncReviewButton();
    }
  });
  const suggestions = section(
    "Suggestions",
    "Claude reads the tag names and proposes fixes. Nothing about people or bios is sent. Nothing changes until you accept.",
    reviewLine, suggestionNote.note, suggestionList,
  );
  suggestions.header.append(reviewButton);

  function drawReview(review: Review | null) {
    reviewRunning = review?.status === "RUNNING";
    syncReviewButton();
    reviewLine.classList.toggle("failed", review?.status === "FAILED");
    if (review === null) {
      reviewLine.textContent = t("No review has run yet.");
    } else if (review.status === "RUNNING") {
      reviewLine.textContent = t("A review started at {time} is running. Its suggestions appear here when it finishes.", { time: when(review.startedAt) });
    } else if (review.status === "FINISHED") {
      reviewLine.textContent = t("The last review, at {time}, read {tags} and found {fixes}.", { time: when(review.finishedAt ?? review.startedAt), tags: counted(review.reviewed, "tag"), fixes: counted(review.found, "possible fix", "possible fixes") });
    } else {
      const read = review.reviewed > 0 ? t(" It read {tags} first.", { tags: counted(review.reviewed, "tag") }) : "";
      reviewLine.textContent = t("The last review, at {time}, stopped: {reason}{details}", { time: when(review.startedAt), reason: review.problem ?? t("it did not finish."), details: read });
    }
  }

  function drawSuggestion(suggestion: PendingSuggestion) {
    const actions = h("div", { className: "moderate-actions" });
    const decide = async (accepting: boolean) => {
      const result = accepting
        ? await api.moderation.suggestions.accept({
          suggestion: suggestion.suggestion,
          kind: suggestion.kind as ChangeKind,
          subject: suggestion.subject,
          other: suggestion.other,
          value: suggestion.value,
        })
        : await api.moderation.suggestions.dismiss({ suggestion: suggestion.suggestion });
      if (!active) return;
      const what = () => describe(suggestion).map((part) => (typeof part === "string" ? part : part.textContent)).join("");
      suggestionNote.tell(() => refused(result) ? reason(result) : t("{action}: {change}.", { action: accepting ? t("Accepted") : t("Dismissed"), change: what() }), true);
      await Promise.all([loadSuggestions(), accepting ? loadTags() : null]);
    };
    const accept = () => {
      if (suggestion.kind === "merge") {
        return confirmFirst(actions,
          () => t("Merge {tag} into {target}? Every bio with the first shows the second instead. This cannot be undone.", { tag: quoted(suggestion.subjectName ?? gone()), target: quoted(suggestion.otherName ?? gone()) }),
          "Merge", () => decide(true));
      }
      if (suggestion.kind === "retire") {
        return confirmFirst(actions,
          () => t("Retire {tag}? It is removed from every bio that uses it. This cannot be undone.", { tag: quoted(suggestion.subjectName ?? gone()) }),
          "Retire", () => decide(true));
      }
      return decide(true);
    };
    fill(actions,
      button("Accept", accept, { className: "moderate-button primary" }),
      button("Dismiss", () => decide(false), { className: "moderate-button" }));
    const what = h("p", { className: "moderate-what" });
    const refreshDescription = () => fill(what, ...describe(suggestion));
    languageUpdates.set(what, refreshDescription);
    refreshDescription();
    return h("li", { className: "moderate-item" },
      what,
      h("p", { className: "moderate-why", textContent: suggestion.reason }),
      actions);
  }

  async function loadSuggestions() {
    clearTimeout(poll);
    const result = await api.moderation.suggestions.list({});
    if (!active) return;
    if (refused(result)) return suggestionNote.tell(() => reason(result));
    languageUpdates.set(reviewLine, () => drawReview(result.review));
    drawReview(result.review);
    fill(suggestionList,
      ...result.suggestions.map(drawSuggestion),
      result.suggestions.length === 0 ? h("li", { className: "moderate-empty", textContent: () => t("No suggestions are waiting.") }) : null);
    // While a review runs, look again now and then, so its suggestions appear without a reload.
    if (reviewRunning) poll = setTimeout(() => void loadSuggestions(), 4000);
  }

  // ——— Tags ———
  const tagNote = sectionNote();
  const searchId = fresh("search");
  const search = h("input", { id: searchId, type: "search", className: "moderate-input", autocomplete: "off", maxLength: 200, placeholder: () => t("Name, other name, source, or qualifier") });
  const tagCount = h("p", { className: "tag-count", role: "status" });
  const tagList = h("ul", { className: "moderate-list", ariaLabel: () => t("Tags") });
  // Not the shared button helper: it turns a button back on when its action ends, and the last page's Next must stay off.
  let paging = false;
  const pagerButton = (label: string, step: number) => {
    const control = h("button", { type: "button", className: "moderate-button", textContent: () => t(label) });
    control.addEventListener("click", async () => {
      if (paging || control.disabled) return;
      paging = true;
      try {
        await page(step);
      } finally {
        paging = false;
      }
    });
    return control;
  };
  const previous = pagerButton("Previous", -1);
  const next = pagerButton("Next", 1);
  const pager = h("div", { className: "moderate-pager" }, previous, next);
  const tags = section(
    "Tags",
    "Every main tag, in name order. Open one to rename it, give it another name, change what it lies under, merge it, or retire it.",
    h("div", { className: "tag-search" }, h("div", {}, h("label", { htmlFor: searchId, textContent: () => t("Search tags") }), search)),
    tagCount, tagNote.note, tagList, pager,
  );
  let offset = 0;
  let latestTags = 0;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  const opened = new Set<string>();
  /** A message shown inside one tag's row after a change to it. */
  let rowNote: { tag: string; text: Copy } | undefined;
  onLeave(() => clearTimeout(searchTimer));

  search.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      offset = 0;
      void loadTags();
    }, 250);
  });

  function page(step: number) {
    offset = Math.max(0, offset + step * tagPageSize);
    return loadTags();
  }

  /** After a change to a tag: show the result in its row, or above the list when the tag left it. */
  async function changed(tag: ListedTag, result: object, success: () => string, leavesList = false) {
    if (!active) return;
    if ("error" in result) {
      rowNote = { tag: tag.tag, text: () => reason(result) };
      tagNote.tell("");
    } else if (leavesList) {
      rowNote = undefined;
      opened.delete(tag.tag);
      tagNote.tell(success, true);
    } else {
      rowNote = { tag: tag.tag, text: success };
      tagNote.tell("");
    }
    // A suggestion may name this tag, so the suggestions are read again too.
    await Promise.all([loadTags(), loadSuggestions()]);
  }

  /** A search among the other main tags, for choosing a parent or the tag to merge into. */
  function chooser(tag: ListedTag, chose: (target: ListedTag | null) => void) {
    const id = fresh("target");
    const input = h("input", { id, type: "search", className: "moderate-input", autocomplete: "off", maxLength: 200, placeholder: () => t("Search for a tag") });
    const options = h("ul", { className: "moderate-options", hidden: true, ariaLabel: () => t("Matching tags") });
    const chosen = h("p", { className: "moderate-chosen", role: "status" });
    let latest = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const choose = (target: ListedTag | null) => {
      if (target === null) bindText(chosen, "");
      else {
        bindText(chosen, () => {
          input.value = displayName(target);
          return t("Chosen: {tag} ({kind}).", { tag: input.value, kind: kindLabel(target.kind).toLocaleLowerCase(getLanguage()) });
        });
      }
      chose(target);
    };
    input.addEventListener("input", () => {
      clearTimeout(timer);
      choose(null);
      timer = setTimeout(find, 250);
    });
    async function find() {
      const requested = ++latest;
      const text = input.value.trim();
      if (text === "") {
        options.hidden = true;
        return;
      }
      const result = await api.moderation.tags.list({ text, offset: 0 });
      if (!active || requested !== latest) return;
      if (refused(result)) {
        options.hidden = true;
        bindText(chosen, () => reason(result));
        return;
      }
      const found = result.tags.filter((other) => other.tag !== tag.tag).slice(0, 6);
      fill(options,
        ...found.map((other) => {
          const option = h("button", { type: "button" },
            h("span", { textContent: () => displayName(other) }),
            h("span", { textContent: () => [kindLabel(other.kind), other.qualifier].filter(Boolean).join(" · ") }));
          option.addEventListener("click", () => {
            options.hidden = true;
            choose(other);
          });
          return h("li", {}, option);
        }),
        found.length === 0 ? h("li", { className: "moderate-empty", textContent: () => t("No other tag matches.") }) : null);
      options.hidden = false;
    }
    return h("div", { className: "moderate-chooser" }, h("label", { htmlFor: id, textContent: () => t("Another tag") }), input, options, chosen);
  }

  function nameForm(label: string, initial: string, action: string, send: (name: string) => Promise<unknown>) {
    const id = fresh("name");
    const input = h("input", { id, className: "moderate-input", value: initial, maxLength: 64, autocomplete: "off" });
    const submit = h("button", { type: "submit", className: "moderate-button", textContent: () => t(action) });
    const form = h("form", { className: "tag-tool" }, h("div", {}, h("label", { htmlFor: id, textContent: () => t(label) }), input), submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        await send(input.value.trim());
      } finally {
        submit.disabled = false;
      }
    });
    return form;
  }

  function drawTag(tag: ListedTag) {
    const details = h("details", { open: opened.has(tag.tag) });
    details.addEventListener("toggle", () => (details.open ? opened.add(tag.tag) : opened.delete(tag.tag)));

    const meta = () => [counted(tag.bios, "bio"), tag.members > 0 ? t("{count} under it", { count: tag.members }) : null].filter(Boolean).join(" · ");
    const summary = h("summary", {},
      h("span", { className: "tag-name", textContent: () => displayName(tag) }),
      h("span", { className: "tag-kind", textContent: () => kindLabel(tag.kind) }),
      h("span", { className: "tag-meta", textContent: meta }));

    const otherNames = tag.otherNames.length === 0
      ? liveText(() => t("None"))
      : h("ul", { className: "chips" }, ...tag.otherNames.map((other) =>
        h("li", {},
          h("span", { textContent: other.name }),
          button("×", async () => {
            const result = other.tag === null
              ? await api.moderation.tags.aliases.remove({ tag: tag.tag, name: other.name })
              : await api.moderation.tags.names.remove({ tag: other.tag });
            await changed(tag, result, () => t("{alias} is no longer another name of {tag}.", { alias: quoted(other.name), tag: quoted(displayName(tag)) }));
          }, { ariaLabel: () => t("Remove the other name {alias}", { alias: other.name }) }))));
    const parents = tag.parents.length === 0
      ? liveText(() => t("None"))
      : h("ul", { className: "chips" }, ...tag.parents.map((parent) =>
        h("li", {},
          h("span", { textContent: () => displayName(parent) }),
          button("×", async () => {
            const result = await api.moderation.tags.parents.remove({ tag: tag.tag, parent: parent.tag });
            await changed(tag, result, () => t("{tag} no longer lies under {parent}.", { tag: quoted(displayName(tag)), parent: quoted(displayName(parent)) }));
          }, { ariaLabel: () => t("Remove {tag} from under {parent}", { tag: displayName(tag), parent: displayName(parent) }) }))));
    const origin = () => tag.source === null ? t("Made here") : t("Imported from {source}", { source: tag.source });
    const facts = h("dl", { className: "tag-facts" },
      h("dt", { textContent: () => t("Origin") }), h("dd", { textContent: () => tag.qualifier ? `${origin()} (${tag.qualifier})` : origin() }),
      h("dt", { textContent: () => t("Other names") }), h("dd", {}, otherNames),
      h("dt", { textContent: () => t("Lies under") }), h("dd", {}, parents));

    // One chosen tag serves three changes: add it as a parent, move under it, or merge into it.
    let target: ListedTag | null = null;
    const addParent = button("Add as parent", async () => {
      const parent = target;
      if (!parent) return;
      const result = await api.moderation.tags.parents.add({ tag: tag.tag, parent: parent.tag });
      await changed(tag, result, () => t("{tag} now also lies under {parent}.", { tag: quoted(displayName(tag)), parent: quoted(displayName(parent)) }));
    }, { className: "moderate-button", disabled: true });
    const moveUnder = button("Move under it", async () => {
      const parent = target;
      if (!parent) return;
      const result = await api.moderation.tags.move({ tag: tag.tag, parent: parent.tag });
      await changed(tag, result, () => t("{tag} now lies only under {parent}.", { tag: quoted(displayName(tag)), parent: quoted(displayName(parent)) }));
    }, { className: "moderate-button", disabled: true });
    const targetActions = h("div", { className: "moderate-actions" });
    const mergeInto = button("Merge into it…", () => {
      if (target === null) return;
      const into = target;
      const question = () => [
        t("Merge {tag} into {target}?", { tag: quoted(displayName(tag)), target: quoted(displayName(into)) }),
        t("The original name and aliases will become aliases of {target}.", { target: quoted(displayName(into)) }),
        tag.bios && t(tag.bios === 1 ? "One bio will show the merged tag." : "{count} bios will show the merged tag.", { count: tag.bios }),
        tag.members && t("Child tags moving to the merged tag: {count}.", { count: tag.members }),
        t("This cannot be undone."),
      ].filter(Boolean).join(" ");
      confirmFirst(targetActions, question,
        "Merge", async () => {
          const result = await api.moderation.tags.merge({ tag: tag.tag, into: into.tag });
          await changed(tag, result, () => t("Merged {tag} into {target}.", { tag: quoted(displayName(tag)), target: quoted(displayName(into)) }), !refused(result));
        });
    }, { className: "moderate-button danger", disabled: true });
    fill(targetActions, addParent, moveUnder, mergeInto);
    const choose = chooser(tag, (picked) => {
      target = picked;
      for (const control of [addParent, moveUnder, mergeInto]) control.disabled = picked === null;
    });

    const retireActions = h("div", { className: "moderate-actions" });
    const fromBios = () => tag.bios === 0 ? t("No bio uses it.") : t("It is removed from the {bios}, with any star, artwork, or picture a bio gave it.", { bios: tag.bios === 1 ? t("bio that uses it") : t("{count} bios that use it", { count: tag.bios }) });
    const others = () => tag.otherNames.length === 0 ? "" : t(" Its other names go with it.");
    // The server refuses to retire a tag with tags under it, so the page says so before asking.
    const retire = tag.members > 0
      ? button("Retire…", () => {
        bindText(note, () => t("{tag} still has {count} under it. Move those tags under another tag, or retire them, first.", { tag: quoted(displayName(tag)), count: counted(tag.members, "tag") }));
        note.focus();
      }, { className: "moderate-button danger" })
      : button("Retire…", () => confirmFirst(retireActions,
        () => t("Retire {tag}? {bios}{others} This cannot be undone.", { tag: quoted(displayName(tag)), bios: fromBios(), others: others() }),
        "Retire", async () => {
          const result = await api.moderation.tags.retire({ tag: tag.tag });
          await changed(tag, result, () => t("Retired {tag}.", { tag: quoted(displayName(tag)) }), !refused(result));
        }), { className: "moderate-button danger" });
    fill(retireActions, retire);

    const tools = h("div", { className: "tag-tools" },
      nameForm("Name", tag.name, "Rename", async (name) => {
        const result = await api.moderation.tags.rename({ tag: tag.tag, name });
        await changed(tag, result, () => t("Renamed to {name}.", { name: quoted(name) }));
      }),
      nameForm("Another name", "", "Add", async (name) => {
        const result = await api.moderation.tags.names.add({ tag: tag.tag, name });
        await changed(tag, result, () => t("Added {alias} as another name of {tag}.", { alias: quoted(name), tag: quoted(displayName(tag)) }));
      }),
      h("div", { className: "tag-tool" }, h("div", {}, choose), targetActions),
      retireActions);

    const note = h("p", { className: "moderate-row-note", role: "status", tabIndex: -1, textContent: rowNote?.tag === tag.tag ? rowNote.text : "" });
    details.append(summary, h("div", { className: "tag-body" }, facts, note, tools));
    return h("li", { className: "moderate-item tag-row" }, details);
  }

  async function loadTags() {
    const requested = ++latestTags;
    const text = search.value.trim();
    const result = await api.moderation.tags.list({ text, offset });
    if (!active || requested !== latestTags) return;
    if (refused(result)) return tagNote.tell(() => reason(result));
    // A change can leave the page past the end of the list; step back to the last page.
    if (result.tags.length === 0 && result.offset > 0 && result.total > 0) {
      offset = Math.floor((result.total - 1) / tagPageSize) * tagPageSize;
      return loadTags();
    }
    const first = result.offset + 1;
    const last = result.offset + result.tags.length;
    bindText(tagCount, () => result.total === 0
      ? (text ? t("No tag matches {text}.", { text: quoted(text) }) : t("There are no tags yet."))
      : result.total <= result.tags.length
        ? counted(result.total, "tag")
        : t("Tags {first}–{last} of {total}", { first, last, total: result.total }));
    fill(tagList, ...result.tags.map(drawTag));
    previous.disabled = result.offset === 0;
    next.disabled = !result.more;
    pager.hidden = result.offset === 0 && !result.more;
    if (rowNote !== undefined) {
      // Keep the person's place: the changed tag's row was drawn again, so its note takes focus. A renamed tag
      // can move to another page; then the note shows above the list instead.
      const index = result.tags.findIndex(({ tag }) => tag === rowNote!.tag);
      const row = index < 0 ? undefined : tagList.children[index]?.querySelector<HTMLElement>(".moderate-row-note");
      if (row) row.focus();
      else tagNote.tell(rowNote.text, true);
    }
    // The note was for this redraw only.
    rowNote = undefined;
  }

  // ——— Fandom requests ———
  const requestNote = sectionNote();
  const requestList = h("ul", { className: "moderate-list", ariaLabel: () => t("Fandom requests") });
  const requests = section(
    "Fandom requests",
    "Fandoms people asked for when the catalog did not have them. Mark one handled once you have dealt with it; asking again makes it pending again.",
    requestNote.note, requestList,
  );

  function drawRequest(request: FandomRequest) {
    return h("li", { className: "moderate-item request-row" },
      h("div", { className: "moderate-what" },
        h("strong", { textContent: request.name }),
        h("p", { className: "moderate-why", textContent: () => t("Asked {date}", { date: day(request.requestedAt) }) })),
      button("Mark handled", async () => {
        const result = await api.moderation.requests.handle({ request: request.request });
        if (!active) return;
        requestNote.tell(() => refused(result) ? reason(result) : t("Marked {name} handled.", { name: quoted(request.name) }), true);
        await loadRequests();
      }, { className: "moderate-button" }));
  }

  async function loadRequests() {
    const result = await api.moderation.requests.list({});
    if (!active) return;
    if (refused(result)) return requestNote.tell(() => reason(result));
    fill(requestList,
      ...result.requests.map(drawRequest),
      result.requests.length === 0 ? h("li", { className: "moderate-empty", textContent: () => t("No fandom requests are waiting.") }) : null);
  }

  // ——— The page ———
  const body = h("div", { className: "moderate-sections" });
  const root = h("section", { className: "search-page moderate-page" },
    h("h1", { textContent: () => t("Moderate") }),
    h("p", { className: "search-intro", textContent: () => t("Look after the shared tag list. A change here applies to every bio that uses the tag.") }),
    h("p", { className: "moderate-note", textContent: () => t("Loading…") }));

  void (async () => {
    const status = await api.moderation.status({});
    if (!active) return;
    const placeholder = root.lastElementChild!;
    if (refused(status)) {
      bindText(placeholder, () => reason(status));
      return;
    }
    if (!status.moderator) {
      bindText(placeholder, () => t("This page is for moderators, and your account is not one."));
      return;
    }
    placeholder.replaceWith(body);
    fill(body, suggestions.element, tags.element, requests.element);
    await Promise.all([loadSuggestions(), loadTags(), loadRequests()]);
  })();
  onLanguageChange(() => refreshLanguage(root));
  return root;
};
