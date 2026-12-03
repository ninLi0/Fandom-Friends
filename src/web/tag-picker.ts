/** A shared tag browser, with canonical names for matching aliases and keyboard navigation. */
import { suggestPairings } from "../pairings.ts";
import { interestsGroup } from "../seed/offered.ts";
import { tags as seedTags } from "../seed/vocabulary.ts";
import { api, reason, refused, type Suggestion } from "./api.ts";
import { button, fill, h } from "./dom.ts";
import { isSourcedCharacter, isSourcedFandom, isSourcedPairing } from "./mvp-types.ts";

let nextId = 0;
const characterFandoms = new Map<string, string[]>();

/** A character's fandoms in a suggestion: up to three names, then how many more. */
export const fandomList = (names: readonly string[]) =>
  names.length > 3 ? `${names.slice(0, 3).join(", ")} +${names.length - 3} more` : names.join(", ");

const categories = [
  { key: "fandom", label: "Fandoms" },
  { key: "character", label: "Characters" },
  { key: "pairing", label: "Pairings" },
  { key: "interest", label: "Interests & activities" },
] as const;
type Category = typeof categories[number]["key"];

// Starter tags identify established fandoms, characters, and interests.
const tagCategories = new Map<string, Category>();
for (const tag of seedTags) {
  if (tag.name === interestsGroup) continue;
  tagCategories.set(tag.name, tag.under?.includes(interestsGroup)
    ? "interest"
    : !tag.under?.length
      ? "fandom"
      : tag.under.length > 1
        ? "pairing"
        : "character");
}

