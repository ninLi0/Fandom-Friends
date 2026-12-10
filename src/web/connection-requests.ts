import { h } from "./dom.ts";
import { t } from "./i18n.ts";
import type { ConnectionRequest } from "./match-updates.ts";

export function requestBioLink(handle: string, go: (path: string) => void) {
  const path = `/u/${encodeURIComponent(handle)}`;
  const link = h("a", { href: path });
  link.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); go(path);
  });
  return link;
}

/** Each request opens its sender's card, where the recipient can respond. */
export function createRequestList(compact: boolean, go: (path: string) => void) {
  const list = h("ul", { className: compact ? "header-notification-list" : "notification-list", ariaLabel: t("Connection requests"), hidden: true });
  const rows = new Map<string, { handle: string; row: HTMLLIElement }>();

  function makeRow({ handle }: ConnectionRequest) {
    const link = requestBioLink(handle, go);
    if (!compact) link.className = "notification-row is-new";
    link.append(
      h("span", { className: compact ? "header-notification-avatar" : "notification-symbol", ariaHidden: "true" }, Array.from(handle)[0]?.toLocaleUpperCase() ?? "@"),
      h(compact ? "span" : "div", { className: compact ? "header-notification-copy" : "notification-content" },
        h(compact ? "strong" : "h2", { className: compact ? "header-notification-title" : "" }, t("Connection request from @{handle}", { handle })),
        h(compact ? "span" : "p", { className: compact ? "header-notification-description" : "" }, t("Open their bio to respond.")),
      ),
    );
    return h("li", { className: compact ? "header-notification-row is-new connection-request" : "connection-request" }, link);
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
  return { list, update };
}
