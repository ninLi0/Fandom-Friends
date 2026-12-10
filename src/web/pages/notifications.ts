import { t } from "../i18n.ts";
import type { Page } from "../client.ts";
import { h } from "../dom.ts";
import { createNotificationList } from "../notification-list.ts";

/** Request notifications open the sender's bio. Match notices open the match. */
export const notificationsPage: Page = ({ go, onLeave }) => {
  const notifications = createNotificationList({ go });
  onLeave(notifications.dispose);
  return h("section", { className: "search-page notifications-page match-page" },
    h("h1", {}, t("Notifications")),
    h("p", {}, t("Review connection requests and revisit your matches here.")),
    notifications.element,
  );
};
