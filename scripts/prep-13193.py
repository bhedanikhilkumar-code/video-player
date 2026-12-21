#!/usr/bin/env python3
"""Round 13193 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the
base printed here. The paste box's chapter example goes into I18N_PH with its Gujarati row in I18N_GU_PH, the table the
app paints on every language pass, so a Hindi or Gujarati reader is shown an example in their own language - the same two
timestamps, one chapter per line.

The comma matters: the last row of I18N_PH carries none, and a row appended after it without one makes the two a single
member access - valid JavaScript, a broken table, and a page that throws "Cannot read properties of undefined (reading
'0')" on load. Measured here before the fix was right.
"""
import glob as _g, io, json, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)
_cands = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_cands) != 1:
    raise SystemExit('prep: expected one app-1 bundle, found %r' % _cands)
P = _cands[0]
# The bundle this landing DELETES is the one the base carries, not whatever the tree holds now.
_at_base = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split()
            if re.match(r'app-1\.[0-9a-f]{10}\.js$', x)]
if len(_at_base) != 1:
    raise SystemExit('prep: expected one app-1 bundle at the base %s, found %r' % (base[:8], _at_base))
oldname = _at_base[0]
s = io.open(P, encoding='utf-8').read()
MARK = '// Round 13193 (w12): the chapter example speaks the page language'
already = MARK in s
if already:
    print('prep: the I18N_PH row is already on this tree')
else:
    EN = "0:00 Intro\n1:23 Chorus"
    HI = "0:00 \u0907\u0902\u091f\u094d\u0930\u094b\n1:23 \u0915\u094b\u0930\u0938"
    GU = "0:00 \u0a87\u0aa8\u0acd\u0a9f\u0acd\u0ab0\u0acb\n1:23 \u0a95\u0acb\u0ab0\u0ab8"


    def js(x):
        return '"' + x.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n') + '"'


    row = '    [%s, %s, %s],  %s\n' % (js('#markPasteText'), js(EN), js(HI), MARK)
    i = s.find('var I18N_PH = [')
    if i < 0:
        sys.exit('no I18N_PH table in app-1')
    j = s.find('\n  ];', i)
    if j < 0:
        sys.exit('could not find the end of I18N_PH')
    # The last row of I18N_PH carries no trailing comma, so a row appended after it without one makes the two a single
    # member access - valid JavaScript, a broken table, and the page never boots. Measured: without this the app throws
    # "Cannot read properties of undefined (reading '0')" on load.
    head, rest = s[:j].rstrip(), s[j:].lstrip('\n')
    if not head.endswith(','):
        head += ','
    s = head + '\n' + row + rest

    k = s.find('var I18N_GU_PH = {')
    if k < 0:
        sys.exit('no I18N_GU_PH map in app-1')
    m = s.find('};', k)
    if m < 0:
        sys.exit('could not find the end of I18N_GU_PH')
    tail = s[:m].rstrip()
    sep = ', ' if tail.endswith('"') or tail.endswith('}') else ''
    if tail.endswith(','):
        sep = ' '
    s = s[:m] + sep + '"#markPasteText": ' + js(GU) + s[m:]

    io.open(P, 'w', encoding='utf-8', newline='').write(s)
    print('I18N_PH row and I18N_GU_PH entry added for round 13193')

# The version is derived HERE, from the base this prep is given - and land.py re-runs this prep inside its lock, so the
# base it reads is the one the landing actually merges onto. Base plus one step, rolling over after .9: unique per commit by
# construction, no claim needed, and two lanes on one base cannot collide because the second reads the first one's merge.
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

if already:
    newname = os.path.basename(P)
    print('prep: the bundle is already relinked')
else:
    r = sh('node', 'scripts/vp-relink.cjs', oldname)
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    m = re.search(r'renamed\s+(\S+)\s*->\s*(\S+)\s+and relinked', r.stdout)
    if not m:
        raise SystemExit('prep: could not read the new bundle name from vp-relink: ' + r.stdout.strip()[-300:])
    newname = m.group(2)

