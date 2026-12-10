/** The public page of one handle, at /u/<handle>. Anyone with the link can open it; no sign-in is needed. */
import { api, codeOf, reason, refused } from "../api.ts";
import { drawCard } from "../card.ts";
import type { Page } from "../client.ts";
import { button, fill, h } from "../dom.ts";
import { t } from "../i18n.ts";
import { refreshMatchesAfterChoice, watchMatchUpdates } from "../match-updates.ts";

type ConnectionCard = Awaited<ReturnType<typeof api.connections.card>>;
type CardResult = Awaited<ReturnType<typeof api.cards.view>> | ConnectionCard;

export function publicCardPage(typed: string): Page {
  const handle = typed.toLowerCase();
  return ({ username, say, go, onLeave, onLanguageChange }) => {
    const section = h("section", { className: "public-card-page" });
    const actions = h("div", { className: "card-connection" });
    const message = h("p", { role: "status", tabIndex: -1 });
    let result: CardResult | undefined;
    let version = 0;
    let sending = false;
    let matchId: string | undefined;

    function drawActions() {
      fill(actions);
      message.textContent = "";
      if (!result || refused(result) || !("status" in result)) return;
      const { bio, status } = result;
      switch (status) {
        case "available": {
          const connect = button(t("Send connection request"), () => send(bio), { className: "site-button primary", disabled: sending });
          const hint = h("small", { id: "connection-hint" }, t("If @{handle} accepts, you’ll each see the other’s saved contact details.", { handle }));
          connect.setAttribute("aria-describedby", hint.id);
          actions.append(connect, hint);
          break;
        }
        case "sent":
          message.textContent = t("Connection request sent to @{handle}.", { handle });
          actions.append(message);
          break;
        case "incoming":
          message.textContent = t("@{handle} wants to connect with you.", { handle });
          actions.append(message, button(t("View request"), () => go("/notifications"), { className: "site-button primary" }));
          break;
        case "connected":
          message.textContent = t("You’re connected with @{handle}.", { handle });
          actions.append(message, button(t("Your matches"), () => go(matchId ? "/match#match-" + encodeURIComponent(matchId) : "/match"), { className: "site-button secondary" }));
          break;
        case "needs-bio":
          message.textContent = t("Display a bio so people can see who’s sending a connection request.");
          actions.append(message, button(t("Go to My bios"), () => go("/"), { className: "site-button secondary" }));
          break;
      }
    }

    async function send(bio: Exclude<ConnectionCard, { error: unknown }>["bio"]) {
      if (sending || !result || refused(result) || !("status" in result)) return;
      sending = true;
      const request = ++version;
      say("");
      try {
        const response = await api.connections.send({ handle, bio });
        if (request !== version) return;
        if (refused(response)) {
          say(reason(response));
          if (response.error === "UNAUTHORIZED" || ["MATCH_CARD_UNAVAILABLE", "CONNECTION_BIO_REQUIRED"].includes(codeOf(response) ?? "")) await load();
          return;
        }
        result = { ...result, status: response.status };
        drawActions();
        message.focus({ preventScroll: true });
        void refreshMatchesAfterChoice();
      } finally {
        sending = false;
        const control = actions.querySelector("button");
        if (control) control.disabled = false;
      }
    }

    function render() {
      if (!result) return fill(section, h("p", {}, t("Loading…")));
      if (!refused(result)) {
        drawActions();
        return fill(section, actions, drawCard(result.card, result.handle));
      }
      if (codeOf(result) === "CARD_NOT_FOUND") {
        return fill(section, h("h1", {}, `@${handle}`), h("p", {}, t("Nobody is displaying a bio at this address right now.")));
      }
      fill(section);
      say(reason(result));
    }
    async function load() {
      const request = ++version;
      let response: CardResult = username ? await api.connections.card({ handle }) : await api.cards.view({ handle });
      if (request !== version) return;
      if (username && refused(response) && response.error === "UNAUTHORIZED") {
        response = await api.cards.view({ handle });
        if (request !== version) return;
      }
      result = response;
      render();
    }
    if (username) {
      // Responding from the header can change this card while it is still open.
      let previous: string | undefined;
      onLeave(watchMatchUpdates((matches, _arrivals, requests) => {
        matchId = matches.find(match => match.handle === handle)?.match;
        const relationship = matchId ?? requests.find(request => request.handle === handle)?.request ?? "";
        if (previous !== undefined && relationship !== previous && !sending) void load();
        previous = relationship;
      }));
    }
    onLeave(() => { version += 1; });
    onLanguageChange(render);
    render();
    void load();
    return section;
  };
}
