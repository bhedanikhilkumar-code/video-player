#!/usr/bin/env python3
"""Round 14158 (w22) prep: the declared exceptions are named."""
import hashlib, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14158'
PAYLOAD = '/workspace/vp-storage/exceptions'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round' + N + '-the-declared-exceptions-are-named.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
CHECK = 'scripts/check-release-trail.py'
EXC = 'rounds/release-trail-exceptions.txt'
ROW_OLD = 'w22.md) | 7 |'
ROW_NEW = 'w22.md) | 8 |'

NOTE_TEXT = """
## The declared exceptions are named

Round %s (w22). Round 14115 merged with no tag, and a tag cut on it now would be worse than the hole: the release workflow
would publish it as the newest version, and the download would be a build older than the ones above it. So the fact is
declared instead, in `rounds/release-trail-exceptions.txt` - one line per round, the round, the merge it landed as, and the
reason. The check reads it: a declared round is not a hole, and it is still named in the output with its reason, so the record
says what happened. A line that names the wrong merge is a hole, and a line whose round has since been tagged is a hole too,
because an exception list nobody re-reads is where holes go to be forgotten.

Guard: `%s`, four cases - undeclared and untagged is a hole; declared passes and is named; a line naming the wrong merge is a
hole; a listed round that got a tag is reported.
""" % (N, GUARD)


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


sh('git', 'reset', '--hard', 'origin/main')
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to origin/main', file=sys.stderr)
    sys.exit(1)

# The payload is the wiring round's script plus the exceptions. Landing it before the wiring round would carry both at once,
# so this refuses rather than merges two rounds into one commit.
current = open(CHECK, encoding='utf-8').read() if os.path.exists(CHECK) else ''
if '--ask' not in current:
    print('prep: the trail check on main has no --ask yet, so the wiring round has not landed - land that first',
          file=sys.stderr)
    sys.exit(1)

for stale in (GUARD, PATCH):
    if os.path.exists(stale):
        os.remove(stale)

shutil.copyfile(os.path.join(PAYLOAD, 'check-release-trail.py'), CHECK)
print('prep: wrote ' + CHECK)
shutil.copyfile(os.path.join(PAYLOAD, 'release-trail-exceptions.txt'), EXC)
print('prep: wrote ' + EXC)

guard = open(os.path.join(PAYLOAD, 'guard-trail-exceptions.test.cjs'), encoding='utf-8').read().replace('ROUND', N)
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
    print('prep: the w22 row in docs/lane-notes.md is neither 7 nor 8 sections - read it', file=sys.stderr)
    sys.exit(1)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [CHECK, EXC, GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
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
