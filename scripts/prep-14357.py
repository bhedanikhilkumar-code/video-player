#!/usr/bin/env python3
"""Round 14357 (w22) prep: the download switch and the in-flight task are per-device, not settings."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14357'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round8269-every-reset-setting-rides-the-backup.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

ANCHOR = "  'vp-breakwatch.v1': 'the watching counted since the last break in this sitting, cleared on reset and deliberately not restored - it is a count for this device, not data to carry',\n"
ADD = ("  'vp-dl-caps': 'whether the download cap is on for this device, cleared on reset and deliberately not restored - a "
       "per-device switch, the same way vp-dl-url is',\n"
       "  'vp-dl-task.v1': 'the download task in flight, cleared on reset and deliberately not restored - work in progress is "
       "not a setting and has nothing to restore',\n")

NOTE_TEXT = """
## Two downloader stores are per-device, not settings

Round %s (w22). The sweep found round8269 red: four downloader stores were in the reset list and neither exported nor exempted.
Two of them are choices a backup should carry - the merge choice and the format choice - and those are w21's app round. The
other two are not settings at all: `vp-dl-caps` is a switch for this device, and `vp-dl-task.v1` is the download in flight. They
are exempted here, with the reason, the same way `vp-dl-url` and `vp-breakwatch.v1` already are.

The guard stays red until w21 exports the two choices, and it should: this round narrows the red to exactly what is still wrong
instead of hiding it.
""" % N


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


sh('git', 'reset', '--hard', 'origin/main')
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to origin/main', file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

live = open(GUARD, encoding='utf-8').read()
if live.count(ANCHOR) != 1:
    print('prep: the anchor line in round8269 is not there exactly once - read it', file=sys.stderr)
    sys.exit(1)
if 'vp-dl-task.v1' in live or "'vp-dl-caps'" in live:
    print('prep: round8269 already carries one of these exemptions - read it', file=sys.stderr)
    sys.exit(1)
write(GUARD, live.replace(ANCHOR, ANCHOR + ADD, 1))
print('prep: exempted vp-dl-caps and vp-dl-task.v1 in ' + GUARD)

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT)

index = open('docs/lane-notes.md', encoding='utf-8').read()
row = re.search(r'\[w22\.md\]\(lane-notes/w22\.md\) \| (\d+) \|', index)
if not row:
    print('prep: no w22 row in docs/lane-notes.md - read it', file=sys.stderr)
    sys.exit(1)
index = index[:row.start(1)] + str(int(row.group(1)) + 1) + index[row.end(1):]
write('docs/lane-notes.md', index)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
