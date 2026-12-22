#!/usr/bin/env python3
"""Round 13406 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

A guard-side repair. round11236's harness threw on any non-zero exit, so a guard about claims went red because the resumed path
now stops on the tag rule - a reason that has nothing to do with claims. The harness lets the call stop, records why, and the
assertions keep the original subject and refuse any stop but the version one. Tooling, so no package.json and no tag.
"""
import base64, glob as _g, io, json, os, re, subprocess, sys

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
_keep = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split() if re.match(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
for _f in sorted(_g.glob(os.path.join(root, 'app-*.js'))):
    if os.path.basename(_f) in _keep:
        continue
    if sh('git', 'ls-files', '--error-unmatch', os.path.basename(_f)).returncode == 0:
        continue
    os.remove(_f)
    print('prep: removed an untracked bundle an earlier round left behind: %s' % os.path.basename(_f))

MARK = 'Round 13406 (w12)'
land_py = os.path.join(root, 'scripts/land.py')
have = io.open(land_py, encoding='utf-8').read()
if MARK in have:
    print('prep: the repaired 11236 guard is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13406/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved land.py, so this needs a '
                         're-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the 11236 harness lets a resumed call stop on the version rule and still proves the claim is cleared')

NEW_FILES = {}

for path, b64 in sorted(NEW_FILES.items()):
    full = os.path.join(root, path)
    want = base64.b64decode(b64).decode('utf-8')
    have = io.open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if have == want:
        continue
    os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(want)
    print('prep: wrote %s' % path)

# Round 13406 is tooling: it changes land.py and adds guards, and nothing a person using the player can see. A tooling
# round declares no version and cuts no tag - a version per tooling round is how the numbers stop meaning anything.
TOOLING = True


def _derive_version():
    _base_pj = sh('git', 'show', '%s:package.json' % base).stdout
    try:
        base_version = json.loads(_base_pj).get('version')
    except ValueError:
        base_version = None
    if not base_version:
        raise SystemExit('prep: the base carries no package.json version to derive from')


    def _parts(v):
        m = re.match(r'^(\d+)\.(\d+)\.(\d+)$', (v or '').strip())
        if not m:
            raise SystemExit('prep: the base version %r is not major.minor.patch, so the next one cannot be derived' % v)
        return tuple(int(x) for x in m.groups())


    _major, _minor, _patch = _parts(base_version)
    if _patch != 0:
        print('prep: the base carries %s, a patch step the rule does not make; this landing reads it as %d.%d.0'
              % (base_version, _major, _minor))
    if _minor == 9:
        CLAIMED_VERSION = '%d.0.0' % (_major + 1)
    else:
        CLAIMED_VERSION = '%d.%d.0' % (_major, _minor + 1)
    print('prep: the base carries %s, so this landing derives %s' % (base_version, CLAIMED_VERSION))
    pj = os.path.join(root, 'package.json')
    if os.path.exists(pj):
        d = json.load(io.open(pj, encoding='utf-8'))
        if d.get('version') != CLAIMED_VERSION:
            d['version'] = CLAIMED_VERSION
            io.open(pj, 'w', encoding='utf-8', newline='\n').write(json.dumps(d, indent=2, ensure_ascii=False) + '\n')
            print('prep: package.json version set to %s' % CLAIMED_VERSION)
    _now = json.load(io.open(pj, encoding='utf-8')).get('version') if os.path.exists(pj) else None
    if _now != CLAIMED_VERSION:
        raise SystemExit('prep: package.json says %s and this landing derived %s, so the commit and the tag would disagree'
                         % (_now, CLAIMED_VERSION))


if TOOLING:
    print('prep: this round is tooling (land.py and its guards), so it declares no version and cuts no tag')
else:
    _derive_version()

SECTION = """
## A guard that went red for a reason that was not its subject (2026-12-22)

`tests/round11236-a-resumed-landing-clears-its-claim.test.cjs` has been failing on main, and not because a resumed landing
stopped clearing its claim. It stubs a merged pull request and drives `resume()`; the resumed path now publishes the release
immediately after the proof line and reads the version from the merge's tree, and the stub's merge sha does not exist, so the
call stops with `ABORT: the merge abc1234 carries no package.json version` and exit 7 - after the claim is already deleted and
read back. The harness threw on any non-zero exit, so the guard reported a claim defect that was not there.

The repair is in the guard, not in `land.py`: the harness lets the call stop and records the code, and the assertions keep what
the guard was written to prove - the claim is deleted on both resume routes, a surviving claim is reported as `FAILED CLEANUP`,
and the only stop allowed is the version rule, never a cleanup failure. The guard is not vacuous: with the claim clearing
disabled it goes red (`# pass 0 # fail 1`), and green again when restored.

And the price of a guard round, for whoever lands next: a landing that changes a test needs `--test <path>` on BOTH phases. The
first finish of 13405 aborted with "this landing changes tests/round13405-... so it needs --test naming the test that proves the
round" because its land script passed none, and a gate report made without `--test` is refused by the finish ("the gate saw a
different --test than this call names"). So the round that adds or changes a guard names it in the gate call, and the same name
has to be on the finish: one line in the script, and a whole re-gate when it is missing.
"""

note_path = os.path.join(root, 'docs/lane-notes/launching.md')
have = io.open(note_path, encoding='utf-8').read() if os.path.exists(note_path) else ''
head_line = SECTION.strip().splitlines()[0]
if head_line in have:
    print('prep: launching.md already carries this section')
else:
    io.open(note_path, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/launching.md')

sections = len(re.findall(r'^## ', io.open(note_path, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[launching\.md\]\(lane-notes/launching\.md\) \| (\d+) \|', body, re.M)
if row:
    if int(row.group(1)) == sections:
        print('prep: the launching.md row already states %d sections' % sections)
    else:
        body = body[:row.start(1)] + str(sections) + body[row.end(1):]
        print('prep: the launching.md row now states %d sections (was %s)' % (sections, row.group(1)))
else:
    raise SystemExit('prep: docs/lane-notes.md has no row for launching.md, and this round does not create one')
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

files = ['tests/round11236-a-resumed-landing-clears-its-claim.test.cjs',
         'scripts/patch-13406.py',
         'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13406.py', 'scripts/land-13406.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13406.py', base,
        *[f for f in files if f != 'scripts/patch-13406.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13406.py')
