# Contributing to chalkbadger

You can [write a public GitHub issue with chalkbadger](https://github.com/chalkbadger/chalkbadger.github.io/issues/new/choose) or [suggest work from your own repository](https://chalkbadger.com/#suggest). If the work already exists, leave it where you maintain it. Link to the original issue, exact comment, tagged release or file at a specific commit. Say what it shows and who deserves credit.

**Report vulnerabilities privately.** Use [Stay Safe’s private GitHub form](https://github.com/chalkbadger/stay-safe/security/advisories/new) for chalkbadger. Report vulnerabilities in other products privately to their makers. Keep unpublished vulnerabilities, credentials, customer data and private settings out of public submissions and linked files.

## Where to post

Check [existing submissions](https://github.com/chalkbadger/chalkbadger.github.io/issues) first. If someone has already reported the same thing, add your observation to that issue.

| Contribution | What helps us review it |
| --- | --- |
| [Report an incident or correction](https://github.com/chalkbadger/chalkbadger.github.io/issues/new?template=01-incident.md) | Describe what you observed, when it happened and which tool and setting were involved. For a correction, identify the finding. |
| [Ask for advice or share experience](https://github.com/chalkbadger/chalkbadger.github.io/issues/new?template=02-advice.md) | Explain what you want the agent to do and where it should stop. |
| [Propose an assay or share a reproduction](https://github.com/chalkbadger/chalkbadger.github.io/issues/new?template=03-assay.md) | Give the claim or assay ID, setup, steps and any result. Matching and different outcomes both help. |
| [Request a badge](https://chalkbadger.com/#propose) | Include the [published claim, tagged release, exact setup and repeatable test](https://github.com/chalkbadger/assay/blob/main/RULES.md#what-we-need-from-a-toolmaker). |
| [Suggest work in another repository](https://github.com/chalkbadger/chalkbadger.github.io/issues/new?template=04-link.md) | Link the public work and explain which finding it supports, changes or adds. Credit the original reporter, author and tester as applicable. |
| [Challenge a result](https://chalkbadger.com/#badges) | Choose the assay and challenge it with the issuer. Identify the disputed claim and include repeatable evidence or a link to it. |

[Contribute on the site](https://chalkbadger.com/#participate) to prepare a GitHub draft with the relevant links. You decide whether to post it. We review submissions before publishing and credit the original contributors. [Assay’s challenge rules](https://github.com/chalkbadger/assay/blob/main/RULES.md#challenges) explain where decisions are recorded.

## Writing a warning

Link the original incident and credit the reporter. Distinguish their observations from what chalkbadger added, what we checked ourselves and what remains unverified. For a warning based on a controlled test, link the originating assay and name its tester. Follow the [warning evidence guide](OPERATIONS.md#credit-and-evidence-for-warnings) before publication.

## Editing the site

Use Node.js 22 or newer. The project has no package dependencies.

```sh
npm test
npm start
```

The first command validates the records, builds the site and tests its navigation and editorial behavior. The second serves the build at [127.0.0.1:4173](http://127.0.0.1:4173/). For an offline review, run `npm run build` and open `offline.html`, a single file that uses the older `#` addresses. Rebuild after changing files.

- Edit public records in [content](content/). Give each distinct report or assay its own finding. Choose a topic and name the observation in the headline. Add only necessary context or clearly labeled analysis. Use the [editor’s guide](OPERATIONS.md#choosing-follow-ups) to select zero to three follow-ups.
- Edit page templates and styling in [site](site/). Keep Research, Builders (with its warnings, tools and badges sections), About, the separate advice button and existing links working on phones and desktops.
- Check the original source and latest reply. In your pull request, explain what a reader can now do differently. Include the affected finding or assay ID and any remaining uncertainty.
- Edit the source (`site/`, `content/`), never the generated pages. Run `npm run snapshot` and include what it regenerates in your change: the root `index.html`, `sitemap.xml`, `assets/` and one folder per page (`research/`, `findings/<id>/`, `warnings/<id>/`, `tools/<id>/` and the rest). The separate `dist/`, `public/`, `offline.html` and `preview.html` outputs stay local.
- After adding or changing a warning, tool or test, run `npm run cards` (Python 3 with Pillow) to regenerate its link-preview card in `cards/`, and commit the cards. `npm test` fails when a card is missing.
