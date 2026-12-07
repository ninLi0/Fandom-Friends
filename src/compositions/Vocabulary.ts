/**
 * The shared vocabulary every page reads: the tags a person can pick and the templates a bio can use.
 *
 * Both lists are public, so reading them requires no session.
 */
import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { each, former, no, whether, where } from "@mit-sdg/sync-engine/language";
import { concepts } from "../concepts.ts";
import { noInput, suggestInput, tagDetailsInput, tagDetailsOutput, tagsOutput, templatesOutput } from "./validators.ts";

const { Grouping, Synonymizing, Tagging, Templating } = concepts;

/**
 * The tags whose name contains the text, each with the main tag it stands for.
 * For a main tag, `main` is the tag itself.
 */
const MatchingTags = former("the tags matching (text) up to (limit)", ({ text, limit }, { tag, name, main, mainName, zhName }) =>
  each(Tagging._suggest({ text, limit }).is({ tag, name }))
    .where(
      Synonymizing._canonical({ item: tag }).is({ canonical: main }),
      Tagging._get({ tag: main }).is({ name: mainName, zhName }),
    )
    .form({ tag, name, main, mainName, zhName }),
);

const SuggestTags = endpoint(
  "/tags/suggest",
  ({ text, limit }) => receive({ text, limit }).then(respond({ tags: MatchingTags({ text, limit }) })),
  { input: { required: ["text"], defaults: { limit: null } }, validators: { input: suggestInput, output: tagsOutput } },
);

const TagParents = former(
  "the direct parent tags of (tag)",
  ({ tag }, { parent, name, zhName }) =>
    each(Grouping._above({ item: tag }).is({ broader: parent, direct: true }))
      .where(Tagging._get({ tag: parent }).is({ name, zhName }))
      .form({ tag: parent, name, zhName }),
);

const Details = endpoint(
  "/tags/details",
  ({ tag, main, picture }) =>
    receive({ tag })
      .where(Synonymizing._canonical({ item: tag }).is({ canonical: main }))
      .then(
        where(Tagging._get({ tag: main }), whether(Tagging._picture({ tag: main }).is({ picture })))
          .then(respond({ picture, parents: TagParents({ tag: main }) }))
          .named("known-tag"),
        where(no(Tagging._get({ tag: main })))
          .then(respond({ error: "TAG_NOT_FOUND" }))
          .named("unknown-tag"),
      ),
  { input: { required: ["tag"] }, validators: { input: tagDetailsInput, output: tagDetailsOutput } },
);

/** Every template, with the one a new bio shows marked as the default. */
const AllTemplates = former(
  "the templates",
  (_input, { template, name, layout, font, palette, isDefault }) =>
    each(Templating._templates({}).is({ template, name, layout, font, palette, default: isDefault })).form({
      template,
      name,
      layout,
      font,
      palette,
      default: isDefault,
    }),
);

const ListTemplates = endpoint(
  "/templates/list",
  () => receive({}).then(respond({ templates: AllTemplates({}) })),
  { input: { required: [] }, validators: { input: noInput, output: templatesOutput } },
);

export const composition = {
  Tags: { MatchingTags, SuggestTags, TagParents, Details },
  Templates: { AllTemplates, ListTemplates },
};
