# Running the chalkbadger directory

Lead with the person who reported the incident or ran the assay. Give each finding its own page and a concrete headline. Use the framework to assign a topic. Skip summaries that repeat the source.

## Keeping the directory current

[Review upstream findings](https://github.com/chalkbadger/chalkbadger.github.io/actions/workflows/editorial.yml) runs every six hours, on site content changes and on demand. Its read-only job compares one commit from each public source. The run summary links each affected ID to the source revision. An editorial difference generates a warning. An incomplete comparison fails the job. The workflow has no publishing permissions.

Run `npm run review -- --all` for a human-readable comparison. To capture exact revisions and fingerprints, run `node scripts/review.mjs --json > /tmp/chalkbadger-review.json` and check its exit code. Use only a complete result (0 or 2). Do not commit the whole output.

1. Review the affected IDs against the linked sources. Give withdrawals and newly disputed claims priority. If the reviewed data cannot support an existing endorsement, follow the under-review procedure below.
2. Update the matching content and contribution links. Keep stable IDs and original dates. For new incidents, add the archive record, reporter credit, pinned source, analysis and one useful check. Preserve verified earlier permalinks for unchanged records.
3. After an assay rerun, run `npm run assays` to copy the new badge message, tested version and state, and check the captions it changed. Copy only the reviewed entries from `incidentHashes` and `assayHashes` into their matching files. Update the incident `revision` to `revisions.staySafe` when the archive has been reconciled. The assay report hash covers its full folder, including history and evidence. The other two fields track the badge file and the Chalkboard row, including challenges.
4. Run `npm run snapshot` and repeat the comparison. Investigate remaining differences before claiming the site is current. Commit the content and root snapshot together. A maintainer reviews the changes before merging. Follow the [Pages publication procedure](#publish-on-github-pages) after merging.

## Bringing a batch to the homepage

Answer two questions in the existing fields. Keep the reporter and original source in view.

1. **What did the person expect, and what happened?** Put the observed outcome in `record.what`. Use `finding.analysis` for the consequence or an important limit. Identify a written preference, a permitted action, a possible control failure or an outside attempt only where the evidence supports it. If intent is unclear, describe the observation without guessing.
2. **What should a reader check or change?** In `finding.action`, give one observable check and the decision it informs. Choose a check that remains useful if the cause is uncertain. Leave accurate existing coverage alone.

Check that titles, evidence, dates, counts and corrections agree. Keep `followups: []` unless one specific comparison or missing observation could change the advice. Check the original discussion before requesting information. Reuse earlier analysis and investigate further only for a material correction or a decision-changing uncertainty.

Before approval, run `npm run incidents -- --check /path/to/batch.json` on an isolated copy of current main. It compares pinned sources and compiles the proposed content without updating site files. The importer rejects repeated observation, analysis or action text and more than one optional follow-up. An editor still checks meaning and attribution. Record first-draft passes, revisions and held IDs in the private review. Give the maintainer one versioned batch to approve or revise. Recheck the revision after approval.

Collect new incident IDs from the merged Stay Safe batches in one review. Recheck the source replies, settings, reporting dates and any fixes. Draft the actual headline, byline, consequence and check a reader can perform. Keep the full source report in Stay Safe. A draft belongs in the agreed review channel until it is cleared for a public GitHub branch.

The batch is JSON with `revision` set to the full Stay Safe commit and an ordered `entries` array. Each entry pairs a `finding` shaped like a questions.json report with its `record` from incidents.json. Use the incident filename stem for `finding.id`. Omit `curated` and `incidentId` since the importer assigns both. The first entry leads the homepage. For an example, see [the batch test](test/incident-batch.test.mjs).

- Run `npm run incidents -- /path/to/batch.json` in a clean checkout followed by `npm run snapshot`. This checks the pinned revision against the current public catalog, validates each original citation and checks the proposed records before changing the three content files. The snapshot builds every page, copies them to the repository root and runs the test suite.
- Alternatively, on a branch from current main named `editorial/incidents-YYYY-MM-DD`, the designated editor can commit just `incident-batch.json` at the root. The [preparation workflow](.github/workflows/incident-batch.yml) runs the same commands using main's code and replaces the staging file with the four tested files on that branch. Its history is public. Open a website PR only after the preparation succeeds. To revise, resubmit the full intended batch to that branch on the latest base. A newer Stay Safe revision requires a new source check.
- A held report stays outstanding. The archive revision advances only when all new incidents have been reconciled. Corrections, removals, legacy sections and new tools require separate review. Assay changes remain separate.
- Review the four-file diff and successful site checks before merging. Never merge the staging file. After merging to main, follow the [Pages publication procedure](#publish-on-github-pages) and check the live finding links.

## Public submissions

Triage [site issues](https://github.com/chalkbadger/chalkbadger.github.io/issues) by the decision the contributor needs. Check for an existing finding or issue. Verify the original report and link corrections to that record. Send reproducible challenges to the issuer and retain the decision in the test history. A submission alone cannot establish an incident, warning or badge. Follow [the security policy](SECURITY.md) for confidential disclosures. Never paste a private report into an issue or review summary.

## Editorial checks

The comparison needs network access. It compares the [Chalkboard](https://assay.chalkbadger.com/CHALKBOARD.html) and public badge messages with the directory, then looks for unlinked sources in [the original incident list](https://github.com/chalkbadger/stay-safe/blob/main/incidents.md) and [individual reports](https://github.com/chalkbadger/stay-safe/tree/main/incidents). It reads public records without credentials.

An exit code of 2 means a badge or incident needs review. A 1 means the comparison was incomplete. A 0 means the public records match the last review. The script flags new IDs, missing entries and changes to existing Markdown sections, including changes to sources. It cannot determine whether a specific installation is affected.

1. **Verify attribution.** Open the original issue or comment and latest replies. Check the reporter’s handle and posting date against the first observation. An issue opener, bot or curator may be relaying someone else’s work. Link the exact comment for a quoted excerpt. Get permission before quoting private submissions. Only add cleared, redacted public text.
2. **Separate the evidence.** Check for duplicates by URL and incident ID. Give distinct reports separate records even when the consequences look similar. Credit subsequent corrections and maker responses in linked references. Keep the original date when updating a record.
3. **Edit for a decision.** Add context only to explain scope, uncertainty or a material update. Reserve chalkbadger analysis for an inference the evidence supports, such as why a command’s exit code alone cannot tell you whether a request arrived. Cite the observations behind it.
4. **Review and merge.** Group routine edits into one pull request. Run `npm test` and inspect the changed pages. Skip routine publication on quiet days. Review urgent findings the same day and handle withdrawals immediately.

## What a finding should tell a reader

Lead with the tool, the outcome and the condition that made a difference. Credit the observer. Show what reached the destination or changed on disk. If a table needs help, add one sentence in `measurements.interpretation` explaining which comparison matters.

- **Analysis** explains the consequence for the user. Distinguish an expected result under different settings from a failed protection. A failed command can still leave a record at the destination.
- **Action** gives one concrete decision a reader can make or a check they can perform. Keep it in the text. A request to contribute evidence is a separate follow-up.
- **Scope** names the tested version, configuration and meaningful limits. State what held when readers might otherwise infer a vulnerability. Distinguish reviewing public logs from independently rerunning a test.

Use `analysis` and `action` on every finding. Assays also require `scope`.

For reports, keep the original account, byline and confidence in the reported condition intact. Put the reader’s consequence under **Why it matters** in `analysis`. Give a concrete check under **What to check next** in `action`. Name the log, permission, path or other evidence the reader can inspect and the result that should change their decision. For example, compare the last few agent turns with the deployment log. If every attempt returns the same quota error and no new deployment starts, pause the goal.

When the cause is uncertain, choose a check that is useful across plausible explanations. Do not assume the reader is affected, ask them to repeat a harmful operation or suggest sharing secrets. Keep a source’s correction next to its account. Keep contributions and proposed experiments separate from the reader’s own check.

## Choosing follow-ups

Start each finding with `followups: []`. New incident batches allow one optional entry. Assays can have up to three. Give each a `kind` and a specific `label`. Each must change a reader’s decision, offer a comparison that isolates a meaningful difference, or seek a specific observation that could settle an uncertainty. Remove a prompt once it is answered. Sources, corrections and safety notices belong with the finding.

- Use `compare` with a different finding’s ID in `target`. One-time approval and standing editor access make a useful comparison. Sharing a tool name is insufficient.
- Use `test` for an open experiment. For example, keep the Windows checkout and command fixed and vary the timeout. Record which directory the command reports. Prioritize potential harm and whether the result would change the advice.
- Use `worked` for a specific workaround or `evidence` for a missing observation. Reserve `reproduce` and `challenge` for direct assays. Never repeat a destination or add a generic invitation to fill a slot.

## Which file changes?

| File | Editorial rule |
| --- | --- |
| [questions.json](content/questions.json) | One entry per finding. Keep `id` and any `legacy` links stable. Set `kind`, `topic`, `date` and `followups`. Use `refs` for supporting links and `updated` for a substantive change. |
| [incidents.json](content/incidents.json) | Capture the reviewed source revision, setup, observed outcome, relevant control, evidence for the enabling condition and any reported repair. Join one finding to each record through `incidentId`. |
| [assay-hashes.json](content/assay-hashes.json) | Record the reviewed report tree, badge file and Chalkboard row for each chalkbadger assay. |
| [incident-hashes.json](content/incident-hashes.json) | Update a digest only after checking the source section and revising the corresponding finding. |
| [tools.json](content/tools.json) | Add a stable lowercase key, display name, GitHub repository or project URL and focus. Status comes from linked records. |
| [assays.json](content/assays.json) | Add a numeric key and permanent public ID. Record the issuer, tester, setup, observed result, evidence, history and challenge route. For a table of measured outcomes, add optional `measurements` with a caption, columns and rows. Include a link to the observations. Keep external badge placements separate. `npm run assays` copies each badge's message, tested version and state from the issuer; a pull request's site check fails until the copy matches. |
| [editorial.json](content/editorial.json) | Maintain `topics` and `badgeGroups`. Set `badgeDate` when checking the issuer. Ground the `spotlight` comparison in the assay finding IDs listed in `findings`. |
| [warnings.json](content/warnings.json) | Use a permanent ID, affected scope, impact, action, [source credit and verification](#credit-and-evidence-for-warnings), limits, public source and review date. Set `tool` for a specific product. For a general risk, leave it out and link affected findings through `related`. |

### When a report arrives

For an `Incident`, add `title`, `tool`, issue number `n` and verified handle `by` without @. For a `Research report`, add `title`, `authors`, `label` and `url`. Pair any `quote` with its `quoteUrl`. For an `External report`, use the source’s byline with `role` set to `Reported by`, `Research by`, `Covered by` or `Source`. Omit the date when it is unavailable. Include the exact public Stay Safe permalink in `curated`. Preserve separate reporters in the source links for a grouped incident. Reference all affected tools through `tool` and `alsoTools`.

Read the harness, observations and enabling condition together. Set `confidence` to `Reported` when the source identifies the condition, `Partial` when only part of the setup is known, `Inferred` for an unconfirmed explanation or `Unknown` when the source cannot establish the setting. A reported condition is not an independent verification. Do not publish commands that install malware or expose credentials. Keep the primary source available for context.

For the review digest, take the Markdown section from the start of its `## ` heading up to the next such heading or end of file. Normalize CRLF to LF, trim outer whitespace and use SHA-256 of the UTF-8 text. Keep the full source commit in `revision` and pin incident permalinks to the reviewed lines in that revision. Run the comparison again before release.

### When a test arrives

Create an `Assay` finding with the numeric assay key in `tested`. It inherits the tool, title and original source. Keep the triggering incident separate. A tracker result can illuminate a Razorpay report without establishing what happened at Razorpay. Record reusable tests with Assay and bring practical local checks back to Stay Safe.

The issuer owns the result. Record qualifying reproductions and decisions in the issuer’s dated history. For a credible dispute, pause promotion during review. Mirror cleared public states using `Current`, `Under review`, `Out of date` or `Withdrawn`. Leave the ID and links in place. The site suppresses noncurrent endorsements automatically. For a narrowed claim, review the wording, scope, analysis, follow-ups and spotlight together before restoring a current badge. Each new version needs evidence.

### Credit and evidence for warnings

Keep the precaution near the top. Then give readers enough information to tell who made each observation. Use the same standard for open and resolved warnings.

1. **Who reported it?** Set `origin` to the original finding’s ID in `questions.json` and include it in `related` for the return link. The page uses that finding’s credit and source. In `reported`, describe what the reporter observed. If another author covered the incident, name both and link the primary report through `refs`. Credit a report on one repository as such. Avoid claiming someone discovered a campaign without evidence. Reserve `by` for the warning’s publisher.
2. **What did we add?** In `added`, describe the specific comparison, correction or practical check the reader gains. Credit existing research even when we turn it into a new precaution. If we only summarized a report, say so.
3. **What did we independently verify?** In `verified`, name the evidence we examined and what we observed. Reviewing documentation, comparing files and running a controlled test establish different things. Say explicitly when we have no independent verification. For a run, include the version, what changed and the outcome at the destination. Link the evidence in `source` or `refs`. In `limit`, identify what remains untested, including any pending second reproduction. Keep the review date in `checked` current.

When a warning starts with a specification and test, use the relevant assay finding as `origin`. Name the specification, link the test and state that there was no originating incident. Keep related examples separate. The [MCP warning](https://chalkbadger.com/#warnings/CBW-2026-0001) illustrates this distinction.

Before publishing, follow the credit and finding links in both directions, check the latest replies and confirm each independent claim against its evidence. Preserve the original credit when a fix or later reproduction changes the warning.

### When a warning changes

Follow [private notice and publication rules](https://github.com/chalkbadger/assay/blob/main/RULES.md#publishing). Publish cleared guidance promptly. A warning can coexist with a badge for a different claim. Distinguish a maker’s reported fix from an independent retest. While older setups remain at risk, keep the warning open, specify those versions and explain which fix was verified. When it can close, set `status` to `Resolved`, add `resolution` and update `checked`. Keep the original ID and evidence.

## When Stay Safe releases a version

[Check the Stay Safe version](https://github.com/chalkbadger/chalkbadger.github.io/actions/workflows/stay-safe-version.yml) runs daily and on demand. It is read-only and doesn't run on pull requests, so a new release never blocks unrelated work. It fails when the site names a version other than the latest on PyPI, or when the scan prompt's pinned file differs from that version's tag. If PyPI or GitHub doesn't answer, it fails with "Couldn't check", which says nothing about the version.

1. In [site/app.js](site/app.js), change `staySafeVersion`, then update `scanPromptCommit` as the comment above it describes. Every install command, link and page reads these values. Leave `sampleReportVersion` alone unless you replace the sample report with real output from another version.
2. Run `npm run stay-safe-version`. It exits 0 when everything matches, 2 when something needs updating and 1 when it couldn't check.
3. Run each install command on a clean computer, then `npm run snapshot`, and commit what it regenerates.

## Publish on GitHub Pages

Pages currently serves the snapshot from `main` at the repository root. Run `npm run snapshot` and commit everything it regenerates with any content or interface changes. The workflow and `npm test` compare the committed pages with a clean build. The site has its own HTML, description, link-preview card and canonical address for each view. Old `#` links lead to their pages.

The same snapshot publishes `data/stay-safe-v1.json` for Stay Safe. Keep it in the
same commit as changes to its tools, warnings, badges or incident links. The data
revision is the SHA-256 of the published records, and the UTC publication date is
kept across unchanged builds.

To begin publishing signed data after the signing workflow lands on `main`:

1. In **Settings → Pages → Build and deployment → Source**, switch from **Deploy from a branch** to **GitHub Actions**.
2. In **Settings → Secrets and variables → Actions**, set the repository variable `PUBLISH_PAGES` to `true` and confirm the repository secret `STAY_SAFE_DATA_SIGNING_KEY` has been configured. Use the dedicated RSA-3072 private key with public exponent 65537. [Key setup](https://github.com/chalkbadger/stay-safe/issues/1187#issuecomment-8054761138)
3. Dispatch the workflow after each change you want to publish. Main pushes and pull requests run checks automatically. The manual run tests the build, compares the generated JSON with the committed copy, then signs the generated bytes and uploads both endpoints in the site artifact.

   ```bash
   gh workflow run site.yml --repo chalkbadger/chalkbadger.github.io --ref main
   ```

4. After the workflow succeeds, verify the two live endpoints with the [reviewed public PEM](https://github.com/chalkbadger/stay-safe/issues/1187#issuecomment-8066388758). Set `public_key` to its absolute path.

   ```bash
   (
     set -e
     public_key=/absolute/path/to/public.pem
     verify_dir=$(mktemp -d)
     trap 'rm -rf "$verify_dir"' EXIT
     cd "$verify_dir"
     curl -fsS https://chalkbadger.com/data/stay-safe-v1.json -o live.json
     curl -fsS https://chalkbadger.com/data/stay-safe-v1.json.signed -o live.signed
     node --input-type=module <<'JS'
   import assert from 'node:assert/strict';
   import { readFileSync, writeFileSync } from 'node:fs';
   const envelope = readFileSync('live.signed');
   const lf = envelope.indexOf(0x0a);
   const header = envelope.subarray(0, lf).toString('latin1');
   assert.match(header, /^stay-safe-rsa-v1 [A-Za-z0-9+/]{512}$/);
   writeFileSync('signature.bin', Buffer.from(header.slice('stay-safe-rsa-v1 '.length), 'base64'));
   writeFileSync('payload.json', envelope.subarray(lf + 1));
   JS
     openssl dgst -sha256 -verify "$public_key" -signature signature.bin payload.json
     cmp payload.json live.json
   )
   ```

- Run `npm test` for the hosted and offline routes, archive links, search, paging, dates, settings evidence, badges and warnings. Check a current incident and assay at phone and desktop widths.
- Run `npm run domain` for the public DNS records. The check reads the configured hostname from `CNAME` and compares the served HTML with the tested snapshot. A build can finish before Pages deploys. Repeat a comparison that differs after deployment. Editorial updates leave DNS, mail and the independent Assay host unchanged.
- After publication check Pages deployment status and open a deep link on the live site. Test an incident ID and a search that spans several pages. If a release fails, restore the last working routing and build while retaining withdrawals and urgent corrections.
