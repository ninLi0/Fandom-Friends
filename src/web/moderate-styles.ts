/**
 * The look of the moderators' page (pages/moderate.ts). It uses the skin's colors and type (skin-styles.ts), and the
 * search page's canvas and width, since the page's root also has the search-page class. Everything is scoped to
 * .moderate-page, so no other page changes. The page adds this stylesheet itself the first time it is shown.
 */
export const moderateStyles = `
.moderate-page { --ff-danger: #A3312A; --ff-danger-deep: #84251F; }
/* The rules below set display on lists and rows; a hidden one stays hidden. */
.moderate-page [hidden] { display: none !important; }
.moderate-page .moderate-sections { display: grid; gap: 24px; max-width: 880px; }
.moderate-page .moderate-section { min-width: 0; padding: 22px 24px; border: 1px solid var(--ff-line); border-radius: 16px; background: #fff; box-shadow: 0 5px 15px rgba(34, 30, 43, .04); }
/* The base page draws a rule under every header; a section's title row has none. */
.moderate-page .moderate-section > header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; padding: 0; border: 0; }
.moderate-page .moderate-section h2 { margin: 0; font-size: 21px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
.moderate-page .moderate-intro { margin: 6px 0 14px; max-width: 64ch; font-size: 14px; line-height: 1.55; color: var(--ff-muted); }
.moderate-page .moderate-note { margin: 0 0 12px; font-size: 14px; font-weight: 600; line-height: 1.5; color: var(--ff-ink); }
.moderate-page .moderate-note:empty { display: none; }
.moderate-page .moderate-note:focus { outline: none; }
.moderate-page .moderate-review { margin: 0 0 14px; padding: 10px 12px; border-radius: 10px; background: var(--ff-tint); font-size: 14px; line-height: 1.5; color: var(--ff-ink); }
.moderate-page .moderate-review.failed { background: color-mix(in srgb, var(--ff-danger) 8%, #fff); }
.moderate-page > .moderate-note { max-width: 880px; padding: 30px 20px; border: 1px dashed var(--ff-line-strong); border-radius: 18px; background: #fff; text-align: center; font-weight: 500; color: var(--ff-muted); }

/* Buttons and fields. */
.moderate-page .moderate-button { display: inline-flex; align-items: center; justify-content: center; min-height: 40px; padding: 8px 14px; border: 1px solid var(--ff-line-strong); border-radius: 10px; background: #fff; color: var(--ff-ink); font: inherit; font-size: 14px; font-weight: 600; line-height: 1.3; cursor: pointer; }
.moderate-page .moderate-button:hover { border-color: var(--ff-line-hover); background: var(--ff-tint); }
.moderate-page .moderate-button.primary { border-color: transparent; background: var(--ff-accent); color: #fff; }
.moderate-page .moderate-button.primary:hover { background: var(--ff-accent-deep); }
.moderate-page .moderate-button.danger { border-color: color-mix(in srgb, var(--ff-danger) 45%, #fff); color: var(--ff-danger); }
.moderate-page .moderate-button.danger:hover { background: color-mix(in srgb, var(--ff-danger) 7%, #fff); }
.moderate-page .moderate-button.danger.confirm { border-color: transparent; background: var(--ff-danger); color: #fff; }
.moderate-page .moderate-button.danger.confirm:hover { background: var(--ff-danger-deep); }
.moderate-page .moderate-button:disabled { opacity: .55; cursor: default; }
.moderate-page .moderate-input { width: 100%; min-width: 0; min-height: 40px; padding: 8px 12px; border: 1px solid var(--ff-line-strong); border-radius: 10px; background: #fff; color: var(--ff-ink); font: inherit; font-size: 16px; line-height: 1.3; }
.moderate-page .moderate-input:hover { border-color: var(--ff-line-hover); }
.moderate-page .moderate-input:focus { border-color: var(--ff-accent); outline: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--ff-accent) 14%, transparent); }
.moderate-page label { display: block; margin-bottom: 4px; font-size: 13px; font-weight: 600; line-height: 1.4; color: var(--ff-muted); }
.moderate-page :focus-visible { outline: 3px solid var(--ff-accent); outline-offset: 2px; }

/* Lists of suggestions, tags, and requests. */
.moderate-page .moderate-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.moderate-page .moderate-item { min-width: 0; padding: 12px 14px; border: 1px solid var(--ff-line); border-radius: 12px; background: #fff; }
.moderate-page .moderate-empty { padding: 18px 14px; border: 1px dashed var(--ff-line-strong); border-radius: 12px; text-align: center; font-size: 14px; line-height: 1.5; color: var(--ff-muted); }
.moderate-page .moderate-what { margin: 0; font-size: 15px; line-height: 1.45; overflow-wrap: anywhere; }
.moderate-page .moderate-what strong { font-weight: 650; }
.moderate-page .moderate-why { margin: 4px 0 0; font-size: 14px; line-height: 1.5; color: var(--ff-muted); overflow-wrap: anywhere; }
.moderate-page .moderate-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.moderate-page .moderate-confirm { margin: 10px 0 0; padding: 10px 12px; border-left: 3px solid var(--ff-danger); border-radius: 4px; background: color-mix(in srgb, var(--ff-danger) 6%, #fff); font-size: 14px; line-height: 1.5; overflow-wrap: anywhere; }
.moderate-page .moderate-confirm + .moderate-actions { margin-top: 8px; }
.moderate-page .moderate-row-note { margin: 10px 0 0; font-size: 14px; font-weight: 600; line-height: 1.5; color: var(--ff-accent-ink); overflow-wrap: anywhere; }
.moderate-page .moderate-row-note:empty { display: none; }

/* Tags: one line each, opened for its details and tools. */
.moderate-page .tag-search { display: flex; flex-wrap: wrap; align-items: end; gap: 8px 12px; margin-bottom: 10px; }
.moderate-page .tag-search > div { flex: 1 1 260px; min-width: 0; }
.moderate-page .tag-count { margin: 0 0 10px; font-size: 14px; line-height: 1.5; color: var(--ff-muted); }
.moderate-page .tag-row { padding: 0; }
.moderate-page .tag-row summary { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding: 10px 14px; border-radius: 12px; cursor: pointer; list-style: none; }
.moderate-page .tag-row summary::-webkit-details-marker { display: none; }
.moderate-page .tag-row summary::before { content: ""; flex: none; width: 7px; height: 7px; margin-right: 2px; border-right: 2px solid var(--ff-muted); border-bottom: 2px solid var(--ff-muted); transform: rotate(-45deg); transition: transform .15s ease; }
.moderate-page .tag-row details[open] summary::before { transform: rotate(45deg); }
.moderate-page .tag-row summary:hover { background: var(--ff-tint); }
.moderate-page .tag-name { min-width: 0; font-size: 15px; font-weight: 650; line-height: 1.35; overflow-wrap: anywhere; }
.moderate-page .tag-kind { padding: 2px 8px; border-radius: 999px; background: var(--ff-tint); font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--ff-accent-ink); }
.moderate-page .tag-meta { margin-left: auto; font-size: 13px; line-height: 1.4; color: var(--ff-muted); white-space: nowrap; }
.moderate-page .tag-body { display: grid; gap: 14px; padding: 4px 14px 14px; }
.moderate-page .tag-facts { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 6px 12px; margin: 0; font-size: 14px; line-height: 1.5; }
.moderate-page .tag-facts dt { color: var(--ff-muted); }
.moderate-page .tag-facts dd { min-width: 0; margin: 0; overflow-wrap: anywhere; }
.moderate-page .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
.moderate-page .chips li { display: inline-flex; align-items: center; gap: 2px; max-width: 100%; min-height: 30px; padding: 1px 2px 1px 10px; border: 1px solid var(--ff-line-strong); border-radius: 999px; font-size: 13px; line-height: 1.3; }
.moderate-page .chips li span { min-width: 0; overflow-wrap: anywhere; }
.moderate-page .chips li button { flex: none; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--ff-muted); font: inherit; font-size: 17px; line-height: 1; cursor: pointer; }
.moderate-page .chips li button:hover { background: var(--ff-hover); color: var(--ff-ink); }
.moderate-page .tag-tools { display: grid; gap: 12px; padding-top: 12px; border-top: 1px solid var(--ff-line); }
.moderate-page .tag-tool { display: flex; flex-wrap: wrap; align-items: end; gap: 8px; margin: 0; }
.moderate-page .tag-tool > div { flex: 1 1 220px; min-width: 0; }
.moderate-page .tag-tool .moderate-actions { margin-top: 0; }
.moderate-page .moderate-chooser { position: relative; }
.moderate-page .moderate-options { display: grid; gap: 2px; margin: 6px 0 0; padding: 4px; border: 1px solid var(--ff-line-strong); border-radius: 10px; background: #fff; list-style: none; }
.moderate-page .moderate-options button { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; width: 100%; min-height: 38px; padding: 7px 10px; border: 0; border-radius: 7px; background: none; color: var(--ff-ink); font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
.moderate-page .moderate-options button:hover { background: var(--ff-tint); }
.moderate-page .moderate-options button span + span { font-size: 12px; color: var(--ff-muted); }
.moderate-page .moderate-options .moderate-empty { padding: 8px 10px; border: 0; text-align: left; }
.moderate-page .moderate-chosen { margin: 6px 0 0; font-size: 13px; line-height: 1.5; color: var(--ff-muted); }
.moderate-page .moderate-pager { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }

/* Fandom requests. */
.moderate-page .request-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
.moderate-page .request-row .moderate-what { flex: 1 1 200px; }
.moderate-page .request-row .moderate-why { margin: 0; }

@media (max-width: 600px) {
  .moderate-page .moderate-section { padding: 16px 14px; border-radius: 14px; }
  .moderate-page .moderate-section h2 { font-size: 19px; }
  .moderate-page .tag-row summary { padding: 10px 12px; }
  .moderate-page .tag-meta { margin-left: 0; flex-basis: 100%; padding-left: 19px; }
  .moderate-page .tag-body { padding: 2px 12px 12px; }
  .moderate-page .tag-facts { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .moderate-page .tag-facts dd + dt { margin-top: 8px; }
  .moderate-page .moderate-actions > .moderate-button, .moderate-page .tag-tool > .moderate-button { flex: 1 1 auto; }
}
@media (prefers-reduced-motion: reduce) {
  .moderate-page .tag-row summary::before { transition: none; }
}
`;
