# sprite-motion: how it works

Mapped at 2027-01-02 from commit 1657a08 by Atlas 1.28.0.

## What this is

7 parts, mostly Python (5 files), HTML (3) and JavaScript (1). Work enters through 2 doors; the busiest is Atlas, which reaches 1 part.

## What changed since 2026-12-05 (6d60aa9)

- tests now imports pipeline.
- Atlas now also runs .github/editor-checks/check.mjs.
- OpenSSF Scorecard (.github/workflows/scorecard.yml) is a new door. It starts on a `branch_protection_rule` event; on a schedule (`23 10 * * 1`), Monday at 10:23 UTC; or by hand. It runs no file this map can see.
- tests is a new part, drawn from `tests/**`.
- 6 files added and 5 changed content, across 4 parts.

## What comes in

1. **Atlas.** On a pull request to main except when only **/*.md changes; on a push to main except when only **/*.md changes; or by hand. Runs .github/editor-checks/check.mjs.
2. **OpenSSF Scorecard.** On a `branch_protection_rule` event; on a schedule (`23 10 * * 1`), Monday at 10:23 UTC; or by hand. Runs no file this map can see.

## What happens through Atlas

1. The workflow runs .github/editor-checks/check.mjs in .github.

## Who reads the results

Atlas writes nothing this map can see.

## The other doors

**OpenSSF Scorecard** runs no file this map can see and uploads a SARIF report to code scanning.

## What breaks what

- **pipeline** is imported only from tests, by 1 part (tests), and sits on the path of no door.

app holds only HTML files, which this map does not read, so what uses it cannot be seen.

## What tends to change together

No two source files changed together often enough to name.

Window: 180 days; a pair counts from 3 shared commits, since the window holds fewer than 30 qualifying commits.

## What no test touches

Every code part this map reads is imported by at least one test.

app holds only HTML files, which this map does not read, so whether a test touches it cannot be seen.

tests/test_placement_paths.py runs in no workflow.

## Written but never read

No place this map can see is written, so none goes unread.

## Helpers that look duplicated

No two parts export a helper that looks alike.

## Generated, never hand-edited

Nothing in this repository writes to a tracked place this map can see.

## Hand-authored

People write .github/, docs/ and the repository root. Nothing in this repository writes to them. The data in public/ is written by no code this map names.

## Where to start

Atlas reaches .github (1 file), but no file it runs leads on into code this map can follow, so there is no path of files to read in order.

## What this map cannot see

- 1 read uses a path built at run time and is not named here.
- 2 writes and 5 reads go to a path their caller passes, not to this repository.
- 1 write goes to the directory the command is run in (manifest.json) or a path its caller passes, not to this repository.
- Statistics confidence is low: fewer than 30 qualifying commits in the window, and fewer than 25 source files reach 10 revisions.

Regenerate with `npx --yes @dogfood-lab/atlas map`.
