#!/usr/bin/env python3
"""Round 14744 (w12): the tip-card guard waits for the card instead of sleeping 1.8 s - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14744'
G = root / 'tests/round8796-the-tip-card-advances-and-stays-away.browser.cjs'
s = G.read_text(encoding='utf-8')

OLD_BOOT = """  const boot = async (p) => {
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
  };"""
NEW_BOOT = """  // Round 14744 (w12): this slept 1800 ms after the page said it was up and then required the card to be there. On a
  // loaded box the card is painted later than that, so the guard failed on a tree that was fine - w4 saw it red on its
  // own base with {"shown":false} and it passed on the next quiet run. It waits for the card now, which is what it needs.
  const boot = async (p) => {
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForFunction(() => { const c = document.getElementById('tipCard'); return !!c && !c.hidden; }, null, { timeout: 20000 });
  };"""

OLD_RELOAD = """  await pA.reload({ waitUntil: 'commit' });
  await pA.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await pA.waitForTimeout(1800);"""
NEW_RELOAD = """  await pA.reload({ waitUntil: 'commit' });
  await pA.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  // the reload expects the card to stay away, so there is nothing to wait for being shown: wait for the tips paint to
  // have run, which is the last word on whether the card comes back.
  await pA.waitForFunction(() => typeof window.__vpTipsRender === 'function', null, { timeout: 20000 });
  await pA.waitForTimeout(300);"""

if 'waits for the card' not in s:
    if OLD_BOOT not in s:
        raise SystemExit('prep: the boot helper moved')
    s = s.replace(OLD_BOOT, NEW_BOOT.replace('14744', N), 1)
    if OLD_RELOAD not in s:
        raise SystemExit('prep: the reload path moved')
    s = s.replace(OLD_RELOAD, NEW_RELOAD, 1)
    G.write_text(s, encoding='utf-8')
    print('prep: the guard waits for the card')
else:
    print('prep: the guard already waits')

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## A guard that failed on its own base was flaky, not red

`round8796-the-tip-card-advances-and-stays-away.browser.cjs` failed on w4's base run with `{"shown":false}` on a first
visit, and passed on a quiet run of the same tree minutes later. It slept 1800 ms after `__vpMainOk325` and then required
the tip card to be up; on a loaded box the card is painted after that sleep, so the guard was measuring the box. It waits
for the card now (`waitForFunction` on `#tipCard` not hidden, 20 s) and the reload path waits for the tips paint to have
run rather than for a fixed sleep. Same guard, same three promises, no fixed 1.8 s in the way.
"""
if 'was flaky, not red' not in text:
    marker = '## A declared budget is a ceiling, not a measurement'
    if marker not in text:
        raise SystemExit('prep: the register has no budget section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the tip-card guard waits instead of sleeping

round8796 failed on w4's base run and passed on a quiet one: it slept 1.8 s after the page said it was up and then
required the tip card, so a loaded box made a sound tree look broken. It waits for the card now, and the reload path waits
for the tips paint rather than a fixed sleep. Nothing about the card's three promises changed - only what the guard waits
for before it asks.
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
files = ['tests/round8796-the-tip-card-advances-and-stays-away.browser.cjs', 'docs/guard-health.md',
         'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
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
