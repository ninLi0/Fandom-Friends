/**
 * The look of everything around the editor: the top bar, the status line, the sign-in page, and the search page.
 * It uses the editor's own colors, type, and control shapes (see editor-styles.ts) so the pages read as one site.
 */
export const siteStyles = `
/* The top bar, on every page. */
#bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding-block: 14px; border-bottom: 1px solid #dfe3ef; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18203b; -webkit-font-smoothing: antialiased; }
#bar .brand { display: inline-flex; align-items: center; gap: 9px; margin-right: 6px; font-size: 18px; font-weight: 800; letter-spacing: -.035em; line-height: 1.2; color: #18203b; white-space: nowrap; }
#bar .brand::before { content: ""; width: 14px; height: 14px; border-radius: 5px; background: #234ee8; box-shadow: 5px 5px 0 #ed513d; margin-right: 5px; }
#bar .site-nav { display: flex; flex-wrap: wrap; gap: 4px; }
#bar .site-nav a { padding: 8px 12px; border-radius: 10px; font-size: 14px; font-weight: 650; line-height: 1.4; color: #506079; text-decoration: none; }
#bar .site-nav a:hover { background: #eaf0ff; color: #234ee8; }
#bar .site-nav a[aria-current="page"] { background: #eef1fc; color: #234ee8; font-weight: 700; }
#bar .account { margin-left: auto; display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px 10px; font-size: 13px; line-height: 1.4; color: #657087; }
#bar .account button { min-height: 36px; padding: 7px 13px; border: 1px solid #dfe3ef; border-radius: 10px; background: transparent; color: #506079; font: inherit; font-weight: 650; cursor: pointer; }
#bar .account button:hover { border-color: #abb6d2; background: #fff; color: #18203b; }
#bar a:focus-visible, #bar button:focus-visible { outline: 3px solid #809aff; outline-offset: 2px; }

/* The status line: nothing when it has nothing to say, a quiet note when it does. */
body:not(:has(.editor-page)) > #status { min-height: 0; padding: 0; background: transparent; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-size: 14px; font-weight: 650; line-height: 1.5; }
body:not(:has(.editor-page)) > #status:not(:empty) { margin-top: 12px; padding: 10px 14px; border: 1px solid #d8e1ff; border-radius: 10px; background: #eef2ff; color: #2548b2; }

/* The sign-in and search pages use the editor's canvas and width. */
body:has(.sign-in-page), body:has(.search-page) { max-width: none; min-width: 320px; padding: 0; background: #f6f7fb; }
body:has(.sign-in-page) > #bar, body:has(.search-page) > #bar { max-width: 1304px; margin-inline: auto; padding-inline: 42px; box-sizing: border-box; }
body:has(.sign-in-page) > #status, body:has(.search-page) > #status { width: min(1220px, calc(100% - 84px)); margin-inline: auto; box-sizing: border-box; }
.sign-in-page, .search-page { box-sizing: border-box; max-width: 1304px; margin: 0 auto; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18203b; -webkit-font-smoothing: antialiased; }
.sign-in-page *, .search-page * { box-sizing: border-box; }
.sign-in-page h1, .search-page > h1 { margin: 0 0 10px; font-size: clamp(30px, 4vw, 40px); font-weight: 800; letter-spacing: -.035em; line-height: 1.1; }
.sign-in-page :focus-visible, .search-page :focus-visible { outline: 3px solid #809aff; outline-offset: 3px; }

/* Buttons, shaped like the editor's. */
:is(.sign-in-page, .match-page, .account-page, .public-card-page) .site-button { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 11px 19px; border: 1px solid transparent; border-radius: 10px; font: inherit; font-size: 14px; font-weight: 700; line-height: 1.4; text-decoration: none; cursor: pointer; transition: background .15s ease, border-color .15s ease; }
:is(.sign-in-page, .match-page, .account-page, .public-card-page) .site-button.primary { background: #234ee8; color: #fff; box-shadow: 0 3px 0 rgba(21, 47, 156, .15); }
:is(.sign-in-page, .match-page, .account-page, .public-card-page) .site-button.primary:hover { background: #193bc0; }
:is(.sign-in-page, .match-page, .account-page, .public-card-page) .site-button.secondary { background: #fff; color: #18203b; border-color: #dfe3ef; }
:is(.sign-in-page, .match-page, .account-page, .public-card-page) .site-button.secondary:hover { border-color: #abb6d2; background: #fafbff; }

/* Account deletion keeps its consequences and confirmation together. */
.account-page > p, .account-page form { max-width: 680px; }
.account-page form:not([hidden]) { display: grid; gap: 16px; margin-top: 26px; padding: 22px; border: 1px solid #dfe3ef; border-radius: 14px; background: #fff; }
.account-page .field { display: grid; gap: 7px; }
.account-page label { font-size: 14px; font-weight: 650; line-height: 1.5; }
.account-page input:not([type="checkbox"]) { display: block; width: 100%; min-width: 0; min-height: 44px; padding: 11px 13px; border: 1px solid #d5dbe9; border-radius: 9px; background: #fff; color: #18203b; font: inherit; font-size: 16px; line-height: 1.5; }
.account-page input[readonly] { background: #f6f7fb; color: #657087; }
.account-page form > label { display: flex; align-items: flex-start; gap: 10px; }
.account-page input[type="checkbox"] { flex: none; width: 18px; height: 18px; margin: 2px 0 0; accent-color: #234ee8; }
.account-page form > p { margin: 0; }
.account-page form > p:empty { display: none; }
.account-page .site-button { width: fit-content; max-width: 100%; }
.account-page .site-button[hidden] { display: none; }
.account-page .site-button.danger { background: #b42318; color: #fff; }
.account-page .site-button.danger:hover { background: #912018; }
.account-page .site-button:disabled { cursor: wait; opacity: .65; }

/* Sign in: the form in a panel, with a sample card beside it on a wide screen and below it on a phone. */
.sign-in-page { display: grid; grid-template-columns: minmax(0, 440px) minmax(0, 440px); justify-content: center; align-items: center; gap: 64px; padding: 56px 42px 72px; }
.sign-in-page .sign-in-panel { padding: 34px; border: 1px solid #dfe3ef; border-radius: 18px; background: #fff; box-shadow: 0 5px 15px #192c6b08; }
.sign-in-page .pitch { margin: 0; font-size: 16px; line-height: 1.6; color: #657087; }
.sign-in-page form { display: grid; gap: 6px; max-width: none; margin-top: 26px; }
.sign-in-page label { font-size: 14px; font-weight: 650; line-height: 1.5; }
.sign-in-page input { width: 100%; padding: 12px 14px; border: 1px solid #cfd6e6; border-radius: 10px; background: #fff; color: #18203b; font: inherit; font-size: 15px; line-height: 1.4; }
.sign-in-page input:hover { border-color: #abb6d2; }
.sign-in-page input:focus { border-color: #234ee8; }
.sign-in-page .help { margin: 0 0 12px; font-size: 12px; line-height: 1.6; color: #657087; }
/* A refusal shows under its field in red (6.6:1 on white), and the field's border turns red, focused or not. */
.sign-in-page .field-error { margin: 0; font-size: 13px; font-weight: 650; line-height: 1.5; color: #b42318; }
.sign-in-page .field-error:not(:empty) { margin-bottom: 2px; }
.sign-in-page input[aria-invalid="true"], .sign-in-page input[aria-invalid="true"]:is(:hover, :focus) { border-color: #b42318; }
.sign-in-page .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
.sign-in-page .actions .site-button { flex: 1 1 150px; }
.sign-in-page .sign-in-sample { min-width: 0; }
.sign-in-page .sign-in-sample > p { margin: 0 0 12px; font-size: 13px; font-weight: 650; line-height: 1.5; color: #657087; }

.match-page .match-candidate { max-width: 560px; }
.match-page .match-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
.match-page .match-actions button:disabled { opacity: .6; cursor: wait; }
.match-page .match-list { margin-top: 36px; }
.match-page .match-list .results { margin-top: 26px; }
.match-page .match-list h2 { margin: 0; font-size: 24px; }
.match-page .match-candidate-title { margin: 0 0 14px; font-size: 23px; letter-spacing: -.02em; }
.match-page .match-reasons { margin-bottom: 18px; padding-left: 14px; border-left: 3px solid #bccbff; }
.match-page .match-reasons h3 { margin: 0 0 4px; font-size: 13px; }
.match-page .match-reasons :is(p, li) { margin: 0; font-size: 14px; line-height: 1.6; color: #506079; overflow-wrap: anywhere; }
.match-page .match-actions .site-button { flex: 1; }
.match-page .match-feedback { max-width: 560px; margin: 14px 0 8px; font-size: 14px; color: #506079; }
.match-page .match-feedback:empty { display: none; }
.match-page :is(.match-notice, .match-availability, .match-empty) { max-width: 650px; margin-bottom: 24px; padding: 20px; border: 1px solid #d8e1ff; border-radius: 14px; background: #eef2ff; }
.match-page .match-availability { background: #fff; border-color: #dfe3ef; }
.match-page :is(.match-notice, .match-availability, .match-empty) p { margin: 0 0 12px; font-size: 14px; line-height: 1.6; color: #506079; }
.match-page .match-notice strong { display: block; margin-bottom: 6px; font-size: 19px; }
.match-page .match-empty h2 { margin: 0 0 8px; }
.match-page .match-list { padding-top: 28px; border-top: 1px solid #dfe3ef; }
.match-page [hidden], .match-global-notice[hidden] { display: none !important; }
.match-page .matched-card .match-handoff { position: relative; z-index: 1; grid-column: 1 / -1; min-width: 0; margin: .3em .1em 0; padding: 16px 0 6px; border-top: 2px solid var(--fc-line); }
.match-page .match-handoff-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; margin-bottom: 8px; }
.match-page .match-handoff h3 { margin: 0; color: var(--fc-ink); font-family: inherit; font-size: 22px; }
.match-page .match-handoff-heading > span { color: var(--fc-soft); font-size: 11px; }
.match-page .match-handoff p { margin: 0; font-size: 13px; line-height: 1.6; color: var(--fc-ink); }
.match-page .match-intro { display: block; width: 100%; min-height: 92px; margin: 8px 0; padding: 10px; resize: vertical; border: 1px solid var(--fc-line); border-radius: 7px; font: inherit; font-size: 14px; line-height: 1.5; color: var(--fc-ink); background: var(--fc-paper); }
.match-page .match-intro-disclosure { margin-top: 12px; }
.match-page .match-intro-disclosure summary { padding: 5px 0; color: var(--fc-ink); font-size: 13px; line-height: 1.5; cursor: pointer; }
.match-page .match-intro-disclosure > p { margin-top: 7px; }
.match-page .matched-card :is(.match-copy-intro, .match-copy-discord) { padding: 7px 11px; border: 1px solid var(--fc-line); border-radius: 7px; background: var(--fc-paper); color: var(--fc-ink); font: inherit; font-size: 13px; }
.match-page .match-handoff .match-contact-disclaimer { margin-top: 12px; color: var(--fc-soft); font-size: 11px; }
.match-page .match-copy-status:empty { display: none; }
.match-page .match-copy-status:not(:empty) { margin-top: 8px; }
/* Near the top of Match, a link with the match count jumps to the list; it stands out while a match is new. */
.match-page .match-jump { display: flex; align-items: center; gap: 8px; width: fit-content; max-width: 100%; min-height: 44px; margin: 0 0 20px; padding: 9px 16px; border: 1px solid var(--ff-line-strong); border-radius: 999px; background: #fff; color: var(--ff-ink); font-size: 14px; font-weight: 700; line-height: 1.4; text-decoration: none; }
.match-page .match-jump:hover { border-color: var(--ff-line-hover); background: var(--ff-tint); }
.match-page .match-jump.has-new { border-color: var(--ff-accent); background: var(--ff-tint); color: var(--ff-accent-ink); }
/* The contact details button sits under the first heading of the list, with a line saying who sees the details. */
.match-page .match-contact-prompt { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin-top: 10px; }
.match-page .match-contact-prompt p { margin: 0; font-size: 14px; line-height: 1.5; color: var(--ff-muted); }
.match-page .match-contact-methods ul { list-style: none; display: grid; margin: 8px 0 0; padding: 0; }
.match-page .match-contact-methods li { margin: 0; padding: 0; }
.match-page .matched-card .match-contact-link { display: flex; width: 100%; flex-wrap: wrap; justify-content: space-between; gap: 3px 10px; align-items: center; padding: 7px 0; border: 0; border-bottom: 1px solid var(--fc-line); border-radius: 0; background: transparent; color: var(--fc-ink); font: inherit; font-size: 14px; text-align: left; text-decoration: none; overflow-wrap: anywhere; }
.match-page .match-contact-link:hover strong { text-decoration: underline; }
.match-page .match-contact-link small { color: var(--fc-soft); font-size: 12px; overflow-wrap: anywhere; }
/* Discord is a username to copy, not a link: plain text beside a button, like Copy intro. */
.match-page .match-discord-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px; padding: 7px 0; border-bottom: 1px solid var(--fc-line); color: var(--fc-ink); font-size: 14px; overflow-wrap: anywhere; }
.match-page .match-contact-name { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; min-width: 0; }
.match-page .match-contact-logo { flex: none; width: 18px; height: 18px; color: var(--fc-ink); }
.match-page .match-discord-name { width: 100%; min-width: 0; border: 1px solid var(--fc-line); border-radius: 7px; padding: 8px; font: inherit; font-size: 14px; color: var(--fc-ink); background: var(--fc-paper); }
.match-page .matched-card [data-card-identity] { position: relative; padding-top: 28px; }
.match-page .matched-card .fc-name { max-width: 100%; }
.match-page .match-new-badge { position: absolute; top: 4px; right: 0; display: inline-block; padding: 2px 8px; border-radius: 20px; background: var(--fc-ink); color: var(--fc-paper); font: 600 12px/1.5 system-ui, sans-serif; }
.match-page .match-new-group, .match-page .match-list > h2 { margin-top: 26px; scroll-margin-top: 24px; }
.match-page .match-new-group { margin-bottom: 30px; }
.match-page .match-new-group .results { margin-top: 18px; }
.site-nav .match-nav-count { display: inline-flex; align-items: center; justify-content: center; min-width: 21px; height: 21px; margin-left: 6px; padding: 0 5px; border-radius: 20px; background: #234ee8; color: #fff; font-size: 12px; }
.match-global-notice { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 18px; max-width: 1220px; margin: 16px auto 0; padding: 14px 20px; border: 1px solid #d8e1ff; border-radius: 12px; background: #eef2ff; color: #18203b; }
.match-global-notice .notice-messages { flex: 1 1 220px; min-width: 0; }
.match-global-notice p { margin: 0; }
.match-global-notice:has(.request-notice-link) { padding-block: 0; padding-inline-start: 0; }
.match-global-notice .request-notice-link { display: flex; align-items: center; min-height: 48px; padding: 8px 20px; border-radius: 10px; color: var(--ff-accent-ink); text-decoration: none; overflow-wrap: anywhere; }
.match-global-notice .request-notice-link:is(:hover, :focus-visible) { text-decoration: underline; }
.match-global-notice .request-notice-link + p { padding: 0 20px 12px; }
.match-global-notice button { min-height: 40px; padding: 7px 10px; border: 1px solid #c5cfe9; border-radius: 7px; background: #fff; color: #18358e; font: inherit; cursor: pointer; }
.match-global-notice .match-notice-dismiss { background: transparent; border-color: transparent; }
@media (pointer: coarse) {
  .match-page .matched-card :is(.match-contact-link, .match-copy-intro, .match-copy-discord, summary) { min-height: 44px; }
  .match-page .match-intro { font-size: 16px; }
}
.editor-page .contact-editor { margin-top: 24px; scroll-margin-top: 20px; }
.editor-page .contact-editor fieldset { border: 0; padding: 0; margin: 20px 0 0; min-width: 0; }
.editor-page .contact-links { display: grid; gap: 16px; }
.editor-page .contact-link-row { display: grid; gap: 6px; padding: 14px; margin-bottom: 12px; border: 1px solid #dfe3ef; border-radius: 10px; }
.editor-page .contact-link-row .button { justify-self: start; }
.editor-page .contact-discord-field { margin-top: 20px; }
.editor-page .contact-save-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
.editor-page .contact-status { margin-top: 12px; }
.editor-page .contact-status:empty { display: none; }

/* Search: chosen tags as chips, people as a grid of cards. */
.search-page { padding: 40px 42px 72px; }
.search-page .search-intro { max-width: 62ch; margin: 0 0 24px; font-size: 16px; line-height: 1.6; color: #657087; }
.search-page .tag-picker { margin: 0; }
.search-page .tag-picker-heading { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-bottom: 8px; }
.search-page .tag-picker :is(.tag-search, .tag-suggestions) { max-width: 520px; }
.search-page .tags { display: flex; flex: 1 1 170px; flex-wrap: wrap; gap: 6px; min-width: 0; margin: 0; padding: 0; list-style: none; }
.search-page .tags li { display: inline-flex; align-items: center; gap: 3px; max-width: 100%; padding: 2px 3px 2px 10px; border: 1px solid #d8e1ff; border-radius: 7px; background: #eef2ff; color: #2548b2; font-size: 12px; font-weight: 600; line-height: 1.4; }
.search-page .tags li span { overflow-wrap: anywhere; }
.search-page .tags li button { flex: none; min-width: 28px; min-height: 28px; padding: 1px 6px; border: 0; border-radius: 5px; background: none; color: inherit; font: inherit; font-size: 15px; line-height: 1.2; cursor: pointer; }
.search-page .tags li button:hover { background: #dfe6ff; }
.search-page .search-result-count { margin: 20px 0 10px; font-size: 14px; line-height: 1.5; color: #657087; }
.search-page .search-result-count:empty { margin: 0; }
.search-page .results { position: relative; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 24px; align-items: start; }
.search-page .results.masonry > .result { position: absolute; width: var(--card-width); inset-inline-start: var(--card-left); top: var(--card-top); }
.search-page .result { display: grid; gap: 12px; min-width: 0; }
.search-page .result .bio-page-link { position: absolute; inset: 0; z-index: 2; border-radius: inherit; cursor: pointer; }
.search-page .result .bio-page-link:focus-visible { outline: 3px solid #809aff; outline-offset: -4px; }
.search-page .result .fan-card .fc-credit { position: relative; z-index: 3; pointer-events: none; }
.search-page .result .fan-card .fc-credit a { pointer-events: auto; }
.search-page .results > p { grid-column: 1 / -1; margin: 0; padding: 30px 20px; border: 1px dashed #cfd6e6; border-radius: 18px; background: #fff; text-align: center; font-size: 15px; line-height: 1.6; color: #657087; }

@media (max-width: 860px) {
  .sign-in-page { grid-template-columns: minmax(0, 480px); gap: 32px; padding: 32px 16px 56px; }
  .sign-in-page .sign-in-panel { padding: 26px 20px; }
  .search-page { padding: 28px 16px 56px; }
  .match-page .match-jump { margin-bottom: 14px; }
  body:has(.sign-in-page) > #bar, body:has(.search-page) > #bar { padding-inline: 16px; }
  body:has(.sign-in-page) > #status, body:has(.search-page) > #status { width: calc(100% - 32px); }
}
@media (prefers-reduced-motion: reduce) {
  :is(.sign-in-page, .match-page, .account-page, .public-card-page) .site-button { transition: none; }
}

/* A compact inbox, separate from full matched bio cards. */
.notifications-page { max-width: 940px; }
.notification-list { padding: 0; margin: 28px 0; list-style: none; display: grid; gap: 10px; }
.notification-row { display: flex; align-items: flex-start; gap: 14px; padding: 20px; background: #fff; border: 1px solid #dfe3ef; border-radius: 14px; }
.notification-row.is-new { border-color: #b6c6ff; background: #f1f4ff; }
.notification-symbol { display: grid; place-items: center; flex: 0 0 38px; height: 38px; background: #e8edff; border-radius: 12px; color: #234ee8; font-size: 24px; }
.notification-content { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.notification-content h2 { margin: 0; font-size: 17px; line-height: 1.4; }
.notification-content p { margin: 5px 0 12px; font-size: 14px; color: #657087; }
.connection-request > .notification-row { color: inherit; text-decoration: none; }
.connection-request > .notification-row:is(:focus-visible, :hover) h2 { text-decoration: underline; }
.connection-request .notification-content p { margin-bottom: 0; }
.notification-link { color: #234ee8; font-size: 14px; font-weight: 650; text-decoration: none; display: inline-block; padding-block: 7px; }
.notification-link:hover { text-decoration: underline; }
.notification-badge { font-size: 12px; line-height: 1.5; font-weight: 650; color: #657087; }
.is-new .notification-badge { color: #234ee8; }
.notification-status:empty { display: none; }
@media (max-width: 600px) { .notification-row { padding: 15px; gap: 10px; } .notification-symbol { flex-basis: 28px; height: 28px; } }
`;
