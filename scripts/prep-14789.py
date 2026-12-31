#!/usr/bin/env python3
"""Round 14789 (w12): a guard must prove its control is reachable, and a box runs three browser guards at once - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14789'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

SECTION = """
## A guard must prove its control is reachable before it drives it

Round 14769 (w6) pressed a chip that a person never sees - the element was there and 0x0 - and every assertion passed. The
round changed nothing a user could reach and the guard said it was green: worse than a dead guard, because a dead one
cannot pass.

Counted on 2026-12-27 over the 6802 browser guards: 31 click inside `page.evaluate`, which skips the actionability check
Playwright would otherwise make, and 29 of those never ask whether the control is visible at all - no `isVisible`,
`getBoundingClientRect`, `offsetParent`, `getClientRects`, no size. Those 29 are the population this class lives in; the
first twelve, in path order, are round14405, round14453, round14534, round453-passport-delete, round453-passport-undo and
round5598 to round5604.

The rule that follows: a guard that drives a control it cannot see proves nothing about the app. Before it clicks, it asks
for the rectangle and refuses a 0x0 one, or it clicks through the locator and lets Playwright refuse the hidden element for
it. A click inside `evaluate` is a deliberate bypass and has to say why it is safe.

## Three browser guards at a time, no more

w8 measured it on this box: six browser guards at once took a guard that runs in 16 s alone to 127 s in the pool, and three
of the six had not finished at 129-151 s. The guard was not slow; the pool was oversubscribed on one CPU. So a box runs at
most three browser guards at the same time, whatever runs them - a sample, a queue, a sweep. A sweep that needs more than
that waits for a slot rather than starting a fourth.
"""

marker = '## A declared budget is a ceiling, not a measurement'
if 'prove its control is reachable' not in text:
    if marker not in text:
        raise SystemExit('prep: the register has no budget section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries both sections')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the reachable control, and three browser guards at a time

w6's 14769 pressed a chip that was 0x0 and every assertion passed: the round changed nothing reachable. The census over
6802 browser guards finds 31 that click inside evaluate - the bypass that skips Playwright's actionability check - and 29
that never ask whether the control is visible at all. The register names the class and the rule: prove the rectangle before
driving the control, or click through the locator and let it refuse.

w8's measurement is the second half: six browser guards at once turned a 16 s guard into 127 s and three of the six never
finished, so a box runs three at a time, sample and sweep alike.
""" % N
body = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
index = root / 'docs/lane-notes.md'
it = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row in the lane index')
index.write_text(it[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + it[row.end(1):], encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
