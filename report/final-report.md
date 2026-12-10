# Fandom Friends

*Final report for MIT 6.1040 (Software Design), Fall 2026, by Eric Ni, Samantha Shih, Heyang Ni and Katherine Liu. Try the app at https://fandom-friends.mit-sdg.dev.*

## The problem

People in online fandoms share art, write stories, and talk about their favorite books, shows, and games. Take Alice, a fan of the anime *Frieren*. She enjoys drawing two of its characters, Fern and Stark, and wants to find someone who would enjoy trading sketches of them. Her social media bio simply says “anime fan,” so someone with the same interest could visit her profile but still have no idea they had anything to talk about.

Alice tries making a separate page for her interests and artwork, with a link to it in her bio. She wants the page to show what she draws and make it clear that messages about sketch swaps are welcome. After looking at other fans’ pages for ideas, she gets stuck deciding what to include and how to lay it out. She leaves the page unfinished, and the details that could help another fan start a conversation never make it onto her profile.

## Our design, and how it changed

<!-- To be written: our design choices, and how they changed along the way. -->

## The final implementation

<!-- To be written: what we built and how. -->

## What user testing revealed, and how we improved it

To see how Fandom Friends worked for someone other than us, we ran two user studies with people outside the class. Each participant worked through a short scenario, building and publishing a bio, looking for other fans by tag, and following up on a match, and told us what they were thinking as they went.

The core of the app held up well. One participant described making a card as straightforward. The other filtered a *Frieren* search down to fans of Fern, picked someone because they "also like Frieren and Fern," and found the new-match notice "pretty intuitive." The problems we did find fell into five issues:

| Issue | Severity |
| --- | --- |
| A star marks favorites and also controls pictures | Major |
| Sharing uses three verbs (claim, display, publish) for one goal | Moderate |
| No way to reach a fan found in search, or one you passed | Major |
| New matches are out of sight on Match | Moderate |
| Contact options assume Discord or a web link | Moderate |

Most of these had simple fixes. Match now has a "New matches" link at the top, the sharing steps say "Publish" throughout instead of three different verbs, and contact links show each site's logo. We also moved sign-up errors under the field they belong to. Two of the issues, though, changed how we thought about the design.

**Pictures and stars.** We had used the star for two things: marking a favorite tag, and unlocking the option to upload your own picture for it. To one participant, the star looked like a sign that something was already selected, and they couldn't find the upload option until we pointed to it. They suggested a menu on each tag instead, and that is what we built. Clicking any tag now opens a small panel where you can pick artwork or upload your own, and marking the tag as a current favorite is a separate checkbox.

**Reaching someone you found.** You could only show interest in someone on the Match page, where suggestions come one at a time. But both participants found a person they liked through Find friends and expected to act right there. One of them opened a fan's bio, found no way to connect, and went back and forth between pages looking for one. For them, opening someone's bio was already the choice. Now a signed-in fan can send a connection request straight from someone's bio, and contact details are still shared only once the other person accepts. The rule that both people must agree stayed the same; what changed is where you can start.
