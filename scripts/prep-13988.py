#!/usr/bin/env python3
"""Round 13988 (w12): two pins that quoted a line, and the rule they pay for.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. This round touches two guard files
and the guard-discipline note and no bundle, so it is tooling: no version, no tag, and the version and the ledger row are the
landing's business, not this prep's.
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

PIN = 'tests/pin-every-playlist-add-path-honours-the-fifty-cap.test.cjs'
CUTS = 'tests/round13799-the-playlist-cuts-read-the-playlist-cap.test.cjs'

# The two files this round edits, read before they are written: if either has moved on, the prep refuses rather than writing
# over whatever is there now. This is the rule the round is about, applied to itself.
for _p in (PIN, CUTS):
    if not os.path.exists(os.path.join(root, _p)):
        raise SystemExit('prep: %s is not in this tree - refusing to write a guard file that is not here' % _p)

PIN_OLD = "  ['add many from the library', 'if (findIn(pl.items, m.id) >= 0 || pl.items.length >= PL_VID_CAP) { skN++; return; }'],\n"
PIN_NEW = ("  // Round 13988 (w12): this entry quoted the whole line, and round 13896 split it in two - the duplicate skip, then\n"
           "  // the cap with a count of the rows it left out. The cap never left the path; the pin quoted a shape. It reads the\n"
           "  // invariant now: the duplicate is skipped, the cap is compared against the playlist's own number, and the left-out\n"
           "  // rows are counted for the sentence that reports them.\n"
           "  ['add many from the library: the duplicate is skipped', 'if (findIn(pl.items, m.id) >= 0) { skN++; return; }'],\n"
           "  ['add many from the library: the cap is compared, and the rows it left out are counted',\n"
           "    'if (pl.items.length >= PL_VID_CAP) { fullN13896++; return; }'],\n")

CUTS_OLD = """// The queue's cuts are the queue's number, not the playlist's.
['lib.queue = src.slice(0, 50)', 'st11212.queue = back11212.list.slice(0, 50)',
 'lib.queue = shuffled10144.slice(0, 50)', 'st11240.queue = list.slice(0, 50)'].forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'a queue cut still cuts at the queue cap and was not converted: ' + line);
});
"""
CUTS_NEW = """// The queue's cuts are the queue's number, not the playlist's. Round 13988 (w12): this half asserted the queue cuts "still
// read 50", and a later round gave the queue its own constant - `var QUEUE_CAP = 50` - so every one of these lines read
// QUEUE_CAP and the guard was red on main over an app that had got better, not worse. It reads the invariant now: each queue
// cut compares against the queue's number, and that number is declared once.
['lib.queue = src.slice(0, QUEUE_CAP)', 'st11212.queue = back11212.list.slice(0, QUEUE_CAP)',
 'lib.queue = shuffled10144.slice(0, QUEUE_CAP)', 'st11240.queue = list.slice(0, QUEUE_CAP)'].forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'a queue cut reads the queue cap, not a literal and not the playlist cap: ' + line);
});
assert.equal((src.match(/var QUEUE_CAP = \\d+;/g) || []).length, 1, 'the queue cap the four cuts read is declared once');
"""

SECTION = '''## 76. A pin that quotes a line goes stale when the code is refactored; pin the invariant, not the line

Two guards were red on `origin/main` on 2026-12-24, and both were the guard's mistake rather than the app's (round 13988).

`pin-every-playlist-add-path-honours-the-fifty-cap` pinned the whole add-many line, `if (findIn(...) >= 0 || pl.items.length
>= PL_VID_CAP) { skN++; return; }`. Round 13896 split it into two statements so the rows the cap left out could be counted in
the message the person reads. The cap never left the path; the pin quoted a shape that had moved.

`round13799-the-playlist-cuts-read-the-playlist-cap` asserted its four queue cuts "still read 50". A later round gave the
queue its own constant, `var QUEUE_CAP = 50`, and all four cuts read it - the app had got better and the guard was red.

So the rule has two halves, and both are needed:

**Pin the invariant, not the line.** A guard may name a line that carries a rule only while it also says which rule it is
carrying. The stable form is the smallest fragment that cannot change without the rule changing - the comparison against the
named number, the helper the path calls - plus an assertion on the number itself (declared once, and not shared with another
list's number). A guard that quotes a paragraph of code is measuring the paragraph.

**When a guard goes red on main, first ask whether the app got better.** A red guard has two causes, and the second is more
common than it looks: the code moved to a better shape, or the function moved to another bundle (w13 lost three fixes in the
wrong module the same night - the guard stayed red for that reason and not because the fix was wrong). Read the code the
guard names before writing a fix, and read the bundle: the page loads `app-1` through `app-5`, and a function lives in one of
them. A bundle-edit prep asserts the sentence or the function is in the file it is about to edit and refuses otherwise, so a
wrong-module round stops at the prep instead of at a red guard.
'''

note = os.path.join(root, 'docs/guard-discipline.md')
body = io.open(note, encoding='utf-8').read()
if '## 76. A pin that quotes a line' in body:
    print('prep: guard-discipline.md already carries rule 76')
else:
    io.open(note, 'w', encoding='utf-8', newline='\n').write(body.rstrip('\n') + '\n\n' + SECTION)
    print('prep: appended rule 76 to docs/guard-discipline.md')

for path, old, new, label in ((PIN, PIN_OLD, PIN_NEW, 'the add-many pin reads the invariant'),
                              (CUTS, CUTS_OLD, CUTS_NEW, 'the queue cuts read the queue cap')):
    full = os.path.join(root, path)
    have = io.open(full, encoding='utf-8').read()
    if new.strip().splitlines()[0] in have and old not in have:
        print('prep: %s already carries this change' % path)
        continue
    if have.count(old) != 1:
        raise SystemExit('prep: %s carries %d copies of the block this round rewrites, expected 1' % (path, have.count(old)))
    io.open(full, 'w', encoding='utf-8', newline='\n').write(have.replace(old, new, 1))
    print('prep: %s - %s' % (path, label))

files = [PIN, CUTS, 'docs/guard-discipline.md', 'scripts/prep-13988.py', 'scripts/land-13988.sh', 'scripts/patch-13988.py']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13988.py', base, *[f for f in files if f != 'scripts/patch-13988.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('prep: this round touches two guards and the guard-discipline note, so it declares no version and cuts no tag')
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13988.py')
