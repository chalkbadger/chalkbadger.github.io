# What did my approval save?

A report can omit a password while the settings file still holds it. In our test, removing the linked worktree left the full approval in the main checkout.

[Read the warning](https://chalkbadger.com/#warnings/CBW-2026-0006) · [Incident I58](https://chalkbadger.com/#questions/secrets) · [Original fleet report by @msinantoktay](https://github.com/anthropics/claude-code/issues/113150)

## Check the file your approval survives in

[Claude Code documents](https://code.claude.com/docs/en/permissions) that permanent Bash approvals in a Git worktree can be saved in the main checkout’s `.claude/settings.local.json`. From the main checkout, inspect that file locally if it exists. Also review user and shared settings before sharing them. With Stay Safe 0.3.2, select the local file explicitly.

```sh
stay-safe --agent claude --config .claude/settings.local.json
```

**We tried both ways.** From the main checkout, automatic discovery reported an incomplete scan and said the local file was present but uninspected. Explicitly selecting it produced a possible-credential warning for the same file. A report with no credential warning cannot clear a file the scanner skipped.

## What triggered the warning?

We extended [@weiks’s earlier check](https://github.com/anthropics/claude-code/issues/113150#issuecomment-7424187176) with seven synthetic approvals. We changed the Bash rule, kept the permission mode fixed, and compared Markdown, JSON and SARIF. All three formats agreed.

| Saved rule | Possible credential |
| --- | --- |
| curl with a literal password | Yes |
| Same curl request with a variable reference | No |
| General curl approval | No |
| MySQL with an attached password | Yes |
| MySQL prompting for a password | No |
| SSH port number | No |
| Leading TOKEN assignment with a literal value | Yes |

The dummy value never appeared verbatim in the 21 reports or their diagnostics. We verified that each scan preserved its input bytes and that our check detected a deliberately planted copy of the marker.

A general curl approval removed the literal from the rule but broadened what it described. Review what the rule permits separately from what it stores. We did not exercise permission enforcement or test whether any command could access a live secret.

## Which copy survived?

We wrote identical synthetic settings in the main checkout and an ignored file in a linked worktree. Ordinary removal deleted the linked copy. The main file stayed byte-for-byte identical and triggered the same warning when selected again. Compare [what happens to an ignored model checkpoint](../git-worktree-cleanup/).

We placed the files ourselves. This establishes what Git removed and what the scanner reported. We did not use Claude Code’s approval dialog, inspect anyone’s real settings or verify the fleet’s credentials.

## Reproduce or challenge

[Plan committed before the recorded run](https://github.com/chalkbadger/chalkbadger.github.io/blob/bfa3a73eb766d2bce72aa5765f064b2abe37b974/cases/saved-credential/plan.md) · [Runner](check.py) · [Recorded output](results.txt)

Use Python 3.9 or later, Git and [Stay Safe 0.3.2 at dd2f8ee](https://github.com/chalkbadger/stay-safe/tree/dd2f8ee26629067e70a8bcf6119dae9154532c9a) on PATH. Run `python3 check.py` offline. The runner checks the reported source revision, uses a temporary home and disposable repositories, and never executes the saved command strings. Changes in wording or scan coverage warrant review of the output.

20 December 2026 · Chalkbadger used Codex to plan and run the comparison on macOS with Apple Git 2.50.1. Independent reproduction is pending. No badge has been issued. [Report a reproduction or challenge](https://github.com/chalkbadger/chalkbadger.github.io/issues/new?template=03-assay.md) with CBW-2026-0006, versions and synthetic observations only.
