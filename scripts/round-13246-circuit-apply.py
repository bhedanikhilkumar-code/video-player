#!/usr/bin/env python3
"""Round 13246: round421's circuit guard drives the picker the app actually fills.

The guard selected `selectOption('0')` on #circuitPick421. Since round 12811 the app gives each option the value
"lp:" + name + NUL + a + NUL + b (the loop's identity, so a reorder in another tab cannot move the choice), and the only
option with an empty value is the placeholder - so '0' matched nothing, Playwright retried for the whole 30 s default and
then threw TimeoutError "did not find some options". It could not pass at any budget on any base since 12811; the default
only made it look like a timing problem. Re-apply the repair onto the base the lock holds.
"""
import os
import re
import sys

GUARD = 'tests/round421-circuit-end.browser.cjs'
src = open(GUARD, encoding='utf-8').read()

OLD_HEAD = '// Run with Playwright and local Chrome: node tests/round419.browser.cjs\n'
NEW_HEAD = ('// Run with Playwright and local Chrome: node tests/round421-circuit-end.browser.cjs\n'
            '//\n'
            '// Round 13246: this guard selected the picker option by the value "0" and could never pass - round 12811 gave\n'
            '// every option the value "lp:" + name + NUL + a + NUL + b, so the only empty value on the select is the\n'
            '// placeholder, and the 30 s it spent was Playwright retrying a selector the app had stopped using. It selects\n'
            '// the one saved loop by position now, which is what it always meant. Measured after the repair: 9.0 s, three\n'
            '// runs in a row, against the 30 s default.\n')
if src.count(OLD_HEAD) != 1:
    sys.exit('apply: the header is not where round 13246 expects it (%d)' % src.count(OLD_HEAD))
src = src.replace(OLD_HEAD, NEW_HEAD)

OLD_SEL = "await page.locator('#circuitPick421').selectOption('0');"
NEW_SEL = "await page.locator('#circuitPick421').selectOption({ index: 1 });"
if src.count(OLD_SEL) != 1:
    sys.exit('apply: the picker line is not where round 13246 expects it (%d)' % src.count(OLD_SEL))
src = src.replace(OLD_SEL, NEW_SEL)
open(GUARD, 'w', encoding='utf-8').write(src)

# The version: the next step above the base, derived from the base this is applied onto, never claimed.
pkg = open('package.json', encoding='utf-8').read()
m = re.search(r'"version": "(\d+)\.(\d+)\.(\d+)"', pkg)
if not m:
    sys.exit('apply: package.json carries no version line')
major, minor = int(m.group(1)), int(m.group(2))
want = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
base_v = tuple(int(x) for x in m.groups())
if tuple(int(x) for x in want.split('.')) <= base_v:
    sys.exit('apply: the base is at %s and this round would write %s, which is not ahead of it' % (m.group(0), want))
pkg = pkg[:m.start()] + '"version": "%s"' % want + pkg[m.end():]
open('package.json', 'w', encoding='utf-8').write(pkg)
back = re.search(r'"version": "([^"]+)"', open('package.json', encoding='utf-8').read())
if not back or back.group(1) != want:
    sys.exit('apply: package.json did not take %s' % want)
print('version %s -> %s' % (".".join(map(str, base_v)), want))

NOTE_PATH = 'docs/lane-notes/downloader.md'
NOTE_HEAD = '## Round 13246 (downloader lane): a guard that could never pass, and the 30 s that hid it'
NOTE_TEXT = NOTE_HEAD + """

tests/round421-circuit-end.browser.cjs prints a BUDGET FAILURE on other lanes' landings - it declares no budget, so it
gets the 30 s default, and it does not finish inside it even run alone. The budget was never the problem: the guard
drove `selectOption('0')` on `#circuitPick421`, and since round 12811 every option carries the value "lp:" + name + NUL
+ a + NUL + b, so the only empty value is the placeholder and '0' matched nothing. Playwright spent the 30 s retrying and
then threw "did not find some options". It could not have passed at any budget on any base since 12811.

The repair selects the one saved loop by position, with the reason on the line, and the header names its own file
instead of round419's. Measured after: 9.0 s, three runs in a row, against the 30 s default - so no declaration, because
a number nobody needs is how the next reader learns to distrust the declarations.

The class is worth carrying: a guard that dies at its budget is not automatically slow. Two questions, in this order -
could it pass at all, and then what does it actually cost. A sample of thirty of the 422 browser guards a landing on
index.html can reach found four genuinely over 30 s (36, 39, 39 and 55 s) and six that fail inside their budget, of
which this one was the first.
"""
note = open(NOTE_PATH, encoding='utf-8').read() if os.path.exists(NOTE_PATH) else ''
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
row = re.compile(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|')
mm = row.search(idx)
if not mm:
    sys.exit('apply: the downloader row is not where round 13246 expects it')
idx = idx[:mm.start(1)] + str(int(mm.group(1)) + 1) + idx[mm.end(1):]
open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13246: the circuit guard selects the picker the app fills')
