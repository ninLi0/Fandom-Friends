import { t } from "./i18n.ts";
import type { Contacts } from "./api.ts";
import { button, h } from "./dom.ts";
import { contactLogo, contactPlatform } from "./contact-platforms.ts";

/** Only the mutual-match response supplies these methods; public cards never receive them. */
export function drawMatchContacts(handle: string, contacts: Contacts): HTMLElement {
  const section = h("section", { className: "match-contact-methods", ariaLabel: t("Ways to reach @{handle}", { handle }) });
  if (!contacts.links.length && !contacts.discord) {
    section.append(h("p", {}, t("This person hasn’t added contact details yet. Check back here to connect.")));
    return section;
  }
  section.append(h("p", {}, t("Pick a place to say hello to @{handle}.", { handle })));
  const list = h("ul", { ariaLabel: t("Socials shared by @{handle}", { handle }) }, ...contacts.links.map(({ label, url }) => {
    // A known site shows its logo and name; the address is shown instead when the label already names the site.
    const platform = contactPlatform(url);
    const site = platform && platform.name.toLowerCase() !== label.trim().toLowerCase() ? platform.name : new URL(url).hostname;
    return h("li", {}, h("a", { href: url, target: "_blank", rel: "noopener noreferrer", className: "match-contact-link" },
      h("span", { className: "match-contact-name" }, contactLogo(platform), h("strong", {}, label)), h("small", {}, site + " ↗"),
    ));
  }));
  if (contacts.discord) {
    const username = h("input", { className: "match-discord-name", value: contacts.discord, readOnly: true, hidden: true, ariaLabel: t("Discord username for @{handle}", { handle }) });
    const status = h("p", { className: "match-copy-status", role: "status" });
    // Discord has no profile address for a username, so the row is plain text with a copy button, not a link.
    const copy = button(t("Copy Discord username"), async () => {
        try {
          await navigator.clipboard.writeText(username.value);
          if (section.isConnected) status.textContent = t("Username copied. Add them on Discord and say hello.");
        } catch {
          if (!section.isConnected) return;
          username.hidden = false;
          username.focus(); username.select();
          status.textContent = t("Copy wasn’t available. The username is selected for manual copying.");
        }
      }, { className: "match-copy-discord", ariaLabel: t("Copy Discord username {username}", { username: contacts.discord }) });
    const row = h("div", { className: "match-discord-row" },
      h("span", { className: "match-contact-name" }, contactLogo(contactPlatform("https://discord.com/")), h("strong", {}, "Discord"),
        h("span", { className: "match-discord-handle" }, contacts.discord)), copy);
    list.append(h("li", {}, row, username, status));
  }
  section.append(list);
  return section;
}
