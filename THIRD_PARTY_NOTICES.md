# Third-party material

Two parts of this project started from other people's code, the prefilled fandoms come from Wikidata, and the cards show pictures that belong to other people. Everything else was written for Fandom Friends.

## ConceptBox (MIT License)

The Sessioning concept comes from [MIT SDG's ConceptBox](https://github.com/mit-sdg/conceptbox). Copyright (c) 2026 Eagon Meng. The full notice is in [licenses/ConceptBox.txt](licenses/ConceptBox.txt).

| Local file | Changes |
| --- | --- |
| `design/concepts/Sessioning.md` | Adds subject-wide session revocation with `endAll`. |
| `src/concepts/Sessioning/Sessioning.ts` | Adds `endAll` to revoke every session for one subject. |
| `src/concepts/Sessioning/registry.ts` | New: registers the concept with an account as its subject. |

## Sync Engine examples (Apache License 2.0)

Sign-in started from the message-board example shipped inside `@mit-sdg/sync-engine` 1.2.0. Copyright 2026 Barish Namazov and Eagon Meng. The license is in [licenses/sync-engine-LICENSE.txt](licenses/sync-engine-LICENSE.txt) and its notice file in [licenses/sync-engine-NOTICE.txt](licenses/sync-engine-NOTICE.txt).

| Local file | Changes |
| --- | --- |
| `design/concepts/Authenticating.md` | Reworded; adds a retryable deletion lifecycle and reserved deleted usernames. |
| `src/concepts/Authenticating/Authenticating.ts` | Stores accounts in MongoDB instead of memory, handles two registrations of one username at the same moment, lets a test lower the cost of password hashing, and adds a retryable deletion lifecycle that removes the password verifier while reserving the username. |
| `src/concepts/Authenticating/registry.ts` | Imports the specification from this project's design folder. |
| `src/compositions/Sessions.ts`, `design/compositions/Sessions.md` | Uses this project's Sessioning (`start`, `use`, `end`) and answers with a username. |
| `src/compositions/validators.ts` | Keeps the helper functions and the four sign-in validators; every other validator is new. |
| `src/host/http-policy.ts` | Keeps the shape of the cookie policy; the refusal table and sentences are new. |

The framework itself (`@mit-sdg/sync-engine`, `@mit-sdg/sync-engine-http`) and the MongoDB driver are ordinary dependencies listed in `package.json`.

## Picture uploads and bio export

PNG export uses [html-to-image](https://github.com/bubkoo/html-to-image), version 1.11.13,
under the MIT License, copyright 2017–2025 W.Y. It is bundled into the browser;
the complete notice is in [licenses/html-to-image.txt](licenses/html-to-image.txt).
Uploaded raster images are decoded and normalized on the server using
[Sharp](https://sharp.pixelplumbing.com/), version 0.34.5, an Apache-2.0 dependency
listed in `package.json`. These packages are used as dependencies, not modified.

## Tag review with Claude

The optional tag review calls Claude through the
[Anthropic TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript)
(`@anthropic-ai/sdk`), version 1.14.0, under the Apache License 2.0. It is a
dependency listed in `package.json`, not modified. It runs only when the server
has `ANTHROPIC_API_KEY`, and it sends only the tag list, never anything about people.

## Pictures from AniList

The pictures on cards (a series' cover and its characters' portraits) are not in this repository. `src/seed/pictures.ts` holds links to images at [AniList](https://anilist.co), a public anime database, and the browser loads each image from AniList when it draws a card. The server neither copies nor stores them.

The images are official art and belong to their publishers. AniList's [terms of use](https://docs.anilist.co/guide/terms-of-use) allow non-commercial use of its data. Every card that shows one of these pictures also shows the line "Pictures from AniList" with a link.

The image picker can also search AniList for a bio's own picture. `src/catalog/anilist.ts` sends only the search text, or the chosen entry's id, to AniList's public API (`graphql.anilist.co`) and leaves out works marked adult. As with the starter pictures, the app keeps only a link to the image and the entry's page, and a card that shows one also shows "Picture from AniList" with a link to that page.

## Fandoms and characters from Wikidata

`src/seed/prefilled-fandoms.json` holds 149 fandoms and 1,784 characters, with their names, other names, and a qualifier such as "Manga series, 1999". `scripts/prefill-fandoms.ts` took them from [Wikidata](https://www.wikidata.org). The editor's fandom and character search also asks Wikidata. Wikidata's data is available under [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing).

## Pictures from Wikimedia Commons

Fandom pictures found through Wikidata, and artwork chosen in the image picker, are files on [Wikimedia Commons](https://commons.wikimedia.org). Like the AniList pictures, they are not in this repository: the app keeps a link to the image, the file's page, and its credit, and the browser loads each image from Wikimedia. `src/catalog/commons.ts` accepts only files in the public domain or under CC0, or under CC BY or CC BY-SA with a named author. A card that shows one also shows its credit and license, with a link to the file's page and, when there is one, to the license.

## Fonts from Google Fonts

The bio card uses five typefaces: Bricolage Grotesque, Caveat, DM Mono, Fraunces, and M PLUS Rounded 1c. They are not in this repository. `src/web/index.html` links to [Google Fonts](https://fonts.google.com), and the browser loads them from there. All five are under the SIL Open Font License 1.1. If they cannot be loaded, the card falls back to fonts already on the device.

## Chinese typography

The local Fandom Han Sans, Serif, and Mono families contain Simplified Chinese outlines from Adobe’s [Source Han Sans](https://github.com/adobe-fonts/source-han-sans/tree/a4f7cf94edfb9d7ffbdfc4841de276358bd7e0f2/SubsetOTF/CN), [Source Han Serif](https://github.com/adobe-fonts/source-han-serif/tree/7889f11bf31170b5d092a083b357c8c8130f89e0/SubsetOTF/CN), and [Source Han Mono](https://github.com/adobe-fonts/source-han-mono/tree/4f24ea1fe8cfd63479ce64b318c78926d194e811). Each uses Adobe’s original Regular and Bold designs. The application distributes renamed WOFF2 subsets covering GB 2312 level-one characters, Chinese interface and catalog text, Latin letters, and punctuation. The subsets retain the SIL Open Font License 1.1. The complete license and upstream copyright notices ship with the fonts in [OFL.txt](src/web/fonts/OFL.txt).

The browser loads each weight in two parts. The first contains interface and starter characters. The second supplies the remaining common characters when needed. To regenerate these files, place the Regular and Bold `SourceHanSansCN`, `SourceHanSerifCN`, and `SourceHanMonoSC` OTFs from the linked Adobe revisions in one directory. For Mono, use the upright SC fonts in `Regular/OTC` and `Bold/OTC`. Run `uv run --with fonttools==4.69.1 --with brotli python scripts/subset-han-fonts.py /path/to/original-otfs`. The server serves the resulting files directly.
