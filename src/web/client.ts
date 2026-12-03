/**
 * The browser's entry point: it decides which page to show for the address and draws the bar above it.
 *
 * The pages live in ./pages, one file each. Each works end to end against the real API,
 * so a teammate can restyle or rewrite one page without touching the others.
 * Moving between pages never reloads the browser.
 */
import { api, reason, refused } from "./api.ts";
import { hideBrokenCardPictures } from "./card-pictures.ts";
import { cardStyles } from "./card-styles.ts";
import { skinStyles } from "./skin-styles.ts";
import { button, fill, h } from "./dom.ts";
import { editorStyles } from "./editor-styles.ts";
import { headerActions } from "./header-actions.ts";
import { headerStyles } from "./header-styles.ts";
import { accountPage } from "./pages/account.ts";
import { notificationsPage } from "./pages/notifications.ts";
import { editorPage } from "./pages/editor.ts";
import { matchPage } from "./pages/match.ts";
import { isModerator, moderatePage } from "./pages/moderate.ts";
import { publicCardPage } from "./pages/public-card.ts";
import { searchPage } from "./pages/search.ts";
import { signInPage } from "./pages/sign-in.ts";
import { siteStyles } from "./site-styles.ts";
import { setMatchAccount, watchMatchUpdates } from "./match-updates.ts";

/** What every page is given. */
export interface PageContext {
  /** The signed-in name, used as the editor's initial display name. */
  username?: string;
  /** Shows one message to the person, such as why a request was refused. */
  say(message: string): void;
  /** Goes to another address in the app without reloading. */
  go(path: string): void;
  /** Tells the app that the person has just signed in. */
  signedIn(username: string): void;
  /** Checks unsaved work before navigation or sign-out. */
  beforeLeave(check: () => boolean): void;
  /** Disposes page listeners when another page is shown. */
  onLeave(cleanup: () => void): void;
}

/** A page builds its element once; it redraws inside that element as things change. */
export type Page = (context: PageContext) => HTMLElement;

const bar = document.querySelector<HTMLElement>("#bar")!;
const status = document.querySelector<HTMLElement>("#status")!;
const view = document.querySelector<HTMLElement>("#view")!;
const matchNotice = h("aside", { className: "match-global-notice", hidden: true, ariaLabel: "New matches" });
view.before(matchNotice);
let announcedMatches: string[] = [];
let disposeHeader: (() => void) | undefined;

watchMatchUpdates((matches, arrivals) => {
  if (arrivals.length) {
    announcedMatches = arrivals.map(row => row.notice);
    fill(matchNotice,
      h("p", { role: "status" }, "You matched with " + arrivals.map(row => "@" + row.handle).join(", ") + "!"),
      button("View notifications", () => { matchNotice.hidden = true; go("/notifications"); }, { className: "match-notice-link" }),
      button("Dismiss", () => { matchNotice.hidden = true; announcedMatches = []; }, { className: "match-notice-dismiss" }),
    );
    matchNotice.hidden = false;
  } else if (announcedMatches.some(notice => !matches.some(row => !row.seen && row.notice === notice))) {
    matchNotice.hidden = true;
  }
});

// Keep Heyang's editor/card styles together without changing another page's stylesheet.
document.head.append(h("style", { textContent: editorStyles }));
// The top bar, the status line, and the sign-in and search pages share one stylesheet, in the editor's look.
document.head.append(h("style", { textContent: siteStyles }));
// Use the teammate’s shared skin, with the compact header controls in the same colors.
document.head.append(h("style", { textContent: skinStyles }));
document.head.append(h("style", { textContent: headerStyles }));
document.head.append(h("style", { textContent: cardStyles }));
hideBrokenCardPictures();
// Custom preview colors use the same readable accent as the card itself.
new MutationObserver(() => {
  const card = view.querySelector<HTMLElement>("#card-preview [data-bio-card][data-custom-color]");
  const accent = card?.style.getPropertyValue("--card-accent").trim();
  if (accent) document.body.style.setProperty("--ff-accent", accent);
  else document.body.style.removeProperty("--ff-accent");
}).observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "data-custom-color"] });

/** The signed-in person's username, or null. Undefined until the first check answers. */
let username: string | null | undefined;
/** Whether the signed-in person is a moderator, which adds Moderate tags to the account menu. */
let moderator = false;
let mayLeave = () => true;
let cleanups: (() => void)[] = [];
let historyPosition = typeof history.state?.ffPosition === "number" ? history.state.ffPosition as number : 0;
let restoringHistory = false;
let signingOut = false;
let shownURL: string | undefined;
history.replaceState({ ...history.state, ffPosition: historyPosition }, "", location.href);

function say(message: string) {
  status.textContent = message;
}

function go(path: string) {
  if (signingOut || !mayLeave()) return;
  navigate(path);
}

