/** The public page of one handle, at /u/<handle>. Anyone with the link can open it; no sign-in is needed. */
import { api, codeOf, reason, refused } from "../api.ts";
import { drawCard } from "../card.ts";
import type { Page } from "../client.ts";
import { fill, h } from "../dom.ts";
import { t } from "../i18n.ts";

export function publicCardPage(typed: string): Page {
  const handle = typed.toLowerCase();
  return ({ say, onLeave, onLanguageChange }) => {
    const section = h("section");
    let active = true;
    let result: Awaited<ReturnType<typeof api.cards.view>> | undefined;
    function render() {
      if (!result) return fill(section, h("p", {}, t("Loading…")));
      if (!refused(result)) return fill(section, drawCard(result.card, result.handle));
      if (codeOf(result) === "CARD_NOT_FOUND") {
        return fill(section, h("h1", {}, `@${handle}`), h("p", {}, t("Nobody is displaying a bio at this address right now.")));
      }
      fill(section);
      say(reason(result));
    }
    onLeave(() => { active = false; });
    onLanguageChange(render);
    render();
    void api.cards.view({ handle }).then(response => {
      if (!active) return;
      result = response;
      render();
    });
    return section;
  };
}
