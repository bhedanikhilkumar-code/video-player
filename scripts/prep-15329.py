#!/usr/bin/env python3
"""Round 15329 (w12): two guards pinned a sentence the app replaced - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15329'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

EDITS = {
    'tests/round15133-lyrics-mixed-paste-one-line.browser.cjs': [
        ("/1 line had none/", "/1 line could not be timed/"),
        ("'one untimed: the toast says one line has none, got '", "'one untimed: the toast says one line could not be timed, got '"),
        ("/2 lines had none/", "/2 lines could not be timed/"),
        ("'two untimed: the toast says two lines have none, got '", "'two untimed: the toast says two lines could not be timed, got '"),
    ],
    'tests/round15094-lyrics-mixed-paste.browser.cjs': [
        ("/2 lines had none/", "/2 lines could not be timed/"),
        ("'mixed: the toast says how many lines had no time, got '", "'mixed: the toast says how many lines could not be timed, got '"),
    ],
}
for rel, pairs in EDITS.items():
    p = root / rel
    t = p.read_text(encoding='utf-8')
    n_done = 0
    for old, new in pairs:
        if old in t:
            t = t.replace(old, new)
            n_done += 1
    p.write_text(t, encoding='utf-8')
    print('prep: %s - %d of %d lines now pin the current sentence' % (rel, n_done, len(pairs)))

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## A dead guard hid a wording change from its two neighbours'
SEC = """
## A dead guard hid a wording change from its two neighbours

Reviving the sixteen absolute-path guards turned four reds. Two of them - round15133 and round15094, both about the mixed-paste
toast - are the same cause, and it is the dead family's fault rather than the app's.

Round 15149 changed the app's sentence on purpose: the toast now says "times ignored because 1 line could not be timed",
because the app does not know whether a line had no time or a time it could not read, and the old "had none" claimed a reason
it did not have. Its own guard pins the new sentence and passes. The two sibling guards kept asserting "had none" - and all
three were in the sixteen that required the harness by an absolute path, so none of them ran. The app's change could not be
seen by the guards that disagree with it, because those guards were dead. A dead guard does not only fail to catch the app; it
lets its neighbours drift out of date without a red anywhere.

Measured on the tip before the change: round15133 fails with the toast reading "Timed lyrics pasted - 3 lines kept, times
ignored because 1 line could not be timed." and round15094 with the same sentence at a count of two. Both now pin the sentence
the app actually says, and both go green - the red was the evidence, not the assumption.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the drifted-sentence section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): two guards pinned a sentence the app had replaced

Reviving the sixteen dead guards turned four reds. Two of them, round15133 and round15094, asserted the pre-15149 mixed-paste
sentence ("N lines had none"); 15149 changed it to "could not be timed" on purpose and its own guard - one of the sixteen dead
ones - pins the new sentence. Dead guards let their neighbours drift without a red. Both now pin what the app says, measured
on the tip first.
""" % N
b = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in b:
    note.write_text(b.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
idx = root / 'docs/lane-notes.md'
it = idx.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row')
cnt = len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))
it = it[:row.start(1)] + str(cnt) + it[row.end(1):]
s = re.search(r'^The rows above sum to (\d+) sections', it, re.M)
if s:
    rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\([^)]+\) \| (\d+) \|', it, re.M)]
    if sum(rows) != int(s.group(1)):
        it = it[:s.start(1)] + str(sum(rows)) + it[s.end(1):]
idx.write_text(it, encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-module-%s.py' % N
files = list(EDITS) + ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
r = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if r.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (r.stdout + r.stderr)[-500:])
man = (root / patch).read_text(encoding='utf-8')
def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(l.startswith('HUNK') and ('"%s ' % name) in l for l in text.splitlines())
miss = [f for f in files if not carried(f, man)]
if miss:
    raise SystemExit('prep: names but does not carry: %s' % ', '.join(miss))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
