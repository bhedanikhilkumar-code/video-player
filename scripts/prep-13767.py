#!/usr/bin/env python3
"""Round 13767 (w12): the lane note records the fast-merge demonstration and the guard-versus-demonstration distinction.

Documentation only: no package.json, no tag.
"""
import io, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


r0 = sh('git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not fetch origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
r0 = sh('git', 'reset', '--hard', '--quiet', 'origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not reset to origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)

SECTION = "## A guard is not a demonstration, and the fast path now says so itself (2026-12-24)\n\nRound 13764 put the fast-merge verdict on one line beside the proof line: verdict, the base the gate proved, the live tip, the\nlock-wait and the wall time. It exists because every landing that used `VP_FAST_MERGE=1` tonight was cut at the shell wall after\nthe merge, so the line that said whether the base the gate proved was still the tip was the line nobody saw - 13405's verdict had\nto be reconstructed from the lock's commit time and the merge's first parent.\n\nThe guard for it drives `fast_merge_line` against the landed copy of `scripts/land.py`, so the wording, the fallback case and the\nflag's default are behavioural. Its ordering claim - the line printed after `merge_line` and before `maybe_publish_release` - is a\nsource-order check, and the guard says so in its own comment. That distinction is the point: a round cannot demonstrate its own\nchange, because a landing runs `origin/main`'s land.py. The demonstration is the next landing that takes the flag, and it is worth\nnaming as such rather than letting a green guard stand in for it.\n\nWhat the line buys, measured: 13764's own finish was cut at the wall with the branch pushed and no merge, and `--resume` finished it\nin 20 s. With the flag on, that same cut leaves the verdict on screen instead of a lane reconstructing it from timestamps afterwards.\n"

note_path = os.path.join(root, 'docs/lane-notes/launching.md')
have = io.open(note_path, encoding='utf-8').read()
head_line = SECTION.strip().splitlines()[0]
if head_line in have:
    print('prep: launching.md already carries this section')
else:
    io.open(note_path, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/launching.md')

sections = len(re.findall(r'^## ', io.open(note_path, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[launching\.md\]\(lane-notes/launching\.md\) \| (\d+) \|', body, re.M)
if row:
    if int(row.group(1)) != sections:
        body = body[:row.start(1)] + str(sections) + body[row.end(1):]
        print('prep: the launching.md row now states %d sections (was %s)' % (sections, row.group(1)))
else:
    raise SystemExit('prep: docs/lane-notes.md has no row for launching.md, and this round does not create one')
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

print('prep: this round is tooling (lane notes), so it declares no version and cuts no tag')

files = ['docs/lane-notes/launching.md', 'docs/lane-notes.md', 'scripts/prep-13767.py', 'scripts/land-13767.sh',
         'scripts/patch-13767.py']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13767.py', base, *[f for f in files if f != 'scripts/patch-13767.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13767.py')
