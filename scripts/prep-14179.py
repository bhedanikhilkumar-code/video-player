#!/usr/bin/env python3
"""Round 14179 (w22) prep: three more rounds declared in the exception list."""
import hashlib, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14179'
PAYLOAD = '/workspace/vp-storage/exceptions'
PATCH = 'scripts/patch-' + N + '.py'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
EXC = 'rounds/release-trail-exceptions.txt'
ROW_OLD = 'w22.md) | 8 |'
ROW_NEW = 'w22.md) | 9 |'

NOTE_TEXT = """
## Three more rounds declared, with their real reason

Round %s (w22). The release job went red on three more rounds - 14143 (143b6539), 14148 (315bd95c) and 14159 (d2bd8e82) - and
each one was read from origin before it was written down: all three are app rounds, none has a tag on its merge or its round
commit, and each carried exactly the version its base already carried (80.9.0, 82.8.0, 82.4.0). So the reason is not the
generic one: their landing said "this round publishes no version" and published nothing, which is right for a tooling round and
wrong for an app round. The line says that, and the round that fixes the predicate will make the reason historical.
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
    print('prep: the w22 row in docs/lane-notes.md is neither 8 nor 9 sections - read it', file=sys.stderr)
    sys.exit(1)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [EXC, NOTE, 'docs/lane-notes.md', PREP, LAND]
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
