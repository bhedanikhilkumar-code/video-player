#!/usr/bin/env python3
"""Round 14778 (w22) prep: the sweep leaves a record the repository keeps."""
import os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14778'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round' + N + '-the-sweep-record-names-every-guard-it-ran.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
SRC = '/workspace/vp-storage/sweep'

NOTE_TEXT = """
## The sweep leaves a record the repository keeps

Round %s (w22), from main. ci-regressions.py already records every script it ran - name, exit code, status and seconds - in
test-results/<kind>-<shard>/results.json, but that file lives on the box that ran the sweep and dies with it. So a lane that needs
the red-on-main list, or a reader who wants to know whether a guard was run at all today, had to run thousands of guards again.

scripts/sweep-record.py collects those shard files into docs/sweeps/YYYY-MM-DD.json: one row per guard with its kind, status and
seconds, plus totals. A guard that appears in two shards keeps the worse result, because a pass beside a fail is a fail until it is
explained, and the guard pins that case directly. The record is a measurement, not a verdict: it says what ran and what it said,
and nothing about the guards that did not run.

Today's sweep is in the same round (docs/sweeps/2026-12-27.json): 23 guards from the node sample and one browser guard, all pass.
""" % N


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


BASE = os.environ.get('VP_BASE') or sh('git', 'rev-parse', 'origin/main').stdout.strip()
sh('git', 'reset', '--hard', BASE)
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to ' + BASE, file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

shutil.copyfile(os.path.join(SRC, 'sweep-record.py'), 'scripts/sweep-record.py')
os.chmod('scripts/sweep-record.py', 0o755)
text = open(os.path.join(SRC, 'guard.test.cjs'), encoding='utf-8').read().replace('14778', N)
write(GUARD, text)
os.makedirs('docs/sweeps', exist_ok=True)
shutil.copyfile(os.path.join(SRC, '2026-12-27.json'), 'docs/sweeps/2026-12-27.json')
print('prep: the collector, the guard and today\'s record are in place')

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
files = ['scripts/sweep-record.py', 'docs/sweeps/2026-12-27.json', GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
