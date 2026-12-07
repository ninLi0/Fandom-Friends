import { t } from "./i18n.ts";
import { button, fill, h } from "./dom.ts";
import { refreshMatchUpdates, watchMatchUpdates } from "./match-updates.ts";
import { createNotificationList } from "./notification-list.ts";

/** Small local line icons; the header needs no external image or icon request. */
function icon(name: "bell" | "close" | "chevron" | "settings" | "shield" | "sign-out") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", width: "20", height: "20", fill: "none", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(key, value);
  const paths = {
    bell: ["M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9", "M10 21h4"],
    close: ["m6 6 12 12M18 6 6 18"],
    chevron: ["m6 9 6 6 6-6"],
    settings: ["M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3Z", "M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0"],
    shield: ["M12 3 19 6v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6l7-3Z", "m9 12 2 2 4-4"],
    "sign-out": ["M9 4H4v16h5M10 12h11m-4-4 4 4-4 4"],
  }[name];
  for (const d of paths) {
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", d); svg.append(path);
  }
  return svg;
}

/** The two disclosures share one open state, and never navigate just by opening. */
export function headerActions({ username, go, signOut, moderator = false }: {
  username: string;
  go(path: string): void;
  signOut(): Promise<void>;
  /** A moderator's account menu also leads to the moderators' page. */
  moderator?: boolean;
}) {
  const root = h("div", { className: "header-actions" });
  const notices = createNotificationList({ go: navigate, compact: true });
  const count = h("span", { className: "header-unread-count", ariaHidden: "true", hidden: true });
  const bell = h("button", { type: "button", className: "header-icon-button", ariaLabel: t("Notifications"), ariaExpanded: "false" }, icon("bell"), count);
  bell.setAttribute("aria-controls", "header-notifications");
  const account = h("button", { type: "button", className: "header-account-button", ariaLabel: t("Account menu for {username}", { username }), ariaExpanded: "false" },
    h("span", { className: "header-avatar", ariaHidden: "true" }, Array.from(username)[0]?.toUpperCase() ?? "?"), icon("chevron"),
  );
  account.setAttribute("aria-controls", "header-account-menu");
  const close = h("button", { type: "button", className: "header-icon-button", ariaLabel: t("Close notifications") }, icon("close"));
  const all = makeLink(t("View all notifications"), "/notifications", "header-notifications-all");
  const notificationPanel = h("section", { id: "header-notifications", className: "header-popover header-notifications", ariaLabel: t("Notifications"), hidden: true },
    h("div", { className: "header-popover-heading" }, h("h2", {}, t("Notifications")), close), notices.element, all,
  );
  const moderate = moderator ? makeLink(t("Moderate tags"), "/moderate", "header-account-action") : undefined;
  moderate?.prepend(icon("shield"));
  const settings = makeLink(t("Account settings"), "/account", "header-account-action");
  settings.prepend(icon("settings"));
  const logout = button("", signOut, { className: "header-account-action" });
  fill(logout, icon("sign-out"), t("Sign out"));
  const accountPanel = h("div", { id: "header-account-menu", className: "header-popover header-account-menu", ariaLabel: t("Account"), hidden: true },
    h("div", { className: "header-account-identity" }, h("strong", {}, username), h("span", {}, moderator ? t("Signed in · Moderator") : t("Signed in"))), moderate, settings, logout,
  );
  let open: "notifications" | "account" | undefined;
  function toggle(next?: typeof open, restoreFocus = false) {
    const previous = open;
    open = next;
    notificationPanel.hidden = open !== "notifications";
    accountPanel.hidden = open !== "account";
    bell.ariaExpanded = String(open === "notifications");
    account.ariaExpanded = String(open === "account");
    notices.setActive(open === "notifications");
    if (restoreFocus && previous) (previous === "notifications" ? bell : account).focus();
  }
  function navigate(path: string) {
    // Return focus to a visible control if the page's unsaved-work check cancels navigation.
    toggle(undefined, true);
    go(path);
  }
  function makeLink(label: string, href: string, className: string) {
    const link = h("a", { href, className, textContent: label });
    if (location.pathname === href) link.setAttribute("aria-current", "page");
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); navigate(href);
    });
    return link;
  }
  bell.addEventListener("click", () => {
    toggle(open === "notifications" ? undefined : "notifications");
    if (open === "notifications") void refreshMatchUpdates();
  });
  account.addEventListener("click", () => { toggle(open === "account" ? undefined : "account"); });
  close.addEventListener("click", () => { toggle(undefined, true); });
  const outside = (event: PointerEvent) => {
    if (open && event.target instanceof Node && !root.contains(event.target)) toggle();
  };
  const focusLeft = (event: FocusEvent) => {
    if (open && event.target instanceof Node && !root.contains(event.target)) toggle();
  };
  const escape = (event: KeyboardEvent) => {
    if (event.key === "Escape" && open) { event.preventDefault(); toggle(undefined, true); }
  };
  document.addEventListener("pointerdown", outside);
  document.addEventListener("focusin", focusLeft);
  document.addEventListener("keydown", escape);
  const unwatch = watchMatchUpdates(updates => {
    const unread = updates.filter(update => !update.seen).length;
    count.hidden = unread === 0;
    count.textContent = unread > 99 ? "99+" : String(unread);
    bell.ariaLabel = unread ? t("Notifications, {count} unread {unit}", { count: unread, unit: unread === 1 ? "match" : "matches" }) : t("Notifications, no unread matches");
  });
  // Keep each trigger immediately before its disclosure in keyboard order.
  root.append(bell, notificationPanel, account, accountPanel);
  return {
    element: root,
    dispose() {
      unwatch(); notices.dispose();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", focusLeft);
      document.removeEventListener("keydown", escape);
    },
  };
}
