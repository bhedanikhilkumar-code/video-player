#!/usr/bin/env python3
"""Round 13459 (w9): the gate cannot see a script it guards, and a sweep gives a guard a different default than a landing.

13385 changed scripts/prepush-check.sh by 27 lines and did not update its guard. The round's sample was empty - "0 of 0
guards name it" - and the guard does name the script, inside path.join. The basename match was never the problem: the
selection keeps basenames only for files whose extension is in GUARDED_EXTENSIONS, and .sh was not in that tuple.

The second half is the budget. sweep-guards.py gives a guard that declares nothing five seconds; a landing gives a
.browser.cjs sixty. 6205 of 6318 browser guards declare nothing, so in a sweep nearly all of them are killed rather than
measured, and a killed guard records as nothing rather than as red. The two tools now use one rule.
"""
import sys

def must(path, old, new, why):
    s = open(path, encoding='utf-8').read()
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it in %s (%d matches)' % (why, path, s.count(old)))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))

must('scripts/land.py', """GUARDED_EXTENSIONS = ('.html', '.js', '.cjs', '.mjs', '.py')""",
     """# Round 13459 (w9): '.sh' is here because 13385 changed scripts/prepush-check.sh by 27 lines and its sample was empty.
# The guard that names the script was never a candidate: the selection keeps the basenames of touched files whose extension
# is in this tuple, and a script was invisible to it. A landing that changes a script has to sample the guard that runs it.
GUARDED_EXTENSIONS = ('.html', '.js', '.cjs', '.mjs', '.py', '.sh')""",
     'the guarded extension tuple')

must('scripts/sweep-guards.py', """DEFAULT_BUDGET = 5.0""",
     """DEFAULT_BUDGET = 5.0


def default_budget(path):
    \"\"\"The default for this KIND of guard, which is the rule a landing already uses.

    Round 13459 (w9), from w6's census: 6205 of the 6318 browser guards declare no GUARD-BUDGET, and a single browser guard
    costs 25 s to 69 s on this box - the number is in the comment below this constant. Five seconds therefore killed nearly
    every browser guard a sweep touched rather than measuring it, and a killed guard records as nothing, which reads as
    unmeasured rather than red. land.py has defaulted by kind since 13381 (60 s for a .browser.cjs, 30 s otherwise); a sweep
    that measures the same guard with a twelfth of the time is measuring a different thing.
    \"\"\"
    return 60.0 if str(path).endswith('.browser.cjs') else 30.0""",
     'the sweep default')

must('scripts/sweep-guards.py', """    m = GUARD_BUDGET.search(head)
    return float(m.group(1)) if m else DEFAULT_BUDGET""",
     """    m = GUARD_BUDGET.search(head)
    return float(m.group(1)) if m else default_budget(path)""",
     'the sweep budget lookup')
print('apply: round 13459 applied')
