#!/usr/bin/env python3
"""Round 15301 (w12): my own count was wrong, and nine guards read the page's script - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '15301'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
HEAD = 'My own count was wrong: thirty-four browser guards, not five'
SECTION = """
## My own count was wrong: thirty-four browser guards, not five

The section above ends "The five browser guards among the forty-five were not measured this pass". That count is wrong, and
it is wrong in the direction that makes the next pass look done before it starts. The changed set is 45 files: 34
`.browser.cjs`, 6 `.test.cjs`, and 5 others (`corpse-landing-stub.py`, round15155, round15195, round15250, round15270). The
ten I measured are every non-browser file in it except the stub fixture; the browser count is 34, not five.

The browser sweep started at 03:42 with NODE_PATH set, three at a time, and came back like this before it was stopped:

    round-restore-line-names-the-settings            FAIL 62 s  page.evaluate: Execution context was destroyed
    round10059-the-history-list-says-what-it-keeps   rc=124 at 70 s  harness: box - 1 CPU(s), cpu pressure some
    round13743-the-history-cap-note-names-the-rows   rc=124 at 70 s  same

A 70 s ceiling on a one-core box measures the box, not the guard - the harness prints the CPU count itself. So the sweep was
stopped rather than recorded, and it needs its own window with no landing beside it and a per-guard budget above 70 s. A
timeout written down as a red would have put three guards on a repair list for being slow.

## Nine guards read the page's inline script instead of its text

Fleet rule from main, 2026-12-28, caught by w2 in its own round 15253: `document.body.textContent` carries the source of the
page's inline `<script>` elements, so a bundle's own string satisfies a guard on a build where the chip never speaks. Read
`innerText` instead, poll it, and join the `innerText` of the candidate note or toast elements rather than reading the body.

Nine guards in tests/ read `body.textContent` today, with the round that wrote each:

    round10056-a-damaged-store-is-announced-wherever-it-lives   moments/notes/lyrics
    round11809-the-search-box-finds-what-it-says-it-searches    w11
    round12468-a-wifi-login-page-does-not-become-the-app        w14
    round12469-an-update-that-meets-a-login-page-keeps-the-app  w14
    round12529-a-check-that-checked-nothing-does-not-say-all-is-well
    round13253-one-sentence-for-the-local-file-panel            w8
    round15253-clear-upcoming-names-an-unstarted-queue          w2 - the round that found the rule
    round6134-panel-text-translated                             w6 (from 13948)
    round9712-three-error-sentences-driven

None of the nine is on the fifty-three, so no red of ours is explained by it, and none of the nine is this lane's. Fixing them
is a pass of its own: each has to be rewritten to read `innerText` and then broken, or the green has only moved from a false
subject to an unmeasured one.
"""
if HEAD not in text:
    NOTE.write_text(text.rstrip('\n') + '\n' + SECTION, encoding='utf-8')
    print('prep: the register carries the correction and the textContent list')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the count was wrong, and the page's script is not its text

Two corrections in one pass. The changed-guards section said five browser guards; the changed set holds 34 of them, and the
ten I measured are every non-browser file except the stub fixture. And the fleet rule from main: document.body.textContent
carries the inline script's source, so a guard can read the bundle's own string and go green on a build where nothing on
screen says it - read innerText, poll it, join the note elements. Nine guards still read the body; none is this lane's.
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
patch = 'scripts/patch-module-%s.py' % N
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
