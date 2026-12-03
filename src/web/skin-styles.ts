/** Shared page typography and controls. Bio card palettes are scoped to the card in card-styles.ts. */
export const skinStyles = `
/* The colors and the typeface, set once. Everything below reads these. */
body {
  --ff-accent: #234ee8;
  --ff-ink: #18203b;
  --ff-muted: #657087;
  --ff-font: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  --ff-accent-ink: #2548b2;
  --ff-accent-deep: #193bc0;
  --ff-page: #f6f7fb;
  --ff-tint: #eef1fc;
  --ff-hover: #eaf0ff;
  --ff-shape: color-mix(in srgb, var(--ff-accent) 30%, #fff);
  --ff-line: #dfe3ef;
  --ff-line-strong: #cfd6e6;
  --ff-line-hover: #abb6d2;
  font-family: var(--ff-font); color: var(--ff-ink);
}
body, body:has(.editor-page), body:has(.sign-in-page), body:has(.search-page) { background: var(--ff-page); }
#bar ::selection, #status::selection, .editor-page ::selection, .tag-picker ::selection, .sign-in-page ::selection, .search-page ::selection { background: color-mix(in srgb, var(--ff-accent) 24%, #fff); color: var(--ff-ink); }

/* The top bar. */
#bar { border-bottom-color: var(--ff-line); font-family: var(--ff-font); color: var(--ff-ink); }
#bar .brand { color: var(--ff-ink); letter-spacing: -.03em; }
#bar .site-nav a { font-weight: 600; }
#bar .site-nav a[aria-current="page"] { box-shadow: inset 0 0 0 1px var(--ff-line); }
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
.editor-page .input:hover, .tag-picker .input:hover, .editor-page .textarea:hover, .tag-picker .textarea:hover { border-color: var(--ff-line-hover); }
.editor-page .input:focus, .tag-picker .input:focus, .editor-page .textarea:focus, .tag-picker .textarea:focus, .editor-page .select:focus, .tag-picker .select:focus { border-color: var(--ff-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ff-accent) 14%, transparent); }

/* Suggested tags. */
.tag-picker .tag-option:hover, .tag-picker .tag-option:focus-visible { background: var(--ff-tint); }
.tag-picker .tag-category { text-transform: none; }

/* Chosen tags share the card's group titles and pill styling. */
.editor-page .tag-group-label { margin-bottom: 0; color: var(--ff-muted); font-size: 13px; font-weight: 600; letter-spacing: 0; line-height: 1.4; text-transform: none; }
.editor-page .tag-chip { min-height: 34px; gap: 6px; padding: 2px 2px 2px 12px; border-radius: 999px; font-size: 14px; font-weight: 550; line-height: 1.3; }
.editor-page .tag-chip-name { min-width: 0; overflow-wrap: anywhere; }
.editor-page :is(.tag-favorite, .tag-remove) { flex: none; width: 28px; height: 28px; border-radius: 50%; font-size: 18px; }
.editor-page .tag-artwork { border-radius: 999px; }
.editor-page .tag-favorite { margin-right: -4px; font-size: 16px; }
/* The focus ring hugs the round button, so it stays inside the pill instead of covering the name. */
.editor-page :is(.tag-favorite, .tag-remove):focus-visible, .search-page .tags li button:focus-visible { outline-offset: 0; }

/* Layout choices. Each thumbnail is a small card on a tinted ground, drawn from flat shapes:
   ::before is the card, the first span its pictures, the second the name, the third the tag lines. */
.editor-page .template-option { border-radius: 12px; }
.editor-page .template-option:hover { border-color: var(--ff-line-hover); }
.editor-page .template-option.selected { border-color: var(--ff-accent); background: #fff; box-shadow: 0 0 0 1px var(--ff-accent); }
.editor-page .template-option.selected .template-name { color: var(--ff-accent-ink); }
.editor-page .template-mini, .editor-page .template-mini.poster, .editor-page .template-mini.columns, .editor-page .template-mini.minimal { height: 70px; border: 0; border-radius: 8px; background: var(--ff-hover); }
.editor-page .template-mini > span, .editor-page .template-mini.poster::before, .editor-page .template-mini.columns::before, .editor-page .template-mini.minimal::before { content: ""; position: absolute; display: block; }
.editor-page .template-mini.poster::before, .editor-page .template-mini.columns::before, .editor-page .template-mini.minimal::before { top: 4px; left: calc(50% - 23px); width: 46px; height: 62px; border-radius: 6px; background: #fff; box-shadow: 0 0 0 1.5px var(--ff-shape); }
.editor-page .template-mini.poster::after, .editor-page .template-mini.columns::after, .editor-page .template-mini.minimal::after { content: none; }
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
.editor-page .switch input:checked + .switch-track { background: var(--ff-accent); }
.editor-page .switch input:focus-visible + .switch-track { outline-color: var(--ff-accent); }
.editor-page .empty-state { border-color: var(--ff-line-strong); }
.editor-page .spinner { border-color: var(--ff-line); border-top-color: var(--ff-accent); }
.mvp-editor-toast { font-family: var(--ff-font); }

/* Sign in and search. */
.sign-in-page, .search-page { font-family: var(--ff-font); color: var(--ff-ink); }
.sign-in-page h1, .search-page > h1 { letter-spacing: -.03em; }
.sign-in-page :focus-visible, .search-page :focus-visible { outline-color: var(--ff-accent); }
:is(.sign-in-page, .match-page) .site-button.primary { background: var(--ff-accent); box-shadow: 0 3px 0 color-mix(in srgb, var(--ff-accent) 18%, transparent); }
:is(.sign-in-page, .match-page) .site-button.primary:hover { background: var(--ff-accent-deep); }
:is(.sign-in-page, .match-page) .site-button.secondary, .search-page .result > a { border-color: var(--ff-line-strong); color: var(--ff-ink); }
:is(.sign-in-page, .match-page) .site-button.secondary:hover, .search-page .result > a:hover { border-color: var(--ff-line-hover); background: var(--ff-tint); }
.sign-in-page .sign-in-panel { border-color: var(--ff-line); box-shadow: 0 5px 15px rgba(34, 30, 43, .04); }
.sign-in-page .pitch, .sign-in-page .help, .sign-in-page .sign-in-sample > p, .search-page :is(.search-intro, .search-result-count) { color: var(--ff-muted); }
.sign-in-page input { border-color: var(--ff-line-strong); color: var(--ff-ink); }
.sign-in-page input:hover { border-color: var(--ff-line-hover); }
.sign-in-page input:focus { border-color: var(--ff-accent); }
.search-page .tags li { min-height: 34px; padding: 2px 2px 2px 12px; border-radius: 999px; font-size: 14px; font-weight: 550; line-height: 1.3; }
.search-page .tags li button { width: 28px; height: 28px; padding: 0; border-radius: 50%; font-size: 18px; line-height: 1; }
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

/* The public page of one handle: the card on its own, with room above and below it. */
#view > section:has(> .fan-card) { padding: 28px 0 64px; }

`;
