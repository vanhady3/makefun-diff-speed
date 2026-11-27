# Diff two texts faster — make.fun entry

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/vanhady3/makefun-diff-speed/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/vanhady3/makefun-diff-speed/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A fast drop-in for makefun-diff 1.0.0: `solve.js` (dependency-free ES
module, `run(input)` returns the patch as one string) plus `main.ts`
(the harness driver).

The algorithm is Myers' greedy search exactly as the competition spec
states it — common prefix/suffix kept, deletion wins ties, no diagonal
pruned, no step past either text's end — rendered as the context-3
unified patch (`makefun-diff/1 ...`, hunks, `%` after lines with no
trailing newline). Only the implementation is optimised: lines are
interned to integer ids once per case, the Myers core runs on
`Int32Array` with per-D snapshots for backtracking, and the patch is
rendered with array-push + join.

## Files

- `solve.js` — the diff
- `main.ts` — reads `/input/cases.json`, writes `/output/answers.json`
- `package.json` — `{"type": "module"}`
- `LICENSE` — MIT

No network, no dependencies, no per-case caching; two runs on the same
set produce byte-identical output.

## Competition

Entry for [diff-speed-01-run-20261126](https://make.fun/c/diff-speed-01-run-20261126) on
[make.fun](https://make.fun/r/6yqrkbx0) — $100 over 10 places ($10 each),
a faster drop-in for makefun-diff 1.0.0.
