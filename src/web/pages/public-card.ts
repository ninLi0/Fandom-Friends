/** The public page of one handle, at /u/<handle>. Anyone with the link can open it; no sign-in is needed. */
import { api, codeOf, reason, refused } from "../api.ts";
import { drawCard } from "../card.ts";
import type { Page } from "../client.ts";
import { button, fill, h } from "../dom.ts";
import { t } from "../i18n.ts";
import { refreshMatchesAfterChoice, watchMatchUpdates } from "../match-updates.ts";

type ConnectionCard = Awaited<ReturnType<typeof api.connections.card>>;
type CardResult = Awaited<ReturnType<typeof api.cards.view>> | ConnectionCard;
type SignedInCard = Exclude<ConnectionCard, { error: unknown }>;

export function publicCardPage(typed: string): Page {
  const handle = typed.toLowerCase();
  return ({ username, say, go, onLeave, onLanguageChange }) => {
    const section = h("section", { className: "public-card-page" });
    const actions = h("div", { className: "card-connection" });
    const message = h("p", { role: "status", tabIndex: -1 });
    let result: CardResult | undefined;
    let version = 0;
    let saving = false;
    let matchId: string | undefined;

    function drawActions() {
      fill(actions);
      message.textContent = "";
      if (!result || refused(result) || !("status" in result)) return;
      const card = result;
      switch (card.status) {
        case "available": {
          const connect = button(t("Send connection request"), () => updateConnection(card), { className: "site-button primary", disabled: saving });
          const hint = h("small", { id: "connection-hint" }, t("If @{handle} accepts, you’ll each see the other’s saved contact details.", { handle }));
          connect.setAttribute("aria-describedby", hint.id);
          actions.append(connect, hint);
          break;
        }
        case "sent":
          message.textContent = t("Connection request sent to @{handle}.", { handle });
          actions.append(message);
          break;
        case "incoming": {
          const request = card.request;
          if (!request) break;
          message.textContent = t("@{handle} wants to connect with you.", { handle });
          const consent = h("small", { id: "connection-consent" }, t("Accept to match and share your saved contact details."));
          const accept = button(t("Accept"), () => updateConnection(card, { request, accept: true }), {
            className: "site-button primary", disabled: saving, ariaLabel: t("Accept request from @{handle}", { handle }),
          });
          const decline = button(t("Decline"), () => updateConnection(card, { request, accept: false }), {
            className: "site-button secondary", disabled: saving, ariaLabel: t("Decline request from @{handle}", { handle }),
          });
          accept.setAttribute("aria-describedby", consent.id);
          actions.append(message, consent, accept, decline);
          break;
        }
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

    async function updateConnection(card: SignedInCard, reply?: Parameters<typeof api.connections.respond>[0]) {
      if (saving || result !== card) return;
      saving = true;
      const started = ++version;
      for (const control of actions.querySelectorAll("button")) control.disabled = true;
      say("");
      try {
        const response = reply ? await api.connections.respond(reply) : await api.connections.send({ handle, bio: card.bio });
        if (started !== version) {
          if (!refused(response)) void refreshMatchesAfterChoice();
          return;
        }
        if (refused(response)) {
          say(reason(response));
          if (response.error !== "UNAUTHORIZED" && !["MATCH_CARD_UNAVAILABLE", "CONNECTION_BIO_REQUIRED", "NO_CONNECTION_REQUEST"].includes(codeOf(response) ?? "")) return;
        } else if (reply) {
          say(t(reply.accept ? "You accepted the request from @{handle}." : "You declined the request from @{handle}.", { handle }));
        }
        await Promise.all([load(), refreshMatchesAfterChoice()]);
        if (!refused(response) && !reply && message.isConnected) message.focus({ preventScroll: true });
      } finally {
        saving = false;
        for (const control of actions.querySelectorAll("button")) control.disabled = false;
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
      fill(section, button(t("Try again"), () => {
        say("");
        return load();
      }, { className: "site-button secondary" }));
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
      const firstIncoming = !result && !refused(response) && "status" in response && response.status === "incoming";
      result = response;
      render();
      if (firstIncoming && document.activeElement === document.body) message.focus();
    }
    if (username) {
      // A decision by the other person or in another tab can change the open card.
      let previous: string | undefined;
      onLeave(watchMatchUpdates((matches, _arrivals, requests) => {
        matchId = matches.find(match => match.handle === handle)?.match;
        const relationship = matchId ?? requests.find(request => request.handle === handle)?.request ?? "";
        if (previous !== undefined && relationship !== previous && !saving) void load();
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
