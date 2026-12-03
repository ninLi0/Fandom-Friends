# Fandom Friends application types

This file lists every concept instance the application assembles and says what
each concept's outside types stand for here.

A person is their account, identified by its username. Wherever another concept
needs a user, owner, publisher, or session subject, the application supplies
that account.

A bio is a draft: one saved version of a person's introduction. Its public
details, tags, look, and whether it is the public one are each kept by a different concept
under that same draft.

The tags are one shared list. Other names for a tag and the broader tags it lies
under are both relations between tags.

A moderator is an account holding the moderator role. Suggested changes and tag
reviews are about tags.

```types
concrete BioItems
  A list of saved bio identities returned by Drafting for coordinated cleanup.

concrete StaffRole
  A role an account can hold. There is one: "moderator", for looking after the shared tags.
```

```instances
instantiate Authenticating

instantiate Sessioning with
  Subject is Authenticating.Account

instantiate Drafting with
  User is Authenticating.Account

instantiate Describing with
  Item is Drafting.Draft
  ItemList is BioItems

instantiate Tagging with
  Item is Drafting.Draft
  ItemList is BioItems

instantiate FandomCataloging

instantiate Synonymizing with
  Item is Tagging.Tag

instantiate Grouping with
  Item is Tagging.Tag

instantiate Templating with
  Item is Drafting.Draft
  ItemList is BioItems

instantiate Publishing with
  User is Authenticating.Account
  Item is Drafting.Draft

instantiate Matching with
  User is Authenticating.Account

instantiate Illustrating with
  Item is Drafting.Draft
  ItemList is BioItems
  Tag is Tagging.Tag

instantiate Contacting with
  Owner is Authenticating.Account

instantiate Granting with
  User is Authenticating.Account
  Role is StaffRole

instantiate Approving with
  User is Authenticating.Account
  Subject is Tagging.Tag

instantiate Reviewing with
  Subject is Tagging.Tag
```
