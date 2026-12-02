import { api, reason, refused, type Contacts } from "./api.ts";
import { button, fill, h } from "./dom.ts";

/** One account-level draft, retained when the surrounding bio editor redraws. */
export function createContactEditor() {
  const element = h("section", { className: "panel contact-editor", id: "contact-details" });
  const form = h("form");
  const fields = h("fieldset", { disabled: true });
  const links = h("div", { className: "contact-links" });
  const discord = h("input", { id: "contact-discord", className: "input", maxLength: 64, autocomplete: "off", placeholder: "your.username" });
  discord.setAttribute("aria-describedby", "contact-discord-help");
  const status = h("p", { className: "help-text contact-status", role: "status", textContent: "Loading contact details…" });
  const save = h("button", { type: "submit", className: "button primary", textContent: "Save contact details", disabled: true });
  const retry = button("Try loading again", load, { className: "button secondary", hidden: true });
  const rows: { label: HTMLInputElement; url: HTMLInputElement; element: HTMLElement }[] = [];
  let saved: Contacts = { links: [], discord: "" };
  let loaded = false;
  let saving = false;
  let active = true;
  let nextId = 0;

  const value = (): Contacts => ({ links: rows.map(({ label, url }) => ({ label: label.value, url: url.value })), discord: discord.value });
  const isDirty = () => loaded && JSON.stringify(value()) !== JSON.stringify(saved);
  const add = h("button", { type: "button", textContent: "Add profile link", className: "button secondary" });
  add.addEventListener("click", () => addRow());
  const reset = h("button", { type: "button", textContent: "Discard contact changes", className: "button ghost small" });
  reset.addEventListener("click", () => {
    restore();
    status.textContent = "Unsaved contact changes discarded.";
    add.focus();
  });

  function update() {
    save.disabled = !loaded || saving || !isDirty();
    reset.disabled = !loaded || saving || !isDirty();
    add.disabled = !loaded || saving || rows.length >= 5;
  }

  function addRow(link = { label: "", url: "" }, focus = true) {
    if (rows.length >= 5) return;
    const id = ++nextId;
    const label = h("input", { id: `contact-label-${id}`, className: "input", required: true, maxLength: 40, value: link.label, placeholder: "Instagram, Bluesky, portfolio…" });
    const url = h("input", { id: `contact-url-${id}`, className: "input", type: "url", required: true, maxLength: 2048, value: link.url, placeholder: "https://example.com/you" });
    const row = h("div", { className: "contact-link-row" });
    const remove = button("Remove link", () => {
      const index = rows.findIndex((entry) => entry.element === row);
      rows.splice(index, 1);
      row.remove();
      update();
      status.textContent = "Link removed from your draft. Save contact details to apply.";
      (rows[index]?.label ?? add).focus();
    }, { className: "button ghost small", ariaLabel: `Remove ${link.label || "profile link"}` });
    row.append(
      h("label", { className: "field-label", htmlFor: label.id }, "Link label"), label,
      h("label", { className: "field-label", htmlFor: url.id }, "Profile URL"), url, remove,
    );
    rows.push({ label, url, element: row });
    links.append(row);
    update();
    if (focus) label.focus();
  }

  function restore() {
    rows.length = 0;
    fill(links);
    for (const link of saved.links) addRow(link, false);
    discord.value = saved.discord;
    update();
  }

  async function load() {
    retry.hidden = true;
    status.textContent = "Loading contact details…";
    const result = await api.contacts.view({});
    if (!active) return;
    if (refused(result)) {
      status.textContent = reason(result);
      retry.hidden = false;
      return;
    }
    saved = result.contacts;
    loaded = true;
    fields.disabled = false;
    restore();
    status.textContent = "";
  }

  form.addEventListener("input", () => {
    status.textContent = "Unsaved contact changes.";
    update();
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!loaded || saving || !isDirty()) return;
    saving = true;
    fields.disabled = true;
    status.textContent = "Saving contact details…";
    update();
    try {
      const draft = value();
      const result = await api.contacts.set({ links: draft.links.map(({ label, url }) => ({ label: label.trim(), url: url.trim() })), discord: draft.discord.trim() });
      if (!active) return;
      if (refused(result)) {
        status.textContent = reason(result);
        return;
      }
      saved = result.contacts;
      restore();
      status.textContent = saved.links.length || saved.discord
        ? "Contact details saved. Only your mutual matches can see them."
        : "Contact details removed. Your matches will no longer receive them.";
    } finally {
      saving = false;
      fields.disabled = false;
      update();
    }
  });
  form.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "s") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat && !saving) form.requestSubmit();
    }
  });

  fields.append(
    h("legend", { className: "sr-only" }, "Your contact details"),
    links, add,
    h("div", { className: "field contact-discord-field" },
      h("label", { className: "field-label", htmlFor: discord.id }, "Discord username (optional)"), discord,
      h("p", { className: "help-text", id: "contact-discord-help" }, "Use your username rather than your display name. Matches can copy it to find you on Discord."),
    ),
    h("div", { className: "contact-save-actions" }, save, reset),
  );
  form.append(fields, status, retry);
  element.append(
    h("h2", {}, "Contact details"),
    h("p", { className: "panel-description" }, "Only mutual matches can see this. These details belong to your account and stay the same across your bios."),
    h("p", { className: "help-text" }, "Optional: add up to five labeled HTTPS profile links and a Discord username. Saving updates what existing matches can see. These stay off your public bio card."),
    form,
  );
  void load();
  return { element, isDirty, isSaving: () => saving, dispose: () => { active = false; } };
}
