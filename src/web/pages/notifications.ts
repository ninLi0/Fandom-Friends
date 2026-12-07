import { t } from "../i18n.ts";
import type { Page } from "../client.ts";
import { h } from "../dom.ts";
import { createNotificationList } from "../notification-list.ts";

/** Notices follow live mutual matches, so withdrawing interest removes the notice too. */
export const notificationsPage: Page = ({ go, onLeave }) => {
  const notifications = createNotificationList({ go });
  onLeave(notifications.dispose);
  return h("section", { className: "search-page notifications-page match-page" },
    h("h1", {}, t("Notifications")),
    h("p", {}, t("Come back to your matches here, even after you’ve read them. If a match is undone, its notice disappears.")),
    notifications.element,
  );
};
