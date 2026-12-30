#!/usr/bin/env python3
"""Round 14964 (w12): a first paint gets its own budget - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14964'
H = root / 'tests/round445-harness.cjs'
s = H.read_text(encoding='utf-8')
anchor = "p.setDefaultTimeout(10000);"
WRAP = (anchor + "\n"
        " // Navigation gets its own budget: three browsers at once push a first paint past the ten-second default above, and a\n"
        " // guard that cannot reach the page is not a guard that found anything. Actions keep the tight default.\n"
        " const nav=p.goto.bind(p),rel=p.reload.bind(p);\n"
        " p.goto=(u,o)=>nav(u,{waitUntil:'domcontentloaded',timeout:60000,...(o||{})}).catch(e=>{throw new Error('the page did not load within its own budget: '+String((e&&e.message)||e).split('\\n')[0]);});\n"
        " p.reload=(o)=>rel({waitUntil:'domcontentloaded',timeout:60000,...(o||{})}).catch(e=>{throw new Error('the page did not reload within its own budget: '+String((e&&e.message)||e).split('\\n')[0]);});")
if "p.goto=(u,o)=>nav(u," not in s:
    if anchor not in s:
        raise SystemExit('prep: the harness has no default timeout to anchor on')
    H.write_text(s.replace(anchor, WRAP, 1), encoding='utf-8')
    print('prep: the harness gives navigation its own budget')

G = root / ('tests/round%s-a-first-paint-gets-its-own-budget.test.cjs' % N)
if not G.exists():
    G.write_text((Path('/downloads/claim-nav/guard.tmpl.cjs').read_text(encoding='utf-8').replace('14964', N)), encoding='utf-8')
    print('prep: the guard is written')

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## A first paint gets its own budget

round14672 went red three times in 14-17 s with `page.goto: Timeout 10000ms exceeded` when it shared the box with one other
browser guard, and passed in 20 s alone. Its harness set one blanket ten-second default, so the first paint of the page and
the click on a chip waited exactly as long. Two fixes were measured: giving `boot` its own budget moved the failure to the
guard's own reload, and giving navigation its own budget - `goto` and `reload`, sixty seconds, `domcontentloaded` - made the
same guard pass in 63 s beside two others. Actions keep the ten-second default, so a missing element still fails fast.

The guard round%s pins it for both harnesses: round445's navigation budgets on `goto` and `reload`, round538's boot budgets on
the first paint and on the app saying it is ready, and the finite action default that keeps a missing element a fast failure.
""" % N
if "A first paint gets its own budget" not in text:
    marker = "## Second pass at cb63e6db2: fifteen green, thirty-eight red, and none broke"
    if marker not in text:
        raise SystemExit('prep: no second-pass section to anchor on')
    NOTE.write_text(text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1), encoding='utf-8')
    print('prep: the register carries the navigation-budget section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a first paint gets its own budget

round14672 reds in 14-17 s beside one other browser guard and passes in 20 s alone: the harness gave the first paint the same
ten seconds as a click. Navigation now has its own sixty-second budget on goto and reload, actions keep the ten-second
default, and the same guard passes in 63 s beside two others. The guard pins both harnesses.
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
files = ['tests/round445-harness.cjs', G.name and ('tests/' + G.name), 'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
files = ['tests/round445-harness.cjs', 'tests/' + G.name, 'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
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