function navigate(path: string) {
  const destination = new URL(path, location.href);
  const preserveMatch = canKeepMatch(destination);
  const previousURL = location.href;
  if (destination.href !== previousURL) {
    historyPosition += 1;
    history.pushState({ ffPosition: historyPosition }, "", destination.href);
  }
  if (preserveMatch) {
    shownURL = location.href;
    // pushState has no native hashchange event. Let the mounted Match page focus
    // its own target without discarding its candidate, intro drafts, or Undo.
    dispatchEvent(new HashChangeEvent("hashchange", { oldURL: previousURL, newURL: location.href }));
    return;
  }
  show();
}

function canKeepMatch(destination: URL): boolean {
  if (!username || !shownURL) return false;
  const previous = new URL(shownURL);
  return previous.pathname === "/match" && destination.pathname === "/match"
    && previous.origin === destination.origin && previous.search === destination.search;
}

function signedIn(name: string) {
  username = name;
  show();
  void checkModerator();
}

/** Shows the moderators' link to a moderator. The page checks again, and the server refuses anyone else. */
async function checkModerator() {
  const name = username;
  const answer = name ? await isModerator() : false;
  if (username !== name || answer === moderator) return;
  moderator = answer;
  disposeHeader?.();
  drawBar();
}

function link(label: string, path: string) {
  const anchor = h("a", { href: path, textContent: label });
  if (location.pathname === path) anchor.setAttribute("aria-current", "page");
  anchor.addEventListener("click", (event) => {
    event.preventDefault();
    go(anchor.getAttribute("href") ?? path);
  });
  return anchor;
}

function drawBar() {
  const actions = username ? headerActions({ username, go, signOut, moderator }) : undefined;
  disposeHeader = actions?.dispose;
  fill(
    bar,
    h("span", { className: "brand", textContent: "Fandom Friends" }),
    h("nav", { className: "site-nav", ariaLabel: "Pages" }, link("My bios", "/"), link("Find friends", "/search"), link("Match", "/match")),
    actions?.element,
  );
}

async function signOut() {
  if (signingOut || !mayLeave()) return;
  signingOut = true;
  view.inert = true;
  bar.inert = true;
  try {
    const result = await api.auth["sign-out"]({});
    if (refused(result) && result.error !== "UNAUTHORIZED") return say(reason(result));
    username = null;
    moderator = false;
    navigate("/");
  } finally {
    signingOut = false;
    view.inert = false;
    bar.inert = false;
  }
}

/** The handle in a public bio's address, or undefined for any other address. */
function handleIn(path: string): string | undefined {
  const typed = /^\/u\/([^/]+)\/?$/.exec(path)?.[1];
  if (typed === undefined) return undefined;
  // An address that is not valid percent-encoding, such as /u/%, names nobody. Keep it as typed so the page can say so.
  try {
    return decodeURIComponent(typed);
  } catch {
    return typed;
  }
}

/** Picks the page for the current address. A public bio needs no sign-in; everything else does. */
function pageFor(path: string): Page {
  const handle = handleIn(path);
  if (handle !== undefined) return publicCardPage(handle);
  if (path === "/account") return accountPage;
  if (!username) return signInPage;
  if (path === "/notifications") return notificationsPage;
  if (path === "/match") return matchPage;
  if (path === "/moderate") return moderatePage;
  return path === "/search" ? searchPage : editorPage;
}

/** The browser tab's title for the current address, so it never keeps the title of the page before. */
function titleFor(path: string): string {
  const handle = handleIn(path);
  if (handle !== undefined) return `@${handle.toLowerCase()} · Fandom Friends`;
  if (path === "/account") return "Account settings · Fandom Friends";
  if (!username) return "Fandom Friends";
  if (path === "/notifications") return "Notifications · Fandom Friends";
  if (path === "/match") return "Match · Fandom Friends";
  if (path === "/moderate") return "Moderate · Fandom Friends";
  return path === "/search" ? "Find friends · Fandom Friends" : "My bios · Fandom Friends";
}

function show() {
  disposeHeader?.();
  disposeHeader = undefined;
  for (const cleanup of cleanups) cleanup();
  cleanups = [];
  mayLeave = () => true;
  shownURL = location.href;
  say("");
  document.title = titleFor(location.pathname);
  setMatchAccount(username ?? undefined);
  drawBar();
  fill(view, pageFor(location.pathname)({
    say, go, signedIn, username: username ?? undefined,
    beforeLeave: (check) => { mayLeave = check; },
    onLeave: (cleanup) => { cleanups.push(cleanup); },
  }));
}

addEventListener("popstate", (event: PopStateEvent) => {
  if (restoringHistory) { restoringHistory = false; return; }
  const nextPosition = typeof event.state?.ffPosition === "number" ? event.state.ffPosition as number : historyPosition - 1;
  if (signingOut || !mayLeave()) {
    restoringHistory = true;
    history.go(historyPosition - nextPosition);
    return;
  }
  historyPosition = nextPosition;
  if (canKeepMatch(new URL(location.href))) {
    shownURL = location.href;
    // The browser follows popstate with hashchange when the fragment changes.
    return;
  }
  show();
});

// Asked together, so a moderator's menu is right on the first draw without an extra wait.
const [current, moderatorNow] = await Promise.all([api.auth.current({}), isModerator()]);
username = refused(current) ? null : current.username;
moderator = Boolean(username) && moderatorNow;
show();
