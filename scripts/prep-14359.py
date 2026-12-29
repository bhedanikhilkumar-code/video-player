#!/usr/bin/env python3
"""Round 14359 (w12): the guard for a playlist saved in one tab showing up in the other.

A tooling round: one browser guard and the lane note for it. No app code changes, so no version and no tag. The guard's
bytes travel with the round as scripts/round14359-guard.b64, and the prep writes that file back because its own git reset
removes an untracked copy.
"""
import base64, io, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


GUARD = 'tests/round14359-a-playlist-saved-in-one-tab-shows-up-in-the-other.browser.cjs'
BLOB = 'scripts/round14359-guard.b64'

# The guard's bytes are read before the tree is reset: the reset removes the untracked copy an earlier call left in scripts/.
blob = None
for _p in (os.path.join(root, BLOB), '/downloads/claim-14359/round14359-guard.b64'):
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
if 'Round 14359' not in body or 'round538-harness' not in body:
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

SECTION = '''## Round 14359 (w12) - a playlist saved in one tab shows up in the other

The playlists store is written whole on every save, so two tabs on it are the shape where one tab's write can quietly drop
the other's playlist. Measured with two real tabs on one store: tab A saves the queue as "MixA" and tab B paints its row
without a reload; tab B then saves its own "MixB" and both tabs hold both, before and after a reload of the tab that saved
first. Nothing in this lane had a guard on the playlists store until 14331, and that one covers the delete-undo.

Proved able to fail: with the playlists storage listener ignoring its key (`if (e.key !== PL_KEY) return;` disabled), the
guard goes red on "the other tab paints the row for the playlist this one saved" with 0 rows. Worth knowing why the store
check alone would not have caught it: the store is shared, so a tab that never hears the change still reads it, and the row
on screen is what separates the two.

Guard: `tests/round14359-a-playlist-saved-in-one-tab-shows-up-in-the-other.browser.cjs` (about 39 s - two boots and a reload).
'''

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
         'scripts/prep-14359.py', 'scripts/land-14359.sh', 'scripts/patch-14359.py']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14359.py', base, *files)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-14359.py')
