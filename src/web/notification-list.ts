import { t } from "./i18n.ts";
import { button, fill, h } from "./dom.ts";
import { createRequestList } from "./connection-requests.ts";
import { markMatchSeen, matchUpdateStatus, refreshMatchUpdates, watchMatchUpdates, type ConnectionRequest, type MatchUpdate } from "./match-updates.ts";

interface NotificationRow {
  row: HTMLLIElement;
  title: HTMLElement;
  badge: HTMLElement;
  avatar?: HTMLElement;
  link: HTMLAnchorElement;
  update: MatchUpdate;
}

/** Both notification surfaces acknowledge match notices after a full second of foreground visibility. */
export function createNotificationList({ go, compact = false }: { go: (path: string) => void; compact?: boolean }) {
  const list = h("ul", { className: compact ? "header-notification-list" : "notification-list", ariaLabel: t("Match notifications") });
  const status = h("div", { className: compact ? "header-notification-status" : "notification-status", role: "status" });
  const pending = createRequestList(compact, go);
  const element = h("div", { className: "notification-feed" }, pending.feedback, status, pending.list, list);
  const rows = new Map<string, NotificationRow>();
  const visible = new Set<string>();
  const timers = new Map<string, { timer: number }>();
  let updates: readonly MatchUpdate[] = [];
  let requests: readonly ConnectionRequest[] = [];
  let active = !compact;
  let disposed = false;
  let focused = document.hasFocus();
  let observation = 0;

  function stop(notice: string) {
    window.clearTimeout(timers.get(notice)?.timer);
    timers.delete(notice);
  }
  function stopAll() { for (const notice of timers.keys()) stop(notice); }
  function canSee(notice: string) {
    const row = rows.get(notice)?.row;
    return active && !disposed && !!row?.isConnected && row.getClientRects().length > 0
      && visible.has(notice) && focused && !document.hidden && document.hasFocus();
  }
  function schedule(notice: string) {
    const entry = rows.get(notice);
    if (!entry || entry.update.seen || timers.has(notice) || !canSee(notice)) return;
    const pending = { timer: 0 };
    pending.timer = window.setTimeout(async () => {
      const stillVisible = () => timers.get(notice) === pending && canSee(notice);
      try {
        if (stillVisible()) await markMatchSeen(entry.update.match, notice, stillVisible);
      } finally {
        // An older acknowledgement must not cancel a timer started after reopening.
        if (timers.get(notice) === pending) timers.delete(notice);
      }
    }, 1_000);
    timers.set(notice, pending);
  }
  function createObserver() {
    const current = ++observation;
    return new IntersectionObserver(entries => {
      if (!active || disposed || observation !== current) return;
      for (const entry of entries) {
        const notice = (entry.target as HTMLElement).dataset.notice!;
        if (!rows.has(notice)) continue;
        if (entry.isIntersecting && entry.intersectionRatio >= 1) {
          visible.add(notice); schedule(notice);
        } else {
          visible.delete(notice); stop(notice);
        }
      }
    }, { threshold: 1 });
  }
  let observer = createObserver();

  function createRow(update: MatchUpdate): NotificationRow {
    const title = compact ? h("span", { className: "header-notification-title" }) : h("h2");
    const badge = h("span", { className: compact ? "header-notification-state" : "notification-badge" });
    const link = h("a", { href: `/match#match-${encodeURIComponent(update.match)}` });
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); go(link.getAttribute("href")!);
    });
    const row = h("li", { className: compact ? "header-notification-row" : "notification-row" });
    row.dataset.notice = update.notice;
    let avatar: HTMLElement | undefined;
    if (compact) {
      avatar = h("span", { className: "header-notification-avatar", ariaHidden: "true" });
      link.append(avatar, h("span", { className: "header-notification-copy" },
        title, h("span", { className: "header-notification-description" }, t("Say hello and find a place to connect.")),
      ), badge);
      row.append(link);
    } else {
      link.className = "notification-link";
      link.textContent = t("View match →");
      row.append(h("span", { className: "notification-symbol", ariaHidden: "true" }, "✦"),
        h("div", { className: "notification-content" }, title, h("p", {}, t("You’re both interested in connecting.")), link), badge);
    }
    return { row, title, badge, avatar, link, update };
  }

  function render(reselect = false) {
    pending.update(requests);
    const byNotice = new Map(updates.map(update => [update.notice, update]));
    const unreadFirst = [...updates].sort((a, b) => Number(a.seen) - Number(b.seen));
    let selected = unreadFirst;
    if (compact && active && !reselect) {
      // Keep the current peek stable while it is open; fill only withdrawn slots.
      const retained = [...rows.keys()].flatMap(notice => byNotice.get(notice) ? [byNotice.get(notice)!] : []);
      const retainedIds = new Set(retained.map(update => update.notice));
      selected = [...retained, ...unreadFirst.filter(update => !retainedIds.has(update.notice))];
    }
    if (compact) selected = selected.slice(0, Math.max(0, 3 - requests.length));
    list.hidden = !selected.length;
    const current = new Set(selected.map(update => update.notice));
    for (const [notice, entry] of rows) {
      if (current.has(notice)) continue;
      observer.unobserve(entry.row); stop(notice); visible.delete(notice);
      entry.row.remove(); rows.delete(notice);
    }
    for (const update of selected) {
      let entry = rows.get(update.notice);
      if (!entry) {
        entry = createRow(update);
        rows.set(update.notice, entry); list.append(entry.row);
        if (active) observer.observe(entry.row);
      } else if (compact && (!active || reselect)) {
        // Reprioritize only while closed or on opening, never on a read change.
        list.append(entry.row);
      }
      entry.update = update;
      entry.title.textContent = t("You matched with @{handle}", { handle: update.handle });
      entry.link.href = `/match#match-${encodeURIComponent(update.match)}`;
      entry.badge.textContent = update.seen ? t("Read") : t("New");
      entry.row.classList.toggle("is-new", !update.seen);
      if (entry.avatar) entry.avatar.textContent = Array.from(update.handle.replace(/^@/, ""))[0]?.toLocaleUpperCase() ?? "✦";
      if (update.seen) stop(update.notice); else schedule(update.notice);
    }
    const state = matchUpdateStatus();
    if (!state.loaded) pending.feedback.textContent = "";
    fill(status, state.error ? h("p", {}, state.error)
      : !state.loaded ? h("p", {}, t("Loading notifications…"))
      : updates.length || requests.length ? null
      : h("p", {}, t("No notifications yet.")),
      state.error ? button(t("Try again"), refreshMatchUpdates, { className: compact ? "header-notification-retry" : "site-button secondary" }) : null);
  }

  const unwatch = watchMatchUpdates((next, _arrivals, incoming) => { updates = next; requests = incoming; render(); });
  const visibilityChanged = () => {
    stopAll();
    if (active && !document.hidden && focused && document.hasFocus()) {
      for (const notice of visible) schedule(notice);
    }
  };
  const onFocus = () => { focused = true; visibilityChanged(); };
  const onBlur = () => { focused = false; stopAll(); };
  document.addEventListener("visibilitychange", visibilityChanged);
  window.addEventListener("focus", onFocus);
  window.addEventListener("blur", onBlur);

  function setActive(next: boolean) {
    if (disposed || active === next) return;
    active = next;
    stopAll(); visible.clear(); observer.disconnect();
    observer = createObserver();
    render(compact && active);
    if (active) {
      for (const entry of rows.values()) observer.observe(entry.row);
      void refreshMatchUpdates();
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true; active = false; observation += 1;
    unwatch(); observer.disconnect(); stopAll(); visible.clear(); rows.clear();
    document.removeEventListener("visibilitychange", visibilityChanged);
    window.removeEventListener("focus", onFocus);
    window.removeEventListener("blur", onBlur);
    element.remove();
  }
  if (active) void refreshMatchUpdates();
  return { element, setActive, dispose };
}