export function tagPicker({ label, selectedTags, pick, say, selected }: {
  label: string;
  selectedTags: HTMLUListElement;
  /** Called with the tag the person chose. The API resolves aliases to their main tag. */
  pick: (tag: Suggestion) => unknown;
  /** Shows a message to the person. */
  say: (message: string) => void;
  /** Main tag identities already selected. */
  selected: () => readonly string[];
}): HTMLElement {
  const id = `tag-picker-${(nextId += 1)}`;
  const input = h("input", {
    id,
    className: "input tag-search",
    type: "search",
    autocomplete: "off",
    placeholder: "Try Fern, sketch swaps, or 葬送…",
    maxLength: 200,
  });
  const list = h("ul", { id: `${id}-suggestions`, className: "suggestions tag-suggestions", ariaLabel: "Suggested tags", hidden: true });
  input.setAttribute("aria-controls", list.id);
  const heading = h("div", { className: "tag-picker-heading" }, h("label", { className: "field-label", htmlFor: id, textContent: label }), selectedTags);
  const root = h("div", { className: "tag-picker" }, heading, input, list);
  let latest = 0;
  let choosing = false;
  let keepClosed = false;

  function options() {
    if (list.hidden || list.getAttribute("aria-busy") === "true") return [];
    return [...list.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
  }

  function close() {
    keepClosed = true;
    input.focus();
    keepClosed = false;
    latest += 1;
    list.hidden = true;
  }

  async function choose(tag: Suggestion) {
    if (choosing) return;
    choosing = true;
    latest += 1;
    input.disabled = true;
    list.inert = true;
    root.setAttribute("aria-busy", "true");
    try {
      const picked = await pick(tag);
      // A refused selection can keep the query ready to retry.
      if (picked !== false) input.value = "";
    } catch (error) {
      say(error instanceof Error ? error.message : "That tag could not be selected. Try again.");
    } finally {
      choosing = false;
      input.disabled = false;
      list.inert = false;
      root.removeAttribute("aria-busy");
      if (root.isConnected) {
        keepClosed = true;
        input.focus();
        keepClosed = false;
        void suggest();
      }
    }
  }

  async function suggest() {
    if (choosing) return;
    const asked = (latest += 1);
    const text = input.value.trim();
    if (!text) {
      list.hidden = true;
      list.inert = false;
      list.removeAttribute("aria-busy");
      fill(list);
      return;
    }
    list.inert = true;
    list.setAttribute("aria-busy", "true");
    const pairingNames = suggestPairings(text).map(({ name }) => name).filter((name) => name.toLowerCase() !== text.toLowerCase());
    const [result, ...pairings] = await Promise.all([
      api.tags.suggest({ text, limit: 36 }),
      ...pairingNames.map(async (name) => {
        const answer = await api.tags.suggest({ text: name, limit: 12 }).catch(() => null);
        if (!answer || refused(answer)) return [];
        return answer.tags.filter(({ main, mainName }) => !isSourcedFandom(main) &&
          (mainName === name || (isSourcedPairing(main) && mainName.startsWith(`${name} (`))));
      }),
    ]);
    // An imported character's fandom tells characters with the same name apart in the list.
    if (!refused(result)) await Promise.all(result.tags.filter(({ main }) => isSourcedCharacter(main) && !characterFandoms.has(main)).slice(0, 12).map(async ({ main }) => {
      const details = await api.tags.details({ tag: main }).catch(() => null);
      if (details && !refused(details)) characterFandoms.set(main, details.parents.map(({ name }) => name));
    }));
    // Slower answers and answers from before a selection cannot replace the current list.
    if (asked !== latest) return;
    list.hidden = false;
    list.inert = false;
    list.removeAttribute("aria-busy");
    if (refused(result)) {
      fill(list, h("li", { className: "tag-empty", textContent: reason(result) }));
      return;
    }

    const chosen = new Set(selected());
    const mainTags = new Map<string, Suggestion>();
    for (const tag of [...result.tags, ...pairings.flat()]) {
      if ((tag.mainName === interestsGroup && !isSourcedFandom(tag.main) && !isSourcedCharacter(tag.main)) || chosen.has(tag.main)) continue;
      // Show each main tag once, preferring its own name when both it and an alias match.
      if (!mainTags.has(tag.main) || tag.name === tag.mainName) mainTags.set(tag.main, tag);
    }
    const suggestions = [...mainTags.values()].slice(0, 12);
    fill(
      list,
      ...suggestions.map((tag) =>
        h(
          "li",
          {},
          button("", () => choose(tag), { className: "tag-option", ariaLabel: `Choose ${tag.mainName}` }),
        ),
      ),
      suggestions.length === 0
        ? h("li", {
            className: "tag-empty",
            textContent: "No matching tags. Try a fandom, character, pairing, or activity.",
          })
        : null,
    );
    // Build labels as text nodes so tag names cannot become markup.
    options().forEach((option, index) => {
      const tag = suggestions[index]!;
      const storedPairing = isSourcedPairing(tag.main);
      const legacyPairing = tag.mainName.includes("/") && suggestPairings(tag.mainName).some(({ name }) => name === tag.mainName);
      const inferred = isSourcedFandom(tag.main) ? "fandom"
        : isSourcedCharacter(tag.main) ? "character"
        : storedPairing || legacyPairing ? "pairing" : tagCategories.get(tag.mainName);
      const category = categories.find((item) => item.key === (inferred ?? "fandom"));
      fill(
        option,
        h(
          "span",
          {},
          h("span", { className: "tag-option-name", textContent: tag.mainName }),
          tag.name !== tag.mainName || characterFandoms.get(tag.main)?.length ? h("span", { className: "tag-alias", textContent: [tag.name !== tag.mainName && `Also known as ${tag.name}`, fandomList(characterFandoms.get(tag.main) ?? [])].filter(Boolean).join(" · ") }) : null,
        ),
        category ? h("span", { className: "tag-category", textContent: category.label }) : null,
        h("span", { ariaHidden: "true", textContent: "+" }),
      );
    });
  }

  input.addEventListener("input", () => void suggest());
  input.addEventListener("focus", () => {
    if (!keepClosed) void suggest();
  });
  input.addEventListener("keydown", (event) => {
    // Enter and arrows belong to the input method while composing Japanese/Chinese text.
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (list.hidden) {
        void suggest().then(() => (event.key === "ArrowDown" ? options()[0] : options().at(-1))?.focus());
      } else {
        (event.key === "ArrowDown" ? options()[0] : options().at(-1))?.focus();
      }
    } else if (event.key === "Enter") {
      // A tag search inside another form must never submit that form.
      event.preventDefault();
      if (!list.hidden) options()[0]?.click();
    }
  });
  list.addEventListener("keydown", (event) => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = options();
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "ArrowDown" ? at + 1 : at - 1;
    if (next < 0 || next >= buttons.length) {
      keepClosed = true;
      input.focus();
      keepClosed = false;
    } else buttons[next]?.focus();
  });

  return root;
}
