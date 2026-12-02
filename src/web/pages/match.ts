import { api, codeOf, reason, refused } from "../api.ts";
import { drawCard } from "../card.ts";
import type { Page } from "../client.ts";
import { button, fill, h } from "../dom.ts";
import { rankCandidates } from "../match-ranking.ts";

export const matchPage: Page = ({ say, onLeave }) => {
  const candidate = h("div", { className: "match-candidate" }, h("p", {}, "Loading cards…"));
  const matches = h("div", { className: "results" });
  let active = true;
  onLeave(() => { active = false; });

  async function load() {
    const result = await api.match.screen({});
    if (!active) return;
    if (refused(result)) {
      fill(candidate, button("Try again", load, { className: "site-button secondary" }));
      return say(reason(result));
    }

    fill(
      matches,
      ...result.matches.map(({ handle, card }) => h("div", { className: "result" },
        drawCard(card, handle),
        h("a", { href: "/u/" + encodeURIComponent(handle), textContent: "Open @" + handle + "’s bio" }),
      )),
      result.matches.length === 0 ? h("p", {}, "No mutual matches yet.") : null,
    );

    const [next] = rankCandidates(result.candidates);
    if (!next) {
      fill(candidate, h("p", {}, "You’re caught up. Check back for more cards."));
      return;
    }

    const { handle, bio, card } = next;
    const interested = button("Interested", () => choose(true), { className: "site-button primary" });
    const pass = button("Pass", () => choose(false), { className: "site-button secondary" });

    async function choose(choice: boolean) {
      interested.disabled = true;
      pass.disabled = true;
      say("");
      try {
        const saved = await api.match.choose({ handle, bio, interested: choice });
        if (!active) return;
        if (refused(saved)) {
          say(reason(saved));
          if (codeOf(saved) !== "MATCH_CARD_UNAVAILABLE") return;
        }
        await load();
      } finally {
        interested.disabled = false;
        pass.disabled = false;
      }
    }

    fill(candidate, drawCard(card, handle), h("div", { className: "match-actions" }, interested, pass));
  }

  void load();
  return h(
    "section",
    { className: "search-page match-page" },
    h("h1", { textContent: "Match" }),
    h("p", { className: "search-intro" }, "Your interest stays private until you both choose Interested."),
    candidate,
    h("section", { className: "match-list" }, h("h2", {}, "Matches"), matches),
  );
};
