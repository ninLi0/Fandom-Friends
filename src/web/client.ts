/**
 * The browser's entry point: it decides which page to show for the address and draws the bar above it.
 *
 * The pages live in ./pages, one file each. Each works end to end against the real API,
 * so a teammate can restyle or rewrite one page without touching the others.
 * Moving between pages never reloads the browser.
 */
import { getLanguage, listSeparator, setLanguage, t } from "./i18n.ts";
import { api, reason, refused } from "./api.ts";
import { hideBrokenCardPictures } from "./card-pictures.ts";
import { cardStyles } from "./card-styles.ts";
import { skinStyles } from "./skin-styles.ts";
import { button, fill, h } from "./dom.ts";
import { requestBioLink } from "./connection-requests.ts";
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
import { setMatchAccount, watchMatchUpdates, type MatchUpdate, type ConnectionRequest } from "./match-updates.ts";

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
  /** Redraw a mounted page in place when its language changes. */
  onLanguageChange(redraw: () => void): void;
  /** Disposes page listeners when another page is shown. */
  onLeave(cleanup: () => void): void;
}

/** A page builds its element once; it redraws inside that element as things change. */
export type Page = (context: PageContext) => HTMLElement;

const bar = document.querySelector<HTMLElement>("#bar")!;
const status = document.querySelector<HTMLElement>("#status")!;
const view = document.querySelector<HTMLElement>("#view")!;
document.documentElement.lang = getLanguage();
view.textContent = t("Loading…");
const matchNotice = h("aside", { className: "match-global-notice", hidden: true, ariaLabel: t("Notifications") });
view.before(matchNotice);
let announcedMatches: readonly MatchUpdate[] = [];
let announcedRequests: readonly ConnectionRequest[] = [];
let disposeHeader: (() => void) | undefined;

function dismissNotice() {
  matchNotice.hidden = true;
  announcedMatches = [];
  announcedRequests = [];
  fill(matchNotice);
}

function drawMatchNotice() {
  const openHandle = handleIn(location.pathname)?.toLowerCase();
  announcedRequests = announcedRequests.filter(row => row.handle !== openHandle);
  if (!announcedMatches.length && !announcedRequests.length) return dismissNotice();
  matchNotice.ariaLabel = t("Notifications");
  const requestLinks = announcedRequests.map(({ handle }) => {
    const link = requestBioLink(handle, go);
    link.className = "request-notice-link";
    link.textContent = t("Connection request from @{handle}", { handle });
    return link;
  });
  fill(matchNotice,
    h("div", { className: "notice-messages", ariaLive: "polite" }, ...requestLinks,
      announcedMatches.length ? h("p", {}, t("You matched with {handles}!", {
        handles: announcedMatches.map(row => "@" + row.handle).join(listSeparator()),
      })) : null),
    announcedMatches.length ? button(t("View notifications"), () => { dismissNotice(); go("/notifications"); }, { className: "match-notice-link" }) : null,
    button(t("Dismiss"), dismissNotice, { className: "match-notice-dismiss" }),
  );
  matchNotice.hidden = false;
}

watchMatchUpdates((matches, arrivals, requests, newRequests) => {
  if (arrivals.length || newRequests.length) {
    announcedMatches = arrivals;
    announcedRequests = newRequests;
    drawMatchNotice();
  } else if (!matchNotice.hidden) {
    const remainingMatches = announcedMatches.filter(old => matches.some(row => !row.seen && row.notice === old.notice && row.handle === old.handle));
    const remainingRequests = announcedRequests.filter(old => requests.some(row => row.request === old.request && row.handle === old.handle));
    if (remainingMatches.length !== announcedMatches.length || remainingRequests.length !== announcedRequests.length) {
      announcedMatches = remainingMatches;
      announcedRequests = remainingRequests;
      drawMatchNotice();
    }
  }
});

// Keep Heyang's editor/card styles together without changing another page's stylesheet.
document.head.append(h("style", { textContent: editorStyles }));
// The top bar, the status line, and the sign-in and search pages share one stylesheet, in the editor's look.
document.head.append(h("style", { textContent: siteStyles }));
// Shared typography and controls use the app's palette.
document.head.append(h("style", { textContent: skinStyles }));
document.head.append(h("style", { textContent: headerStyles }));
document.head.append(h("style", { textContent: cardStyles }));
hideBrokenCardPictures();

/** The signed-in person's username, or null. Undefined until the first check answers. */
let username: string | null | undefined;
/** Whether the signed-in person is a moderator, which adds Moderate tags to the account menu. */
let moderator = false;
let mayLeave = () => true;
let redrawLanguage: (() => void) | undefined;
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
  const anchor = h("a", { href: path, textContent: t(label) });
  if (location.pathname === path) anchor.setAttribute("aria-current", "page");
  anchor.addEventListener("click", (event) => {
    event.preventDefault();
    go(anchor.getAttribute("href") ?? path);
  });
  return anchor;
}

function drawBar() {
  const language = h("select", { className: "language-select", ariaLabel: t("Language") },
    h("option", { value: "en", lang: "en", textContent: "English" }),
    h("option", { value: "zh-Hans", lang: "zh-Hans", textContent: "简体中文" }),
  );
  language.value = getLanguage();
  language.addEventListener("change", () => {
    setLanguage(language.value === "zh-Hans" ? "zh-Hans" : "en");
    if (redrawLanguage) {
      disposeHeader?.();
      drawBar();
      document.title = titleFor(location.pathname);
      say("");
      redrawLanguage();
    } else {
      show();
    }
    if (!matchNotice.hidden) drawMatchNotice();
    bar.querySelector<HTMLSelectElement>(".language-select")?.focus({ preventScroll: true });
  });
  const actions = username ? headerActions({ username, go, signOut, moderator }) : undefined;
  disposeHeader = actions?.dispose;
  fill(
    bar,
    h("span", { className: "brand", textContent: "Fandom Friends" }),
    h("nav", { className: "site-nav", ariaLabel: t("Pages") }, link("My bios", "/"), link("Find friends", "/search"), link("Match", "/match")),
    language, actions?.element,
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
  if (path !== "/account" && !username) return "Fandom Friends";
  const title = path === "/account" ? "Account settings" : path === "/notifications" ? "Notifications"
    : path === "/match" ? "Match" : path === "/moderate" ? "Moderate" : path === "/search" ? "Find friends" : "My bios";
  return t(title) + " · Fandom Friends";
}

function show() {
  disposeHeader?.();
  disposeHeader = undefined;
  for (const cleanup of cleanups) cleanup();
  cleanups = [];
  redrawLanguage = undefined;
  mayLeave = () => true;
  shownURL = location.href;
  say("");
  document.title = titleFor(location.pathname);
  setMatchAccount(username ?? undefined);
  if (!matchNotice.hidden) drawMatchNotice();
  drawBar();
  fill(view, pageFor(location.pathname)({
    say, go, signedIn, username: username ?? undefined,
    beforeLeave: (check) => { mayLeave = check; },
    onLanguageChange: (redraw) => { redrawLanguage = redraw; },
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
