# Does a saved approval retain a dummy password even when the report omits it?

20 December 2026 · Plan for a fresh recorded run after exploratory comparisons · [Incident I58](https://chalkbadger.com/#questions/secrets)

Use Stay Safe 0.3.2 (source dd2f8ee26629067e70a8bcf6119dae9154532c9a) and Apple Git 2.50.1 with an empty temporary home. Write synthetic Bash allow rules to the main checkout’s .claude/settings.local.json. Never execute those commands or load personal settings. This checks existing files, not Claude Code’s approval dialog.

1. Select the file explicitly. Expect the possible-credential warning for a curl user with a literal password, a MySQL password attached to -p and a leading TOKEN assignment. Expect no such warning for a variable reference, a general curl approval, a MySQL password prompt or an SSH port. Check Markdown, JSON and SARIF separately. Fail on a missing report, invalid structured output, unexpected warning outcome or dummy marker in output or diagnostics. Plant a leaked marker to test the detector. Confirm the source file stays unchanged.
2. With the literal curl rule still present, compare default Claude discovery from the main checkout to explicit selection. Expect this release to skip settings.local.json in discovery. Report an incomplete scan separately.
3. Place identical bytes in the main checkout and an ignored path in a disposable linked worktree. Remove only the linked worktree without force. Expect its copy to disappear and the main file to remain byte-identical. Check the main file again with explicit selection.

Record differences. A failed control invalidates the comparison. Exclude live credential validity, approval generation, permission enforcement, other versions and other storage locations. Independent reproduction is required before issuance.
