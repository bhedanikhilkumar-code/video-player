#!/usr/bin/env python3
"""Round 15295 (w12): a docs round's three refusals, and the flag that answers them - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '15295'
RECIPE = root / 'docs/landing-recipe.md'
text = RECIPE.read_text(encoding='utf-8')
HEAD = '## A docs round is a tooling round: three refusals, and the flag that answers all three'
SECTION = """
## A docs round is a tooling round: three refusals, and the flag that answers all three

A round whose changed set holds no file a person using the player can see - a register section, a lane note, a sweep record -
lands with `--tooling` and no `package.json` in its file list. Round 15291 is the worked example. It took three aborts on
2026-12-28 to find that shape, and each abort named only the refusal that fired, never the one waiting behind it.

1. The patch module is `scripts/patch-module-<N>.py`. An untracked `scripts/patch-<N>.py` is refused with "the patch module
   scripts/patch-15279.py is inside the tree and is not gitignored, so it would be committed as source" (exit 2). Round 15256
   scoped that rule to `scripts/`, where the committed modules live. `.gitignore` covers `patch-module-*.py`, so that name is
   scratch, and the module stays out of `--files` - it is a tool, not a source file.
2. No `package.json` on a base whose version is already tagged is refused (round 15270): "the version its base carries
   (153.3.0) is already published as v153.3 - so the merge would carry a number another merge already owns, and no tag could
   be cut for it" (exit 6). On this repo a merge that declares a version tags it at once, so a docs round meets this almost
   every time.
3. `package.json` with nothing user-visible in the changed set is refused in the other direction: "this landing declares
   package.json, so it would derive a version and cut a tag, but nothing in its changed set is a file a person using the player
   can see ... A tooling change is not a new function" (exit 6).

So the two halves leave no third shape: declaring a version is refused for having no visible change, and not declaring one is
refused because the base number is spent. `--tooling` (round 13317, this lane) is the answer to both - it must not declare
`package.json`, the merge carries the base version, and nothing is published. Measured in order: 15279 exit 2 (module name),
15281 exit 6 (version declared for a docs-only set), 15291 green with `--tooling` on the first attempt.

Two things that do not change for a docs round: `rounds/NUMBERS.md` still takes its row from the landing, never from the prep,
and a round that touches a `tests/` path still needs `--test` naming it.
"""
if HEAD not in text:
    RECIPE.write_text(text.rstrip('\n') + '\n' + SECTION, encoding='utf-8')
    print('prep: the landing recipe carries the tooling shape')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a docs round lands with --tooling, and the patch module is patch-module-<N>.py

Three aborts in a row on one docs round: an untracked scripts/patch-<N>.py is refused as source (15256, exit 2), no
package.json on a tagged base is refused as an unownable number (15270, exit 6), and package.json with nothing a user can see
in the changed set is refused as a tag for nothing (exit 6). The shape that lands is --tooling with no package.json in the
files and the module named scripts/patch-module-<N>.py, which .gitignore covers. Written into docs/landing-recipe.md so the
other docs lanes do not learn it the same way.
""" % N
body = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
index = root / 'docs/lane-notes.md'
it = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row in the lane index')
index.write_text(it[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + it[row.end(1):], encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-module-%s.py' % N
files = ['docs/landing-recipe.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
