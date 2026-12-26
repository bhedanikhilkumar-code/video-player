#!/usr/bin/env python3
"""Round 13394 (w9): the four heavy jobs carry always(), so a skipped tip check does not skip the gate.

13362 put `needs: tipcheck` on the four jobs that do the work, and tipcheck runs only on the schedule. GitHub skips a job
whose need was skipped, whatever the job's own `if:` says, so on every push and every dispatch all four skipped and the gate
ran nothing - run 51120232908 is every job skipped, and the summary correctly red for "0 executed, 2285 missing". `always()`
is what makes a dependent job ignore a skipped need; the condition after it is unchanged, so a scheduled fire whose tip was
already checked still spends no shard.
"""
import sys

WF = '.github/workflows/ci.yml'
s = open(WF, encoding='utf-8').read()
old = "    if: github.event_name != 'schedule' || needs.tipcheck.outputs.run == 'true'"
new = ("    # Round 13394 (w9): always() is load-bearing. tipcheck runs only on the schedule, and GitHub skips a job whose need\n"
       "    # was skipped whatever this line says - without always() the whole gate runs nothing on a push or a dispatch.\n"
       "    if: always() && (github.event_name != 'schedule' || needs.tipcheck.outputs.run == 'true')")
if s.count(old) != 4:
    sys.exit('apply: expected the four heavy jobs to carry the tip-check condition, found %d' % s.count(old))
open(WF, 'w', encoding='utf-8').write(s.replace(old, new))
print('apply: the four heavy jobs carry always() and still ask the tip check')
