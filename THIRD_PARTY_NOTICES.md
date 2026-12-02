# Third-party material

Two parts of this project started from other people's code, and the cards show pictures that belong to other people. Everything else was written for Fandom Friends.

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

## Pictures from AniList

The pictures on cards (a series' cover and its characters' portraits) are not in this repository. `src/seed/pictures.ts` holds links to images at [AniList](https://anilist.co), a public anime database, and the browser loads each image from AniList when it draws a card. The server neither copies nor stores them.

The images are official art and belong to their publishers. AniList's [terms of use](https://docs.anilist.co/guide/terms-of-use) allow non-commercial use of its data. Every card that shows one of these pictures also shows the line "Pictures from AniList" with a link.

## Fonts from Google Fonts

The bio card uses five typefaces: Bricolage Grotesque, Caveat, DM Mono, Fraunces, and M PLUS Rounded 1c. They are not in this repository. `src/web/index.html` links to [Google Fonts](https://fonts.google.com), and the browser loads them from there. All five are under the SIL Open Font License 1.1. If they cannot be loaded, the card falls back to fonts already on the device.
