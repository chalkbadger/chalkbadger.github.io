# Contributing to Chalkbadger

Help someone decide what to let an AI agent do, what to change and what still needs checking. The most useful contribution can be a link to work you have already published.

**Report security issues privately to [Chalkbadger](mailto:mike@chalkbadger.com?subject=Private%20security%20report).** Keep unpublished findings, credentials, customer data and private settings out of this public repository, including its issues, pull requests and build logs.

| I want to… | Where to start | What to include |
| --- | --- | --- |
| Ask for advice | Use the button on a question or tool page | The action you want to permit and where the agent should stop |
| Share an answer | Choose “Share what worked for me” on a question | Your setup, what happened, how you checked and where it stopped working |
| Request a badge | Start on Tools or Badges | The [published claim, tagged release, exact setup and repeatable test](https://github.com/chalkbadger/assay/blob/main/RULES.md#what-we-need-from-a-toolmaker) |
| Contribute an assay | Follow “Contribute an assay” beside an open question or claim | Link the plan, code or completed test. Credit the author and whoever ran it. |
| Share a reproduction | Open a test result and choose “Share a reproduction” | Include the assay ID, setup, steps and observation. Matching and different outcomes both help. |
| Challenge a result | Choose “Challenge a result” on the badge or test | Explain which part of the claim fails within scope. Link evidence someone else can repeat. Use the private route for security findings. |

The site prepares a draft. You choose whether to send it. Public challenges go to the issuer. For Chalkbadger assays, [the rules](https://github.com/chalkbadger/assay/blob/main/RULES.md#challenges) explain how the reviewer decides and where the decision is recorded.

## Editing the site

Use Node.js 22 or newer. The project has no package dependencies.

```sh
npm test
npm start
```

The first command validates the records, builds the site and tests its navigation and editorial behavior. The second serves the build at [127.0.0.1:4173](http://127.0.0.1:4173/). For an offline review, run `npm run build` and open `preview.html`. Rebuild after changing files.

- Edit public records in [content](content/). Use the [editor’s guide](OPERATIONS.md) for publication decisions.
- Edit page templates and styling in [site](site/). Keep the four tabs, the separate advice button and existing links working on phones and desktops.
- Check the original source and latest reply. In your pull request, explain what a reader can now do differently. Include the affected question or assay ID and any remaining uncertainty.
- During the public review, run `npm run snapshot` and include the generated root `index.html` in your change. The separate `dist/` and `preview.html` outputs stay local.
