# sprite-motion: how it works

Mapped at 2026-12-05 from commit 6d60aa9 by Atlas 1.28.0.

## What this is

6 parts, in HTML (3 files) and Python (3 files). Work enters through 1 door, and none of them runs a file this map can see.

## What changed since the last map

This is the first map.

## What comes in

1. **Atlas.** On a pull request to main except when only **/*.md changes; on a push to main except when only **/*.md changes; or by hand. Runs no file this map can see.

## What breaks what

No part is imported by another part, and no part sits on the path of two doors.

app holds only HTML files, which this map does not read, so what uses it cannot be seen.

## What tends to change together

No two source files changed together often enough to name.

Window: 180 days; a pair counts from 3 shared commits, since the window holds fewer than 30 qualifying commits.

## What no test touches

No test files were found by name.

## Written but never read

No place this map can see is written, so none goes unread.

## Helpers that look duplicated

No two parts export a helper that looks alike.

## Generated, never hand-edited

Nothing in this repository writes to a tracked place this map can see.

## Hand-authored

People write .github/, docs/ and the repository root. Nothing in this repository writes to them. The data in public/ is written by no code this map names.

## Where to start

No door runs a file this map can see, so there is no path through this repository to follow.

## What this map cannot see

- 2 writes and 5 reads go to a path their caller passes, not to this repository.
- 1 write goes to the directory the command is run in (manifest.json) or a path its caller passes, not to this repository.
- Statistics confidence is low: fewer than 30 qualifying commits in the window, and fewer than 20 source files reach 10 revisions.

Regenerate with `npx --yes @dogfood-lab/atlas map`.
