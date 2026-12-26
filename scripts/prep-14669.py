#!/usr/bin/env python3
"""Round 14669 (w22) prep: the 13494 downloader guard declares the Retry hold its fail() slice now reads."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14669'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round13494-the-downloader-guard-models-the-service.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## The 13494 downloader guard declares the Retry hold its own fail() slice reads

Round %s (w22). Red on main with "ReferenceError: rateHold14585 is not defined" from the slice of `fail()` this guard drives in a
Node vm. It is not the clock9886 class: round 14585 added `var rateHold14585 = null;` at the module's own scope and `fail()`
clears it, so the app is right and the slice was the one place the name did not exist - a slice carries the function, not the
module around it.

The env now carries the hold (null, which is what the module starts it as), in both blocks that run `fail()`, and the guard
asserts the module still declares it. That second half is the point: the failure that would matter is a `fail()` that clears a
name nothing declares, and it now goes red here rather than as a ReferenceError inside a vm.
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

# 1 and 2: both env objects that run fail() carry the module's own hold.
for tag in ('env.__ERR,', 'env.__ERR6,'):
    old = 'Object.assign(env, { ERR: ' + tag + ' showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null,'
    new = 'Object.assign(env, { ERR: ' + tag + ' showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null, rateHold14585: null,'
    if live.count(old) != 1:
        print('prep: the env for ' + tag + ' is not there exactly once', file=sys.stderr)
        sys.exit(1)
    live = live.replace(old, new, 1)

# 3: the module must still declare the name the slice reads.
old3 = "  vm.runInNewContext(failSrc + '\\nthis.__fail = fail;', env);"
new3 = ("  // Round %s (w22): fail() clears the Retry hold round 14585 gave it, and the hold is a module-scope var, not an argument\n"
        "  // - so the slice needs the name the module declares. The declaration is checked here rather than assumed, because the\n"
        "  // failure that matters is a fail() that clears a name nothing declares.\n"
        "  assert.match(src, /var rateHold14585 = null;/, 'the module still declares the Retry hold that fail() clears');\n"
        "  vm.runInNewContext(failSrc + '\\nthis.__fail = fail;', env);") % N
if live.count(old3) != 1:
    print('prep: the fail() run is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(old3, new3, 1)
write(GUARD, live)
print('prep: the guard declares the Retry hold and checks the module declares it')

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
