import { t, getLanguage } from "../i18n.ts";
import { api, codeOf, reason, refused } from "../api.ts";
import { drawCard } from "../card.ts";
import { stackCards } from "../card-gallery.ts";
import type { Page } from "../client.ts";
import { button, fill, h } from "../dom.ts";
import { introMessage, matchListLabels, matchReasons } from "../match-presentation.ts";
import { drawMatchContacts } from "../match-contacts.ts";
import { rankCandidates } from "../match-ranking.ts";
import { markMatchSeen, refreshMatchesAfterChoice, refreshMatchUpdates, wasMatchSeen, watchMatchUpdates } from "../match-updates.ts";

export const matchPage: Page = ({ say, go, onLeave, onLanguageChange }) => {
  const candidate = h("div", { className: "match-candidate" }, h("p", {}, t("Loading cards…")));
  const matches = h("div", { className: "results" });
  const newMatches = h("div", { className: "results" });
  onLeave(stackCards(matches));
  onLeave(stackCards(newMatches));
  const newHeading = h("h2", { textContent: t("New matches"), tabIndex: -1 });
  const newGroup = h("section", { className: "match-new-group", id: "new-matches", hidden: true }, newHeading, newMatches);
  const availability = h("div", { className: "match-availability", hidden: true });
  const feedback = h("p", { className: "match-feedback", role: "status" });
  const undoArea = h("div", { className: "match-undo" });
  const matchesTitle = h("h2", { textContent: t("Your matches"), tabIndex: -1 });
  // Above the suggestion, a link with the count reaches the matches without scrolling past every card.
  const jumpLabel = h("span");
  const jumpToMatches = h("a", { className: "match-jump", href: "/match#new-matches", hidden: true },
    jumpLabel, h("span", { ariaHidden: "true" }, "↓"));
  jumpToMatches.addEventListener("click", event => {
    event.preventDefault();
    go(jumpToMatches.getAttribute("href")!);
  });
  // Under the first heading of the list, where someone looks for a way to reach their matches.
  const contactNote = h("p");
  const editContacts = button("", () => go("/#contact-details"), { className: "site-button secondary" });
  const contactPrompt = h("div", { className: "match-contact-prompt" }, contactNote, editContacts);
  const drafts = new Map<string, string>();
  const matchElements = new Map<string, { snapshot: string; element: HTMLElement; contacts: HTMLElement; contactsSnapshot: string; badge: HTMLElement; heading: HTMLElement; intro: HTMLDetailsElement; notice: string; newThisVisit: boolean }>();
  let lastMatches = "";
  let currentHandle: string | undefined;
  let redrawScreen = () => { candidate.textContent = t("Loading cards…"); };
  let feedbackText = () => "";
  let lastChoice: { choice: string; handle: string; interested: boolean } | undefined;
  let lastInterest: string | undefined;
  let active = true;
  let loading = false;
  let choosing = false;
  let canChoose = false;
  let scrollToNew = false;
  let requestedMatch: string | undefined;
  let fragmentVersion = 0;
  let needsFragmentRefresh = false;
  let pendingRefresh: Promise<void> | undefined;
  const visible = new Set<string>();
  const seenTimers = new Map<string, number>();

  function readFragment() {
    fragmentVersion += 1;
    needsFragmentRefresh = false;
    scrollToNew = location.hash === "#new-matches";
    requestedMatch = undefined;
    if (location.hash.startsWith("#match-")) {
      try { requestedMatch = decodeURIComponent(location.hash.slice(7)); }
      catch { requestedMatch = location.hash.slice(7); }
    }
  }
  readFragment();

  /** A missing target needs a fresh screen before it can be reported unavailable. */
  function revealFragment(allowUnavailable = false): boolean {
    const version = fragmentVersion;
    if (requestedMatch) {
      const match = requestedMatch;
      if (!matchElements.has(match)) {
        if (!allowUnavailable) return false;
        say(t("This match is no longer available. Its notification has been removed."));
      } else {
        window.requestAnimationFrame(() => {
          const target = matchElements.get(match);
          if (!active || fragmentVersion !== version || !target) return;
          target.heading.tabIndex = -1;
          target.element.scrollIntoView({ block: "start" });
          target.heading.focus({ preventScroll: true });
        });
      }
      requestedMatch = undefined;
    }
    if (scrollToNew) {
      scrollToNew = false;
      window.requestAnimationFrame(() => {
        if (!active || fragmentVersion !== version) return;
        const heading = newGroup.hidden ? matchesTitle : newHeading;
        heading.scrollIntoView({ block: "start" });
        heading.focus({ preventScroll: true });
      });
    }
    return true;
  }

  function fragmentChanged() {
    if (!active || location.pathname !== "/match") return;
    readFragment();
    if (!revealFragment()) {
      needsFragmentRefresh = true;
      refreshQuietly();
    }
  }

  function stopSeenTimer(match: string) {
    window.clearTimeout(seenTimers.get(match));
    seenTimers.delete(match);
  }

  function scheduleSeen(match: string) {
    if (!active || document.hidden || !document.hasFocus() || !visible.has(match) || seenTimers.has(match) || matchElements.get(match)?.badge.hidden) return;
    const notice = matchElements.get(match)!.notice;
    const timer = window.setTimeout(async () => {
      const stillVisible = () => active && !document.hidden && document.hasFocus() && visible.has(match) && matchElements.get(match)?.notice === notice;
      if (stillVisible() && await markMatchSeen(match, notice, stillVisible)) {
        const rendered = matchElements.get(match);
        if (rendered?.notice === notice) rendered.badge.hidden = true;
      }
      if (seenTimers.get(match) === timer) seenTimers.delete(match);
      updateGroupHeadings();
    }, 1_000);
    seenTimers.set(match, timer);
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const match = (entry.target as HTMLElement).dataset.match!;
      if (entry.isIntersecting && entry.intersectionRatio >= 1) { visible.add(match); scheduleSeen(match); }
      else { visible.delete(match); stopSeenTimer(match); }
    }
  }, { threshold: 1 });

  function updateGroupHeadings() {
    const fresh = [...matchElements.values()].filter(row => row.newThisVisit);
    const unseen = fresh.some(row => !row.badge.hidden);
    const labels = matchListLabels({ total: matchElements.size, fresh: fresh.length, unseen });
    newGroup.hidden = fresh.length === 0;
    newHeading.textContent = labels.newHeading;
    matchesTitle.textContent = labels.matchesTitle;
    matchesTitle.hidden = fresh.length > 0 && fresh.length === matchElements.size;
    jumpToMatches.hidden = !labels.jump;
    jumpLabel.textContent = labels.jump ?? "";
    jumpToMatches.classList.toggle("has-new", unseen);
    const firstHeading = newGroup.hidden ? matchesTitle : newHeading;
    if (firstHeading.nextElementSibling !== contactPrompt) {
      const focused = contactPrompt.contains(document.activeElement);
      firstHeading.after(contactPrompt);
      if (focused) editContacts.focus({ preventScroll: true });
    }
  }

  onLeave(watchMatchUpdates((updates, arrivals) => {
    for (const update of updates) {
      const rendered = matchElements.get(update.match);
      if (rendered && rendered.notice === update.notice && update.seen) rendered.badge.hidden = true;
    }
    updateGroupHeadings();
    if (arrivals.length || [...matchElements].some(([id, row]) => !updates.some(update => update.match === id && update.notice === row.notice))) refreshQuietly();
  }));

  function showUndo() {
    fill(undoArea, lastChoice ? button(t("Undo {choice} on @{handle}", { choice: lastChoice.interested ? t("Interested") : t("Pass"), handle: lastChoice.handle }), undo, { className: "site-button secondary" }) : null);
  }

  async function undo() {
    if (!lastChoice || choosing || (loading && !pendingRefresh)) return;
    const previous = lastChoice;
    choosing = true;
    candidate.inert = true;
    say("");
    try {
      await pendingRefresh;
      if (!active) return;
      const result = await api.match["undo-choice"]({ choice: previous.choice });
      if (!active) return;
      if (refused(result)) {
        say(reason(result));
        if (!["NO_CHOICE"].includes(codeOf(result) ?? "")) return;
      } else {
        feedbackText = () => t("{choice} undone for @{handle}. Any match and its notification have been removed. You can choose again.", { choice: previous.interested ? t("Interest") : t("Pass"), handle: previous.handle });
        feedback.textContent = feedbackText();
        lastInterest = undefined;
        await refreshMatchesAfterChoice();
      }
      lastChoice = undefined;
      showUndo();
      candidate.inert = false;
      await load({ preferred: previous.handle, focus: true });
    } finally {
      choosing = false;
      candidate.inert = false;
      if (needsFragmentRefresh) refreshQuietly();
    }
  }

  type ScreenOptions = { preferred?: string; focus?: boolean; quiet?: boolean };
  async function load(options: ScreenOptions = {}) {
    if (loading || !active) return;
    loading = true;
    try {
      const [result, sharing] = await Promise.all([api.match.screen({}), api.sharing.status({})]);
      if (!active) return;
      redrawScreen = () => drawScreen(result, sharing, { preferred: currentHandle });
      drawScreen(result, sharing, options);
      void refreshMatchUpdates();
    } finally {
      loading = false;
      if (needsFragmentRefresh) refreshQuietly();
    }
  }

  function drawScreen(result: Awaited<ReturnType<typeof api.match.screen>>, sharing: Awaited<ReturnType<typeof api.sharing.status>>,
    { preferred, focus = false, quiet = false }: ScreenOptions) {
    if (refused(result)) {
      if (!quiet) {
        fill(candidate, h("p", {}, t("Cards couldn’t be loaded.")), button(t("Try again"), () => load(), { className: "site-button secondary" }));
        say(reason(result));
      }
      return;
    }

    const wasOpen = canChoose;
    canChoose = !refused(sharing) && Boolean(sharing.sharing.handle && sharing.sharing.displayed && sharing.sharing.open);
    availability.hidden = canChoose;
    candidate.hidden = !canChoose;
    undoArea.hidden = false;
    feedback.hidden = false;
    if (refused(sharing)) {
      fill(availability,
        h("h2", {}, t("Couldn’t check matching availability")),
        h("p", {}, reason(sharing)),
        button(t("Try again"), () => load(), { className: "site-button secondary" }),
      );
    } else if (!canChoose) {
      fill(availability,
        h("h2", {}, t("New matching is paused")),
        h("p", {}, t("Publish a bio and turn on Open to New Friends to choose Interested or Pass. Your existing matches remain available below.")),
        button(t("Go to My bios"), () => go("/"), { className: "site-button secondary" }),
      );
    }

    if (lastInterest && result.matches.some(({ handle }) => handle === lastInterest)) {
      feedbackText = () => "";
      feedback.textContent = "";
      lastInterest = undefined;
    }
    // Background checks must not replace a message while someone is typing in it.
    const matchesSnapshot = getLanguage() + JSON.stringify(result.matches);
    if (matchesSnapshot !== lastMatches) {
      lastMatches = matchesSnapshot;
      const availableMatches = new Set(result.matches.map(({ match }) => match));
      for (const [match, rendered] of matchElements) {
        if (availableMatches.has(match)) continue;
        observer.unobserve(rendered.heading);
        visible.delete(match);
        stopSeenTimer(match);
        rendered.element.remove();
        matchElements.delete(match);
        drafts.delete(match);
      }
      matches.querySelector(":scope > p")?.remove();
      for (const match of result.matches) {
        const { handle, card, match: id } = match;
        const snapshot = getLanguage() + JSON.stringify({ handle, card });
        const contactsSnapshot = JSON.stringify(match.contacts);
        const previous = matchElements.get(id);
        if (previous?.snapshot === snapshot && previous.notice === match.notice) {
          if (match.seen || wasMatchSeen(match.notice)) previous.badge.hidden = true;
          if (previous.contactsSnapshot !== contactsSnapshot) {
            const contacts = drawMatchContacts(handle, match.contacts);
            previous.contacts.replaceWith(contacts);
            previous.contacts = contacts;
            previous.contactsSnapshot = contactsSnapshot;
          }
          continue;
        }
        const contacts = drawMatchContacts(handle, match.contacts);
        const message = h("textarea", {
          className: "match-intro", rows: 4,
          value: drafts.get(id) ?? introMessage(match),
          ariaLabel: t("Intro message for @{handle}", { handle }),
        });
        message.addEventListener("input", () => drafts.set(id, message.value));
        const copied = h("p", { className: "match-copy-status", role: "status" });
        const copy = button(t("Copy intro"), async () => {
          try {
            await navigator.clipboard.writeText(message.value);
            if (active) copied.textContent = t("Copied. Paste it into your conversation when you’re ready.");
          } catch {
            if (!active) return;
            message.focus();
            message.select();
            copied.textContent = t("Copy wasn’t available. The message is selected so you can copy it manually.");
          }
        }, { className: "match-copy-intro" });
        const intro = h("details", { className: "match-intro-disclosure", open: previous?.intro.open ?? false },
          h("summary", {}, t("Not sure what to say? Try an intro")),
          h("p", {}, t("Make it your own. Copying doesn’t send it.")), message, copy, copied,
        );
        const bioCard = drawCard(card, handle);
        bioCard.classList.add("matched-card");
        const heading = bioCard.querySelector<HTMLElement>("[data-card-identity]")!;
        heading.dataset.match = id;
        const badge = h("span", { className: "match-new-badge", hidden: match.seen || wasMatchSeen(match.notice) }, t("New"));
        badge.dataset.cardExportPrivate = "";
        heading.append(badge);
        const handoff = h("footer", { className: "match-handoff" },
          h("div", { className: "match-handoff-heading" }, h("h3", {}, t("You matched!")), h("span", {}, t("Matches only"))),
          contacts, intro,
          h("p", { className: "match-contact-disclaimer" }, t("Contact details are provided by this person; not verified.")),
        );
        handoff.dataset.cardExportPrivate = "";
        bioCard.querySelector<HTMLElement>("[data-card-content]")!.append(handoff);
        const element = h("div", { className: "result", id: "match-" + id }, bioCard);
        const newThisVisit = previous?.newThisVisit ?? !badge.hidden;
        if (previous) previous.element.replaceWith(element);
        else (newThisVisit ? newMatches : matches).append(element);
        if (previous) {
          observer.unobserve(previous.heading);
          visible.delete(id);
          stopSeenTimer(id);
        }
        matchElements.set(id, { snapshot, element, contacts, contactsSnapshot, badge, heading, intro, notice: match.notice, newThisVisit });
        observer.observe(heading);
      }
      if (!result.matches.length) fill(matches, h("p", {}, t("No matches yet. Cards appear here when you both choose Interested or one of you accepts a connection request.")));
    }
    updateGroupHeadings();
    for (const match of visible) scheduleSeen(match);
    if (!needsFragmentRefresh) revealFragment(true);

    // Poll matches without moving or replacing the card someone is reading.
    if (!canChoose || (quiet && wasOpen)) return;
    const ranked = rankCandidates(result.candidates);
    const next = ranked.find(({ handle }) => handle === preferred) ?? ranked[0];
    currentHandle = next?.handle;
    if (!next) {
      const heading = h("h2", { textContent: t("You’re caught up"), tabIndex: -1 });
      fill(candidate, h("div", { className: "match-empty" }, heading,
        h("p", {}, t("You’ve seen everyone currently available. Check again later for more people.")),
        button(t("Check for more people"), () => load(), { className: "site-button secondary" }),
      ));
      if (focus) heading.focus();
      return;
    }

    const { handle, bio, card } = next;
    const heading = h("h2", { className: "match-candidate-title", textContent: t("Meet @") + handle, tabIndex: -1 });
    const interested = button(t("Interested"), () => choose(true), { className: "site-button primary" });
    const pass = button(t("Pass"), () => choose(false), { className: "site-button secondary" });

    async function choose(choice: boolean) {
      if (!canChoose || choosing || (loading && !pendingRefresh)) return;
      choosing = true;
      interested.disabled = true;
      pass.disabled = true;
      undoArea.inert = true;
      say("");
      try {
        await pendingRefresh;
        if (!active || !canChoose) return;
        const saved = await api.match.choose({ handle, bio, interested: choice });
        if (!active) return;
        if (refused(saved)) {
          say(reason(saved));
          if (!["MATCH_CARD_UNAVAILABLE", "MATCHING_CLOSED"].includes(codeOf(saved) ?? "")) return;
        } else {
          lastChoice = { choice: saved.choice, handle, interested: choice };
          lastInterest = choice ? handle : undefined;
          feedbackText = () => choice
            ? t("Interest saved for @{handle}. You can undo until your next choice or until you leave this page.", { handle })
            : t("Passed on @{handle}. You can undo until your next choice or until you leave this page.", { handle });
          feedback.textContent = feedbackText();
          showUndo();
        }
        await load({ focus: true });
      } finally {
        choosing = false;
        interested.disabled = false;
        pass.disabled = false;
        undoArea.inert = false;
        if (needsFragmentRefresh) refreshQuietly();
      }
    }

    const reasons = matchReasons(next);
    fill(candidate,
      heading,
      h("div", { className: "match-reasons" },
        h("h3", {}, t("Why this person")),
        reasons.length
          ? h("ul", {}, ...reasons.map((text) => h("li", {}, text)))
          : h("p", {}, t("Something different: no shared tags with your public bio yet.")),
      ),
      drawCard(card, handle),
      h("div", { className: "match-actions" }, pass, interested),
    );
    if (focus) heading.focus();
  }

  function refreshQuietly() {
    if (!active || choosing || loading) return;
    needsFragmentRefresh = false;
    const task = load({ quiet: true });
    pendingRefresh = task;
    void task.finally(() => { if (pendingRefresh === task) pendingRefresh = undefined; });
  }
  const refresh = () => { if (!document.hidden) refreshQuietly(); };
  const timer = window.setInterval(refresh, 15_000);
  window.addEventListener("focus", refresh);
  window.addEventListener("hashchange", fragmentChanged);
  const visibilityChanged = () => {
    for (const match of seenTimers.keys()) stopSeenTimer(match);
    if (!document.hidden && document.hasFocus()) for (const match of visible) scheduleSeen(match);
  };
  document.addEventListener("visibilitychange", visibilityChanged);
  window.addEventListener("focus", visibilityChanged);
  window.addEventListener("blur", visibilityChanged);
  onLeave(() => {
    active = false;
    window.clearInterval(timer);
    window.removeEventListener("focus", refresh);
    window.removeEventListener("hashchange", fragmentChanged);
    observer.disconnect();
    for (const match of seenTimers.keys()) stopSeenTimer(match);
    document.removeEventListener("visibilitychange", visibilityChanged);
    window.removeEventListener("focus", visibilityChanged);
    window.removeEventListener("blur", visibilityChanged);
  });

  const title = h("h1");
  const intro = h("p", { className: "search-intro" });
  function drawPageText() {
    title.textContent = t("Meet your next fandom friend");
    intro.textContent = t("People with shared tags come first, followed by shared fandoms. Choose Interested to say you’d like to connect. Your choice stays private until it’s mutual.");
    contactNote.textContent = t("Only your matches see your contact details.");
    editContacts.textContent = t("Edit your contact details");
  }
  onLanguageChange(() => {
    drawPageText();
    showUndo();
    updateGroupHeadings();
    feedback.textContent = feedbackText();
    redrawScreen();
  });
  drawPageText();
  void load();
  return h("section", { className: "search-page match-page" },
    title, intro, jumpToMatches, availability, candidate, feedback, undoArea,
    h("section", { className: "match-list" }, newGroup, matchesTitle, contactPrompt, matches),
  );
};
