import { api, reason, refused } from "./api.ts";
import { button, h } from "./dom.ts";
import { t } from "./i18n.ts";
import { refreshMatchesAfterChoice, type ConnectionRequest } from "./match-updates.ts";

/** Pending requests stay actionable until the recipient answers, including after opening the bell. */
export function createRequestList(compact: boolean, go: (path: string) => void) {
  const list = h("ul", { className: compact ? "header-notification-list" : "notification-list", ariaLabel: t("Connection requests"), hidden: true });
  const feedback = h("div", { className: compact ? "header-notification-status" : "notification-status", role: "status", tabIndex: -1 });
  const rows = new Map<string, { handle: string; row: HTMLLIElement }>();

  function makeRow({ request, handle }: ConnectionRequest) {
    const path = `/u/${encodeURIComponent(handle)}`;
    const link = h("a", { href: path, className: "notification-link", textContent: t("View bio"), ariaLabel: t("Open @{handle}'s bio", { handle }) });
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); go(path);
    });
    const accept = button(t("Accept"), () => respond(true), { className: "site-button primary", ariaLabel: t("Accept request from @{handle}", { handle }) });
    const decline = button(t("Decline"), () => respond(false), { className: "site-button secondary", ariaLabel: t("Decline request from @{handle}", { handle }) });
    const row = h("li", { className: (compact ? "header-notification-row" : "notification-row") + " connection-request is-new" },
      h("span", { className: compact ? "header-notification-avatar" : "notification-symbol", ariaHidden: "true" }, Array.from(handle)[0]?.toLocaleUpperCase() ?? "@"),
      h("div", { className: compact ? "header-notification-copy" : "notification-content" },
        h(compact ? "strong" : "h2", { className: compact ? "header-notification-title" : "" }, t("Connection request from @{handle}", { handle })),
        h("p", { className: compact ? "header-notification-description" : "" }, t("Accept to match and share your saved contact details.")),
        h("div", { className: "request-actions" }, accept, decline, link),
      ),
    );

    async function respond(accepted: boolean) {
      accept.disabled = true;
      decline.disabled = true;
      feedback.textContent = "";
      try {
        const result = await api.connections.respond({ request, accept: accepted });
        if (feedback.isConnected) {
          feedback.textContent = refused(result) ? reason(result)
            : t(accepted ? "You accepted the request from @{handle}." : "You declined the request from @{handle}.", { handle });
          if (!refused(result) && row.contains(document.activeElement)) feedback.focus({ preventScroll: true });
        }
        await refreshMatchesAfterChoice();
      } finally {
        accept.disabled = false;
        decline.disabled = false;
      }
    }
    return row;
  }

  function update(requests: readonly ConnectionRequest[]) {
    const selected = compact ? requests.slice(0, 3) : requests;
    const current = new Map(selected.map(request => [request.request, request.handle]));
    for (const [id, { row, handle }] of rows) {
      if (current.get(id) === handle) continue;
      row.remove(); rows.delete(id);
    }
    for (const request of selected) {
      if (rows.has(request.request)) continue;
      const row = makeRow(request);
      list.append(row);
      rows.set(request.request, { row, handle: request.handle });
    }
    list.hidden = !selected.length;
  }
  return { list, feedback, update };
}
