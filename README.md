# Fandom Friends

Fandom Friends helps people in online fandoms introduce themselves with a bio card built from tags, and find fans who share their specific interests. Contact details are shared only when both people agree.

- **Live app:** https://fandom-friends.mit-sdg.dev
- **Final report:** [report/final-report.md](report/final-report.md)
- **Team:** Eric Ni, Samantha Shih, Heyang Ni and Katherine Liu, for MIT 6.1040, Fall 2026

## What you can do

1. **Introduce yourself.** Build a bio card from fandom, character, pairing and activity tags, give any tag a picture, and pick one of six layouts.
2. **Be found.** Publish the bio at a link of your own, and turn on Open to New Friends to appear in Find friends, where fans search by tag.
3. **Connect with consent.** Open someone's bio from Find friends and send a connection request, or choose Interested privately on Match. Once both people agree, each can see the other's contact details.

The app works in English and Simplified Chinese.

## Project documents

| Stage | Documents |
| --- | --- |
| Problem framing (F2, F3) | [Problem framing and ethical analysis](problem-framing-f3.md), revised from the [first version](problem-framing.md) |
| Design (F3) | [Concept design](concept-design.md), with [concept specifications](design/concepts) and [synchronizations](design/compositions) · [Design summary](design-summary.md) · [User journey](user-journey.md) · [Visual design study](fandom-friends-design-study.pptx) |
| Building (F4, F5) | [Development plan](development-plan.md) · [Mentor meetings](mentor-meetings/README.md) |
| User testing (F6) | [Task list](user-testing/task-list.md) · [Study 1](user-testing/study-1.md) · [Study 2](user-testing/study-2.md) · [Summary of lessons](user-testing/lessons.md) |
| Final project (F7) | [Final report](report/final-report.md) |

## Demo recordings

- Alpha, November 23: https://youtu.be/t7EpGaloGN4
- Beta, December 2: https://youtu.be/ouHqA7RGzqY

## Run it locally

You need [Bun](https://bun.sh) 1.4.2, and Docker with Docker Compose to run MongoDB.

```bash
bun install
bun run db:up
bun run dev
```

Open http://localhost:3000. `bun run check` checks types and specifications, and `bun run test` runs the tests. [DEVELOPING.md](DEVELOPING.md) has the details, including the optional `MODERATORS` and `ANTHROPIC_API_KEY` settings.

## Repository layout

| Folder | What it holds |
| --- | --- |
| `src/` | The app: concepts, synchronizations, the server and the web pages |
| `design/` | Concept specifications, synchronization notes and beta feature notes |
| `tests/` | Automated tests for each concept and endpoint |
| `generated/` | Files written by `bun run generate`; never edit them by hand |
| `scripts/` | Database setup and tag catalog tools |
| `user-testing/` | The user study plan, reports and lessons |
| `mentor-meetings/` | Records of our weekly mentor meetings |
| `licenses/` | Licenses for reused code, summarized in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) |
