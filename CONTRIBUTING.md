# Contributing to Chalkbadger

Send the original issue, comment or test. Credit the person who made the observation and link directly to their work. A link and one sentence explaining what it establishes are often enough.

**Report security issues to Chalkbadger through [Stay Safe’s private GitHub form](https://github.com/chalkbadger/stay-safe/security/advisories/new).** Report issues in other products privately to their makers. Keep unpublished findings, credentials, customer data and private settings out of this public repository, including its issues, pull requests and build logs.

| I want to… | Where to start | What to include |
| --- | --- | --- |
| Share an incident | [Open an incident or correction](https://github.com/chalkbadger/chalkbadger.github.io/issues/new?template=01-incident.md) | The original reporter, date, setup and any correction or follow-up |
| Ask for advice | [Ask for advice](https://github.com/chalkbadger/chalkbadger.github.io/issues/new?template=02-advice.md) | The action you want to permit and where the agent should stop |
| Supply evidence | Respond to a finding’s specific request | Your setup, what happened, how you checked and where the workaround stopped working |
| Request a badge | [Describe the claim](https://github.com/chalkbadger/chalkbadger.github.io/issues/new?template=03-assay.md) | The [published claim, tagged release, exact setup and repeatable test](https://github.com/chalkbadger/assay/blob/main/RULES.md#what-we-need-from-a-toolmaker) |
| Contribute an assay | Check Findings → Open tests or propose your own test | Link the plan, code or completed test. Credit the author and whoever ran it. |
| Share a reproduction | Find the result under Badges | Include the assay ID, setup, steps and observation. Matching and different outcomes both help. |
| Challenge a result | Find the result under Badges | Identify the disputed claim and link repeatable evidence within scope. Use the private route for security findings. |

The site prepares a GitHub issue with the relevant public links. Review it and choose whether to post it. Submissions are public. Check the [existing issues](https://github.com/chalkbadger/chalkbadger.github.io/issues) first. A submission enters review and cannot publish directly to the site. Public challenges go to the issuer. For Chalkbadger assays, [the rules](https://github.com/chalkbadger/assay/blob/main/RULES.md#challenges) explain how the reviewer decides and where the decision is recorded.

## Editing the site

Use Node.js 22 or newer. The project has no package dependencies.

```sh
npm test
npm start
```

The first command validates the records, builds the site and tests its navigation and editorial behavior. The second serves the build at [127.0.0.1:4173](http://127.0.0.1:4173/). For an offline review, run `npm run build` and open `preview.html`. Rebuild after changing files.

- Edit public records in [content](content/). Give each distinct report or assay its own finding. Choose a topic and name the observation in the headline. Add only necessary context or clearly labeled analysis. Use the [editor’s guide](OPERATIONS.md#choosing-follow-ups) to select zero to three follow-ups.
- Edit page templates and styling in [site](site/). Keep Findings, Tools, Badges, Warnings, the separate advice button and existing links working on phones and desktops.
- Check the original source and latest reply. In your pull request, explain what a reader can now do differently. Include the affected finding or assay ID and any remaining uncertainty.
- During the public review, run `npm run snapshot` and include the generated root `index.html` in your change. The separate `dist/` and `preview.html` outputs stay local.
