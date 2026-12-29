#!/usr/bin/env python3
"""Round 14990 (w22) prep: every declared exception line is checked, not only the ones in the window."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14990'
PATCH = 'scripts/patch-' + N + '.py'
TRAIL = 'scripts/check-release-trail.py'
GUARD = 'tests/round' + N + '-every-declared-exception-line-is-checked.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
SRC = '/workspace/vp-storage/excstale'

NOTE_TEXT = """
## Every declared exception line is checked, not only the ones in the window

Round 14990 (w22), from main and a measurement. `scripts/check-release-trail.py` reads
`rounds/release-trail-exceptions.txt` and validates a declared round only when that round falls inside the run's `--count`
window. Everything older was never looked at: I added two bad lines to the file - one naming a merge that does not exist, one
naming the wrong merge for a round that is declared - and the check printed its usual two holes and said nothing about either.
A malformed line was worse: `declared()` skips it without a word, so a line with a typo is not in the record at all while the
file still looks like it says something.

The list is checked whole now, on every run, before the window is walked: every non-comment line must be shaped
`<round> <merge> - <reason>`, its merge must be a commit that is on main, that commit's subject must name that round, and no
tag may point at it (a declared round that has since been tagged is stale). A round declared twice is reported too. Each bad
line is named as a hole, so the run that finds it fails on it rather than passing over it.

