#!/usr/bin/env python3
"""Round 16148 (w12): break the sentence a guard reads; prefixing it leaves the guard green."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

L = root / 'docs/lane-notes.md'
s = L.read_text(encoding='utf8')
HEAD = '## A mutation lands in the file the sentence comes from, or it measures nothing'
MARK = 'Break the sentence the guard reads; do not tag it'
ADD = """
Break the sentence the guard reads; do not tag it. Measured twice in one sitting on round10102, on the offline banner's
promise: mutating "saved offline copies can play without internet" to "MUTBAN saved offline copies can play without
internet" leaves the guard's own `/saved offline copies can play without internet/` matching, so the guard came back green
and read as blind - twice, once against `index.html` and once against `app-1`. Replacing the phrase itself with "copies can
play without internet" turned the same guard red on its next run, and it was the app's table in `app-1` that painted the
banner, not the markup in `index.html`.

So a mutation has to remove the words the assertion looks for: rewrite the sentence, or cut the fragment a regex matches,
rather than putting a tag in front of it. A guard whose regex only matches part of a sentence needs that part changed, and
a mutation that leaves the matched text intact measures nothing at all - the same nothing as mutating the wrong file.
"""
if MARK not in s:
    i = s.index(HEAD)
    j = s.find('\n## ', i + len(HEAD))
    if j < 0:
        j = len(s)
    s = s[:j] + ADD + s[j:]
    L.write_text(s, encoding='utf8')
    print('prep: the lane notes carry the break-the-sentence rule')

dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/lane-notes.md', 'scripts/prep-16148.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))
