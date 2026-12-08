/**
 * A collectible bio card with a foil border, a picture window, and tags grouped by interest.
 *
 * mvp-card.ts writes the markup and card-pictures.ts fills the window. Every rule here starts with `.fan-card`,
 * so nothing leaks onto the pages around the card. The card sizes itself wherever it is shown (the editor's
 * preview, the public page, a search result): as wide as its place allows, 440px at most, centered, and its
 * type scales with its own width.
 *
 * A layout, a font, and a color scheme each have a name in ../seed/offered.ts; older saved bios carry older
 * names. Each is given a look below (the poster is the look with no layout rules of its own). A name this file does not know falls back to the first of its kind.
 */
import { personalPictureStyles } from "./personal-picture.ts";

// Tile one opaque, device-snapped stroke at each baseline.
const notebookRule = (hex: string) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' shape-rendering='crispEdges'%3E%3Crect width='100%25' height='1' fill='%23${hex}'/%3E%3C/svg%3E")`;

// Count the photos present in the rendered card so a missing or omitted image also updates the layout.
const splitFavorites = '.fc-collage-pair:has(> .fc-collage-photos > figure:only-child) > [data-long-favorites]';
const pairedPrints = '.fc-collage-photos:has(> figure:nth-child(2):last-child)';
const captionedLowerPrint = `${pairedPrints} > figure:last-child:has(figcaption)`;
const wholePrints = '.fc-collage-photos:not(:has(> figure:nth-child(3)))';
const collageSheets = `:is(.fc-favorites-sheet, .fc-boundaries, .fc-empty, :where(${splitFavorites}) > *)`;
const previewWithoutPictures = '.fan-card:has(.fc-picture-hint):not(:has(img))';

