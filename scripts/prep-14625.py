#!/usr/bin/env python3
"""Round 14625 (w12): the register of guards that were measured - docs only, no app change."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

GUARD = 'docs/guard-health.md'
SECTION = """## Round 14625 (w12): the guard health register

Nine guards were measured tonight by mutation and three more were written to be measured; the results live in
docs/guard-health.md, one line each: the guard, whether it is live or blind, the exact mutation, and what went red. The
point is that the next lane does not have to guess which guards carry weight - a green guard proves nothing until something
it names is broken. The file also carries the two shapes that made a green guard lie: a guard live for one half of a promise
and blind to the other (10413/14028/14604), and a scenario that cannot tell two states apart (10408, closed by 14618).

"""
base = git('rev-parse', 'HEAD')
guard = root / GUARD
if not guard.is_file():
    raise SystemExit('prep: the guard %s is not in the tree' % GUARD)
note = root / 'docs/lane-notes/library.md'
body = note.read_text(encoding='utf-8')
if SECTION.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + SECTION, encoding='utf-8')
index = root / 'docs/lane-notes.md'
text = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', text, re.M)
if not row:
    raise SystemExit('prep: missing library row in lane index')
index.write_text(text[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + text[row.end(1):], encoding='utf-8')
print('prep: no package.json bump - this round changes no file a person using the player can see')
patch = 'scripts/patch-14625.py'
files = [GUARD, 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14625.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
