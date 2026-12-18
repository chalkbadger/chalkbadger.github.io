# Running the Chalkbadger directory

Lead with the person who reported the incident or ran the assay. Give each finding its own page and a concrete headline. Use the framework to assign a topic. Skip summaries that repeat the source.

## Daily editorial review

Run `npm run review` with network access. It compares the [Chalkboard](https://assay.chalkbadger.com/CHALKBOARD.html) and public badge messages with the directory, then looks for unlinked sources in [the original incident list](https://github.com/chalkbadger/stay-safe/blob/main/incidents.md) and [individual reports](https://github.com/chalkbadger/stay-safe/tree/main/incidents). It reads public records without credentials. It writes nothing. Use `npm run review -- --all` for the backlog.

An exit code of 2 means the badge records differ. A 1 means the comparison was incomplete. A 0 means the badge comparison found no differences. Review new leads and corrections by hand. The script cannot detect an edit to an already linked incident, judge equivalence or establish whether a user is affected.

1. **Verify attribution.** Open the original issue or comment and latest replies. Check the reporter’s handle and posting date against the first observation. An issue opener, bot or curator may be relaying someone else’s work. Link the exact comment for a quoted excerpt. Get permission before quoting private submissions. Only add cleared, redacted public text.
2. **Separate the evidence.** Check for duplicates by URL and incident ID. Give distinct reports separate records even when the consequences look similar. Credit subsequent corrections and maker responses in linked references. Keep the original date when updating a record.
3. **Edit for a decision.** Add context only to explain scope, uncertainty or a material update. Reserve Chalkbadger analysis for an inference the evidence supports, such as why a command’s exit code alone cannot tell you whether a request arrived. Cite the observations behind it.
4. **Review and merge.** Group routine edits into one pull request. Run `npm test` and inspect the changed pages. Skip routine publication on quiet days. Review urgent findings the same day and handle withdrawals immediately.

## Choosing follow-ups

Start each finding with `followups: []`. Add at most three entries, each with a `kind` and a specific `label`. Each must change a reader’s decision, offer a comparison that isolates a meaningful difference, or seek a specific observation that could settle an uncertainty. Remove a prompt once it is answered. Sources, corrections and safety notices belong with the finding.

- Use `compare` with a different finding’s ID in `target`. One-time approval and standing editor access make a useful comparison. Sharing a tool name is insufficient.
- Use `test` for an open experiment. For example, keep the Windows checkout and command fixed and vary the timeout. Record which directory the command reports. Prioritize potential harm and whether the result would change the advice.
- Use `worked` for a specific workaround or `evidence` for a missing observation. Reserve `reproduce` and `challenge` for direct assays. Never repeat a destination or add a generic invitation to fill a slot.

## Which file changes?

| File | Editorial rule |
| --- | --- |
| [questions.json](content/questions.json) | One entry per finding. Keep `id` and any `legacy` links stable. Set `kind`, `topic`, `date` and `followups`. Use `refs` for supporting links and `updated` for a substantive change. |
| [tools.json](content/tools.json) | Add a stable lowercase key, display name, GitHub repository and focus. Status comes from linked records. |
| [assays.json](content/assays.json) | Add a numeric key and permanent public ID. Record the issuer, tester, setup, observed result, evidence, history and challenge route. For a table of measured outcomes, add optional `measurements` with a caption, columns and rows. Include a link to the observations. Keep external badge placements separate. Check the badge message and state against the issuer. |
| [editorial.json](content/editorial.json) | Maintain `topics` and `badgeGroups`. Set `badgeDate` when checking the issuer. Ground the `spotlight` comparison in the assay finding IDs listed in `findings`. |
| [warnings.json](content/warnings.json) | Use a permanent ID, affected scope, impact, action, evidence, limits, public source and review date. Set `tool` for a specific product. For a general risk, leave it out and link affected findings through `related`. |

### When a report arrives

For an `Incident`, add `title`, `tool`, issue number `n` and verified handle `by` without @. For a `Research report`, add `title`, `authors`, `label` and `url`. Pair any `quote` with its `quoteUrl`. Use `curated` for the archive link.

### When a test arrives

Create an `Assay` finding with the numeric assay key in `tested`. It inherits the tool, title and original source. Keep the triggering incident separate. A tracker result can illuminate a Razorpay report without establishing what happened at Razorpay. Record reusable tests with Assay and bring practical local checks back to Stay Safe.

The issuer owns the result. Record qualifying reproductions and decisions in the issuer’s dated history. For a credible dispute, pause promotion during review. Mirror cleared public states using `Current`, `Under review`, `Out of date` or `Withdrawn`. Leave the ID and links in place. The site suppresses noncurrent endorsements automatically. For a narrowed claim, review the wording, scope, analysis, follow-ups and spotlight together before restoring a current badge. Each new version needs evidence.

### When a warning changes

Follow [private notice and publication rules](https://github.com/chalkbadger/assay/blob/main/RULES.md#publishing). Publish cleared guidance promptly. A warning can coexist with a badge for a different claim. Distinguish a maker’s reported fix from an independent retest. While older setups remain at risk, keep the warning open, specify those versions and explain which fix was verified. When it can close, set `status` to `Resolved`, add `resolution` and update `checked`. Keep the original ID and evidence.

## Review on GitHub Pages

Branch-based Pages serves the public review at [chalkbadger.github.io](https://chalkbadger.github.io/). Run `npm run snapshot` after any change to content, layout or scripts. Commit the generated root `index.html` with the changes. The workflow compares it with a clean build. The public review requests no indexing. The separate production build in `dist/` has no such directive.

To take the review offline, remove just the root `index.html` from the branch. Leave `site/index.html` in place. The offline `preview.html` still builds locally. Keep DNS and the custom domain unchanged during review.

## Release

- Test the standalone preview on a phone and desktop. Ask a reader who wants to approve every edit to compare Deadstop and agentgateway, explain what the server can still do, and locate the relevant warning and challenge link.
- In a disposable working copy, add a report, contribute a test, change a badge status and resolve a warning. Verify search, topic filters, bylines, the spotlight, old links and draft destinations. Check Reports (`#questions/reports`), Assays (`#questions/tested`) and Open tests (`#questions/unanswered`, only findings with a `test` follow-up). Keep synthetic records out of public commits.
- The default branch-based Pages job runs Jekyll. The [Jekyll exclusions](_config.yml) keep the source template and editorial data out of that deployment. Its root [robots.txt](robots.txt) stays out of the built site.
- The workflow tests pull requests and main. To launch, first switch **Settings → Pages → Source** to **GitHub Actions**, remove the root review snapshot, then enable the repository variable `PUBLISH_PAGES=true`, and run the workflow on main. Only the static files in `dist/` are published.
- Check the Pages host before changing DNS. Preserve existing routing, verify domain ownership, configure the apex and www redirect, then check HTTPS, old question links, existing Assay report and badge URLs, and the contribution forms. The separate Assay host retains its records and domain.
- If a release fails, disable publishing and restore the previous routing if needed. Revert the faulty change while preserving withdrawals and urgent corrections. Retest before publishing again.
