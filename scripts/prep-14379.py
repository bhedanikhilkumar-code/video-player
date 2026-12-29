#!/usr/bin/env python3
"""Round 14379 (w12): the guard for a playlist saved in one tab showing up in the other.

A tooling round: one browser guard and the lane note for it. No app code changes, so no version and no tag. The guard's
bytes travel with the round as scripts/round14379-guard.b64, and the prep writes that file back because its own git reset
removes an untracked copy.
"""
import base64, io, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


GUARD = 'tests/round14379-an-import-says-what-it-took.browser.cjs'
BLOB = 'scripts/round14379-guard.b64'

# The guard's bytes are read before the tree is reset: the reset removes the untracked copy an earlier call left in scripts/.
blob = None
for _p in (os.path.join(root, BLOB), '/downloads/claim-14379/round14379-guard.b64'):
    if os.path.exists(_p):
        blob = io.open(_p, encoding='utf-8').read().strip()
        break
if not blob:
    raise SystemExit('prep: no %s next to the tree or in the claim directory' % BLOB)

r0 = sh('git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not fetch origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
r0 = sh('git', 'reset', '--hard', '--quiet', 'origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not reset to origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)

body = base64.b64decode(blob).decode('utf-8')
if 'Round 14379' not in body or 'round538-harness' not in body:
    raise SystemExit('prep: %s does not decode to this round\'s guard' % BLOB)

if not os.path.exists(os.path.join(root, BLOB)) or io.open(os.path.join(root, BLOB), encoding='utf-8').read().strip() != blob:
    io.open(os.path.join(root, BLOB), 'w', encoding='utf-8', newline='\n').write(blob + '\n')
    print('prep: wrote %s' % BLOB)

if os.path.exists(os.path.join(root, GUARD)) and sh('git', 'ls-files', '--error-unmatch', GUARD).returncode != 0:
    os.remove(os.path.join(root, GUARD))
    print('prep: removed the untracked copy of %s so the patch can create it' % GUARD)
if not (os.path.exists(os.path.join(root, GUARD)) and io.open(os.path.join(root, GUARD), encoding='utf-8').read() == body):
    io.open(os.path.join(root, GUARD), 'w', encoding='utf-8', newline='\n').write(body)
    print('prep: wrote %s' % GUARD)

SECTION = '## Round 14379 (w12) - an import says what it took, and both tabs paint what landed\n\nThe import merges a file into the library the store holds, and the queue keeps its own cap of 50 rows. Measured with a\n500-row backup imported into a 2-row queue: the import\'s own line reads "Imported 48 queued, 0 favourites and 0 playlists.\nNot added because the queue is full at 50: 452." - the rows that landed and the rows the cap refused, in one sentence. Both\ntabs paint the 50 rows without a reload, and the tab that imported still paints them after one.\n\nNothing was broken here. Round 14364 pins the store both tabs read; this one pins the sentence a person reads and the rows a\nperson sees, which is the half that guard could not cover.\n\nProved able to fail: with the queue-cap sentence silenced (`if (capN && 0)`), it goes red on "and names the rows the cap\nrefused instead of dropping them in silence" with the line reading only "Imported 48 queued, 0 favourites and 0 playlists."\nThat is the exact shape of the defect the sentence exists to prevent.\n\nGuard: `tests/round14379-an-import-says-what-it-took.browser.cjs` (about 45 s - two boots, the import and a reload).\n'

note = os.path.join(root, 'docs/lane-notes/timers.md')
if not os.path.exists(note):
    raise SystemExit('prep: docs/lane-notes/timers.md is not in this tree')
body_note = io.open(note, encoding='utf-8').read()
head_line = SECTION.strip().splitlines()[0]
if head_line in body_note:
    print('prep: timers.md already carries this section')
else:
    io.open(note, 'w', encoding='utf-8', newline='\n').write(body_note.rstrip('\n') + '\n\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/timers.md')

# The lane-notes index: this prep moves its own row and nothing else. The total sentence is the landing's to settle.
sections = len(re.findall(r'^## ', io.open(note, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body_idx = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[timers\.md\]\(lane-notes/timers\.md\) \| (\d+) \|', body_idx, re.M)
if row and int(row.group(1)) != sections:
    body_idx = body_idx[:row.start(1)] + str(sections) + body_idx[row.end(1):]
    print('prep: the timers.md row now states %d sections (was %s)' % (sections, row.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body_idx)

files = ['docs/lane-notes/timers.md', 'docs/lane-notes.md', GUARD, BLOB,
         'scripts/prep-14379.py', 'scripts/land-14379.sh', 'scripts/patch-14379.py']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14379.py', base, *files)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-14379.py')
