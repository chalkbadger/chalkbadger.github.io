# A clean Git worktree can contain your only copy

**Before removing a linked worktree, list the ignored files from its root.** In our test, Git protected an untracked checkpoint until we added one ignore rule. The same removal then deleted it without asking for force.

```sh
git ls-files --others --ignored --exclude-standard
```

Copy anything you cannot recreate outside the worktree. Compare the bytes before cleanup. An empty list alone cannot establish that your work is backed up.

## What survived removal?

On 20 December 2026 we ran Apple Git 2.50.1 (Apple Git-155) on macOS. Each disposable worktree contained the same synthetic checkpoint at `runs/model`. We ran `git worktree remove ../trial` from the main checkout in every case.

| Case | Ordinary status | Removal | Where we found the original bytes afterward |
| --- | --- | --- | --- |
| A · Untracked | ?? runs/model | Refused (128) | In the original file |
| B · Same file ignored | Clean | Succeeded (0) | Nowhere in the fixture’s worktree or HEAD |
| C · Ignored with verified copy | Clean | Succeeded (0) | Outside the worktree |
| D · Saved on a retained branch | Clean | Succeeded (0) | In the saved branch, read back with Git |

In B and C, the inventory above listed the file that ordinary status omitted. In D, we explicitly added the ignored file and committed it to a branch we kept. The worktree disappeared in all three cases. A truncated copy failed the byte comparison as intended.

[Reported loss of model checkpoints](https://github.com/anthropics/claude-code/issues/117682) · [Git removal rules](https://git-scm.com/docs/git-worktree) · [chalkbadger warning](https://chalkbadger.com/#warnings/CBW-2026-0005)

## Repeat the comparison

With Git and Python 3.8 or later installed, download [check.py](check.py) and run `python3 check.py`. It creates and cleans up temporary repositories offline. Compare the output with [the recorded run](results.txt). The exit code for refusal can vary. A missing file, an unexpected removal or a broken control fails the check.

## Evidence and review

[Plan fixed on December 20](https://github.com/chalkbadger/chalkbadger.github.io/blob/207b2f5e734dea5cd248c7f526cbc83bfca8230a/cases/git-worktree-cleanup/plan.md) after exploratory tests. chalkbadger used Codex to plan and run this companion assay. Independent reproduction is pending. No badge has been issued. This tests Git, without an agent, on one build. It does not test forced removal, a specific cleanup policy or the reported training session.

[Report a reproduction or challenge](https://github.com/chalkbadger/chalkbadger.github.io/issues/new?template=03-assay.md). Include CBW-2026-0005, Git version, platform and which observation differed. chalkbadger reviews challenges.

### Log

20 December 2026 · Initial comparison. The unignored file prevented removal. The ignored file did not. The external copy and the committed copy were both recoverable. No independent rerun recorded yet.
