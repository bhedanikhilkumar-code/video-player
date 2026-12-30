#!/usr/bin/env python3
"""Round 14756 (w12): three guards wait for the state they assert instead of sleeping - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14756'

EDITS = [
    ('tests/round10005-the-queue-progress-bar-follows-the-queue.browser.cjs',
     "    await p.waitForTimeout(1500);",
     "    // Round %s (w12): this slept 1500 ms and then read the bar. It waits for the bar to say what the assertions are\n"
     "    // about, so a loaded box cannot make it read an empty one - and the guard no longer pays the sleep.\n"
     "    await p.waitForFunction(() => { const g = document.querySelector('#qProg'), t = document.querySelector('#qProgTxt');\n"
     "      if (!g || !t) return false; const st = getComputedStyle(g);\n"
     "      if (g.hidden || st.display === 'none' || st.visibility === 'hidden') return false;\n"
     "      return /[0-9]+ *\\/ *[0-9]+/.test((t.textContent || '').trim()); }, null, { timeout: 15000 });" % N),
    ('tests/round10013-a-full-queue-says-so-where-it-can-be-heard.browser.cjs',
     "  await p.waitForTimeout(1200);\n\n  const shown = await p.evaluate(() => window.__q10013);",
     "  // Round %s (w12): this slept 1200 ms and then read the answer. It waits for the answer now, which is the thing it\n"
     "  // needs and cannot be late on a loaded box.\n"
     "  await p.waitForFunction(() => (window.__q10013 || []).length > 0, null, { timeout: 15000 });\n\n"
     "  const shown = await p.evaluate(() => window.__q10013);" % N),
    ('tests/round10500-the-player-error-slot-is-readable-and-announced.browser.cjs',
     "      await page.waitForTimeout(1500);\n      const st = await read(page);",
     "      // Round %s (w12): this slept 1500 ms and then read the slot. It waits for the slot to be shown, which is the\n"
     "      // state the assertions below are about.\n"
     "      await page.waitForFunction(() => { const e = document.getElementById('playerError'); if (!e) return false;\n"
     "        const s = getComputedStyle(e); return !e.hidden && s.display !== 'none' && s.visibility !== 'hidden'; }, null, { timeout: 15000 });\n"
     "      const st = await read(page);" % N),
]

for rel, old, new in EDITS:
    p = root / rel
    t = p.read_text(encoding='utf-8')
    if new.splitlines()[0] in t:
        print('prep: %s already waits' % rel)
        continue
    if t.count(old) != 1:
        raise SystemExit('prep: %s does not carry the sleep this prep expects (%d)' % (rel, t.count(old)))
    p.write_text(t.replace(old, new, 1), encoding='utf-8')
    print('prep: %s waits for the state it asserts' % rel)

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
### Three of the sleeping guards now wait for what they assert

The census above says which guards sleep. These three were converted, each run twice before and twice after on the same
box, and each one's own assertion is unchanged:

| guard | before | after |
| --- | --- | --- |
| `round10005-the-queue-progress-bar-follows-the-queue.browser.cjs` | 12 s, 12 s | 10 s, 11 s |
| `round10013-a-full-queue-says-so-where-it-can-be-heard.browser.cjs` | 24 s, 24 s | 22 s, 22 s |
| `round10500-the-player-error-slot-is-readable-and-announced.browser.cjs` | 24 s, 23 s | 18 s, 18 s |

The wait is on the state the assertion is about, never on the assertion itself: 10005 waits for the bar to say a count,
10013 for the app to have answered at all, 10500 for the error slot to be shown. A guard that waits for its own conclusion
proves nothing, so each one still asserts the sentence, the role and the covering element it always did.
"""
if 'Three of the sleeping guards now wait' not in text:
    marker = '## A declared budget is a ceiling, not a measurement'
    if marker not in text:
        raise SystemExit('prep: the register has no budget section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the three conversions')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): three sleeping guards wait for what they assert

10005 slept 1500 ms then read the queue bar, 10013 slept 1200 ms then read the app's answer, 10500 slept 1500 ms then read
the player error slot. Each now waits for that state (15 s ceiling) and asserts exactly what it did before - 12 to 10-11 s,
24 to 22 s, 24 to 18 s, two runs each. The wait is on the state, never on the conclusion.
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
files = [e[0] for e in EDITS] + ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md',
                                 'scripts/prep-%s.py' % N, patch]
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
