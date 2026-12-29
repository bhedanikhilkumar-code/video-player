#!/usr/bin/env python3
"""Round 14331 (w12): the guard for a playlist delete-undo that keeps another tab's playlist.

A tooling round: it adds one browser guard and the lane note for it. No app code changes, so no version and no tag. The
guard's bytes travel with the round as scripts/round14331-guard.b64 so the prep carries no source it has to re-quote.
"""
import base64, glob as _g, io, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


GUARD = 'tests/round14331-a-playlist-undo-keeps-another-tabs-playlist.browser.cjs'
BLOB = 'scripts/round14331-guard.b64'
# The guard's bytes are read before the tree is reset: the reset removes the untracked copy an earlier call left in scripts/.
_blob_paths = [os.path.join(root, BLOB), '/downloads/claim-14331/round14331-guard.b64']
blob = None
for _p in _blob_paths:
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

GUARD = 'tests/round14331-a-playlist-undo-keeps-another-tabs-playlist.browser.cjs'
BLOB = 'scripts/round14331-guard.b64'

body = base64.b64decode(blob).decode('utf-8')
# The reset removes the untracked blob an earlier call left behind, and the landing commits it, so it is written back here.
if not os.path.exists(os.path.join(root, BLOB)) or io.open(os.path.join(root, BLOB), encoding='utf-8').read().strip() != blob:
    io.open(os.path.join(root, BLOB), 'w', encoding='utf-8', newline='\n').write(blob + '\n')
    print('prep: wrote %s' % BLOB)
if 'Round 14331' not in body or 'round538-harness' not in body:
    raise SystemExit('prep: %s does not decode to this round\'s guard' % BLOB)

if os.path.exists(os.path.join(root, GUARD)) and sh('git', 'ls-files', '--error-unmatch', GUARD).returncode != 0:
    os.remove(os.path.join(root, GUARD))
    print('prep: removed the untracked copy of %s so the patch can create it' % GUARD)
have = os.path.exists(os.path.join(root, GUARD)) and io.open(os.path.join(root, GUARD), encoding='utf-8').read() == body
if not have:
    io.open(os.path.join(root, GUARD), 'w', encoding='utf-8', newline='\n').write(body)
    print('prep: wrote %s' % GUARD)

SECTION = '''## Round 14331 (w12) - the playlist delete-undo keeps another tab's playlist

The playlists area had no guard from this lane, and its delete offers an Undo that puts the row back into the list. Measured
with two real tabs on one playlist store: delete a playlist in the first tab, save a new playlist in the second while the
undo is still on the line, then press Undo in the first. The deleted playlist comes back and the second tab's playlist is
still there, in the store both tabs read and in the rows both tabs paint.

Measured while proving the guard: a tree whose undo writes the captured row back over the list (`playlists = [gone]`) still
passes it, because the second tab's copy is repaired back into the store by the listener. The guard therefore pins the
outcome a person sees, not that one class of write, and that is the honest description of what it protects.

Proved able to fail: with the undo's restore removed, it goes red on "the deleted playlist is back". A guard that cannot be
made to fail is not a guard.

Guard: `tests/round14331-a-playlist-undo-keeps-another-tabs-playlist.browser.cjs` (about 32 s - two boots and a reload).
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
         'scripts/prep-14331.py', 'scripts/land-14331.sh', 'scripts/patch-14331.py']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14331.py', base, *files)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-14331.py')
