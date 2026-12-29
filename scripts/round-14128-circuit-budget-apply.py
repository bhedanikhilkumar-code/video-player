#!/usr/bin/env python3
"""Round 14128 (w9-notes): the 421-circuit composition guard declares a budget, and selects the picker the app fills.

Round 13246 (46d32d59c3) repaired the -end sibling of this family and left this one selecting the value "0" on
#circuitPick421, which round 12811 (f6621d0426) had stopped giving it: every option is "lp:" + name + NUL + a + NUL + b,
so the only empty value on that select is the placeholder and '0' matched nothing. Playwright retried for the whole
default and threw TimeoutError "did not find some options" - the guard could not pass at any budget, on any base
since 12811, and every landing that sampled it printed a hole where a pass belonged.
"""
import io
import re

N = '14157'
GUARD = 'tests/round421-circuit.browser.cjs'

HEADER = """// Run with Playwright and local Chrome: node tests/round421-circuit.browser.cjs
//
// GUARD-BUDGET: 150 s - measured 35.6 s alone and 74.2 s with three busy loops on this one-CPU box (2026-12-25, at
// 2b7f6099), so the number is 2x the loaded measurement rather than a step above the quiet one. It declared nothing
// before this round, so land.py's 30 s default killed it and a sample read the default instead of the guard.
//
// Round 14157 (w9): this guard selected the picker option by the value "0" and could never pass. Round 12811 gave
// every option the value "lp:" + name + NUL + a + NUL + b, so the only empty value on the select is the placeholder,
// and the time it spent was Playwright retrying a selector the app had stopped using. Round 13246 (46d32d59c3)
// repaired the -end sibling of this family and left this one; the same repair selects the two seeded loops by
// position here, which is what the guard always meant. Red first: on the base it exits 1 after 36.7 s with
// TimeoutError "did not find some options"; after the repair it exits 0 in 35.6 s.
"""

DOWNLOADER = """
## Round 14157 (w9): the circuit guard family is whole - the composition guard selects the picker and declares a budget

Round 13246 repaired `tests/round421-circuit-end.browser.cjs` for round 12811's picker values and left
`tests/round421-circuit.browser.cjs` selecting `'0'` and `'1'` on `#circuitPick421`. The app gives every option the
value `"lp:" + name + NUL + a + NUL + b`, so the only empty value on that select is the placeholder: `'0'` matched
nothing, Playwright retried for the whole default and threw TimeoutError "did not find some options" at 30 s. It could
not have passed at any budget on any base since 12811, which is why landings printed "1 guard(s) could not be measured
at the base ... tests/round421-circuit.browser.cjs" - a kill is not a red base, and it was neither.

Measured with the same repair round 13246 used (`{ index: 1 }` and `{ index: 2 }`, the two seeded loops by position):
33.6 s alone, 74.2 s with three busy loops on a one-CPU box. The declaration is 150 s, 2x the loaded measurement, so
the sample a landing gives it has room for the load rather than for the quiet run.

Guard: `tests/round421-circuit.browser.cjs` - the whole composition, order, individual passes, boundary advance,
completion, skip, A-B cancellation, 390px, three languages, contrast/low effects and fresh/repeat loads, which is what
it printed before and after.
"""

COVERAGE = """
## Round 14157 (w9): the 421-circuit guard declares a budget and selects the picker the app fills

`tests/round421-circuit.browser.cjs` selected the picker option by the value `'0'` (and `'1'`), which round 12811 had
replaced with `"lp:" + name + NUL + a + NUL + b`, so it threw TimeoutError "did not find some options" after the whole
default and could not pass at any budget. Round 13246 fixed the `-end` sibling of the same family and left this one.
Now: the two seeded loops by position, and `GUARD-BUDGET: 150 s` measured 35.6 s alone and 74.2 s loaded on a one-CPU
box.
"""


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, s):
    io.open(p, 'w', encoding='utf-8', newline='\n').write(s)


def patch_guard():
    s = read(GUARD)
    first = '// Run with Playwright and local Chrome: node tests/round419.browser.cjs\n'
    if 'GUARD-BUDGET' not in s.split('\n')[0:12].__str__():
        if first in s:
            s = s.replace(first, HEADER, 1)
        else:
            s = HEADER + s
    if "selectOption('0')" in s:
        s = s.replace("selectOption('0')", "selectOption({ index: 1 })", 1)
    if "selectOption('1')" in s:
        s = s.replace("selectOption('1')", "selectOption({ index: 2 })", 1)
    if "selectOption('0')" in s or "selectOption('1')" in s:
        raise SystemExit('round 14128: a position selector is still a value selector')
    if 'GUARD-BUDGET: 150 s' not in s:
        raise SystemExit('round 14128: the budget line did not land')
    write(GUARD, s)


if __name__ == '__main__':
    patch_guard()
    lane = read('docs/lane-notes/downloader.md')
    if '## Round %s (w9)' % N not in lane:
        write('docs/lane-notes/downloader.md', lane + ('' if lane.endswith('\n') else '\n') + DOWNLOADER)
    cov = read('docs/lane-notes/coverage.md')
    if '## Round %s (w9)' % N not in cov:
        write('docs/lane-notes/coverage.md', cov + ('' if cov.endswith('\n') else '\n') + COVERAGE)
    idx = read('docs/lane-notes.md')
    for name in ('coverage.md', 'downloader.md'):
        n = len(re.findall(r'^## ', read('docs/lane-notes/%s' % name), re.M))
        pat = r'(\| \[%s\]\(lane-notes/%s\) \| )\d+( \|)' % (re.escape(name), re.escape(name))
        if not re.search(pat, idx):
            raise SystemExit('round 14128: no index row for %s' % name)
        idx = re.sub(pat, lambda m: m.group(1) + str(n) + m.group(2), idx, count=1)
    total = sum(int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', idx, re.M))
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % total, idx, count=1)
    write('docs/lane-notes.md', idx)
    nums = read('rounds/NUMBERS.md')
    row = '| %s | w9-notes | 2026-12-25 | Round %s (w9): the 421-circuit guard declares a budget and selects the picker the app fills |' % (N, N)
    if '| %s |' % N not in nums:
        write('rounds/NUMBERS.md', nums + ('' if nums.endswith('\n') else '\n') + row + '\n')
    print('applied round %s: guard header and two position selectors, index total %d' % (N, total))
