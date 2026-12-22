#!/usr/bin/env python3
"""Round 13229 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the
base printed here. This round touches index.html only - the break timer's storage key is renamed in place, no bundle is
relinked and nothing is deleted - so the file list carries no app-1 bundle and the landing takes no --delete.
"""
import io, json, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)

MARK = '// Round 13229 (w12): the break timer\'s storage key is named for what it is'
OLD, NEW = 'BRK_KEY301', 'BRK_STORE301'
idx = os.path.join(root, 'index.html')
s = io.open(idx, encoding='utf-8').read()
if NEW in s and OLD not in s:
    print('prep: the identifier is already renamed')
else:
    if s.count(OLD) != 6:
        raise SystemExit('prep: expected 6 occurrences of %s in index.html, found %d' % (OLD, s.count(OLD)))
    if s.count('"vp-break301.v1"') != 1:
        raise SystemExit('prep: the stored value string is not the single one this round leaves alone')
    s = s.replace(OLD, NEW)
    if MARK not in s:
        anchor = '  var BRK_STORE301 = "vp-break301.v1";'
        if s.count(anchor) != 1:
            raise SystemExit('prep: the declaration anchor was found %d times, expected 1' % s.count(anchor))
        s = s.replace(anchor, '  ' + MARK + '\n' + anchor, 1)
    io.open(idx, 'w', encoding='utf-8', newline='').write(s)
    print('the break timer\'s storage key is renamed and the stored value string is untouched')

# The version is derived HERE, from the base this prep is given - and land.py re-runs this prep inside its lock, so the
# base it reads is the one the landing actually merges onto. Base plus one step, rolling over after .9.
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
    raise SystemExit('prep: the base version %s carries a patch step; this repo numbers major.minor.0 and rolls the minor '
                     'over after .9, so the rule needs a decision rather than a guess' % base_version)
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

SECTION = """
## The storage key that read like a secret (2026-12-22)

gitleaks' `generic-api-key` rule fired on `index.html`'s break-timer line, `var BRK_KEY301 = "<14-character storage key name>";`. Nothing had
leaked: the rule matches the shape of a name being assigned a string, and `BRK_KEY301` reads like an API key. The fix renames
the identifier to `BRK_STORE301`, which says what it is, and leaves the stored value byte-identical - the string is the name
every person's break timer is filed under, so changing it would drop every running break on the next reload.

The alternative was an allowlist entry for that path, and it was refused: an entry silences the rule there for good, and the
next real finding on that line with it. A rename costs one commit and keeps the scanner sharp.

Proved by re-running `round10757-the-break-keeps-its-clock-across-a-reload`: green before the rename and green after it, with
the stored string unchanged, so this is a name and not a migration. Nothing else in the app reads the identifier: it appears
six times, all in `index.html`, and no app bundle carries it.
"""

note_path = os.path.join(root, 'docs/lane-notes/timers.md')
have = io.open(note_path, encoding='utf-8').read() if os.path.exists(note_path) else ''
head_line = SECTION.strip().splitlines()[0]
if head_line in have:
    print('prep: timers.md already carries this section')
else:
    io.open(note_path, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/timers.md')

sections = len(re.findall(r'^## ', io.open(note_path, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[timers\.md\]\(lane-notes/timers\.md\) \| (\d+) \|', body, re.M)
if row:
    if int(row.group(1)) == sections:
        print('prep: the timers.md row already states %d sections' % sections)
    else:
        body = body[:row.start(1)] + str(sections) + body[row.end(1):]
        print('prep: the timers.md row now states %d sections (was %s)' % (sections, row.group(1)))
else:
    raise SystemExit('prep: docs/lane-notes.md has no row for timers.md, and this round does not create one')
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

files = ['package.json', 'index.html', 'scripts/patch-13229.py',
         'docs/lane-notes/timers.md', 'docs/lane-notes.md',
         'scripts/prep-13229.py', 'scripts/land-13229.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13229.py', base,
        *[f for f in files if f != 'scripts/patch-13229.py'])  # not itself: mkpatch would embed the module it is writing
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13229.py')
