/** Shared navigation: a compact notifications preview and an account disclosure. */
export const headerStyles = `
#bar { position: relative; z-index: 10; }
#bar .language-select { margin-left: auto; max-width: 8rem; min-height: 36px; padding: 4px 7px; border: 0; border-radius: 8px; background: transparent; color: var(--ff-ink); font: inherit; font-size: 14px; cursor: pointer; }
#bar .header-actions { position: relative; display: flex; align-items: center; gap: 8px; }
#bar .header-actions *, #bar .header-actions { box-sizing: border-box; }
#bar .header-actions [hidden] { display: none !important; }
#bar .header-icon-button, #bar .header-account-button { display: inline-flex; align-items: center; justify-content: center; position: relative; flex-shrink: 0; min-width: 42px; min-height: 42px; padding: 7px; border: 0; border-radius: 11px; background: transparent; color: var(--ff-muted); cursor: pointer; font: inherit; }
#bar .header-icon-button:hover, #bar .header-account-button:hover, #bar .header-actions button[aria-expanded="true"] { background: var(--ff-hover); color: var(--ff-accent-ink); }
#bar .header-account-button { gap: 5px; padding: 4px; border-radius: 22px; }
#bar .header-account-button > svg { width: 14px; height: 14px; }
#bar .header-actions svg { display: block; flex-shrink: 0; }
#bar .header-avatar { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--ff-tint); color: var(--ff-accent-ink); font-size: 14px; font-weight: 750; }
#bar .header-unread-count { position: absolute; top: 0; right: 0; display: grid; place-items: center; min-width: 18px; height: 18px; padding-inline: 4px; border: 2px solid var(--ff-page); border-radius: 12px; background: var(--ff-accent-ink); color: #fff; font-size: 10px; line-height: 1; font-weight: 750; }
#bar .header-popover { position: absolute; z-index: 20; top: calc(100% + 10px); right: 0; padding: 0; border: 1px solid var(--ff-line); border-radius: 15px; background: #fff; color: var(--ff-ink); box-shadow: 0 12px 36px #18203b24; }
#bar .header-notifications { right: 58px; width: min(350px, calc(100vw - 36px)); max-height: calc(100dvh - 110px); display: flex; flex-direction: column; }
#bar .header-popover-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px 10px 17px; }
#bar .header-popover-heading h2 { margin: 0; font-size: 17px; line-height: 1.4; font-weight: 750; }
#bar .header-popover-heading .header-icon-button { min-width: 32px; min-height: 32px; padding: 6px; }
#bar .header-notifications > .notification-feed { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
#bar .header-notification-list { list-style: none; padding: 0; margin: 0; }
#bar .header-notification-row { margin: 0; padding: 0; border-top: 1px solid var(--ff-line); }
#bar .header-notification-row > a { display: flex; align-items: flex-start; gap: 11px; padding: 15px 17px; color: inherit; text-decoration: none; }
#bar .header-notification-row > a:hover { background: var(--ff-tint); }
#bar .header-notification-row > a:focus-visible { outline-offset: -3px; }
#bar .header-notification-row.connection-request { display: flex; align-items: flex-start; gap: 11px; padding: 15px 17px; }
.connection-request .request-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; }
#bar .request-actions { margin-top: 8px; }
#bar .request-actions button { min-height: 34px; padding: 6px 10px; border: 1px solid var(--ff-line-strong); border-radius: 8px; background: #fff; color: var(--ff-ink); font: inherit; font-weight: 650; font-size: 13px; cursor: pointer; }
#bar .request-actions button.primary { background: var(--ff-accent-ink); border-color: var(--ff-accent-ink); color: #fff; }
.connection-request .request-actions button:disabled { opacity: .65; cursor: wait; }
#bar .request-actions .notification-link { color: var(--ff-accent-ink); font-size: 13px; }
#bar .header-notification-avatar { display: grid; place-items: center; flex: 0 0 34px; height: 34px; border-radius: 50%; background: var(--ff-tint); color: var(--ff-accent-ink); font-size: 13px; font-weight: 750; }
#bar .header-notification-copy { flex: 1; min-width: 0; overflow-wrap: anywhere; }
#bar .header-notification-title { display: block; margin: 0; font-size: 13px; line-height: 1.5; font-weight: 500; }
#bar .is-new .header-notification-title { font-weight: 700; }
#bar .header-notification-description { display: block; margin: 4px 0 0; color: var(--ff-muted); font-size: 12px; line-height: 1.5; }
#bar .header-notification-state { flex-shrink: 0; font-size: 11px; line-height: 1.5; color: var(--ff-muted); }
#bar .is-new .header-notification-state { color: var(--ff-accent-ink); font-weight: 700; }
#bar .header-notifications-all { display: block; flex-shrink: 0; padding: 13px 16px; border-top: 1px solid var(--ff-line); border-radius: 0 0 15px 15px; color: var(--ff-accent-ink); font-size: 13px; line-height: 1.5; font-weight: 650; text-align: center; text-decoration: none; }
#bar .header-notifications-all:hover { background: var(--ff-tint); }
#bar .header-notification-status { padding: 0 17px 16px; color: var(--ff-muted); font-size: 13px; line-height: 1.6; }
#bar .header-notification-status:empty { display: none; }
#bar .header-notification-status p { margin: 0; }
#bar .header-notification-status button { margin-top: 10px; padding: 7px 11px; border: 1px solid var(--ff-line); border-radius: 8px; background: #fff; color: var(--ff-accent-ink); font: inherit; cursor: pointer; }
#bar .header-account-menu { width: min(236px, calc(100vw - 36px)); padding: 7px; }
#bar .header-account-identity { padding: 9px 10px 13px; margin-bottom: 5px; border-bottom: 1px solid var(--ff-line); overflow-wrap: anywhere; }
#bar .header-account-identity strong { display: block; font-size: 14px; }
#bar .header-account-identity span { display: block; margin-top: 2px; color: var(--ff-muted); font-size: 12px; }
#bar .header-account-action { display: flex; width: 100%; align-items: center; gap: 11px; min-height: 42px; padding: 10px; border: 0; border-radius: 8px; background: transparent; color: var(--ff-ink); font: inherit; font-size: 14px; line-height: 1.5; text-decoration: none; text-align: left; cursor: pointer; }
#bar .header-account-action:hover { background: var(--ff-tint); }
#bar .header-account-action svg { width: 17px; height: 17px; }
#bar .header-account-action:disabled { opacity: .65; cursor: wait; }
.sign-in-page .account-recovery-link { margin: 22px 0 0; font-size: 12px; line-height: 1.5; }
.sign-in-page .account-recovery-link a { color: var(--ff-muted); }
@media (max-width: 760px) {
  #bar { gap: 8px; }
  #bar .site-nav { order: 3; flex-basis: 100%; }
  #bar .header-notifications { right: 0; }
}
@media (max-width: 390px) {
  #bar .brand { font-size: 16px; margin-right: 0; }
  #bar .header-actions { gap: 4px; }
  #bar .header-account-button > svg { display: none; }
  #bar .site-nav a { padding-inline: 10px; }
}
@media (pointer: coarse) {
  #bar .header-icon-button, #bar .header-account-button, #bar .header-account-action, #bar .request-actions button, #bar .header-popover-heading .header-icon-button { min-height: 44px; min-width: 44px; }
}
`;