export const cardStyles = `
.fan-card {
  --fc-paper: #EEF7FB; --fc-ink: #123247; --fc-soft: #3A667C; --fc-line: #B3D8E8; --fc-chip: #FFFFFF;
  --fc-f1: #7CC8E8; --fc-f2: #DDF6FF; --fc-f3: #3E9CC9; --fc-f4: #A8F0E2;
  --fc-w1: #8ED3EE; --fc-w2: #3F8FCF; --fc-e1: #FFFFFF; --fc-e2: #D5F5FF;
  --fc-h1: var(--fc-f2); --fc-h2: var(--fc-f4); --fc-blend: soft-light; --fc-sheen: .8; --fc-hole: color-mix(in srgb, #2A2550 30%, var(--fc-paper));
  --fc-df: 'Bricolage Grotesque', system-ui, 'Helvetica Neue', Arial, sans-serif; --fc-dw: 800; --fc-dst: normal; --fc-dls: -.035em; --fc-tw: 500;
  container-type: inline-size; display: block; box-sizing: border-box; position: relative;
  width: 100%; max-width: 440px; margin: 0 auto; padding: 0; border: 0; background: none;
  color: var(--fc-ink); font-size: 16px; line-height: 1.4; text-align: left;
}
.fan-card *, .fan-card *::before, .fan-card *::after { box-sizing: border-box; }
.fan-card h2, .fan-card h3, .fan-card p, .fan-card figure { margin: 0; }

/* Color schemes: the card's edition. Each is a paper, an ink, a foil, and a window color. */
.fan-card[data-palette="Sunset"] { --fc-paper: #FFF4EC; --fc-ink: #4E2317; --fc-soft: #8A4630; --fc-line: #F3C6AB; --fc-chip: #FFFFFF; --fc-f1: #FF9E7A; --fc-f2: #FFE7B8; --fc-f3: #EE6C4D; --fc-f4: #FFD27A; --fc-w1: #FFBC8C; --fc-w2: #EE6B5B; --fc-e1: #FFFDF0; --fc-e2: #FFE3A6; }
.fan-card[data-palette="Forest"] { --fc-paper: #F1F7E8; --fc-ink: #1E3B2A; --fc-soft: #476B52; --fc-line: #BFDBB3; --fc-chip: #FCFFF5; --fc-f1: #8FCF94; --fc-f2: #EAF6B5; --fc-f3: #4FA273; --fc-f4: #F3E29B; --fc-w1: #A6D3A0; --fc-w2: #4C936D; --fc-e1: #FBFFE6; --fc-e2: #E3F2A4; }
.fan-card[data-palette="Parchment"] { --fc-paper: #FCF4DF; --fc-ink: #463219; --fc-soft: #765A32; --fc-line: #E3CB95; --fc-chip: #FFFBEF; --fc-f1: #E2B24A; --fc-f2: #FFF0B5; --fc-f3: #C98F2E; --fc-f4: #F7D58A; --fc-w1: #F6CF86; --fc-w2: #E59C62; --fc-e1: #FFFDF2; --fc-e2: #FFE9A6; }
.fan-card[data-palette="Midnight"] { --fc-paper: #1C1C44; --fc-ink: #F3EFFF; --fc-soft: #BDB5E6; --fc-line: #45448A; --fc-chip: #2A2A5E; --fc-f1: #9AD8FF; --fc-f2: #D3B8FF; --fc-f3: #FFB5E4; --fc-f4: #A8FFE3; --fc-w1: #34358A; --fc-w2: #131338; --fc-e1: #E9F4FF; --fc-e2: #C9B4FF; --fc-h1: rgba(154, 216, 255, .3); --fc-h2: rgba(255, 181, 228, .32); --fc-blend: screen; --fc-sheen: .38; --fc-hole: #0B0B22; }
.fan-card[data-palette="Sakura"] { --fc-paper: #FFF3F7; --fc-ink: #5B1F3D; --fc-soft: #94506F; --fc-line: #F4BDD2; --fc-chip: #FFFFFF; --fc-f1: #FF9CC4; --fc-f2: #FFE0EC; --fc-f3: #F27AAE; --fc-f4: #FFCDB8; --fc-w1: #FFC4D9; --fc-w2: #F389B2; --fc-e1: #FFFFFF; --fc-e2: #FFE1EC; }

/* A color the person picked themself. mvp-card.ts sets --card-color and readable shades of it (../client/color.ts);
   the paper, the ink, the foil and the window are mixed from those. */
.fan-card[data-custom-color] { --fc-paper: var(--card-soft); --fc-ink: var(--card-deep); --fc-soft: var(--card-accent); --fc-line: var(--card-line); --fc-chip: #FFFFFF;
  --fc-f1: color-mix(in srgb, var(--card-color) 55%, white); --fc-f2: color-mix(in srgb, var(--card-color) 16%, white); --fc-f3: var(--card-accent); --fc-f4: color-mix(in srgb, var(--card-color) 34%, white);
  --fc-w1: color-mix(in srgb, var(--card-color) 42%, white); --fc-w2: var(--card-accent); --fc-e1: #FFFFFF; --fc-e2: color-mix(in srgb, var(--card-color) 22%, white); }

/* Fonts: the card's lettering. */
.fan-card[data-font="Serif"] { --fc-df: 'Fraunces', Georgia, 'Times New Roman', serif; --fc-dw: 600; --fc-dst: italic; --fc-dls: -.02em; --fc-tw: 500; }
.fan-card[data-font="Rounded"] { --fc-df: 'M PLUS Rounded 1c', ui-rounded, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif; --fc-dw: 800; --fc-dst: normal; --fc-dls: -.01em; --fc-tw: 700; }
.fan-card[data-font="Mono"] { --fc-df: 'DM Mono', ui-monospace, Menlo, Consolas, monospace; --fc-dw: 500; --fc-dst: normal; --fc-dls: -.05em; --fc-tw: 400; }
.fan-card:lang(zh-Hans) { --fc-df: var(--ff-han-sans); --fc-tw: 400; --fc-dw: 700; --fc-dst: normal; --fc-dls: 0; }
.fan-card:lang(zh-Hans)[data-font="Serif"] { --fc-df: var(--ff-han-serif); }
.fan-card:lang(zh-Hans)[data-font="Mono"] { --fc-df: var(--ff-han-mono); }
.fan-card:lang(zh-Hans) .fc-note { font-weight: 400; }

/* The card: a foil border around a sheet of paper. Its type scales with the card's own width. */
.fan-card .fc-face { position: relative; font-size: 16px; font-size: clamp(12.5px, 4.3cqw, 19px); font-family: var(--fc-df); font-weight: var(--fc-tw); border-radius: 1.5em; padding: .55em;
  background: linear-gradient(135deg, var(--fc-f1), var(--fc-f2) 22%, var(--fc-f3) 45%, var(--fc-f2) 62%, var(--fc-f4) 80%, var(--fc-f1)); background-size: 220% 220%; background-position: 25% 25%;
  box-shadow: 0 1.4em 2.2em -1.5em rgba(50, 40, 100, .5), 0 .15em .45em -.15em rgba(50, 40, 100, .32); }
.fan-card .fc-paper { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: .7em; padding: .8em .85em .7em; border-radius: 1.05em; background: var(--fc-paper);
  box-shadow: inset 0 0 0 1px var(--fc-line), inset 0 0 0 .28em var(--fc-paper), inset 0 0 0 calc(.28em + 1px) var(--fc-line); }
.fan-card .fc-foil { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; mix-blend-mode: var(--fc-blend); opacity: var(--fc-sheen);
  background: linear-gradient(115deg, transparent 22%, rgba(255, 255, 255, .75) 38%, rgba(255, 170, 220, .6) 45%, rgba(160, 225, 255, .6) 52%, rgba(190, 255, 220, .55) 58%, rgba(255, 255, 255, .7) 64%, transparent 80%);
  background-size: 260% 260%; background-position: 12% 12%; }

.fan-card .fc-ico { width: 1em; height: 1em; flex: none; fill: var(--fc-f3); }

/* The window: the card's pictures, or the edition's foil art when it has none. */
.fan-card .fc-win { position: relative; height: 13em; margin: .35em .35em 0; overflow: hidden; border-radius: 6em 6em .9em .9em; background: linear-gradient(165deg, var(--fc-w1), var(--fc-w2));
  box-shadow: 0 0 0 .14em var(--fc-paper), 0 0 0 .3em var(--fc-f1), 0 0 0 .36em var(--fc-f3); }
.fan-card .fc-win.has-pics { height: 15em; }
/* One picture alone sits in a narrower window, shaped for a portrait. */
.fan-card .fc-win[data-n="1"] { width: 66%; height: 17.5em; justify-self: center; }
.fan-card .fc-art { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.fan-card .fc-art .fc-e { fill: var(--fc-e1); }
.fan-card .fc-art .fc-e2 { fill: var(--fc-e2); }
.fan-card .fc-art .fc-s { fill: none; stroke: var(--fc-e1); stroke-linecap: round; stroke-linejoin: round; }
.fan-card .fc-art .fc-dot { fill: var(--fc-w2); }
.fan-card .fc-art .fc-cloud { fill: var(--fc-paper); }
.fan-card .fc-panes { position: absolute; inset: 0; display: grid; gap: .14em; grid-template-columns: minmax(0, 1fr); grid-auto-rows: minmax(0, 1fr); background: var(--fc-paper); }
.fan-card .fc-win[data-n="2"] .fc-panes, .fan-card .fc-win[data-n="4"] .fc-panes { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.fan-card .fc-win[data-n="3"] .fc-panes { grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); grid-template-rows: repeat(2, minmax(0, 1fr)); }
.fan-card .fc-win[data-n="3"] .fc-pane:first-child { grid-row: 1 / 3; }
.fan-card .fc-pane { position: relative; overflow: hidden; min-width: 0; min-height: 0; background: linear-gradient(165deg, var(--fc-w1), var(--fc-w2)); }
.fan-card .fc-pic { position: absolute; inset: 0; display: block; width: 100%; height: 100%; max-width: none; object-fit: cover; object-position: center 18%; }
/* A picture imported with a tag may be a wide logo: it is shown whole on a mat. An upright one fills its frame like the rest. */
.fan-card .fc-pic.fc-imported { object-fit: contain; object-position: center; padding: .55em; background: var(--fc-chip); }
.fan-card .fc-pic.fc-imported.fc-fill { object-fit: cover; object-position: center 18%; padding: 0; }
/* Small upright portraits beside the tag groups or in a row like stamps. */
.fan-card .fc-mini, .fan-card .fc-stamp { position: relative; aspect-ratio: 2 / 3; min-width: 0; overflow: hidden; border-radius: .55em; background: linear-gradient(165deg, var(--fc-w1), var(--fc-w2)); box-shadow: 0 0 0 .1em var(--fc-paper), 0 0 0 .2em var(--fc-f1), 0 0 0 .25em var(--fc-f3); }
.fan-card .fc-side { display: grid; grid-template-columns: minmax(0, 1fr); gap: .8em; min-width: 0; }
.fan-card .fc-minis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .7em; padding: 0 .12em; }
.fan-card .fc-stamps { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .75em; margin: .45em .45em .15em; }

/* The name, the handle, and the person's note in pen. */
.fan-card .fc-head { min-width: 0; text-align: center; }
.fan-card .fc-name { font-family: var(--fc-df); font-weight: var(--fc-dw); font-style: var(--fc-dst); letter-spacing: var(--fc-dls); font-size: var(--fc-ns, 2em); line-height: 1.12; color: var(--fc-ink); overflow-wrap: anywhere; }
.fan-card .fc-name span { padding: 0 .12em; background: linear-gradient(transparent 68%, var(--fc-h1) 68%, var(--fc-h2) 92%, transparent 92%); -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.fan-card .fc-byline { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: .3em .65em; margin-top: .4em; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"], [data-layout="ticket"]) .fc-byline { justify-content: flex-start; }
.fan-card .fc-handle { min-width: 0; font-size: max(.78em, 11.5px); color: var(--fc-soft); overflow-wrap: anywhere; }
.fan-card .fc-note { margin: .5em .3em 0; padding: 0 .3em; font-family: 'Caveat', 'Bradley Hand', 'Segoe Print', var(--fc-df); font-weight: 600; font-style: normal; font-size: 1.24em; line-height: 1.2; letter-spacing: .005em; color: var(--fc-ink); white-space: pre-line; overflow-wrap: anywhere; word-break: break-word; transform: rotate(-.6deg);
  background: repeating-linear-gradient(transparent 0 calc(1.2em - 1px), var(--fc-line) calc(1.2em - 1px) 1.2em); }

/* Short groups sit together when their headings and tags fit at the card's actual width. */
.fan-card .fc-attrs { display: flex; flex-wrap: wrap; align-items: start; align-content: start; gap: .7em 1.1em; margin: .2em .3em 0; }
.fan-card .fc-row { min-width: 0; max-width: 100%; }
.fan-card :is(.fc-boundaries, .fc-empty, .fc-row:has(.fc-personal-picture)) { flex-basis: 100%; }
.fan-card .fc-label { display: flex; align-items: center; gap: .3em; margin: 0 0 .22em; font-family: var(--fc-df); font-size: max(.8em, 12px); font-weight: 600; font-style: italic; line-height: 1.3; letter-spacing: 0; color: var(--fc-soft); }
.fan-card:lang(zh-Hans) .fc-label { font-weight: 700; font-style: normal; }
.fan-card .fc-chips { display: flex; flex-wrap: wrap; gap: .32em; }
.fan-card .fc-tag { max-width: 100%; padding: .14em .55em .18em; border: 1px solid var(--fc-line); border-radius: 999px; background: var(--fc-chip); font-size: max(.92em, 14px); line-height: 1.25; overflow-wrap: anywhere; }
.fan-card .fc-tag.starred { display: inline-flex; align-items: center; gap: .3em; border-color: var(--fc-f3); font-weight: 700; }
.fan-card .fc-star { flex: none; color: var(--fc-soft); font-size: .85em; }
.fan-card .fc-favorite-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.fan-card .fc-boundaries ul { display: flex; flex-wrap: wrap; gap: .32em; margin: 0; padding: 0; list-style: none; }
.fan-card [data-inline-tags] :is(.fc-chips, .fc-boundaries ul) { display: block; font-size: max(.92em, 14px); overflow-wrap: anywhere; }
.fan-card [data-inline-tags] .fc-tag { display: inline; padding: 0; border: 0; border-radius: 0; background: none; font-size: inherit; line-height: inherit; }
.fan-card [data-inline-tags="bold"] .fc-chips { font-weight: min(var(--fc-tw), 500); }
.fan-card [data-inline-tags="underline"] .fc-tag.starred { font-weight: inherit; text-decoration: underline var(--fc-soft) .09em; text-underline-offset: .14em; }
.fan-card .fc-empty { padding: .4em .4em .2em; text-align: center; font-size: .82em; font-style: italic; line-height: 1.5; color: var(--fc-soft); }

.fan-card .fc-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .2em .8em; padding: 0 .3em .1em; font-size: max(.66em, 10.5px); color: var(--fc-soft); }
/* One credit per source. Several wrap onto their own lines, set to the right. */
.fan-card .fc-credit { margin-left: auto; min-width: 0; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .1em .9em; text-align: right; }
.fan-card .fc-credit > span { min-width: 0; overflow-wrap: anywhere; }
.fan-card .fc-credit a { position: relative; z-index: 1; color: inherit; text-decoration: underline; text-underline-offset: .15em; }
.fan-card .fc-credit a:focus-visible { outline: 2px solid var(--fc-ink); outline-offset: 2px; border-radius: 3px; }

/* On a phone the card is shorter, so there is less to scroll: a lower window, closer rows, and a slightly smaller name.
   Its width, its lettering, and everything it shows stay the same. Each layout's own phone sizes are at the end. */
@media (max-width: 540px) {
  .fan-card .fc-paper { gap: .5em; padding: .65em .7em .55em; }
  .fan-card .fc-win, .fan-card .fc-win.has-pics { height: 11em; }
  .fan-card .fc-win[data-n="1"] { width: 56%; height: 12.5em; }
  .fan-card .fc-name { font-size: calc(var(--fc-ns, 2em) * .9); }
  .fan-card .fc-byline { margin-top: .3em; }
  .fan-card .fc-note { margin-top: .45em; }
  .fan-card .fc-attrs { row-gap: .65em; }
}

/* Layout: side by side. The name leads, then the first picture in an arch (with up to two small portraits under it) beside the tag groups. */
.fan-card:is([data-layout="columns"], [data-layout="Two columns"]) .fc-paper { grid-template-columns: 34% minmax(0, 1fr); column-gap: .95em; grid-template-areas: "head head" "win attrs"; }
.fan-card:is([data-layout="columns"], [data-layout="Two columns"]) .fc-head { grid-area: head; padding-top: .2em; }
.fan-card:is([data-layout="columns"], [data-layout="Two columns"]) .fc-side { grid-area: win; align-self: start; margin: .4em 0 .35em .4em; }
.fan-card:is([data-layout="columns"], [data-layout="Two columns"]) .fc-win, .fan-card:is([data-layout="columns"], [data-layout="Two columns"]) .fc-win[data-n] { width: auto; height: auto; aspect-ratio: 2 / 3; justify-self: stretch; margin: 0; border-radius: 5em 5em .9em .9em; }
.fan-card:is([data-layout="columns"], [data-layout="Two columns"]) .fc-attrs { grid-area: attrs; display: grid; grid-template-columns: minmax(0, 1fr); align-self: center; margin: .25em .3em; }
.fan-card:is([data-layout="columns"], [data-layout="Two columns"]) .fc-foot { grid-column: 1 / -1; }
.fan-card .fc-paper:has(> .fc-side-stack) { grid-template-columns: var(--fc-stack-width, 27%) minmax(0, 1fr); }
/* A long stack uses compact thumbnails so its height stays closer to the list of tags. */
.fan-card .fc-paper:has(> .fc-side-stack .fc-mini:nth-child(6)) { --fc-stack-width: min(19%, 3.4em); --fc-stack-ratio: 1; --fc-stack-gap: .5em; }
.fan-card .fc-side-stack .fc-minis { grid-template-columns: minmax(0, 1fr); gap: var(--fc-stack-gap, .7em); padding: 0; }
.fan-card .fc-side-stack .fc-mini { aspect-ratio: var(--fc-stack-ratio, 3 / 4); }
.fan-card .fc-side-stack .fc-minis + .fc-win { display: none; }
.fan-card .fc-side-stack ~ .fc-attrs { align-self: start; }

/* Quiet notes uses a ruled sheet, with the artwork and writing inside the notebook margin. */
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) { --fc-marker: #ffe287; --fc-marker-ink: #392d19; --fc-ruling: ${notebookRule("cbd3d8")}; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"])[data-palette="Midnight"] { --fc-marker: rgb(255 204 65 / 28%); --fc-marker-ink: var(--fc-ink); --fc-ruling: ${notebookRule("3b476d")}; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-face { background: var(--fc-paper); box-shadow: none; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-foil { display: none; background: none; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-paper {
  --fc-rule-step: 24px;
  --fc-margin-color: color-mix(in srgb, #d67783 62%, var(--fc-paper));
  --fc-margin-x: clamp(12px, 3.8cqw, 17px);
  --fc-writing-inset: calc(var(--fc-margin-x) + clamp(9px, 3cqw, 13px));
  padding-inline: 0;
  box-shadow: none;
}
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-paper::before { content: ""; position: absolute; inset-block: 1px; left: var(--fc-margin-x); width: 1px; background: var(--fc-margin-color); pointer-events: none; }
@container (max-width: 360px) {
  .fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-paper { --fc-rule-step: 20px; }
}
@container (min-width: 434px) {
  .fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-paper { --fc-rule-step: 28px; }
}
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) :is(.fc-head, .fc-win, .fc-stamps, .fc-foot) { margin-inline: var(--fc-writing-inset) 1em; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) :is(.fc-stamp, .fc-win) { box-shadow: none; border-radius: .2em; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-stamp,
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-stamp .fc-imported { background: transparent; padding: 0; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-win { width: auto; height: 4.8em; justify-self: stretch; background: var(--fc-w1); }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-stamps + .fc-win { display: none; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-head { text-align: left; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-name { font-size: calc(var(--fc-ns, 2em) * .86); }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-name span { background: none; box-shadow: inset 0 -.18em var(--fc-h2); }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-attrs {
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 0; margin: 0;
}
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) :is(.fc-note, .fc-label, .fc-chips, .fc-boundaries :where(ul), .fc-empty) {
  position: relative; isolation: isolate; overflow: clip; background: none;
  margin: 0; padding: 0 1em 0 var(--fc-writing-inset); line-height: var(--fc-rule-step);
}
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-label { display: block; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-label .fc-ico { vertical-align: -.1em; margin-right: .3em; }
/* The empty inline box sits on the font's actual baseline. Its decoration spans the writing block
   and starts one row earlier to include the blank ruled line before a section heading. */
.fan-card .fc-baseline { display: inline-block; width: 0; height: 0; vertical-align: baseline; }
.fan-card .fc-baseline::before {
  content: ""; position: absolute; inset-inline: 0; margin-top: calc(0px - var(--fc-rule-step));
  height: calc(100% + var(--fc-rule-step)); z-index: -1; pointer-events: none;
  background: var(--fc-ruling) left top / 100% var(--fc-rule-step) repeat-y;
}
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-note { padding-bottom: var(--fc-rule-step); transform: none; }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-row + .fc-row > .fc-label { padding-top: var(--fc-rule-step); }
.fan-card:is([data-layout="minimal"], [data-layout="Spotlight"]) .fc-personal-picture {
  /* Reserve a few pixels below the caption so the next run of rules starts on the same pixel grid. */
  margin-block: 4px; margin-inline: var(--fc-writing-inset) 1em;
  block-size: calc-size(auto, round(up, size, 4px));
}
.fan-card [data-inline-tags="highlight"] .fc-tag.starred {
  padding-inline: .12em; border-radius: .1em .04em; color: var(--fc-marker-ink); background: var(--fc-marker);
  -webkit-box-decoration-break: clone; box-decoration-break: clone;
}

/* Con badge puts the portrait under the lanyard slot and the remaining artwork along the bottom edge. */
.fan-card[data-layout="badge"] .fc-paper { box-shadow: none; }
.fan-card[data-layout="badge"] .fc-paper::before { content: ""; justify-self: center; width: 4.4em; height: 1.05em; border-radius: 999px; background: var(--fc-hole);
  box-shadow: inset 0 .16em .22em rgba(20, 16, 50, .34), 0 0 0 .1em var(--fc-paper), 0 0 0 .2em var(--fc-f3); }
.fan-card[data-layout="badge"] .fc-win { justify-self: center; width: 56%; height: auto; aspect-ratio: 1; margin: .3em 0 .1em;
  border-radius: 50%; box-shadow: 0 0 0 1px var(--fc-line); }
.fan-card[data-layout="badge"] .fc-win .fc-imported:not(.fc-fill) { padding: 12%; }
.fan-card[data-layout="badge"] .fc-paper:has(> .fc-badge-strip) { padding-bottom: 0; overflow: hidden; }
.fan-card[data-layout="badge"] .fc-foot:empty { display: none; }
.fan-card .fc-badge-strip { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 2px;
  aspect-ratio: 3 / 1; margin-inline: -.85em; background: var(--fc-paper); }
.fan-card .fc-badge-strip:has(> :only-child) { aspect-ratio: 5 / 2; }
.fan-card .fc-badge-tile { position: relative; min-width: 0; overflow: hidden; background: var(--fc-chip); }

/* Collage: paper scraps and photo prints taped to the selected palette's paper. */
.fan-card[data-layout="snapshot"] {
  --collage-sheet: color-mix(in srgb, var(--fc-paper) 45%, var(--fc-chip));
  --collage-tape: color-mix(in srgb, var(--fc-f1) 50%, #efd295);
  --collage-shadow: 1px 2px 3px rgb(55 40 26 / .2);
}
.fan-card[data-layout="snapshot"] .fc-face {
  padding: 0; background: none; box-shadow: none;
}
.fan-card[data-layout="snapshot"] .fc-foil { display: none; }
.fan-card[data-layout="snapshot"] .fc-paper {
  grid-template: "intro portrait" auto "details details" auto "credits credits" auto / minmax(0, 1fr) 39%;
  align-items: start; gap: 0 .65em;
  padding: 1.6em 1.3em 1.35em; border-radius: .28em .4em .25em .18em; box-shadow: none;
}
.fan-card[data-layout="snapshot"] .fc-head {
  grid-area: intro; padding: .25em 0 .2em .1em; text-align: left;
}
.fan-card[data-layout="snapshot"] ${collageSheets}::before,
.fan-card .fc-snap .fc-win::after, .fan-card .fc-print-frame::after {
  content: ""; position: absolute; z-index: 2; pointer-events: none;
  background: repeating-linear-gradient(115deg, transparent 0 .28em, rgb(255 255 255 / .38) .28em .42em), var(--collage-tape);
  opacity: .9;
  clip-path: polygon(0 0, 100% 2%, 97% 20%, 100% 42%, 97% 64%, 100% 95%, 0 100%, 3% 76%, 0 56%, 3% 33%);
}
.fan-card[data-layout="snapshot"] .fc-name { font-size: calc(var(--fc-ns, 2em) * .91); }
.fan-card[data-layout="snapshot"] .fc-name span { padding: 0; background: none; }
.fan-card[data-layout="snapshot"] .fc-byline { justify-content: flex-start; }
.fan-card .fc-snap { grid-area: portrait; position: relative; min-width: 0; margin-block: .15em .25em; }
.fan-card .fc-snap .fc-win::after { top: -.32em; right: -.24em; width: 43%; height: .62em; transform: rotate(28deg); }
.fan-card .fc-snap .fc-win, .fan-card .fc-snap .fc-win[data-n] {
  width: 94%; height: auto; overflow: visible; aspect-ratio: 5 / 6; margin: 0 auto; transform: rotate(4deg);
  border-radius: .04em; box-shadow: var(--collage-shadow);
}
.fan-card .fc-snap .fc-pane { background: var(--fc-paper); }
.fan-card .fc-snap .fc-win:has(.fc-imported:not(.fc-fill)) { aspect-ratio: 6 / 5; }
/* The left column starts just below the bio, even when the lead portrait is taller. */
.fan-card[data-layout="snapshot"] .fc-paper:has(.fc-collage-photos) {
  --collage-overlap: .5em;
  grid-template:
    "intro   intro     portrait" max-content
    "photos  .         portrait" minmax(0, 1fr)
    "photos  favorites favorites" auto
    "more    more      more" auto
    "dni     dni       dni" auto
    "credits credits   credits" auto / 37% minmax(0, 1fr) 39%;
  column-gap: 0; isolation: isolate;
}
.fan-card[data-layout="snapshot"] .fc-attrs:has(.fc-collage-photos),
.fan-card .fc-collage-pair:has(> .fc-collage-photos) { display: contents; }
.fan-card .fc-paper:has(.fc-collage-photos) > .fc-head { padding-right: .65em; padding-bottom: .2em; }
.fan-card .fc-paper:has(.fc-collage-photos) > .fc-snap { margin-bottom: 1em; }
.fan-card .fc-collage-pair:has(> .fc-collage-photos) > :is(.fc-favorites-sheet, .fc-empty) { grid-area: favorites; }
.fan-card .fc-attrs:has(.fc-collage-photos) > .fc-boundaries { grid-area: dni; }
.fan-card .fc-collage-photos {
  --print-columns: 2;
  grid-area: photos; align-self: stretch; z-index: 1;
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(min-content, 1fr);
  gap: .15em; min-width: 0; margin: .1em calc(-1 * var(--collage-overlap)) .12em -.38em;
  /* Keep the tilted edges within the blank paper margin on very long cards. */
  overflow: clip; overflow-clip-margin: .22em;
}
.fan-card .fc-collage-photos:has(> :nth-child(3)) { --print-columns: 1; }
.fan-card .fc-collage-photos:has(> :nth-child(3):last-child) {
  grid-template-rows: minmax(min-content, 2fr) minmax(min-content, 3fr);
}
.fan-card .fc-collage-photos > figure {
  --print-tilt: -2deg; --tape-angle: -28deg; --print-tape: #e4c591;
  grid-column: span var(--print-columns); display: grid; grid-template-rows: minmax(.85em, 1fr); grid-auto-rows: max-content;
  min-width: 0; margin: 0;
}
.fan-card .fc-collage-photos > figure:nth-child(3n+2) { --print-tilt: 2deg; --tape-angle: 29deg; --print-tape: #eac5af; }
.fan-card .fc-collage-photos > figure:nth-child(3n) { --print-tilt: -1.5deg; --tape-angle: -15deg; --print-tape: #dacb9a; }
.fan-card .fc-collage-photos > figure:last-child:nth-child(odd) { grid-column: 1 / -1; }
.fan-card .fc-collage-photos > figure:has(figcaption) { grid-template-rows: minmax(3em, 1fr); }
/* In larger sets, let upload credits wrap across the full photo column. */
.fan-card .fc-collage-photos:has(> :nth-child(4)) > .fc-personal-picture,
.fan-card .fc-collage-photos:has(> :nth-child(4)) > .fc-collage-print:nth-child(odd):has(+ .fc-personal-picture) { grid-column: 1 / -1; }
/* Only text contributes its intrinsic height. Fit each print to the space its grid cell receives. */
.fan-card .fc-collage-photos .fc-print-space {
  contain: size; display: grid; min-width: 0; min-height: 0;
}
.fan-card .fc-print-frame { display: block; position: relative; }
.fan-card .fc-collage-photos .fc-print-frame {
  min-width: 0; min-height: 0;
  transform: rotate(var(--print-tilt));
  box-shadow: .09em .18em .25em -.07em rgb(55 40 26 / .32);
}
.fan-card .fc-collage-photos .fc-print-frame::after {
  top: -.1em; left: -.2em; width: 48%; max-width: 2.6em; height: .62em; transform: rotate(var(--tape-angle));
  background: repeating-linear-gradient(8deg, transparent 0 2px, rgb(255 255 255 / .16) 2px 3px), var(--print-tape);
  opacity: .88;
}
.fan-card .fc-collage-photos > figure:nth-child(3n+2) .fc-print-frame::after { left: auto; right: -.18em; }
.fan-card .fc-collage-photos > figure:nth-child(3n) .fc-print-frame::after { left: 10%; top: -.24em; }
.fan-card[data-layout="snapshot"] .fc-pic.fc-imported { padding: 0; background: transparent; }
.fan-card .fc-snap::after {
  content: ""; position: absolute; pointer-events: none; left: -.1em; top: 45%; width: 1.45em; aspect-ratio: 1;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Cg stroke-linejoin='round'%3E%3Cpath d='m18 6 6 11 13-1-8 10 4 13-13-5-10 8 1-14-8-7 12-3z' stroke='%23fffaf0' stroke-width='7' fill='%23fffaf0'/%3E%3Cpath d='m18 6 6 11 13-1-8 10 4 13-13-5-10 8 1-14-8-7 12-3z' stroke='%23704a29' stroke-width='1.5' fill='%23ffd461'/%3E%3C/g%3E%3Cpath d='m17 15-2 7-5 2m25-14 3-4m1 8 5-2' fill='none' stroke='%23a86c39' stroke-linecap='round' stroke-width='2'/%3E%3C/svg%3E") center / contain no-repeat;
}
.fan-card[data-layout="snapshot"] .fc-note {
  margin: .5em 0 0; padding: 0; font-size: 1.04em; line-height: 1.35; transform: none; background: none;
}
.fan-card[data-layout="snapshot"] .fc-attrs { grid-area: details; display: grid; grid-template-columns: minmax(0, 1fr); gap: 0; margin: .8em .1em 0; }
.fan-card[data-layout="snapshot"] ${collageSheets} {
  position: relative; min-width: 0; padding: .8em .78em .75em; background: var(--collage-sheet);
  border-radius: .04em; box-shadow: var(--collage-shadow);
}
.fan-card[data-layout="snapshot"] .fc-favorites-sheet { display: grid; align-self: start; gap: .65em; }
.fan-card .fc-collage-pair:has(> .fc-collage-photos) > .fc-favorites-sheet { padding-left: calc(.78em + var(--collage-overlap)); }
.fan-card[data-layout="snapshot"] ${collageSheets}::before {
  top: -.34em; left: 12%; width: 2.7em; height: .68em; transform: rotate(-6deg);
}
.fan-card .fc-other-favorites { display: contents; }
.fan-card ${splitFavorites} { display: contents; }
.fan-card ${splitFavorites}::before { content: none; }
.fan-card ${splitFavorites} > [data-group="fandom"] { grid-area: favorites; padding-left: calc(.78em + var(--collage-overlap)); }
.fan-card ${splitFavorites} > .fc-other-favorites { grid-area: more; display: grid; gap: .65em; }
.fan-card ${splitFavorites} > .fc-other-favorites::before { left: 16%; transform: rotate(4deg); }
.fan-card[data-layout="snapshot"] .fc-boundaries {
  background: color-mix(in srgb, var(--fc-f1) 18%, var(--collage-sheet));
}
.fan-card[data-layout="snapshot"] .fc-boundaries::before {
  left: auto; right: 12%; transform: rotate(7deg); --collage-tape: color-mix(in srgb, var(--fc-f1) 50%, #e9a38f);
}
.fan-card .fc-snap .fc-personal-picture img {
  border-radius: .05em; box-shadow: var(--collage-shadow);
}
.fan-card .fc-collage-photos .fc-personal-picture img {
  position: absolute; inset: 0; width: 100%; height: 100%; max-height: none; object-fit: cover; border-radius: 0;
}
/* One or two secondary prints keep their source proportions within the space beside the text. */
.fan-card ${wholePrints} .fc-print-space {
  container-type: size; place-items: center;
}
.fan-card ${pairedPrints} { row-gap: .8em; }
.fan-card ${pairedPrints} > figure:first-child .fc-print-space,
.fan-card .fc-collage-photos > figure:only-child:has(figcaption) .fc-print-space { align-items: end; }
.fan-card ${pairedPrints} > figure:last-child .fc-print-space { align-items: start; }
.fan-card ${wholePrints} .fc-print-frame > img {
  position: static; width: auto; height: auto; padding: 0; object-fit: contain;
  max-width: calc(100cqw - .5em); max-height: calc(100cqh - .8em);
}
/* Keep an upload credit directly below the lower print as the neighboring sheet gets longer. */
.fan-card ${pairedPrints}:has(> figure:last-child > figcaption) {
  grid-template-rows: minmax(min-content, 2fr) auto minmax(0, 1fr);
}
.fan-card ${captionedLowerPrint} {
  grid-template-rows: auto auto; align-content: start;
}
.fan-card ${captionedLowerPrint} .fc-print-space {
  contain: inline-size; container-type: inline-size;
}
.fan-card ${captionedLowerPrint} img { max-height: 9em; }
.fan-card .fc-snap .fc-personal-picture .fc-print-frame::after {
  top: -.26em; left: 50%; width: min(52%, 2.2em); height: .58em; transform: translateX(-50%) rotate(-7deg);
}
.fan-card .fc-snap > .fc-personal-picture { width: fit-content; max-width: 90%; margin: 0 auto; }
.fan-card .fc-snap .fc-print-space { display: block; width: fit-content; max-width: 100%; margin-inline: auto; }
.fan-card[data-layout="snapshot"] .fc-label { margin-bottom: .32em; color: var(--fc-ink); }
.fan-card[data-layout="snapshot"] .fc-foot { grid-area: credits; margin-top: .7em; padding: 0 .1em; }

/* The ticket stub has a printed band, a perforated tear line, and a barcode in the footer. */
.fan-card[data-layout="ticket"] .fc-paper { border-top: .45em solid var(--fc-ink); grid-template-columns: 31% minmax(0, 1fr); gap: 0 .95em; grid-template-areas: "win head" "win minis" "note note" "attrs attrs" "foot foot"; }
.fan-card[data-layout="ticket"] .fc-stub { display: contents; }
.fan-card[data-layout="ticket"] .fc-win, .fan-card[data-layout="ticket"] .fc-win[data-n] { grid-area: win; align-self: start; width: auto; height: auto; aspect-ratio: 2 / 3; justify-self: stretch; margin: .35em 0 0 .35em; border-radius: .55em; }
.fan-card[data-layout="ticket"] .fc-minis { grid-area: minis; align-self: end; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .65em; margin-top: .75em; padding: 0 .35em .3em .1em; }
.fan-card[data-layout="ticket"] .fc-head { grid-area: head; align-self: start; margin-top: .25em; text-align: left; }
.fan-card[data-layout="ticket"] .fc-name { font-size: calc(var(--fc-ns, 2em) * .86); }
.fan-card[data-layout="ticket"] .fc-paper > .fc-note { grid-area: note; margin: .95em .25em 0; padding: 0 .2em; }
.fan-card[data-layout="ticket"] .fc-attrs { grid-area: attrs; position: relative; margin-top: 2.75em; }
.fan-card[data-layout="ticket"] .fc-attrs::before { content: ""; position: absolute; left: -.85em; right: -.85em; top: -2.25em; height: 1.4em; pointer-events: none;
  background:
    radial-gradient(circle at 0 50%, var(--fc-f3) 0 .58em, var(--fc-line) .58em calc(.58em + 1.5px), transparent calc(.58em + 2px)) no-repeat,
    radial-gradient(circle at 100% 50%, var(--fc-f1) 0 .58em, var(--fc-line) .58em calc(.58em + 1.5px), transparent calc(.58em + 2px)) no-repeat,
    radial-gradient(circle closest-side, color-mix(in srgb, var(--fc-soft) 70%, transparent) 0 62%, transparent 66%) center / .58em .26em repeat-x; }
.fan-card[data-layout="ticket"] .fc-foot { grid-area: foot; justify-content: flex-start; margin-top: .75em; }
.fan-card .fc-bars { flex: none; width: 6.4em; height: 1.75em; fill: var(--fc-ink); opacity: .82; }

/* The photo strip meets the mobile paper edges. Ticket uses a smaller picture frame. */
@media (max-width: 540px) {
  .fan-card .fc-badge-strip { margin-inline: -.7em; }
  .fan-card[data-layout="ticket"] .fc-paper { grid-template-columns: 28% minmax(0, 1fr); gap: 0 .85em; }
  .fan-card[data-layout="ticket"] .fc-minis { margin-top: .6em; }
  .fan-card[data-layout="ticket"] .fc-paper > .fc-note { margin-top: .7em; }
  .fan-card[data-layout="ticket"] .fc-attrs { margin-top: 2.3em; }
  .fan-card[data-layout="ticket"] .fc-attrs::before { left: -.7em; right: -.7em; top: -1.95em; }
  .fan-card[data-layout="ticket"] .fc-foot { margin-top: .55em; }
}

/* An empty editor frame explains the image picker. The card's normal art returns on export. */
.fan-card .fc-picture-hint { display: none; }
${previewWithoutPictures} .fc-win {
  display: grid; place-items: center; height: auto; min-height: 4.8em; aspect-ratio: auto;
  border-radius: .65em; background: var(--fc-chip);
}
${previewWithoutPictures} .fc-art, ${previewWithoutPictures} .fc-snap::after { display: none; }
${previewWithoutPictures} .fc-snap .fc-win::after { right: 8%; width: 29%; transform: rotate(8deg); }
${previewWithoutPictures} .fc-picture-hint {
  display: block; max-width: 26ch; padding: .9em .6em; color: var(--fc-ink);
  font-size: max(12px, .84em); line-height: 1.4; text-align: center; overflow-wrap: anywhere;
}
@container (max-width: 350px) {
  ${previewWithoutPictures}:is([data-layout="columns"], [data-layout="Two columns"]) .fc-paper {
    grid-template: "head" auto "win" auto "attrs" auto / minmax(0, 1fr);
  }
  ${previewWithoutPictures}[data-layout="snapshot"] .fc-paper {
    grid-template: "intro" auto "portrait" auto "details" auto "credits" auto / minmax(0, 1fr);
  }
  ${previewWithoutPictures} .fc-snap { margin-block-start: 1.2em; }
  ${previewWithoutPictures}[data-layout="ticket"] .fc-paper {
    grid-template: "head" auto "note" auto "win" auto "attrs" auto "foot" auto / minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .fan-card .fc-foil { transition: background-position 1.4s ease; }
  .fan-card:hover .fc-foil { background-position: 88% 88%; }
}
` + personalPictureStyles;
