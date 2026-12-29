#!/usr/bin/env python3
# Round 13300 (w11): the quiet-hours guard declared no budget, so every landing gave it land.py's 30 s default and it did not
# fit. It takes 38 s alone on an idle box (measured twice), and a landing's sample runs several guards at once on one CPU.
import glob, hashlib, os, subprocess, sys

ROUND = os.environ.get('VP_ROUND') or '13300'
GUARD = 'tests/round13067-the-quiet-hours-alarm-leaves-a-record.browser.cjs'

DECL = '''// GUARD-BUDGET: 100 s - measured 38 s alone on an idle box at 8e1ecc50, twice, exit 0 both times, against the 30 s default it
// inherited by declaring nothing. A landing's sample killed it at that default every time a round touched index.html or
// package.json, which is most rounds, and the 30 s was never this guard's number - it is land.py's guard_budget default for a
// guard that declares none. One hundred is the alone time with the margin the sample's contention has cost other guards
// (round 8501 went 16.5 s alone to 60 s declared, round 11221 32.5 s to 65 s), not a guess at what the assertions cost: the
// work is two page boots and a 12 s toast wait, and the boots are what grow when six guards share one CPU.
'''


def main():
    if not os.path.exists(GUARD):
        print('apply: the guard is not in the tree: ' + GUARD)
        return 3
    src = open(GUARD, encoding='utf8').read()
    if 'GUARD-BUDGET:' in src.split('\nconst assert')[0]:
        print('apply: the budget is already declared')
    else:
        open(GUARD, 'w', encoding='utf8').write(DECL + src)
        print('apply: the budget declaration is in')
    # The declaration is only worth writing if land.py's own reader takes it, so read it back the way land.py does.
    sys.path.insert(0, 'scripts')
    import land
    got = land.guard_budget(open(GUARD, encoding='utf8').read())
    if got != 100.0:
        print('apply: land.py reads the budget as %r, not 100.0' % (got,))
        return 4
    print('apply: land.py reads the budget as %.1f s' % got)
    # The tree is a bundle round only if index.html moves; this round moves one test file and the lane note, so nothing is
    # relinked. The guard's own name does not carry a content hash.
    open('/tmp/round-%s-bundle.txt' % ROUND, 'w').write('\n\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
