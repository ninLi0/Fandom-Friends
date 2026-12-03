import { api, reason, refused } from "../api.ts";
import type { Page } from "../client.ts";
import { button, h } from "../dom.ts";

/** Available with fresh credentials even if an interrupted deletion revoked the session. */
export const accountPage: Page = ({ username, beforeLeave, onLeave }) => {
  let active = true;
  let deleting = false;
  onLeave(() => { active = false; });
  beforeLeave(() => !deleting);

  const result = h("p", { role: "status" });
  const name = h("input", {
    id: "delete-username", name: "username", type: "text", value: username ?? "", readOnly: Boolean(username),
    autocomplete: "username", required: true, maxLength: 32, className: "input",
  });
  const password = h("input", {
    id: "delete-password", name: "password", type: "password", autocomplete: "current-password",
    required: true, maxLength: 128, className: "input",
  });
  const acknowledgement = h("input", { type: "checkbox", required: true });
  const submit = h("button", { type: "submit", className: "site-button danger", textContent: "Permanently delete my account" });
  const confirmation = h("form", { hidden: true },
    h("div", { className: "field" }, h("label", { htmlFor: name.id }, "Username"), name),
    h("div", { className: "field" }, h("label", { htmlFor: password.id }, "Current password"), password),
    h("label", {}, acknowledgement, " I understand that my account and saved bios will be permanently deleted."),
    h("p", {}, submit), result,
  );
  const open = button("Delete account…", () => {
    confirmation.hidden = false;
    open.hidden = true;
    (username ? password : name).focus();
  }, { className: "site-button secondary" });
  confirmation.append(button("Cancel", () => {
    if (deleting) return;
    password.value = "";
    acknowledgement.checked = false;
    confirmation.hidden = true;
    open.hidden = false;
    result.textContent = "";
    open.focus();
  }, { className: "site-button secondary" }));

  confirmation.addEventListener("submit", async event => {
    event.preventDefault();
    if (deleting || !confirmation.reportValidity()) return;
    deleting = true;
    for (const control of confirmation.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")) control.disabled = true;
    result.textContent = "Deleting your account…";
    try {
      const response = await api.account.delete({ username: name.value, password: password.value });
      if (!active) return;
      if (refused(response)) {
        result.textContent = reason(response) + " If deletion was interrupted, you can retry here with the same credentials.";
        return;
      }
      password.value = "";
      result.textContent = "Your account has been deleted.";
      // Reload to clear all private page state and let the cleared cookie show sign-in.
      window.location.replace("/");
    } finally {
      deleting = false;
      for (const control of confirmation.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")) control.disabled = false;
    }
  });

  return h("section", { className: "search-page account-page" },
    h("h1", {}, "Account settings"),
    h("h2", {}, "Delete your account"),
    h("p", {}, "This permanently deletes your saved bios, uploaded pictures, contact details, and matches, and signs you out on every device. Your public card and match notifications disappear for other people."),
    h("p", {}, "Your username stays reserved so someone else cannot inherit your identity. Shared fandom tags and templates remain available to everyone."),
    !username ? h("p", {}, "Enter your username and current password to confirm deletion or finish an interrupted deletion.") : null,
    open, confirmation,
  );
};
