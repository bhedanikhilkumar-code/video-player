#!/usr/bin/env python3
"""Round 15422 (w12): the other three lander-seam reds have their commits too - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15422'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

G = root / 'tests/round13809-deploy-wait.test.cjs'
want = open('/downloads/fix13809/guard.cjs', encoding='utf-8').read()
if G.read_text(encoding='utf-8') != want:
    G.write_text(want, encoding='utf-8')
    print('prep: the deploy-wait guard pins the opt-in wait')

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The fifth repair: 13809 pins the wait that became opt-in'
SEC = """
## The fifth repair: 13809 pins the wait that became opt-in

The last of the five lander-seam reds, and the largest change of the five. round13809 was written when a landing waited up to 90
seconds for the Cloudflare Pages preview before asking for the merge, and it pinned that wait in four places: no read for a
landing with no app code, one read for a settled check, a real wait for a check still running, and `main()` calling the decision
with the landing's own flags. Round w13p2 removed the wait entirely, for a measured reason in its own docstring: the Pages check
takes about 90 s, the fleet moves main every ten to thirty, and the pull request's base went stale inside that window - w24 lost
two merges to a 405 after a wait that bought nothing. The deploy happens after the merge and cannot gate it.

So on the tip every one of the four cases returns 0.0 s and reads the check runs zero times, including app code with the check
in progress, and the log says why in one sentence. The wait is now opt-in through `--pages-watch`.

The repair keeps every question the guard was asking and moves each to the door that still answers it: a landing that does not
wait says so (all four cases), and a landing that asks for the wait still waits, still polls, and its give-up line still names
the check - the two cases that ask are driven with the flag. The call-site check reads the new argument list, `pages_watch`
included, so a decision nobody calls is still caught. Six checks, six passing, and the two that need the wait are the two that
ask for it.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the fifth repair')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): 13809 pins the wait that became opt-in

The guard pinned a 90 s Pages wait that w13p2 removed for a measured reason (the base went stale inside the wait and w24 lost
two merges to a 405). On the tip all four cases return 0 s and read nothing. The repair moves each question to the door that
still answers it: no wait unless --pages-watch, and with the flag the wait still polls and still names the check. Call site now
reads the pages_watch argument too. Six of six.
""" % N
b = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in b:
    note.write_text(b.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
idx = root / 'docs/lane-notes.md'
it = idx.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row')
cnt = len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))
it = it[:row.start(1)] + str(cnt) + it[row.end(1):]
s = re.search(r'^The rows above sum to (\d+) sections', it, re.M)
if s:
    rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\([^)]+\) \| (\d+) \|', it, re.M)]
    if sum(rows) != int(s.group(1)):
        it = it[:s.start(1)] + str(sum(rows)) + it[s.end(1):]
idx.write_text(it, encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-module-%s.py' % N
files = ['tests/round13809-deploy-wait.test.cjs', 'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
r = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if r.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (r.stdout + r.stderr)[-500:])
man = (root / patch).read_text(encoding='utf-8')
def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(l.startswith('HUNK') and ('"%s ' % name) in l for l in text.splitlines())
miss = [f for f in files if not carried(f, man)]
if miss:
    raise SystemExit('prep: names but does not carry: %s' % ', '.join(miss))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
