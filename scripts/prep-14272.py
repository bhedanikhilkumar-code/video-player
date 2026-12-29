#!/usr/bin/env python3
"""Round 14272 (w22) prep: the exception list names the round that landed without a version."""
import os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14272'
PAYLOAD = '/workspace/vp-storage/exceptions'
PATCH = 'scripts/patch-' + N + '.py'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
EXC = 'rounds/release-trail-exceptions.txt'
ROW_OLD = 'w22.md) | 11 |'
ROW_NEW = 'w22.md) | 12 |'

NOTE_TEXT = """
## One more round named, with the same reason

Round %s (w22). The release trail check named 14230 (eceada62) - an app round that merged carrying 86.3.0, the version its
base already carried, so its landing said "this round publishes nothing" and nothing was tagged. The line says that, the same
way the six before it do. This is a record, not a repair: a tag cut on that merge now would be published as the newest version.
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

shutil.copyfile(os.path.join(PAYLOAD, 'release-trail-exceptions.txt'), EXC)
print('prep: wrote ' + EXC)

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
    print('prep: the w22 row in docs/lane-notes.md is neither 11 nor 12 sections - read it', file=sys.stderr)
    sys.exit(1)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [EXC, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