SECTION = """
## The chapter example in the paste box (2026-12-21)

The box that takes a pasted chapter list showed its example in English in all three languages: `0:00 Intro` / `1:23 Chorus`
on a Hindi phone and on a Gujarati one. The box's own `aria-label` had been translated for a long time - its row is in the
`I18N` table - but the example inside it was in no table at all, so it stayed English wherever the page went.

The app already has the right home for this: `I18N_PH`, the placeholder table, painted on every language pass by
`pick(row, I18N_GU_PH)` - Hindi from `row[2]`, Gujarati from `I18N_GU_PH[selector]`, English from `row[1]`. One row fixes
both languages and repaints whenever the language is applied, which is the property the five labels in the section above
needed and did not have.

The words are the app's own where it has them: `इंट्रो` is what its "Skip intro" row already says, and `ઇન્ટ્રો` likewise;
`कोरस` / `કોરસ` for chorus is new, and is the ordinary word rather than a coined one. The example keeps its shape - the same
two timestamps, one chapter per line - and that half is proved, not assumed: the guard pastes the translated example into
the box on a fake player with a 300-second duration and reads two chapters out of the store at 0 and 83 seconds, so a
translation that no longer parses would fail rather than pass quietly.

**One trap for the next lane, measured the hard way.** The last row of `I18N_PH` carries no trailing comma. A row appended
after it without one makes the two a single member access - `["#dlTo", "end", "अंत"]["#markPasteText", ...]` - which is valid
JavaScript, passes `node --check`, and leaves the table broken: the page throws "Cannot read properties of undefined (reading
'0')" on load and never boots. The same is true of the other tables written this way (`I18N`, `I18N_ARIA`, `I18N_HTML`).
Add the comma before you add the row, and boot the page once with the change applied before you trust a green syntax check.

**And the same lesson about the prep itself.** This round's prep names the bundle it replaces from `git ls-tree <base>`,
never from the tree it is about to change: a prep that reads the tree names the bundle it has just relinked, so its second run
plans to delete the round's own output - and land.py runs the prep again under its lock. Run a prep three times and read the
delete line each time.

**And re-running the prep is the point, not a hazard.** land.py re-runs the prep inside its lock, and that is safe - it is
what lets a round derive its version from the base it actually merged onto rather than the one it rehearsed against. The
rule is that the prep must be DETERMINISTIC on the base it is given: reset to origin/main, apply the same edits, regenerate
the patch module, read the version from the base just read. What killed 13175's first finish was not a re-run but a prep
edited between the gate and the finish, so the second run built a different tree and the hash the gate approved no longer
matched. Change the prep only before you gate, never between the gate and the finish.
"""

note_path = os.path.join(root, 'docs/lane-notes/coverage.md')
have = io.open(note_path, encoding='utf-8').read() if os.path.exists(note_path) else ''
head_line = SECTION.strip().splitlines()[0]
if head_line in have:
    print('prep: coverage.md already carries this section')
else:
    io.open(note_path, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/coverage.md')

sections = len(re.findall(r'^## ', io.open(note_path, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[coverage\.md\]\(lane-notes/coverage\.md\) \| (\d+) \|', body, re.M)
if row:
    if int(row.group(1)) == sections:
        print('prep: the coverage.md row already states %d sections' % sections)
    else:
        body = body[:row.start(1)] + str(sections) + body[row.end(1):]
        print('prep: the coverage.md row now states %d sections (was %s)' % (sections, row.group(1)))
else:
    # Round 13175 creates this file and its row; if it has not landed yet the row is made here, with the count this
    # file's own headings state, so the prep is correct either way.
    newrow = ('| [coverage.md](lane-notes/coverage.md) | %d | Hindi and Gujarati coverage: what is translated, how it was '
              'measured, the mechanism that kept five labels English, and the way to measure it again. |\n' % sections)
    anchor = '| --- | --- | --- |\n'
    at = body.find(anchor)
    if at < 0:
        raise SystemExit('prep: docs/lane-notes.md has no table header')
    body = body[:at + len(anchor)] + newrow + body[at + len(anchor):]
    print('prep: added the coverage.md row with %d sections' % sections)
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

# index.html is in the list because vp-relink rewrites the script tag that names the bundle: without it the gate refuses
# the tree as carrying a change no patch made (measured at 04:39).
files = ['index.html', newname, 'package.json', 'tests/round13193-the-chapter-example-speaks-the-page-language.browser.cjs',
         'scripts/patch-13193.py', 'scripts/bundles.manifest',
         'docs/lane-notes/coverage.md', 'docs/lane-notes.md',
         'scripts/prep-13193.py', 'scripts/land-13193.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13193.py', base,
        *[f for f in files if f != 'scripts/patch-13193.py'], oldname)  # the deleted bundle too: without its pair the gate audits every removed line of it
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + oldname)
print('patch scripts/patch-13193.py')
