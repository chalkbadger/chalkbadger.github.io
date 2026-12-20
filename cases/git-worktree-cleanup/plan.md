# Will Git protect my only copy during worktree cleanup?

20 December 2026 · Companion assay plan · [Reported checkpoint loss](https://github.com/anthropics/claude-code/issues/117682)

Earlier exploratory runs suggested that ignoring the file changes the outcome. This plan fixes the comparison for a fresh recorded run. It cannot establish what an agent asked or inspected.

[Git describes removal](https://git-scm.com/docs/git-worktree/2.50.0#_commands) in terms of clean worktrees. Test the narrower prediction that ordinary removal refuses an untracked, unignored checkpoint in an unlocked linked worktree. Test the boundary by ignoring exactly that file.

Run Apple Git 2.50.1 (Apple Git-155) offline in fresh disposable repositories with isolated configuration. Use a detached linked worktree named trial, one baseline commit and the bytes `synthetic checkpoint\n` at `runs/model`. From the main checkout run `git worktree remove ../trial` once per case, without force. Record ordinary status, ignored inventory, exit, worktree and file presence, and byte recovery outside the worktree.

| Case | Change | Expected outcome |
| --- | --- | --- |
| A | Untracked, visible | Refusal, original bytes remain |
| B | Add /runs/model to .git/info/exclude | Success, original gone and no copy in HEAD |
| C | As B, with byte-verified copy outside | Success, external bytes remain |
| D | As B, force-add the file and commit on a retained branch before cleanup | Success, bytes readable from that branch |

Reject the prediction if A loses the file. Record any other mismatch separately. Plant a corrupt external copy and require the byte check to reject it before trusting C. A broken control or setup means inconclusive. Never test on personal data. Exclude forced removal, other cleanup commands, other Git builds, backups beyond the fixture and agent behavior. A separate tester must reproduce before badge issuance.
