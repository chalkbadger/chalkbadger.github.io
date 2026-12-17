# Running the Chalkbadger directory

**Ask → Answer → Verify.** Keep one stable question for each decision. Give useful advice when the evidence allows it. Choose the next test by the harm at stake and whether an observation would change the advice.

## Daily editorial review

Run `npm run review` with network access. It compares the [Chalkboard](https://assay.chalkbadger.com/CHALKBOARD.html) and public badge messages with the directory, then looks for unlinked sources in [the original incident list](https://github.com/chalkbadger/stay-safe/blob/main/incidents.md) and [individual reports](https://github.com/chalkbadger/stay-safe/tree/main/incidents). It reads public records without credentials. It writes nothing. Use `npm run review -- --all` for the backlog.

An exit code of 2 means the badge records differ. A 1 means the comparison was incomplete. A 0 means the badge comparison found no differences. Review new leads and corrections by hand. The script cannot detect an edit to an already linked incident, judge equivalence or establish whether a user is affected.

1. **Check the source.** Read the original report and latest replies. Look for a match by source URL, incident ID and the decision at stake. Get permission before quoting private submissions. Only add cleared, redacted public text.
2. **Update the answer.** Credit the contributor. Separate firsthand experience, maker responses, Chalkbadger advice, directly tested claims and related evidence. Include one thing readers can change or check. State what remains uncertain.
3. **Rank the next tests.** Hold the action constant, change one condition and observe the destination. Check that permitted work still succeeds. Record reusable tests with Assay and bring practical local checks back to Stay Safe.
4. **Review and merge.** Group routine edits into one pull request. Run `npm test` and inspect the changed pages. Skip routine publication on quiet days. Review urgent findings the same day and handle withdrawals immediately.

## Which file changes?

| File | Editorial rule |
| --- | --- |
| [questions.json](content/questions.json) | Start with the closest record. Keep the question ID and answer keys stable. Add another source to `also` when the decision matches. Record author, original date, source, setup and outcome. Use `experience` for a contributor’s workaround and `answers` for recommendations. |
| [tools.json](content/tools.json) | Add a stable lowercase key, display name, GitHub repository, focus and open test. Status comes from linked records. |
| [assays.json](content/assays.json) | Add a new numeric reference key and the permanent public ID. Link the issuer, tester, scope, result, evidence, history and challenge route. Keep external badge placements separate. Check the badge message and state against the issuer. |
| [editorial.json](content/editorial.json) | Record substantive updates in `revisions`, newest first. Set `badgeDate` when comparing against the issuer. Review featured lessons and related questions when the advice changes. |
| [warnings.json](content/warnings.json) | Use a permanent ID, affected scope, impact, action, evidence, limits, public source and review date. Set `tool` for a specific product. For a general risk, leave it out and link affected decisions through `related`. |

### When a test arrives

Link the numeric reference under `tests`. Set `tested` only for a direct independent answer to the same question and tool. Use `boundary` for related results. The OpenCode folder question illustrates an experience and advice. The separate tracker assay under the routes question illustrates how to retain a narrower test without claiming a reported incident was reproduced.

The issuer owns the result. Record qualifying reproductions and decisions in the issuer’s dated history. For a credible dispute, pause promotion during review. Mirror cleared public states using `Current`, `Under review`, `Out of date` or `Withdrawn`. Leave the ID and links in place. The site suppresses noncurrent endorsements automatically. For a narrowed claim, review the wording, scope, answer, related advice and featured summary together before restoring a current badge. Each new version needs evidence.

### When a warning changes

Follow [private notice and publication rules](https://github.com/chalkbadger/assay/blob/main/RULES.md#publishing). Publish cleared guidance promptly. A warning can coexist with a badge for a different claim. Distinguish a maker’s reported fix from an independent retest. While older setups remain at risk, keep the warning open, specify those versions and explain which fix was verified. When it can close, set `status` to `Resolved`, add `resolution` and update `checked`. Keep the original ID and evidence.

## Review on GitHub Pages

Branch-based Pages serves the public review at [chalkbadger.github.io](https://chalkbadger.github.io/). Run `npm run snapshot` after any change to content, layout or scripts. Commit the generated root `index.html` with the changes. The workflow compares it with a clean build. The public review requests no indexing. The separate production build in `dist/` has no such directive.

To take the review offline, remove just the root `index.html` from the branch. Leave `site/index.html` in place. The offline `preview.html` still builds locally. Keep DNS and the custom domain unchanged during review.

## Release

- Test the standalone preview on a phone and desktop. Ask a reader who wants to approve every edit to compare Deadstop and agentgateway, explain what the server can still do, and locate the relevant warning and challenge link.
- In a disposable working copy, add a report, contribute a test, change a badge status and resolve a warning. Verify search, featured lessons, tested answers, old links and draft destinations. Keep synthetic records out of public commits.
- The default branch-based Pages job runs Jekyll. The [Jekyll exclusions](_config.yml) keep the source template and editorial data out of that deployment. Its root [robots.txt](robots.txt) stays out of the built site.
- The workflow tests pull requests and main. To launch, first switch **Settings → Pages → Source** to **GitHub Actions**, remove the root review snapshot, then enable the repository variable `PUBLISH_PAGES=true`, and run the workflow on main. Only the static files in `dist/` are published.
- Check the Pages host before changing DNS. Preserve existing routing, verify domain ownership, configure the apex and www redirect, then check HTTPS, old question links, existing Assay report and badge URLs, and the contribution forms. The separate Assay host retains its records and domain.
- If a release fails, disable publishing and restore the previous routing if needed. Revert the faulty change while preserving withdrawals and urgent corrections. Retest before publishing again.
