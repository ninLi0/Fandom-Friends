/**
 * The skin: the look of the pages around a bio card (the top bar, the status line, the editor, sign-in, search, and match),
 * so they match the card instead of competing with it.
 *
 * It only overrides. editor-styles.ts and site-styles.ts still lay the pages out; this file, added after them in
 * client.ts, changes their typeface, ink, and colors, and redraws a few small pieces (the chosen-tag pills, the layout
 * thumbnails). Removing its import in client.ts returns the pages to their earlier look.
 *
 * The card is the one bold thing on a page, so everything here stays quiet: white panels on a page tinted faintly
 * with one accent. The accent follows the card in the editor's preview (client.ts passes on a color the person
 * picked themself), and is the app's original blue anywhere else, with the original red-orange beside it in the logo. An Ocean card keeps that blue.
 * Every accent has at least 4.5:1 contrast against white. Nothing here styles the card itself.
 */
export const skinStyles = `
/* The colors and the typeface, set once. Everything below reads these. */
body {
  --ff-accent: #234EE8;
  --ff-ink: #18203B;
  --ff-muted: #657087;
  --ff-font: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  /* Accent-colored text, a little deeper so it also reads on a tinted surface. */
  --ff-accent-ink: color-mix(in srgb, var(--ff-accent) 88%, #000);
  --ff-accent-deep: color-mix(in srgb, var(--ff-accent) 85%, #000);
  --ff-page: color-mix(in srgb, var(--ff-accent) 4%, #fff);
  --ff-tint: color-mix(in srgb, var(--ff-accent) 9%, #fff);
  --ff-hover: color-mix(in srgb, var(--ff-accent) 12%, #fff);
  --ff-shape: color-mix(in srgb, var(--ff-accent) 30%, #fff);
  --ff-line: color-mix(in srgb, var(--ff-accent) 14%, #e6e8f0);
  --ff-line-strong: color-mix(in srgb, var(--ff-accent) 22%, #d0d4e0);
  --ff-line-hover: color-mix(in srgb, var(--ff-accent) 50%, #fff);
  font-family: var(--ff-font); color: var(--ff-ink);
}
/* The accent follows the edition of the card being edited. */
body:has(#card-preview .fan-card[data-palette="Sunset"]) { --ff-accent: #B8452C; }
body:has(#card-preview .fan-card[data-palette="Forest"]) { --ff-accent: #2F7A55; }
body:has(#card-preview .fan-card[data-palette="Sakura"]) { --ff-accent: #B8336F; }
body:has(#card-preview .fan-card[data-palette="Parchment"]) { --ff-accent: #8A5A14; }
body:has(#card-preview .fan-card[data-palette="Midnight"]) { --ff-accent: #45448A; }
body, body:has(.editor-page), body:has(.sign-in-page), body:has(.search-page) { background: var(--ff-page); }
#bar ::selection, #status::selection, .editor-page ::selection, .tag-picker ::selection, .sign-in-page ::selection, .search-page ::selection { background: color-mix(in srgb, var(--ff-accent) 24%, #fff); color: var(--ff-ink); }

/* The top bar. */
#bar { border-bottom-color: var(--ff-line); font-family: var(--ff-font); color: var(--ff-ink); }
#bar .brand { color: var(--ff-ink); letter-spacing: -.03em; }
#bar .brand::before { background: var(--ff-accent); box-shadow: 5px 5px 0 #ED513D; }
#bar .site-nav a { color: var(--ff-muted); font-weight: 600; }
#bar .site-nav a:hover { background: var(--ff-hover); color: var(--ff-accent-ink); }
#bar .site-nav a[aria-current="page"] { background: #fff; box-shadow: inset 0 0 0 1px var(--ff-line); color: var(--ff-accent-ink); font-weight: 700; }
#bar .account { color: var(--ff-muted); }
#bar .account button { border-color: var(--ff-line-strong); color: var(--ff-ink); font-weight: 600; }
#bar .account button:hover { border-color: var(--ff-line-hover); background: #fff; color: var(--ff-ink); }
#bar a:focus-visible, #bar button:focus-visible { outline-color: var(--ff-accent); }

/* The status line, on every page: no room at all while it is empty, a quiet note when it has something to say. */
body > #status { top: 8px; min-height: 0; margin-block: 0; padding: 0; border: 0; background: transparent; font-family: var(--ff-font); font-size: 14px; font-weight: 600; line-height: 1.5; color: var(--ff-ink); }
body:has(.editor-page) > #status { width: min(1220px, calc(100% - 84px)); max-width: none; padding: 0; }
body > #status[role="status"]:not(:empty) { margin-top: 12px; padding: 10px 14px; border: 1px solid var(--ff-line-strong); border-radius: 10px; background: #fff; color: var(--ff-ink); }
@media (max-width: 1080px) { body:has(.editor-page) > #status { width: calc(100% - 56px); } }
@media (max-width: 800px) { body:has(.editor-page) > #status { width: calc(100% - 44px); } }
@media (max-width: 540px) { body:has(.editor-page) > #status { width: calc(100% - 36px); } }

/* The editor reads its colors from these names; point them at the skin's. */
.editor-page, .tag-picker, .card.bio-card {
  font-family: var(--ff-font); color: var(--ff-ink);
  --blue: var(--ff-accent); --blue-dark: var(--ff-accent-deep); --ink: var(--ff-ink); --muted: var(--ff-muted); --line: var(--ff-line); --soft: var(--ff-tint);
}
.editor-page a, .tag-picker a { color: var(--ff-accent-ink); }
.editor-page :focus-visible, .tag-picker :focus-visible, .editor-page button[aria-pressed="true"]:focus-visible { outline-color: var(--ff-accent); }
.editor-page .panel h2, .editor-page.empty-state h1 { font-weight: 700; letter-spacing: -.02em; }
.editor-page .preview-label { font-size: 13px; font-weight: 600; letter-spacing: 0; text-transform: none; }
.editor-page .section-label { letter-spacing: 0; text-transform: none; color: var(--ff-muted); }

/* Buttons and fields. */
.editor-page .button.primary, .tag-picker .button.primary { box-shadow: 0 3px 0 color-mix(in srgb, var(--ff-accent) 18%, transparent); }
.editor-page .button.secondary, .tag-picker .button.secondary { border-color: var(--ff-line-strong); }
.editor-page .button.secondary:hover, .tag-picker .button.secondary:hover { border-color: var(--ff-line-hover); background: var(--ff-tint); }
.editor-page .button.ghost, .tag-picker .button.ghost { color: var(--ff-muted); }
.editor-page .button.ghost:hover, .tag-picker .button.ghost:hover { background: var(--ff-hover); color: var(--ff-accent-ink); }
.editor-page .input, .tag-picker .input, .editor-page .textarea, .tag-picker .textarea, .editor-page .select, .tag-picker .select { border-color: var(--ff-line-strong); }
.editor-page .input::placeholder, .tag-picker .input::placeholder, .editor-page .textarea::placeholder, .tag-picker .textarea::placeholder { color: #77717F; }
.editor-page .input:hover, .tag-picker .input:hover, .editor-page .textarea:hover, .tag-picker .textarea:hover { border-color: var(--ff-line-hover); }
.editor-page .input:focus, .tag-picker .input:focus, .editor-page .textarea:focus, .tag-picker .textarea:focus, .editor-page .select:focus, .tag-picker .select:focus { border-color: var(--ff-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ff-accent) 14%, transparent); }

/* The saved-bio tabs. */
.editor-page .bio-tab { background: color-mix(in srgb, var(--ff-accent) 9%, #f2efec); color: #57515F; }
.editor-page .bio-tab:hover { background: var(--ff-hover); color: var(--ff-accent-ink); }
.editor-page .bio-tab.active { box-shadow: inset 0 2px 0 var(--ff-accent); background: #fff; color: var(--ff-accent-ink); }
.editor-page .bio-tab.published .bio-status { color: #1E6A52; }
.editor-page .new-bio-tab { color: var(--ff-accent-ink); }
.editor-page .new-bio-tab:hover { background: var(--ff-hover); border-color: var(--ff-line); }

/* Suggested tags. */
.tag-picker .tag-option:hover, .tag-picker .tag-option:focus-visible { background: var(--ff-tint); }
.tag-picker .tag-category { text-transform: none; }

/* Chosen tags share the card's group titles and pill styling. */
.editor-page .tag-group-label { margin-bottom: 0; color: var(--ff-muted); font-size: 13px; font-weight: 600; letter-spacing: 0; line-height: 1.4; text-transform: none; }
.editor-page .tag-chip, .editor-page .tag-chip.character, .editor-page .tag-chip.pairing, .editor-page .tag-chip.interest { max-width: 100%; min-height: 34px; gap: 6px; padding: 2px 2px 2px 12px; border: 1px solid var(--ff-line-strong); border-radius: 999px; background: #fff; color: var(--ff-ink); font-size: 14px; font-weight: 550; line-height: 1.3; }
.editor-page .tag-chip-name { min-width: 0; overflow-wrap: anywhere; }
.editor-page :is(.tag-favorite, .tag-remove) { flex: none; width: 28px; height: 28px; border-radius: 50%; color: var(--ff-muted); opacity: 1; font-size: 18px; }
.editor-page :is(.tag-favorite, .tag-remove):hover { background: var(--ff-hover); color: var(--ff-ink); }
.editor-page .tag-artwork { border-radius: 999px; background: var(--ff-tint); color: var(--ff-accent-ink); }
.editor-page .tag-artwork:hover { background: var(--ff-hover); }
/* A starred tag shows its pictures on the card: its star is filled and takes the accent. */
.editor-page .tag-favorite { margin-right: -4px; font-size: 16px; }
.editor-page .tag-favorite[aria-pressed="true"] { background: none; color: var(--ff-accent); }
.editor-page .tag-favorite[aria-pressed="true"]:hover { background: var(--ff-hover); }
/* The focus ring hugs the round button, so it stays inside the pill instead of covering the name. */
.editor-page :is(.tag-favorite, .tag-remove):focus-visible, .search-page .tags li button:focus-visible { outline-offset: 0; }

/* Layout choices. Each thumbnail is a small card on a tinted ground, drawn from flat shapes:
   ::before is the card, the first span its pictures, the second the name, the third the tag lines. */
.editor-page .template-option { border-radius: 12px; }
.editor-page .template-option:hover { border-color: var(--ff-line-hover); }
.editor-page .template-option.selected { border-color: var(--ff-accent); background: #fff; box-shadow: 0 0 0 1px var(--ff-accent); }
.editor-page .template-option.selected .template-name { color: var(--ff-accent-ink); }
.editor-page .template-mini, .editor-page .template-mini:is(.poster, .columns, .minimal, .badge, .snapshot, .ticket) { height: 70px; border: 0; border-radius: 8px; background: var(--ff-hover); }
.editor-page .template-mini > span, .editor-page .template-mini:is(.poster, .columns, .minimal, .badge, .snapshot, .ticket)::before { content: ""; position: absolute; display: block; }
.editor-page .template-mini:is(.poster, .columns, .minimal, .badge, .snapshot, .ticket)::before { top: 4px; left: calc(50% - 23px); width: 46px; height: 62px; border-radius: 6px; background: #fff; box-shadow: 0 0 0 1.5px var(--ff-shape); }
.editor-page .template-mini:is(.poster, .columns, .minimal, .snapshot)::after { content: none; }
.editor-page .template-mini > span:nth-child(1) { background: var(--ff-accent); }
.editor-page .template-mini > span:nth-child(2) { height: 4px; border-radius: 2px; background: var(--ff-accent); }
.editor-page .template-mini > span:nth-child(3) { height: 3px; border-radius: 2px; background: var(--ff-shape); }
/* Convention poster: an arched window on top, then the name and the tag lines. */
.editor-page .template-mini.poster > span:nth-child(1) { top: 9px; left: calc(50% - 15px); width: 30px; height: 24px; border-radius: 15px 15px 3px 3px; }
.editor-page .template-mini.poster > span:nth-child(2) { top: 37px; left: calc(50% - 10px); width: 20px; }
.editor-page .template-mini.poster > span:nth-child(3) { top: 45px; left: calc(50% - 17px); width: 34px; box-shadow: 0 6px 0 var(--ff-shape), 0 12px 0 var(--ff-shape); }
/* Side by side: the name leads, then an upright arch on the left with the tag lines on the right. */
.editor-page .template-mini.columns > span:nth-child(1) { top: 20px; left: calc(50% - 18px); width: 16px; height: 26px; border-radius: 8px 8px 2px 2px; }
.editor-page .template-mini.columns > span:nth-child(2) { top: 10px; left: calc(50% - 10px); width: 20px; }
.editor-page .template-mini.columns > span:nth-child(3) { top: 21px; left: calc(50% + 3px); width: 15px; box-shadow: 0 7px 0 var(--ff-shape), 0 14px 0 var(--ff-shape), 0 21px 0 var(--ff-shape), 0 28px 0 var(--ff-shape), 0 35px 0 var(--ff-shape); }
/* Quiet notes: a row of small upright portraits like stamps, the name set left, then the tag lines. */
.editor-page .template-mini.minimal > span:nth-child(1) { top: 10px; left: calc(50% - 18px); width: 6px; height: 9px; border-radius: 1.5px; box-shadow: 10px 0 0 var(--ff-accent), 20px 0 0 var(--ff-accent), 30px 0 0 var(--ff-accent); }
.editor-page .template-mini.minimal > span:nth-child(2) { top: 25px; left: calc(50% - 18px); width: 20px; }
.editor-page .template-mini.minimal > span:nth-child(3) { top: 35px; left: calc(50% - 18px); width: 36px; box-shadow: 0 7px 0 var(--ff-shape), 0 14px 0 var(--ff-shape), 0 21px 0 var(--ff-shape); }
/* Con badge: a slot, a round picture, the name centered. */
.editor-page .template-mini.badge::after { content: ""; position: absolute; top: 8px; left: calc(50% - 6px); right: auto; bottom: auto; width: 12px; height: 3px; border-radius: 2px; background: var(--ff-shape); }
.editor-page .template-mini.badge > span:nth-child(1) { top: 15px; left: calc(50% - 10px); width: 20px; height: 20px; border-radius: 50%; }
.editor-page .template-mini.badge > span:nth-child(2) { top: 40px; left: calc(50% - 10px); width: 20px; }
.editor-page .template-mini.badge > span:nth-child(3) { top: 48px; left: calc(50% - 17px); width: 34px; box-shadow: 0 6px 0 var(--ff-shape); }
/* Snapshot: a tilted photo with a wide lower margin. */
.editor-page .template-mini.snapshot > span:nth-child(1) { top: 9px; left: calc(50% - 12px); width: 24px; height: 27px; border: 2px solid #fff; border-bottom-width: 7px; border-radius: 1px; box-shadow: 0 0 0 1px var(--ff-shape); transform: rotate(-5deg); }
.editor-page .template-mini.snapshot > span:nth-child(2) { top: 42px; left: calc(50% - 10px); width: 20px; }
.editor-page .template-mini.snapshot > span:nth-child(3) { top: 50px; left: calc(50% - 17px); width: 34px; box-shadow: 0 6px 0 var(--ff-shape); }
/* Ticket stub: a printed band, a picture beside the name, a tear line. */
.editor-page .template-mini.ticket::after { content: ""; position: absolute; top: 41px; left: calc(50% - 23px); right: auto; bottom: auto; width: 46px; height: 0; border-radius: 0; background: none; border-top: 1.5px dashed var(--ff-shape); }
.editor-page .template-mini.ticket > span:nth-child(1) { top: 14px; left: calc(50% - 18px); width: 14px; height: 21px; border-radius: 2px; box-shadow: -5px -10px 0 0 transparent; }
.editor-page .template-mini.ticket > span:nth-child(2) { top: 17px; left: calc(50% + 1px); width: 17px; }
.editor-page .template-mini.ticket > span:nth-child(3) { top: 26px; left: calc(50% + 1px); width: 13px; box-shadow: -19px 22px 0 var(--ff-shape), -6px 22px 0 var(--ff-shape), 4px 22px 0 var(--ff-shape), -19px 28px 0 var(--ff-shape), -6px 28px 0 var(--ff-shape); }

/* Font choices and the color button, as pills. Each font is shown in the card's own lettering for it. */
.editor-page .choice-button { padding: 8px 14px; border-color: var(--ff-line-strong); border-radius: 999px; color: var(--ff-ink); }
.editor-page .choice-button:hover { border-color: var(--ff-line-hover); }
.editor-page .choice-button.selected { background: var(--ff-tint); color: var(--ff-accent-ink); border-color: var(--ff-accent); box-shadow: 0 0 0 1px var(--ff-accent); }
.editor-page [id="font-Serif"] { font-family: 'Fraunces', Georgia, 'Times New Roman', serif; }
.editor-page [id="font-Rounded"] { font-family: 'M PLUS Rounded 1c', ui-rounded, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif; }
.editor-page [id="font-Mono"] { font-family: 'DM Mono', ui-monospace, Menlo, Consolas, monospace; font-weight: 500; }
/* Sharing. */
.editor-page .public-link { background: var(--ff-page); border-color: var(--ff-line); color: var(--ff-muted); }
.editor-page .notice { border-color: var(--ff-line); background: var(--ff-tint); color: var(--ff-ink); }
.editor-page .switch-track { background: #928C9C; }
.editor-page .switch input:checked + .switch-track { background: var(--ff-accent); }
.editor-page .switch input:focus-visible + .switch-track { outline-color: var(--ff-accent); }
.editor-page .empty-state { border-color: var(--ff-line-strong); }
.editor-page .spinner { border-color: var(--ff-line); border-top-color: var(--ff-accent); }
.mvp-editor-toast { font-family: var(--ff-font); }
.mvp-editor-toast .toast { border-color: #3A3445; background: var(--ff-ink); box-shadow: 0 10px 40px rgba(34, 30, 43, .18); }

/* Sign in and search. */
.sign-in-page, .search-page { font-family: var(--ff-font); color: var(--ff-ink); }
.sign-in-page h1, .search-page > h1 { letter-spacing: -.03em; }
.sign-in-page :focus-visible, .search-page :focus-visible { outline-color: var(--ff-accent); }
:is(.sign-in-page, .match-page, .account-page) .site-button.primary { background: var(--ff-accent); box-shadow: 0 3px 0 color-mix(in srgb, var(--ff-accent) 18%, transparent); }
:is(.sign-in-page, .match-page, .account-page) .site-button.primary:hover { background: var(--ff-accent-deep); }
:is(.sign-in-page, .match-page, .account-page) .site-button.secondary, .search-page .result > a { border-color: var(--ff-line-strong); color: var(--ff-ink); }
:is(.sign-in-page, .match-page, .account-page) .site-button.secondary:hover, .search-page .result > a:hover { border-color: var(--ff-line-hover); background: var(--ff-tint); }
.sign-in-page .sign-in-panel { border-color: var(--ff-line); box-shadow: 0 5px 15px rgba(34, 30, 43, .04); }
.sign-in-page .pitch, .sign-in-page .help, .sign-in-page .sign-in-sample > p, .search-page :is(.search-intro, .search-result-count) { color: var(--ff-muted); }
.sign-in-page input { border-color: var(--ff-line-strong); color: var(--ff-ink); }
.sign-in-page input:hover { border-color: var(--ff-line-hover); }
.sign-in-page input:focus { border-color: var(--ff-accent); }
.search-page .tags li { min-height: 34px; padding: 2px 2px 2px 12px; border-color: var(--ff-line-strong); border-radius: 999px; background: #fff; color: var(--ff-ink); font-size: 14px; font-weight: 550; line-height: 1.3; }
.search-page .tags li button { width: 28px; height: 28px; padding: 0; border-radius: 50%; color: var(--ff-muted); font-size: 18px; line-height: 1; }
.search-page .tags li button:hover { background: var(--ff-hover); color: var(--ff-ink); }
.search-page .results > p { border-color: var(--ff-line-strong); color: var(--ff-muted); }
/* A result's card is covered by one link to that person's bio. The link follows the card's rounded corners, and
   the picture credits stay clickable above it. */
.search-page .result .fan-card .bio-page-link { border-radius: 28px; }
.search-page .result .fan-card .fc-credit a { z-index: 3; }

/* Match: the card and its two answers share one column, in line with the heading. */
.match-page .match-candidate { max-width: 440px; }
.match-page .match-actions .site-button { flex: 1 1 0; }
.match-page .match-list h2 { font-weight: 700; letter-spacing: -.02em; }
/* With no card left to answer, the note sits where the card was, like the note for an empty list. */
.match-page .match-candidate > p { margin: 0; padding: 30px 20px; border: 1px dashed var(--ff-line-strong); border-radius: 18px; background: #fff; text-align: center; font-size: 15px; line-height: 1.6; color: var(--ff-muted); }
/* Under a match's card, the way to that person's bio is a button as wide as the card. */
.match-page .result { max-width: 440px; }
.match-page .result > a { display: flex; align-items: center; justify-content: center; min-height: 44px; padding: 8px 16px; border: 1px solid var(--ff-line-strong); border-radius: 999px; background: #fff; color: var(--ff-ink); font-size: 14px; font-weight: 600; text-decoration: none; }


/* The beta controls use the same skin as the teammate's editor and cards. */
.match-page .match-reasons { border-left-color: var(--ff-line-strong); }
.match-page .match-reasons :is(p, li), .match-page .match-feedback,
.match-page :is(.match-notice, .match-availability, .match-empty) p,
.notifications-page > p, .account-page > p { color: var(--ff-muted); }
.match-page :is(.match-notice, .match-empty), .match-global-notice { border-color: var(--ff-line-strong); background: var(--ff-tint); color: var(--ff-ink); }
.match-page .match-availability, .match-page .match-list { border-color: var(--ff-line); }
.match-global-notice button { border-color: var(--ff-line-strong); color: var(--ff-accent-ink); }
.notification-row { border-color: var(--ff-line); }
.notification-row.is-new { border-color: var(--ff-line-strong); background: var(--ff-tint); }
.notification-symbol { background: var(--ff-tint); color: var(--ff-accent-ink); }
.notification-content p, .notification-badge { color: var(--ff-muted); }
.notification-link, .is-new .notification-badge { color: var(--ff-accent-ink); }
.account-page form:not([hidden]), .account-page input:not([type="checkbox"]) { border-color: var(--ff-line-strong); }
.account-page input[type="checkbox"] { accent-color: var(--ff-accent); }
.account-page input[readonly] { background: var(--ff-page); color: var(--ff-muted); }

/* The public page of one handle: the card on its own, with room above and below it. */
#view > section:has(> .fan-card) { padding: 28px 0 64px; }

/* On a phone, less to scroll. The top bar takes two rows, the page headings and the editor's rows sit closer, and
   on the match page the two answers stay in reach. A screen wider than a phone is not touched. */
@media (max-width: 540px) {
  /* The name and the account buttons share the first row, and the pages take the second. */
  #bar { gap: 2px 10px; padding-block: 6px; }
  #bar .site-nav { order: 3; flex-basis: 100%; }

  .search-page { padding: 16px 16px 40px; }
  .search-page > h1 { margin-bottom: 6px; font-size: 26px; }
  .search-page .search-intro { margin-bottom: 12px; font-size: 14px; line-height: 1.45; }
  .search-page .tag-picker-heading { margin-bottom: 6px; }
  .search-page .search-result-count { margin: 10px 0 8px; }
  .search-page .results { gap: 18px; }
  .match-page .match-list { margin-top: 24px; }
  .match-page .match-list .results { margin-top: 14px; }
  /* Interested and Pass stay at the bottom of the screen while their card is on it, so a tall card needs no scrolling to answer. */
  .match-page .match-actions { position: sticky; bottom: 0; z-index: 5; margin: 8px -16px 0; padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--ff-line);
    background: color-mix(in srgb, var(--ff-page) 94%, transparent); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
  #view > section:has(> .fan-card) { padding: 14px 0 32px; }

  .page.editor-page { padding: 12px 14px 32px; }
  .editor-page .editor-layout { gap: 18px; }
  .editor-page .panel { padding: 16px 14px; }
  .editor-page .editor-fields > .editor-intro { padding-top: 14px; }
  .editor-page .panel + .panel, .editor-page .publish-panel { margin-top: 12px; }
  .editor-page .field { gap: 6px; margin-bottom: 14px; }
  .editor-page .textarea { min-height: 76px; }
  .editor-page .editor-main .section-heading { margin: 16px 0 10px; }
  .editor-page .section-heading h2 { margin-bottom: 4px; }
  .editor-page .tag-group + .tag-group { margin-top: 10px; }
  .editor-page .tag-group > .selected-tags { gap: 6px; margin-top: 4px; }
  .editor-page .tag-picker { margin-top: 14px; }
  .editor-page #editor-suggestions { max-height: 148px; }
  .editor-page .panel-heading { margin-bottom: 10px; }
  .editor-page .template-options { margin: 8px 0 14px; }
  .editor-page .template-option { gap: 5px; padding: 6px; }
  .editor-page .template-mini, .editor-page .template-mini:is(.poster, .columns, .minimal, .badge, .snapshot, .ticket) { zoom: .78; }
  .editor-page .template-name { font-size: 13px; line-height: 1.3; }
  .editor-page .choice-row + .field-label { margin-top: 14px; }
  .editor-page .card-color-picker { margin: 12px 0 8px; }
  .editor-page .save-bar { margin-top: 12px; }
  .editor-page .preview-label { margin-bottom: 8px; }
  .editor-page .preview-footer { margin: 10px 0 0; }
  .editor-page .toggle-row { margin-top: 14px; padding-top: 14px; }
}

@media (prefers-reduced-motion: no-preference) {
  body { transition: background-color .25s ease; }
}
`;
