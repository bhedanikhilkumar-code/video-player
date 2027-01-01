#!/usr/bin/env python3
"""Round 14211 (w22) prep: the exception list holds up, and 14174 joins it."""
import hashlib, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14211'
PAYLOAD = '/workspace/vp-storage/excguard'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round' + N + '-the-exception-list-holds-up.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
EXC = 'rounds/release-trail-exceptions.txt'
ROW_OLD = 'w22.md) | 9 |'
ROW_NEW = 'w22.md) | 10 |'

NOTE_TEXT = """
## The exception list holds up

Round %s (w22). The list was read by the trail check and by nothing else, so a line with a typo in the sha was silently
ignored - the round it meant went back to being a hole with no explanation - and a line naming the wrong round, or a round that
does have a tag, was a sentence in the record that was not true. The guard audits the file against git: every line parses, the
round has a row in the ledger, the merge is the one the round landed as, and nothing points a tag at it. It also runs the trail
check over a window given as an argument and prints that window, because a green there means "nothing in this window", not "the
trail is clean".

14174 (w6) joins the list in the same round: it merged with 84.0.0, the version its base already carried, so its landing said
"this round publishes nothing" and nothing was released. Same cause as the three before it.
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
for stale in (GUARD, PATCH):
    if os.path.exists(stale):
        os.remove(stale)

shutil.copyfile(os.path.join(PAYLOAD, 'release-trail-exceptions.txt'), EXC)
print('prep: wrote ' + EXC)
guard = open(os.path.join(PAYLOAD, 'guard-exception-list.test.cjs'), encoding='utf-8').read().replace('ROUND', N)
write(GUARD, guard)

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT)

index = open('docs/lane-notes.md', encoding='utf-8').read()
if ROW_OLD in index:
    index = index.replace(ROW_OLD, ROW_NEW, 1)
    m = re.search(r'sum to (\d+) sections', index)
    if m:
        index = index[:m.start(1)] + str(int(m.group(1)) + 1) + index[m.end(1):]
    write('docs/lane-notes.md', index)
elif ROW_NEW not in index:
    print('prep: the w22 row in docs/lane-notes.md is neither 9 nor 10 sections - read it', file=sys.stderr)
    sys.exit(1)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [EXC, GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
led = sh('git', 'show', 'HEAD:rounds/NUMBERS.md').stdout
open(PATCH, 'a', encoding='utf-8').write('BASEFILE_%d = "rounds/NUMBERS.md %s"\n'
                                         % (len(files), hashlib.sha256(led.encode()).hexdigest()))
print('base ' + base)
print('files ' + ' '.join(files + ['rounds/NUMBERS.md', PATCH]))
