/**
 * The discovery page: the bios that are open to new friends, filtered by tag.
 * A bio must have every chosen tag. A tag under a chosen one counts, and so does another name of it.
 */
import { api, reason, refused, type Suggestion } from "../api.ts";
import { drawCard } from "../card.ts";
import { stackCards } from "../card-gallery.ts";
import { button, fill, h } from "../dom.ts";
import type { Page } from "../client.ts";
import { tagPicker } from "../tag-picker.ts";

export const searchPage: Page = ({ say, go, onLeave }) => {
  /** The chosen filter tags. They are this page's own: searching never changes the searcher's bio. */
  let chosen: Suggestion[] = [];
  let latestSearch = 0;
  onLeave(() => { latestSearch += 1; });
  const chips = h("ul", { className: "tags", ariaLabel: "Selected tags", hidden: true });
  const count = h("p", { className: "search-result-count", role: "status" });
  const results = h("div", { className: "results" });
  onLeave(stackCards(results));

  async function search() {
    const requested = ++latestSearch;
    say("");
    chips.hidden = chosen.length === 0;
    fill(
      chips,
      ...chosen.map((tag) =>
        h("li", {}, h("span", { textContent: tag.mainName }), button("×", () => remove(tag), { ariaLabel: `Remove ${tag.mainName}` })),
      ),
    );
    const result = await api.search({ tags: chosen.map((tag) => tag.main) });
    if (requested !== latestSearch) return;
    if (refused(result)) return say(reason(result));
    count.textContent = result.people.length === 1 ? "1 person found." : `${result.people.length} people found.`;
    fill(
      results,
      ...result.people.map((person) => {
        const path = `/u/${encodeURIComponent(person.handle)}`;
        const card = drawCard(person.card, person.handle, { open: true });
        const link = h("a", { href: path, className: "bio-page-link", ariaLabel: `Open @${person.handle}'s bio` });
        link.addEventListener("click", (event) => {
          // Keep native new-tab behavior for modified and middle clicks.
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          go(path);
        });
        // A sibling link covers the card without nesting its picture-credit links.
        card.append(link);
        return h("div", { className: "result" }, card);
      }),
      result.people.length === 0
        ? h("p", { textContent: chosen.length === 0 ? "Nobody is open to new friends yet." : "Nobody has every one of these tags yet. Try fewer tags." })
        : null,
    );
  }

  function remove(tag: Suggestion) {
    chosen = chosen.filter((other) => other.main !== tag.main);
    return search();
  }

  function add(tag: Suggestion) {
    if (chosen.some((other) => other.main === tag.main)) return say(`${tag.mainName} is already chosen.`);
    if (chosen.length >= 10) return say("A search can use at most 10 tags.");
    chosen = [...chosen, tag];
    return search();
  }

  void search();
  return h(
    "section",
    { className: "search-page" },
    h("h1", { textContent: "Find friends" }),
    h("p", { className: "search-intro", textContent: "People appear here when they turn on Open to New Friends. Choose tags to narrow the list." }),
    tagPicker({ label: "Filter by tag", selectedTags: chips, selected: () => chosen.map(({ main }) => main), pick: add, say }),
    count,
    results,
  );
};
