#!/usr/bin/env python3
"""Round 13219 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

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
MARK = '// Round 13219 (w12): the switch as it was when the snooze was taken'
def apply_edits(text):
    """The two lines: the snooze records the switch as it was, and the ring asks that rather than the switch now."""
    A = 'if (snzT311) clearTimeout(snzT311);'
    N = ('// Round 13219 (w12): the switch as it was when the snooze was taken, so a switch turned off afterwards can be\n'
         '      // told apart from one that was never on. See the check inside the timer below.\n'
         '      var snoozeArmed311 = !!(prefs.alarm290 && prefs.alarm290.on);\n'
         '      if (snzT311) clearTimeout(snzT311);')
    B = 'if (!(prefs.alarm290 && prefs.alarm290.on)) { toast(T("The alarm is off - the snoozed ring did not come.")); return; }'
    C = ('if (snoozeArmed311 && !(prefs.alarm290 && prefs.alarm290.on)) { toast(T("The alarm is off - the snoozed ring did '
         'not come.")); return; }')
    for old, new in ((A, N), (B, C)):
        if text.count(old) != 1:
            raise SystemExit('prep: anchor found %d times, expected 1: %r' % (text.count(old), old[:80]))
        text = text.replace(old, new, 1)
    return text


already = MARK in s
if already:
    print('prep: the snooze fix is already on this tree')
else:
    s = apply_edits(s)
    io.open(P, 'w', encoding='utf-8', newline='').write(s)
    print('the snooze records the switch as it was, and only a switch turned off after it suppresses the ring')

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
## The snoozed alarm, and the switch that was asked the wrong question (2026-12-22)

A snooze taken on a ringing alarm promised a ring ten minutes later and never rang: the app said "The alarm is off - the
snoozed ring did not come." The timer fired on time. The check inside it was the fault - round 10776's, and 10776 was right
about the case it was written for: an alarm switched off a minute after being snoozed must not ring ten minutes later and
start playing.

What it asked was `prefs.alarm290.on` at the moment the ring was due, which is a different fact from "the switch was on when
I promised you this ring". `alarm290` defaults to `{ on: false }`, and the ring can be forced through the app's own hook
without ever switching the alarm on, so a snooze taken there met a sentence about a switch the person never touched. Both
sentences are in the bundle and the guard saw the wrong one.

The fix is two lines: the tap records the switch as it was (`snoozeArmed311`), and the ring is suppressed only when that was
true and the switch is off now. Quiet hours still refuses the ring with its own sentence, untouched.

Proved with both guards, neither of them changed: `round10717-the-snoozed-alarm-rings-ten-minutes-later` is red on the tip
and green with the fix, and `round10776-a-snooze-rings-after-the-alarm-is-off` still passes, so the case 10776 exists for is
still covered. `round10751-the-snoozed-alarm-says-quiet-hours-swallowed-it` also passes with the fix - both alarm reds were
this one defect.

The general shape, worth carrying: when a check refuses an action, ask whether it is testing the state the promise was made
in or the state it is being kept in. Those differ whenever the state can change in between, and the sentence the person
reads is written by whichever one the code happened to pick.

One class this round paid for: a prep's anchors are checked against the tree it just reset, not against what the last round
wrote. This prep looked for its index row with a label left over from the previous round's prep -
`[coverage.md](lane-notes/timers.md)` - so the lookup missed every time, took its "the row is missing, insert one" branch,
and appended a duplicate row on every run. Two runs gave two different patch modules and two different index totals, which is
the one thing the gate's tree hash will not accept. A prep is idempotent when a second run over its own output changes
nothing, and that is worth checking by running it twice rather than assuming it because the prep reads the file it edits.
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
    # Round 13175 creates this file and its row; if it has not landed yet the row is made here, with the count this
    # file's own headings state, so the prep is correct either way.
    newrow = ('| [timers.md](lane-notes/timers.md) | %d | Hindi and Gujarati coverage: what is translated, how it was '
              'measured, the mechanism that kept five labels English, and the way to measure it again. |\n' % sections)
    anchor = '| --- | --- | --- |\n'
    at = body.find(anchor)
    if at < 0:
        raise SystemExit('prep: docs/lane-notes.md has no table header')
    body = body[:at + len(anchor)] + newrow + body[at + len(anchor):]
    print('prep: added the timers.md row with %d sections' % sections)
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

files = [newname, 'package.json', 'index.html',
         'scripts/patch-13219.py', 'scripts/bundles.manifest',
         'docs/lane-notes/timers.md', 'docs/lane-notes.md',
         'scripts/prep-13219.py', 'scripts/land-13219.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13219.py', base,
        *[f for f in files if f != 'scripts/patch-13219.py'], oldname)  # the deleted bundle too: without its pair the gate audits every removed line of it
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + oldname)
print('patch scripts/patch-13219.py')
