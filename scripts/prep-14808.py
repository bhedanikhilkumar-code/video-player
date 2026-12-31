#!/usr/bin/env python3
"""Round 14808 (w12): a red found three at a time is not a verdict - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14808'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

SECTION = """
## A red found three at a time is not a verdict

Measured on 2026-12-27 over the browser guards: 1,514 `*.browser.cjs` files were touched in the repo since 24 December, 480
of them carry a fixed sleep of a second or more and an assertion, and 24 of those were hash-picked to run alone. The first
nine are in, on a clean box (no live chrome, load 0.36), and two of the three reds are not the guard's fault:

| guard | beside another guard | alone |
| --- | --- | --- |
| round14672 (the unwatched badge counts the list) | red in 14-17 s, `page.goto: Timeout 10000ms exceeded` | PASS in 20 s |
| round3341 (the gesture pad answers real touch) | red in 44 s | PASS in 21 s |
| round7647 (the import line names the stores) | red | red, line 22 |

The two that pass alone were reproduced twice as a pair (round14672 with round14689, then with round14652), so the shape is
the box, not the guard: both sit on a hard ten-second budget for the first paint, and three browsers at once push that paint
past it. The third is a real red and stays red: the export no longer carries `vp-scratch.v1`, which the app still ships and
the import line still announces - an app decision, not something a guard should be widened around.

So the three-at-a-time cap protects the box and still manufactures reds. A red from a concurrent sweep is a lead, not a
verdict: run it alone before it reaches a list, and write "alone" or "not alone" beside every red.

One more thing this sweep taught, at my own expense: the clone I swept from was 370 commits behind `origin/main`, and two
guards "failed" with `MODULE_NOT_FOUND` only because their files did not exist in that tree. A sweep is only worth its
numbers if the tree is at `origin/main` first - check `git rev-list --count HEAD..origin/main` is 0 before the first guard
runs.
"""
if "A red found three at a time is not a verdict" not in text:
    marker = "## The lander's own net is red, and its changes land through it"
    if marker not in text:
        raise SystemExit('prep: the register has no red-net section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the concurrent-red section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a red found three at a time is not a verdict

Nine of 24 hash-picked browser guards run alone: two reds that are green alone (round14672 and round3341, both on a hard
ten-second first-paint budget), one real red (round7647: the export dropped vp-scratch.v1). The cap protects the box and
manufactures reds, so every red is labelled "alone" or "not alone" before it reaches a list. The clone that swept was 370
commits stale and produced two phantom MODULE_NOT_FOUND reds; the tree is checked at origin/main first now.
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
