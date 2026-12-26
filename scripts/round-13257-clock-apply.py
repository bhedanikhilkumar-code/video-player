#!/usr/bin/env python3
"""Round 13257: the stats-language guard's expectation stops depending on today.

tests/round8731-two-stats-lines-speak-the-readers-language.browser.cjs seeds last month's days 3, 10 and 17 and expects
the month-compare line to read +168% over the range 3-15. The app compares the elapsed days of this month against the same
days of last month, so with that seed the expected figure is what the app computes only while today is the 15th: day 17
is then outside the compared range and last month counts 2400 s. From the 16th the range grows to 3-22, all three seeded
days count, and the line reads +79% - the guard was green on the 15th and red from the 16th with nothing changed in the
app. Repair: the seed and the page share one fixed day, noon on the 15th, so the figure and the range are the same every
day the guard runs.
"""
import os
import re
import sys

GUARD = 'tests/round8731-two-stats-lines-speak-the-readers-language.browser.cjs'
src = open(GUARD, encoding='utf-8').read()

BACK_OLD = "const back = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };"
BACK_NEW = ("// Round 13257: this guard's expectation was a function of today. The app compares the elapsed days of this month\n"
            "// against the same days of last month, so with the seed's last-month days at 3, 10 and 17 the expected +168% and\n"
            "// the 3-15 range are what it computes only while today is the 15th - the guard was green on the 15th and red from\n"
            "// the 16th, and nothing in the app changed. The seed and the page now share one fixed day, noon on the 15th, so the\n"
            "// figure and the range are the same every day the guard runs.\n"
            "const NOW = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 15, 12, 0, 0); })();\n"
            "const back = (n) => { const d = new Date(NOW); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };")
if src.count(BACK_OLD) != 1:
    sys.exit('apply: the back() helper is not where the round expects it (%d)' % src.count(BACK_OLD))
src = src.replace(BACK_OLD, BACK_NEW)

PM_OLD = "const pm = new Date(); pm.setDate(1); pm.setMonth(pm.getMonth() - 1);"
PM_NEW = "const pm = new Date(NOW.getFullYear(), NOW.getMonth() - 1, 1);"
if src.count(PM_OLD) != 1:
    sys.exit('apply: the previous-month seed is not where the round expects it (%d)' % src.count(PM_OLD))
src = src.replace(PM_OLD, PM_NEW)

CTX_OLD = "    const ctx = await browser.newContext({ serviceWorkers: 'block' });"
CTX_NEW = ("    const ctx = await browser.newContext({ serviceWorkers: 'block' });\n"
           "    await ctx.clock.setFixedTime(NOW);   // round NUM: the page and the seed agree on the day")
if src.count(CTX_OLD) != 1:
    sys.exit('apply: the context is not where the round expects it (%d)' % src.count(CTX_OLD))
src = src.replace(CTX_OLD, CTX_NEW)
open(GUARD, 'w', encoding='utf-8').write(src)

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
NOTE_HEAD = '## Round 13257 (downloader lane): a guard whose expectation was a function of today'
NOTE_TEXT = NOTE_HEAD + """

tests/round8731-two-stats-lines-speak-the-readers-language.browser.cjs seeds last month's days 3, 10 and 17 and expects
the month-compare line to read +168% over 3-15. The app compares the elapsed days of this month against the same days of
last month, so that figure is what it computes only while today is the 15th. From the 16th the range grows, the third
seeded day counts, and the line reads +79%: green on the 15th, red from the 16th, and nothing in the app changed. The
next person to see it red would otherwise bisect for a merge that does not exist.

The repair is the clock, not the number: the seed is computed from one fixed day (noon on the 15th) and the page's clock
is fixed to the same day, so the range and the percentage are the same every day the guard runs. Changing 168 to 79 would
have moved the failure to tomorrow.

The shape, for the next sweep: 216 browser guards call getDate(), and one has an expectation that is a function of the
day. Most of the 216 use today to build a day key, which is correct and stable; the defect is an expected figure computed
from a date-dependent window. Grep for that, not for dates.
"""
note = open(NOTE_PATH, encoding='utf-8').read() if os.path.exists(NOTE_PATH) else ''
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
row = re.compile(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|')
mm = row.search(idx)
if not mm:
    sys.exit('apply: the downloader row is not where the round expects it')
idx = idx[:mm.start(1)] + str(int(mm.group(1)) + 1) + idx[mm.end(1):]
open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13257: the stats guard keeps its figure every day')