What this does not change: the count, the columns, and the rule that a declared round is named in the output and not counted as
a hole - unless its line is wrong, which is what this round is about.
"""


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

live = open(TRAIL, encoding='utf-8').read()

HELPER = '''def stale_declarations(cwd, path, ref='origin/main'):
    """Every line of the exception list, checked - not only the rounds inside this run's window.

    Round 14990 (w22), from main and a measurement: the file was validated only for the rounds this run printed, so a line
    older than --count was never looked at. I added a line naming a merge that does not exist and a line naming the wrong merge
    for a declared round, and the check printed its usual holes and said nothing about either. A malformed line was worse: the
    reader skips it without a word, so the line is not in the record at all while the file still looks like it says something.

    Returns one sentence per bad line: a shape that does not read, a merge that is not on the ref, a merge whose subject does
    not name that round, a round declared twice, and a declared round that has since been tagged (the line is stale).
    """
    full = os.path.join(cwd, path)
    if not path or not os.path.exists(full):
        return []
    shape = re.compile(r'^(\\d+)\\s+([0-9a-f]{7,40})\\s*-\\s*(.*)$')
    bad, seen = [], {}
    with open(full, encoding='utf-8') as fh:
        for n, line in enumerate(fh, 1):
            text = line.strip()
            if not text or text.startswith('#'):
                continue
            m = shape.match(text)
            if not m:
                bad.append('line %d of %s reads %r and is not "<round> <merge> - <reason>", so the reader skips it and the '
                           'line is not in the record at all' % (n, path, text[:70]))
                continue
            number, sha = int(m.group(1)), m.group(2).lower()
            if number in seen:
                bad.append('round %d is declared twice in %s (lines %d and %d) - the second line is the one that counts, so '
                           'the first says nothing' % (number, path, seen[number], n))
            seen[number] = n
            commit = git('cat-file', '-e', sha + '^{commit}', cwd=cwd)
            if commit.returncode != 0:
                bad.append('round %d is declared in %s against %s, and that is not a commit - the line names a merge that '
                           'does not exist' % (number, path, sha[:8]))
                continue
            # A fixture repository has no origin/main, so the ref the line is checked against is the one this repo has: the
            # remote-tracking main when it exists, HEAD otherwise. A commit that is not an ancestor of the ref it was checked
            # against is a declared merge that never landed, which is not an exception.
            _ref = ref
            if git('rev-parse', '--verify', '--quiet', ref, cwd=cwd).returncode != 0:
                _ref = 'HEAD'
            on_ref = git('merge-base', '--is-ancestor', sha, _ref, cwd=cwd)
            if on_ref.returncode != 0:
                bad.append('round %d is declared in %s against %s, which is not on %s - a declared merge that never landed '
                           'is not an exception, it is a hole' % (number, path, sha[:8], _ref))
            subject = git('log', '-1', '--format=%s', sha, cwd=cwd).stdout.strip()
            if ('Round %d' % number) not in subject:
                bad.append('round %d is declared in %s against %s, whose subject is %r - the line names the wrong merge'
                           % (number, path, sha[:8], subject[:70]))
            tags = git('tag', '--points-at', sha, cwd=cwd).stdout.split()
            if tags:
                bad.append('round %d is declared in %s as an exception, but %s now names its merge - the line is stale'
                           % (number, path, ', '.join(tags)))
    return bad


def main(argv):'''.replace('14990', N)

anchor_helper = 'def main(argv):'
if live.count(anchor_helper) != 1:
    print('prep: the main(argv) anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_helper, HELPER, 1)

anchor_call = "    exceptions = declared(cwd, args.exceptions)"
add_call = """    exceptions = declared(cwd, args.exceptions)
    # Round 14990 (w22), from main: the list is checked whole, before the window is walked. A declared round the window
    # never reaches is exactly where a wrong merge sits, and a line the reader cannot parse was never in the record at all.
    declared_bad = stale_declarations(cwd, args.exceptions)""".replace('14990', N)
if live.count(anchor_call) != 1:
    print('prep: the declared() call site is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_call, add_call, 1)

anchor_problems = "    checked, problems, unknown, excused, stale = 0, [], [], [], []"
add_problems = """    checked, problems, unknown, excused, stale = 0, [], [], [], []
    # the bad lines join the holes the window finds, so a run that passes has read the whole list and found it true
    problems.extend(declared_bad)"""
if live.count(anchor_problems) != 1:
    print('prep: the problems initialiser is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_problems, add_problems, 1)

write(TRAIL, live)

# Round 14990 (w22): my own guard 14211 read the first-parent history with -n 600, and the fleet's volume (488 commits today)
# pushed the oldest declared rounds out of that window - so the guard was red on main for a reason that had nothing to do with
# the list. It reads the whole first-parent history now, which is what the list's own rule means: a declared merge is on main.
G14211 = 'tests/round14211-the-exception-list-holds-up.test.cjs'
g = open(G14211, encoding='utf-8').read()
old_hist = "'--format=%H|%s', '-n', '600', 'HEAD'"
new_hist = "'--format=%H|%s', 'HEAD'"
if g.count(old_hist) != 1:
    print('prep: the 14211 history window is not there exactly once', file=sys.stderr)
    sys.exit(1)
g = g.replace(old_hist, new_hist, 1)
# the whole first-parent history is about 19,000 commits, and execFileSync's default buffer is 1 MB - ENOBUFS, not a defect in
# the list. The buffer is raised with the window.
old_buf = "return execFileSync('git', a, { cwd: dir, encoding: 'utf8' });"
new_buf = "return execFileSync('git', a, { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });"
if g.count(old_buf) != 1:
    print('prep: the 14211 git() helper is not there exactly once', file=sys.stderr)
    sys.exit(1)
g = g.replace(old_buf, new_buf, 1)
g = g.replace("'round ' + number + ' is not a round in the last 600 first-parent commits'",
              "'round ' + number + ' is not a round in the first-parent history'")
# Round 14990 (w22), from main's ruling on 14958/14966: this test asserted the trail check exits 0 over the last 30 app rounds,
# which makes every other lane's untagged merge a red guard in this file - and the fleet lands app rounds faster than their
# releases publish, so that is a guard that goes red for the fleet's queue rather than for this list. It asserts the report's
# shape now: the window line the check prints, and that every hole it names is named in the output. The trail's cleanliness is
# the release workflow's gate, which runs the same script on the round it is publishing.
old_green = '''  assert.equal(out.status, 0, 'the trail check is red over the last ' + WINDOW + ' app rounds:\\n' + text);
  assert.match(text, new RegExp('the last \\\\d+ app round\\\\(s\\\\)'), 'the check did not say how many rounds it read:\\n' + text);
  console.log('PASS the trail check is green over the last ' + WINDOW + ' app rounds');'''
new_green = '''  assert.match(text, /round\\s+tag\\s+release\\s+registry\\s+verdict/, 'the check did not print the table of the rounds it read:\\n' + text);
  const holes = (text.match(/^  round \\d+/gm) || []).length;
  if (out.status === 0) {
    assert.equal(holes, 0, 'the check passed and named holes at the same time:\\n' + text);
  } else {
    assert.ok(holes > 0, 'the check failed without naming a hole:\\n' + text);
    assert.match(text, new RegExp('The release trail has ' + holes + ' hole\\\\(s\\\\)'), 'the count does not match the holes it names:\\n' + text);
  }
  console.log('PASS the trail check reports its window and names ' + holes + ' hole(s) over the last ' + WINDOW + ' app rounds');'''
if g.count(old_green) != 1:
    print('prep: the 14211 green assertion is not there exactly once', file=sys.stderr)
    sys.exit(1)
g = g.replace(old_green, new_green, 1)
write(G14211, g)
print('prep: round14211 reads the whole first-parent history')
print('prep: every declared exception line is checked on every run')

guard = open(os.path.join(SRC, 'guard.test.cjs'), encoding='utf-8').read().replace('14990', N)
write(GUARD, guard)

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT.replace('14990', N))

index = open('docs/lane-notes.md', encoding='utf-8').read()
row = re.search(r'\[w22\.md\]\(lane-notes/w22\.md\) \| (\d+) \|', index)
if not row:
    print('prep: no w22 row in docs/lane-notes.md - read it', file=sys.stderr)
    sys.exit(1)
index = index[:row.start(1)] + str(int(row.group(1)) + 1) + index[row.end(1):]
write('docs/lane-notes.md', index)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [TRAIL, GUARD, 'tests/round14211-the-exception-list-holds-up.test.cjs', NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
