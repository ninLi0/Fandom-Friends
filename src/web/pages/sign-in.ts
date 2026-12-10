import { t, starterTagLabel } from "../i18n.ts";
/** The sign-in page: register, or sign in to an existing account. */
import { api, codeOf, reason, refused, type Refusal } from "../api.ts";
import { h } from "../dom.ts";
import { renderCard } from "../mvp-card.ts";
import type { Catalog, Tag } from "../mvp-types.ts";
import type { Page } from "../client.ts";

/** A made-up card, so the first screen shows what the product makes. Its text is fixed here, never a person's. */
function sampleCard(): HTMLElement {
  const tag = (name: string, category: Tag["category"], parents: string[] = []): Tag => ({ id: name, name, zhName: starterTagLabel(name), category, aliases: [], parents });
  const catalog: Catalog = {
    tags: [tag("Frieren", "fandom"), tag("Fern", "character", ["Frieren"]), tag("Stark", "character", ["Frieren"]), tag("Fern/Stark", "pairing", ["Fern", "Stark"]), tag("Sketch swaps", "interest")],
    templates: [], fonts: [], palettes: [],
  };
  const sample = h("div", { className: "sign-in-sample" }, h("p", { textContent: t("A bio looks like this") }));
  const holder = h("div");
  holder.innerHTML = renderCard({
    displayName: "Mika", note: t("Rewatching with tea. Always up for a sketch swap."), handle: "mika",
    tagIds: catalog.tags.map((item) => item.id),
    starredTagIds: ["Frieren", "Fern", "Stark", "Fern/Stark"],
    look: { template: "", layout: "poster", font: "Sans", palette: "Ocean" },
  }, catalog);
  sample.append(...holder.children);
  return sample;
}

/** A field of the sign-in form that a refusal can belong to. */
export type CredentialField = "username" | "password";

/** The Authenticating concept's rules and sentences, checked before an account is created so a problem shows at its field. */
const usernameRule = /^[A-Za-z0-9_-]{3,32}$/;
const invalidUsername: Refusal = { error: "INVALID_REQUEST", code: "INVALID_USERNAME", detail: "A username must contain 3 to 32 letters, numbers, underscores, or hyphens." };
const weakPassword: Refusal = { error: "INVALID_REQUEST", code: "WEAK_PASSWORD", detail: "A password must contain 8 to 128 characters." };

/** The refusals the server would give these credentials when registering, by field. */
export function registrationProblems({ username, password }: { username: string; password: string }): Partial<Record<CredentialField, Refusal>> {
  return {
    ...(usernameRule.test(username) ? {} : { username: invalidUsername }),
    ...(password.length >= 8 && password.length <= 128 ? {} : { password: weakPassword }),
  };
}

/** The field a sign-in or registration refusal is about. Other refusals go to the page-wide status line. */
export function refusalField(code: string | undefined): CredentialField | undefined {
  if (code === "INVALID_USERNAME" || code === "USERNAME_TAKEN") return "username";
  // A wrong username or password is shown under the password, the last field before the buttons.
  if (code === "WEAK_PASSWORD" || code === "INVALID_CREDENTIALS") return "password";
  return undefined;
}

export const signInPage: Page = ({ say, signedIn, go, onLanguageChange }) => {
  // Deletion retries remain reachable after an interrupted deletion revokes the session.
  const deletionRetry = h("a", { href: "/account" });
  deletionRetry.addEventListener("click", event => { event.preventDefault(); go("/account"); });
  const username = h("input", { id: "username", name: "username", autocomplete: "username", required: true });
  const password = h("input", { id: "password", name: "password", type: "password", autocomplete: "current-password", required: true });
  const fields = { username, password };
  /** Each field's refusal, kept rather than its sentence so switching languages rewords it. */
  let errors: Partial<Record<CredentialField, Refusal>> = {};
  // A field's error sits just under it and is announced when it changes. While empty it takes no room.
  const errorText = { username: h("p", { id: "username-error", className: "field-error" }), password: h("p", { id: "password-error", className: "field-error" }) };
  for (const field of ["username", "password"] as const) {
    errorText[field].setAttribute("aria-live", "polite");
    fields[field].setAttribute("aria-describedby", `${field}-error ${field}-help`);
    fields[field].addEventListener("input", () => {
      // A wrong username or password is about both fields, so editing either one clears it.
      const cleared = Object.entries(errors).filter(([name, refusal]) => name === field || refusal?.code === "INVALID_CREDENTIALS");
      if (!cleared.length) return;
      for (const [name] of cleared) delete errors[name as CredentialField];
      showErrors();
    });
  }
  function showErrors() {
    for (const field of ["username", "password"] as const) {
      const refusal = errors[field];
      errorText[field].textContent = refusal ? reason(refusal) : "";
      if (refusal) fields[field].setAttribute("aria-invalid", "true");
      else fields[field].removeAttribute("aria-invalid");
    }
  }
  function showFieldErrors(found: Partial<Record<CredentialField, Refusal>>) {
    errors = found;
    showErrors();
    const first = errors.username ? username : errors.password ? password : undefined;
    if (first && document.activeElement !== first) first.focus();
  }
  const form = h("form");
  const section = h("section", { className: "sign-in-page" });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const credentials = { username: username.value, password: password.value };
    const registering = (event.submitter as HTMLButtonElement | null)?.value === "register";
    say("");
    showFieldErrors(registering ? registrationProblems(credentials) : {});
    if (errors.username || errors.password) return;
    const result = registering ? await api.auth.register(credentials) : await api.auth["sign-in"](credentials);
    if (refused(result)) {
      const field = refusalField(codeOf(result));
      return field ? showFieldErrors({ [field]: result }) : say(reason(result));
    }
    signedIn(result.username);
  });

  function render() {
    deletionRetry.textContent = t("Finish an interrupted account deletion");
    form.replaceChildren(
      h("label", { htmlFor: "username", textContent: t("Username") }),
      username,
      h("div", {}, errorText.username, h("p", { id: "username-help", className: "help", textContent: t("3 to 32 letters, numbers, underscores, or hyphens.") })),
      h("label", { htmlFor: "password", textContent: t("Password") }),
      password,
      h("div", {}, errorText.password, h("p", { id: "password-help", className: "help", textContent: t("8 to 128 characters.") })),
      h(
        "div",
        { className: "actions" },
        h("button", { type: "submit", value: "sign-in", textContent: t("Sign in"), className: "site-button primary" }),
        h("button", { type: "submit", value: "register", textContent: t("Create account"), className: "site-button secondary" }),
      ),
    );

    section.replaceChildren(
      h(
        "div",
        { className: "sign-in-panel" },
        h("h1", { textContent: "Fandom Friends" }),
        h("p", { className: "pitch", textContent: t("Make a bio from the fandoms you love, share it as a link, and find people who love the same things.") }),
        form,
        h("p", { className: "account-recovery-link" }, deletionRetry),
      ),
      sampleCard(),
    );
    showErrors();
  }
  render();
  onLanguageChange(render);
  return section;
};
