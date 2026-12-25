#!/usr/bin/env python3
"""Round 13785 (w12): the lane note says the retry path is repaired and not yet demonstrated.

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

SECTION = "## The retry path is repaired and not yet demonstrated (2026-12-24)\n\nRound 13776 repaired three holes on the conflict-retry path - the verdict line printed only on the first-attempt path, the retry\ncarried no ledger row, and the proof path ended with a false ABORT after a real merge - and it landed first time, so none of the\nthree ran. **The retry path is undemonstrated.** The guard covers the structure: the printer is driven against the landed copy of\n`land.py` and prints once, the proof path records the merge before `LANDED`, and the retry writes the row again after the re-apply\nand carries it. What proves the repair is the next landing that loses its first merge to a conflict, and that costs nothing to get:\ndo not chase a conflict to prove it.\n\nWhat the flag looks like when it works, from 13776's own landing, printed between `MERGED` and `LANDED`:\n\n    land: fast merge verdict=merge gate-base=15d5f1d8 live=15d5f1d8 lock-wait=2s wall=104s\n\nAnd the row 13770 lost is back in the ledger, written by the tool rather than by hand, so the audit no longer reads clean over a\nmissing round.\n"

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
if row and int(row.group(1)) != sections:
    body = body[:row.start(1)] + str(sections) + body[row.end(1):]
    print('prep: the launching.md row now states %d sections (was %s)' % (sections, row.group(1)))
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if tot and int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

print('prep: this round is tooling (lane notes), so it declares no version and cuts no tag')

files = ['docs/lane-notes/launching.md', 'docs/lane-notes.md', 'scripts/prep-13785.py', 'scripts/land-13785.sh',
         'scripts/patch-13785.py']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13785.py', base, *[f for f in files if f != 'scripts/patch-13785.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13785.py')
