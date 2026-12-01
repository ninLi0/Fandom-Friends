/** A shared tag browser, with canonical names for matching aliases and keyboard navigation. */
import { suggestPairings } from "../pairings.ts";
import { interestsGroup } from "../seed/offered.ts";
import { tags as seedTags } from "../seed/vocabulary.ts";
import { api, reason, refused, type Suggestion } from "./api.ts";
import { button, fill, h } from "./dom.ts";
import { isSourcedCharacter, isSourcedFandom, isSourcedPairing } from "./mvp-types.ts";

let nextId = 0;

const categories = [
  { key: "fandom", label: "Fandoms" },
  { key: "character", label: "Characters" },
  { key: "pairing", label: "Pairings" },
  { key: "interest", label: "Interests & activities" },
] as const;
type Category = typeof categories[number]["key"];
type Choice = Suggestion | { name: string; mainName: string };
const starters = ["Frieren", "Fern", "Stark", "Sketch swaps", "Watch parties"]
  .map((name) => ({ name, mainName: name }));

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

export function tagPicker({ label, pick, say, selected = () => [] }: {
  label: string;
  /** Called with the tag the person chose. The API resolves aliases to their main tag. */
  pick: (tag: Suggestion) => unknown;
  /** Shows a message to the person. */
  say: (message: string) => void;
  /** Main tag identities already selected in the editor or discovery filters. */
  selected?: () => readonly string[];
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
  const list = h("ul", { id: `${id}-suggestions`, className: "suggestions tag-suggestions", ariaLabel: "Suggested tags" });
  input.setAttribute("aria-controls", list.id);
  const root = h("div", { className: "tag-picker" }, h("label", { className: "field-label", htmlFor: id, textContent: label }), input, list);
  let latest = 0;
  let choosing = false;
  let keepClosed = false;
  const resolvedStarters = new Map<string, Suggestion>();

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

  async function choose(choice: Choice) {
    if (choosing) return;
    choosing = true;
    latest += 1;
    input.disabled = true;
    list.inert = true;
    root.setAttribute("aria-busy", "true");
    try {
      let tag: Suggestion;
      if ("main" in choice) {
        tag = choice;
      } else {
        const result = await api.tags.suggest({ text: choice.name, limit: 8 });
        if (refused(result)) throw new Error(reason(result));
        const resolved = result.tags.find(({ name, mainName }) => name === choice.name && mainName === choice.name);
        if (!resolved) throw new Error("That tag is no longer available.");
        resolvedStarters.set(choice.name, resolved);
        tag = resolved;
      }
      const picked = await pick(tag);
      // The editor reports its own refusal and returns false; keep the query ready to retry.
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
    list.hidden = false;
    list.inert = true;
    list.setAttribute("aria-busy", "true");
    const pairingNames = suggestPairings(text).map(({ name }) => name).filter((name) => name.toLowerCase() !== text.toLowerCase());
    const [result, ...pairings] = await Promise.all([
      text ? api.tags.suggest({ text, limit: 36 }) : null,
      ...pairingNames.map(async (name) => {
        const answer = await api.tags.suggest({ text: name, limit: 12 }).catch(() => null);
        if (!answer || refused(answer)) return [];
        return answer.tags.filter(({ main, mainName }) => !isSourcedFandom(main) &&
          (mainName === name || (isSourcedPairing(main) && mainName.startsWith(`${name} (`))));
      }),
    ]);
    // Slower answers and answers from before a selection cannot replace the current list.
    if (asked !== latest) return;
    list.inert = false;
    list.removeAttribute("aria-busy");
    if (result && refused(result)) {
      fill(list, h("li", { className: "tag-empty", textContent: reason(result) }));
      return;
    }

    const chosen = new Set(selected());
    const mainTags = new Map<string, Choice>();
    const found: Choice[] = result
      ? [...result.tags, ...pairings.flat()]
      : starters.map((tag) => resolvedStarters.get(tag.name) ?? tag);
    for (const tag of found) {
      const key = "main" in tag ? tag.main : tag.mainName;
      if ((tag.mainName === interestsGroup && !isSourcedFandom(key) && !isSourcedCharacter(key)) || chosen.has(key)) continue;
      // Show each main tag once, preferring its own name when both it and an alias match.
      if (!mainTags.has(key) || tag.name === tag.mainName) mainTags.set(key, tag);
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
      const storedPairing = "main" in tag && isSourcedPairing(tag.main);
      const legacyPairing = tag.mainName.includes("/") && suggestPairings(tag.mainName).some(({ name }) => name === tag.mainName);
      const inferred = "main" in tag && isSourcedFandom(tag.main) ? "fandom"
        : "main" in tag && isSourcedCharacter(tag.main) ? "character"
        : storedPairing || legacyPairing ? "pairing" : tagCategories.get(tag.mainName);
      const category = categories.find((item) => item.key === (inferred ?? "fandom"));
      fill(
        option,
        h(
          "span",
          {},
          h("span", { className: "tag-option-name", textContent: tag.mainName }),
          text && tag.name !== tag.mainName ? h("span", { className: "tag-alias", textContent: `Also known as ${tag.name}` }) : null,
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

  // Show the starter choices before the first keystroke.
  void suggest();
  return root;
}
