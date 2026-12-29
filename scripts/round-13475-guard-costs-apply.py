#!/usr/bin/env python3
"""Round 13475 (w9): the browser guards' costs are recorded, and a guard over its budget has to declare it.

The sweep and a landing now agree on the kind default, which fixed the class w6 found - four slow guards killed at five
seconds. What nothing noticed was a guard GROWING past the default, and a guard killed at its budget records as nothing rather
than as red. The sweep's document is kept in the repo as docs/guard-costs.json, scripts/record-guard-costs.py refreshes it from
a sweep, and the guard beside this script fails for any recorded guard that ran past the budget it has without declaring one.
"""
import sys

def must(path, old, new, why):
    s = open(path, encoding='utf-8').read()
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it in %s (%d matches)' % (why, path, s.count(old)))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))

RECORD = """{
  "recorded_at": "2026-12-23T09:39+05:30",
  "source": "sweep-guards.py --limit 1 --browser-sample 12 (browser slice 1 of 527)",
  "note": "costs measured on this box; a guard over its effective budget must declare a GUARD-BUDGET at or above its measured cost",
  "guards": [
    {
      "guard": "tests/round13448-the-selection-survives-200-percent-zoom.browser.cjs",
      "seconds": 31.0,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13456-the-data-estimate-counts-the-watching-it-has.browser.cjs",
      "seconds": 18.9,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13458-the-queue-action-paints-the-queue.browser.cjs",
      "seconds": 16.9,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13447-the-history-list-keeps-its-day-headers.browser.cjs",
      "seconds": 17.8,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13435-car-seek-labels-stay-inside-their-buttons.browser.cjs",
      "seconds": 56.9,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13440-the-selection-says-how-big-each-file-is.browser.cjs",
      "seconds": 28.4,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13437-the-pad-reads-two-taps-as-one-only-when-they-are-close.browser.cjs",
      "seconds": 19.9,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13434-the-month-report-counts-the-watching-it-has.browser.cjs",
      "seconds": 20.2,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13432-speed-streaks-follow-a-device-video.browser.cjs",
      "seconds": 16.2,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13430-the-card-follows-a-queue-removal.browser.cjs",
      "seconds": 22.8,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13429-library-speed-streaks.browser.cjs",
      "seconds": 33.0,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    },
    {
      "guard": "tests/round13428-fixture-holds-and-releases-the-playhead.browser.cjs",
      "seconds": 17.9,
      "ok": true,
      "budget_seconds": 60.0,
      "declared": false
    }
  ]
}
"""

open('docs/guard-costs.json', 'w', encoding='utf-8').write(RECORD)
print('apply: wrote docs/guard-costs.json with the first browser slice')

NOTE = 'docs/lane-notes/moments-notes-lyrics.md'
MARK = '## Round 13475 (w9): a browser guard over its budget declares it'
TEXT = """
## Round 13475 (w9): a browser guard over its budget declares it, and the costs are kept where the next landing reads them

The sweep and a landing now agree on the kind default, 60 s for a .browser.cjs and 30 s otherwise. That closes the class w6
found, and it is worth recording what the class actually was: not slow guards, but an instrument. w6's four worst are all under
the default as it now stands - 13435 at 56.9 s here (53.94 s on w6's box), 13447 at 17.8 s, 13437 at 19.9 s, 13416 at 21.5 s -
and the sweep was killing them at five seconds. A guard killed at its budget records as nothing, which reads as a pass.

So the sweep's own document is kept as docs/guard-costs.json, and scripts/record-guard-costs.py merges a sweep into it. The
guard beside it holds the rule: a guard whose measured cost is over its effective budget has to declare a GUARD-BUDGET at or
above that cost, and a record naming a guard that no longer exists is stale and fails rather than passing quietly. A list of
names would be true today; a record plus a rule stays true while the sweep keeps refreshing it.

The first slice, browser guards 1..12 of 6321: twelve ran, twelve passed, none over its budget, slowest 56.9 s (13435). That
last number is the one to watch - it is 3.1 s under the default, so the next time that guard grows the ratchet is what says so.

6205 of the 6318 browser guards declare no GUARD-BUDGET, which is fine while the kind default covers them and is exactly why
the record matters: the declaration is only needed by the guards that outgrow the default, and without a record nobody knows
which those are.

## Four silences that read as passes, found on 2026-12-23

1. Browser suite, workflow 455061025, total_count 0: the file reads like a promise and has never executed. 6318 browser guards
   have never been run by CI, so every claim about browser coverage was about guards run by hand on a lane's box.
2. verify-tip, by contrast, is real: it first ran on a7f6dfc4 (run 51236510805, 03:19Z), the first release after 13445
   merged, and has succeeded on every release run since (3f15ac88, 11777efb, d5a9ccd1) - a dispatch survives the next merge,
   which is the whole reason the tip check moved off the cron.
3. The sweep's browser slice is the rotation a nightly needs: "browser slice 1 of 527 - guards 1..12 of 6321, next run starts
   at offset 12", with the offset kept in a cache file. Anything that wants to run browser guards on a schedule should call
   that rather than invent a sampler.
4. When a probe finds nothing, check the selector before concluding anything about the app. A probe of mine looked for the
   timed-note delete in an element called noteTimes, which is not the list; the real one is tnoteList306, and two runs went
   into a conclusion about the app that was really a conclusion about my own selector.
"""
s = open(NOTE, encoding='utf-8').read()
if MARK in s:
    sys.exit('apply: round 13475 is already in the lane note, so nothing to append')
if not s.endswith('\n'):
    s += '\n'
s += TEXT
open(NOTE, 'w', encoding='utf-8').write(s)
sections = sum(1 for line in s.splitlines() if line.startswith('## '))
IDX = 'docs/lane-notes.md'
idx = open(IDX, encoding='utf-8').read()
lines = idx.splitlines(True)
row = '| [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) |'
hit = [i for i, line in enumerate(lines) if line.startswith(row)]
if len(hit) != 1:
    sys.exit('apply: the index row for moments-notes-lyrics.md is not where this round expects it (%d rows)' % len(hit))
cells = lines[hit[0]].split('|')
was = cells[2].strip()
cells[2] = ' %d ' % sections
lines[hit[0]] = '|'.join(cells)
open(IDX, 'w', encoding='utf-8').write(''.join(lines))
print('apply: lane note appended, index row %s -> %d' % (was, sections))
