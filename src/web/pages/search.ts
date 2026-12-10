/**
 * The discovery page: the bios that are open to new friends, filtered by tag.
 * A bio must have every chosen tag. A tag under a chosen one counts, and so does another name of it.
 */
import { api, reason, refused, type Match, type Suggestion } from "../api.ts";
import { drawCard } from "../card.ts";
import { stackCards } from "../card-gallery.ts";
import { button, fill, h } from "../dom.ts";
import type { Page } from "../client.ts";
import { tagPicker } from "../tag-picker.ts";
import { t, tagLabel } from "../i18n.ts";

export const searchPage: Page = ({ say, go, onLeave, onLanguageChange }) => {
  /** The chosen filter tags. They are this page's own: searching never changes the searcher's bio. */
  let chosen: Suggestion[] = [];
  let people: Match[] | undefined;
  let latestSearch = 0;
  onLeave(() => { latestSearch += 1; });
  const chips = h("ul", { className: "tags", ariaLabel: "Selected tags", hidden: true });
  const count = h("p", { className: "search-result-count", role: "status" });
  const results = h("div", { className: "results" });
  onLeave(stackCards(results));

  function drawFilters() {
    chips.ariaLabel = t("Selected tags");
    chips.hidden = chosen.length === 0;
    fill(
      chips,
      ...chosen.map((tag) => {
        const name = tagLabel(tag.mainName, tag.zhName);
        const ariaLabel = t("Remove {name}", { name });
        return h("li", {}, h("span", { textContent: name }), button("×", () => remove(tag), { ariaLabel }));
      }),
    );
  }

  function drawPeople() {
    if (!people) return;
    count.textContent = people.length === 1 ? t("1 person found.") : t("{count} people found.", { count: people.length });
    fill(
      results,
      ...people.map((person) => {
        const path = `/u/${encodeURIComponent(person.handle)}`;
        const card = drawCard(person.card, person.handle);
        const link = h("a", { href: path, className: "bio-page-link", ariaLabel: t("Open @{handle}'s bio", { handle: person.handle }) });
        link.addEventListener("click", (event) => {
          // Keep native new-tab behavior for modified and middle clicks.
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          go(path);
          window.scrollTo(0, 0);
        });
        // A sibling link covers the card without nesting its picture-credit links.
        card.append(link);
        return h("div", { className: "result" }, card);
      }),
      people.length === 0
        ? h("p", { textContent: t(chosen.length === 0 ? "Nobody is open to new friends yet." : "Nobody has every one of these tags yet. Try fewer tags.") })
        : null,
    );
  }

  async function search() {
    const requested = ++latestSearch;
    say("");
    drawFilters();
    const result = await api.search({ tags: chosen.map((tag) => tag.main) });
    if (requested !== latestSearch) return;
    if (refused(result)) return say(reason(result));
    people = result.people;
    drawPeople();
  }

  function remove(tag: Suggestion) {
    chosen = chosen.filter((other) => other.main !== tag.main);
    return search();
  }

  function add(tag: Suggestion) {
    const name = tagLabel(tag.mainName, tag.zhName);
    if (chosen.some((other) => other.main === tag.main)) return say(t("{name} is already chosen.", { name }));
    if (chosen.length >= 10) return say(t("A search can use at most 10 tags."));
    chosen = [...chosen, tag];
    return search();
  }

  const title = h("h1");
  const intro = h("p", { className: "search-intro" });
  const picker = tagPicker({ label: "Filter by tag", selectedTags: chips, selected: () => chosen.map(({ main }) => main), pick: add, say });
  const redraw = () => {
    title.textContent = t("Find friends");
    intro.textContent = t("Browse people who are open to new friends. Filter by tag, then open a card to send a connection request.");
    picker.redraw();
    drawFilters();
    drawPeople();
  };
  onLanguageChange(redraw);
  redraw();
  void search();
  return h(
    "section",
    { className: "search-page" },
    title, intro, picker.element,
    count,
    results,
  );
};
