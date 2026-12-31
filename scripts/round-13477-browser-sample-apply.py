#!/usr/bin/env python3
"""Round 13477 (w9): the browser sample runs nightly, and the ratchet can be pointed at tonight's measurement.

The Browser suite workflow had never executed - total_count 0 for its whole life - while 6318 browser guards sat in the tree
with nothing running them. A manual-only 20-shard suite is not a schedule, and this account cannot afford one.

So a second workflow runs forty browser guards a night from the sweep's own rotating slice, caches the counter so tonight is not
last night's forty, records the costs, and runs the budget rule from 13475 against tonight's measurement. This script's only
change to existing code is the one line that lets the ratchet read a record other than the committed one.
"""
import sys

def must(path, old, new, why):
    s = open(path, encoding='utf-8').read()
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it in %s (%d matches)' % (why, path, s.count(old)))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))

must('tests/round13475-a-guard-over-its-budget-declares-it.test.cjs',
     "const RECORD = path.join(ROOT, 'docs', 'guard-costs.json');",
     """// Round 13477 (w9): the nightly browser sample records its own slice to a file and points this guard at it, so the rule runs
// against tonight's measurement rather than against the last committed record.
const RECORD = process.env.VP_GUARD_COSTS || path.join(ROOT, 'docs', 'guard-costs.json');""",
     'the ratchet record path')
print('apply: round 13477 applied')
