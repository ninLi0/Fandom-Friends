# Fandom Friends

*Final report for MIT 6.1040 (Software Design), Fall 2026, by Eric Ni, Samantha Shih, Heyang Ni and Katherine Liu. Try the app at https://fandom-friends.mit-sdg.dev.*

## The problem

People in online fandoms share art, write stories, and talk about their favorite books, shows, and games. Take Alice, a fan of the anime *Frieren*. She enjoys drawing two of its characters, Fern and Stark, and wants to find someone who would enjoy trading sketches of them. Her social media bio simply says “anime fan,” so someone with the same interest could visit her profile but still have no idea they had anything to talk about. She followed Bob, intending to connect and become mutuals, but Bob thought Alice was just another follower who was interested in his art, so Bob didn't follow back. 

Alice tries making a separate page for her interests and artwork, with a link to it in her bio. She wants the page to show what she draws and make it clear that messages about sketch swaps are welcome. After looking at other fans’ pages for ideas, she gets stuck deciding what to include and how to lay it out. She leaves the page unfinished, and the details that could help another fan start a conversation never make it onto her profile.

## Our design, and how it changed

We first planned to let an agent automatically generate format, font, and colors for users’ bio cards based on what kind of works the user likes. We changed it to users can select one of the six formats, one of the three fonts, and can choose an arbitrary theme color for the bio card. The original design choice was was intended to address the bad situation that it’s hard to decide how to format one’s bio. For example, if a user likes comedies, the agent will choose a fun font and vibrant colors. The change was because this gives user more sense of control, choosing one out of a few choices is already much easier than formatting everything like positions of pictures text boxes by themselves.

We chose to not have a “like,” “comment,” or “follower count” to users, because the bad situation included that in fandoms, people all follow the big active accounts with lots of followers, and small accounts get ignored. In the “Find Friends” page, we only display the filtered users in time order.

We chose to not have an in-app chat function, because instead of rebuilding a chat app, this is built to serve what chat apps miss, and the chat function can be done in chat apps. Instead, users fill in their social links in their bios, and after a successful match, they reveal their socials to each other and chat on the corresponding platform. In the future we plan to implement a method to share on the corresponding social platform, like a message “We connected via Fandom Friends, say hi?” so the greetings will be easy.

We at first debated over whether to have a mutual matching function, because unlike dating apps where dating profiles stay constant, in fandoms, people’s interests can change quickly and a user who another user previously matched can switch to a new bio and no longer be interested in the overlapping tags. We eventually decided to implement mutual matching because it would be a convenient way for users to meet other people with similar interests, and users can confirm then determine initiation requests.

## The final implementation

Our final implementation of Fandom Friends supports three connected tasks: introducing yourself through your fandom interests, finding people with specific interests in common, and choosing whether to exchange contact information. The web app supports English and Simplified Chinese.

The bio editor lets users build a personal introduction from fandom, character, pairing, and activity tags, alongside a display name and a short description. Users can mark tags as current favorites and choose artwork or upload their own pictures for individual tags. Six card layouts, adjustable fonts, and color choices provide room for personal expression without requiring users to design a card from scratch. A live preview shows the card as they edit it. Users can save multiple bios, allowing them to prepare different introductions while keeping only one public at a time.

Publishing makes the selected bio available at a shareable link. Users separately choose whether to turn on Open to New Friends, which makes their profile discoverable within the app. On Find friends, visitors can combine tags to narrow the results. For example, searching for both “Frieren” and “sketch swaps” finds people whose bios include both interests. Search recognizes alternative names and relationships between tags, so a broader fandom search can also find someone who selected a character from that fandom.

The app offers two ways to connect. On Match, users receive recommendations ordered by shared tags and fandoms, with an explanation of their overlap. They can choose Interested or Pass and undo their most recent choice before moving on. Interest stays private until both people choose Interested. Alternatively, users can open someone’s bio from Find friends and send an explicit connection request, which the recipient can accept or decline. Notifications let users review incoming requests and revisit matches. In either flow, saved social links and Discord usernames become available to the other person only after mutual agreement. Conversations then continue through those external services.

We built the application in TypeScript, using Bun for the server and MongoDB for persistent storage. The implementation separates responsibilities into modules that each manage their own data and actions, such as saving bios, organizing tags, publishing cards, and recording matches. Coordination rules connect these modules into complete workflows and enforce ownership and contact-sharing permissions on the server. Automated tests cover individual modules and interactions through the app’s API. A moderator interface also supports maintaining the shared tag catalog, including correcting names, merging duplicates, and managing relationships between fandoms and characters. 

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
