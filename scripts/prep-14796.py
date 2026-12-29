#!/usr/bin/env python3
"""Round 14796 (w12): the lander's own net is red, and its changes land through it - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14796'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

SECTION = """
## The lander's own net is red, and its changes land through it

Measured on 2026-12-27 on a full clone (18,974 commits, `is-shallow-repository` false), every guard re-run alone with no live
chrome on the box, over the first 800 node guards: **53 are red**. Forty-two of them are `scripts/land.py`'s own guards, and
their files were last touched between 18 and 24 December - so they have been red for days while `land.py` kept changing.

By what they protect:

| family | count | examples |
| --- | --- | --- |
| version | 6 | round12919, round13068, round13729, round13782, round13812, round13959 |
| claim | 4 | round12887, round12933, round13131, round13704 |
| lock | 7 | round11613, round12456, round13025, round13739, round13741, round13753, round14103 |
| sample and gate | 9 | round10809, round13097, round13123, round13136, round13733, round13821, round13823, round13825, round13882 |
| ledger and lane notes | 5 | round11311, round11321, round13063, round13124, round13138 |
| lander misc | 11 | round11315, round12576, round12830, round12923, round13082, round13102, round13761, round13763, round13797, round13863, round13877 |
| app and download | 11 | round12309, round13078, round13119, round13940, round13951, round13953, round13964, round13990, round14017, round14108 |

Two shapes in the failure messages are worth naming. Several stop at `Command failed: git reset -q --hard main` - a guard that
resets a clone and cannot, because the tree it runs in is not the one it expects. And round13761-wholefile fails with "the
gate did not name the unauthored removal: prepush-check: ok", which is a guard watching the exact check this file's own
section on hollow landings is about.

What this means: a change to `land.py` lands through a gate whose own regression net is red, and the sample never picks those
guards up, because they name `land.py` and the sample prices them out. The rule that follows is plain - before a change to
`land.py`, run its own guards; a red one is a hole in the net, not noise to route around.
"""
if "The lander's own net is red" not in text:
    marker = '## A declared budget is a ceiling, not a measurement'
    if marker not in text:
        raise SystemExit('prep: the register has no budget section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the red-net section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): fifty-three red under the lander

Over the first 800 node guards, run alone on a full clone with no live chrome: 53 red, 42 of them land.py's own, last
touched 18-24 December. Two shapes recur - a guard whose `git reset -q --hard main` fails because the tree is not the one it
expects, and round13761 watching for the unauthored-removal refusal that this register's hollow-landing section is about.
The point is not the count: it is that land.py has been changing while the net under it was already red, and the sample
prices those guards out because they name land.py.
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
