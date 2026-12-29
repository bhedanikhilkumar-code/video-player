# Guards that need 120-150 s: slow, not red

Measured on 2026-12-29 from the w3-storage lane, on fresh `origin/main` resets, one guard per run, with
`NODE_PATH=/tmp/w3c/node_modules` and `VP_CALL_BUDGET=600`. The point of this note is that a guard killed by a
runner's own cap looks exactly like a failing guard, and every lane that reads one as red burns a run on it.

## What a kill looks like, and why it is not a verdict

A runner that stops a guard with a signal closes its browser, and the guard's own catch prints

```
FAIL page.waitForFunction: Target page, context or browser has been closed
```

That `FAIL` is the kill, not the guard's answer. On the harness, a killed run also prints
`SKIP ... not judged (harness teardown)` and `harness: 1 pass not judged`. Neither line means the app is wrong.
Read the exit code with the wall time, and re-run with a cap that fits the guard before calling anything red.

Two things make these guards long, and both are by design:

- A guard that sets a viewport at or below 600 px makes the harness run the whole pass again at a coarse pointer
  (`hover:none, pointer:coarse`). That doubles the run: `round16068` went from about 120 s to 36 s once the guard
  stopped setting a phone viewport it did not need.
- Import and restore guards boot a fresh page per case, each with a `waitForFunction(..., { timeout: 60000 })` on the
  app's ready flag, and the app reloads after an import ("Reloading to apply..."). Three or four cases are three or
  four boots.

## The list

| Guard | Measured | What it does |
| --- | --- | --- |
| `round15999-the-preview-counts-what-the-restore-takes` | 82 s, exit 0, 5 PASS | four imports, a fresh page each |
| `round16014-the-chapters-line-names-the-rows-it-could-not-read` | 61 s, exit 0, 4 PASS | four imports, a fresh page each |
| `round16061-the-second-tabs-remove-takes-the-row-out` | 54 s, exit 0 | two tabs, a boot each |
| `round16071-the-select-box-names-the-whole-row` | over 100 s | measures at 320 px, so the harness re-runs it coarse |
| `round16094-a-clamped-note-says-it-was-cut` | over 100 s | its measurement prints at about 50 s, then the coarse pass |
| `round16092-the-select-panels-queue-answer-names-the-queue` | over 52 s | not measured past 52 s yet |
| `round13185-the-copy-says-how-old-it-is` | over 100 s | three copy-age cases with reloads |
| `round13240-a-repair-updates-the-copy-age` | over 100 s | three cases; at 100 s it was inside case 3 |
| `round13266-the-old-copy-offers-an-update` | over 100 s | same family as 13240 |
| `round13358-the-readiness-check-asks-for-a-newer-build` | over 50 s | not measured past 50 s yet |
| `round13697-a-refused-write-is-not-a-success` | over 50 s | not measured past 50 s yet |
| `round14772-a-reload-that-came-back-on-the-old-build-says-so` | over 50 s | reload cases |
| `round14793-a-load-keeps-the-volume-the-person-saved` | over 50 s | reload cases |
| `round15554-the-import-preview-names-the-practice-loops-it-would-bring-back` | over 50 s | import cases |
| `round-restore-line-names-the-settings` | 96 s, exit 0, 3 PASS | three imports, a boot each; PASSes when given the time |
| `round-single-copy-writes-refuse-out-loud` | 64 s, exit 0, 3 places | one page, three single-copy places, a window read at each |

`round14684-a-recovered-copy-can-be-put-back` is a different shape: its first pass finishes every assertion, then the
harness re-runs it at a coarse pointer (its measured width is 390) and that second pass dies on a closed handle. The
harness excuses exactly that as `SKIP ... not judged (harness teardown)`, so it is neither slow nor red - it is a
teardown artefact, and it is counted apart from pass and fail on purpose.

## What to do instead of reading them as red

1. Give a guard 150 s before judging it. The harness's own per-guard budget is declared at the top of most files as
   `// GUARD-BUDGET: <n> s`; read it first and use it.
2. Record the wall time with the result. "Over 52 s" and "82 s, exit 0" are different findings.
3. A guard that reads a `/tmp` path it never writes is a finding in itself, not a slow guard: `round16079` read
   `/tmp/w17-namehead` (another lane's scratch) and died with `ENOENT: ... scandir` before a single assertion on every
   clean box. Round 14633 fixed the same class for the `/tmp/fixture*.mp4` guards by having the guard write its own
   fixture.

## A 150 s guard does not fit one call on this box

The harness's per-guard budget is declared at the top of most files as `// GUARD-BUDGET: <n> s`, and the rule here is to
give a guard that budget before judging it. On this box that rule runs into a harder limit: a single tool call is
stopped at about 120 s, so a guard that declares 150 s is cut off by the call, not by its own budget, and the harness
says so in its own words - "not judged - the run was stopped by a signal".

Measured 2026-12-29 on round 16190 (three boots at a phone width, 150 s declared): stopped at 110 s, twice, with no
assertion reached and nothing to blame the app for.

What to do with a 150 s guard here: run it with the longest call the box allows and record the wall time and the
declared budget together ("stopped at 110 s, budget 150 s"), which is neither a pass nor a red. If the guard's own flow
can be split, split it, so each half fits a call. Never record the cut-off as a red guard.
