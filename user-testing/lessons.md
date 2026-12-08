# F6 summary of lessons

Each issue lists what we saw in the two studies, why it happens, and possible fixes. Severity follows the P5 scale. A minor issue adds friction the participant recovers from alone. A critical issue stops them until the facilitator helps. Study 1 timestamps refer to the same participant’s original voice memo and narrated screen recording.

| Issue | Level | Severity |
| --- | --- | --- |
| 1. Choosing and checking the pictures on a bio | Conceptual (picture controls), physical (preview and export) | Major for picture controls and export, minor for preview |
| 2. Sharing a bio uses three verbs for one goal | Linguistic | Moderate |
| 3. You can't show interest in a fan from search or one you passed | Conceptual | Major |
| 4. After a match, the way to reach out is out of sight | Physical | Moderate |
| 5. Contact options assume Discord or a web link | Conceptual | Moderate |

## 1. Choosing and checking the pictures on a bio

**Choosing pictures · Conceptual, major.** The star does two jobs. In study 2 the participant needed help to find upload, and in study 1 the participant could not get their photo into the main spot.

**What we saw.** In study 2 the participant found picture upload only after the facilitator pointed to the star. They read the star as a mark that something was already chosen, and noticed that starring one tag removed the pictures of the others. In study 1 the participant starred the series while adding a photo, then tried other layouts to move the photo to the top, but the Frieren artwork kept the main spot.

**Why it happens.** The star marks a favorite, but it also controls pictures. Only starred tags get an Image button, and once any tag is starred, the card shows pictures from starred tags only. The card then orders pictures by tag group, fandoms first, so a person cannot choose which picture leads. The rule is explained in one help sentence above the tag search, which is easy to skip.

**Possible fixes.** Give every tag its own picture action, such as an Image button or a menu on the tag, as the study 2 participant suggested. Keep the star for emphasis only, and let people choose which pictures the card shows and which one leads.

**Checking the preview · Physical, minor.** When the study 1 participant changed layouts and fonts, they had to scroll away from the controls to see the effect. They could keep editing, but comparing two choices meant remembering the first. They asked for the preview to stay visible. Test a compact preview beside the controls on desktop and a collapsible one that keeps the editor’s scroll position on a phone. (Screen 00:57–01:41.)

**Checking the exported PNG · Physical, major.** The study 1 participant opened their downloaded card and pointed out that the collage visible in the editor was largely blank in the PNG. The download succeeded, but they could not share the card as designed. An image can display in the browser and still fail to embed during export. The specific cause in this recording is unknown. Retest the same mix of pictures against the preview on the build containing the export change in commit `11e751f`. If a picture still fails, identify it and offer a retry or a clearly labeled partial export. (Screen 00:40 and 01:49–02:08.)

## 2. Sharing a bio uses three verbs for one goal

**Linguistic, moderate.** Both participants hesitated over the sharing steps, then finished them.

**What we saw.** In study 2 the participant asked "How do I claim?" and was unsure what displaying the bio meant. In the debrief they said the handle step and the display step sat "on top of each other" and would be clearer apart. In study 1 the participant said they sent their link before publishing the bio. An unsaved-changes warning later brought them back to save. What their friend could see when the link arrived remains unverified. In the replay they asked for clearer wording around sharing and “扩列,” the Chinese discovery label. (Memo 04:18–06:28, screen 04:45–05:23.)

**Why it happens.** The sharing panel says publishing makes a bio readable, asks people to "Claim this handle," offers "Save & display this bio," and ends with "Unpublish public bio." Claiming, displaying and publishing all serve one goal, a link to share, but read as three separate actions in one box. The link also appears as soon as a handle is claimed, so it can be sent before it leads anywhere.

**Possible fixes.** Use one verb, such as Publish, everywhere. Show choosing the handle and publishing as numbered steps, or ask for the handle the first time someone publishes. State whether a visitor can read the card now and offer to copy its link once it is public. For discovery, try “让其他同好在搜索中找到我” (“Let other fans find me in search”). Test whether a participant can predict both what a signed-out friend sees at the link and what a second account finds in search.

## 3. You can't show interest in a fan from search or one you passed

**Conceptual, major.** Both participants tried to act on a fan they had found and could not. In study 2 the session had to continue with a different account.

**What we saw.** In study 1 the participant opened a profile from search, found no way to connect, and wondered whether the person had turned off discovery. They went back and forth between Find friends and Match looking for the action. They eventually expressed interest in a different fan. Their original goal of connecting with the person they found remained unresolved. (Memo 09:15–10:13, screen 06:58–07:47.) In study 2 the participant picked a fan they liked in Find friends, then wanted to do more than read the bio, such as follow them. On Match they passed the team account and could not get back to it, and asked for "a history page."

**Why it happens.** Interest can be shown only on Match, one suggestion at a time and in the app's order. Search results and public bios have no actions. Once someone is passed, Match never suggests them again, and Undo reverses only the latest choice.

**Possible fixes.** Let eligible fans express interest directly from a search result or public bio. Explain that the choice stays private until both people are interested, at which point they can see each other’s shared contact details. Add a list of passed people with an undo for each, using the server’s existing action for undoing a specific Pass.

## 4. After a match, the way to reach out is out of sight

**Physical, moderate.** The study 2 participant noticed the match, but the facilitator pointed them to the contact details.

**What we saw.** In study 2, after the new match, the facilitator pointed the participant to its note and to the "Edit your contact details" button, which they said "just seems off." In the debrief they said the matches would be hard to find "unless you purposely scrolled."

**Why it happens.** On Match, matches and the contact details button sit below the current suggestion, so they are off-screen while someone decides.

**Possible fixes.** Show new matches at the top of Match or under their own tab with a count. Put the contact details prompt inside the matches section.

## 5. Contact options assume Discord or a web link

**Conceptual, moderate.** No one was blocked, but the options did not match how participants wanted to be reached.

**What we saw.** In study 1 the participant wanted to enter a WeChat, QQ or Xiaohongshu ID without a profile URL. They raised this again while looking at the Discord field. (Memo 05:07–05:51, screen 05:31–05:52.) They also said they would have preferred to message a match inside the app. In study 2 the participant expected the highlighted Discord name to open Discord.

**Why it happens.** Contact details accept only up to five HTTPS profile links and one Discord username. Apps such as WeChat and QQ identify people by account ID rather than a web address. The Discord row is styled like a link but only copies the username.

**Possible fixes.** Let people add a labeled account ID for any app, with a copy button, next to their links. Keep handles and links visible only to their owner and mutual matches. Test whether someone can save a fictional WeChat ID and a match can retrieve it without putting it on the public bio. Let the Discord row open an invite link when the person provides one. Messaging inside the app after a match is a larger option.

[Task list](task-list.md) · [Study 1 report](study-1.md) · [Study 2 report](study-2.md)
