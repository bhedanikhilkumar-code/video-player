#!/usr/bin/env python3
"""Round 14465 (downloader): the queue's rows say when the server is converting.

App round, one bundle (app-2). Re-runnable; land.py runs this inside the lock.
"""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
G = 'tests/round14465-the-queue-says-when-the-server-is-converting.browser.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'
W13 = 'docs/lane-notes/w13.md'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
A2 = re.compile(r'app-2\.[0-9a-f]{10}\.js')


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as fh:
        return fh.read()


def write(p, t):
    with open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


def relink(old, keep):
    for f in sorted(os.listdir(ROOT)):
        if (A1.fullmatch(f) or A2.fullmatch(f)) and f not in keep and f != old:
            os.remove(os.path.join(ROOT, f))
    subprocess.run(['node', 'scripts/vp-relink.cjs', old], cwd=ROOT, check=True, capture_output=True)
    return (A1 if A1.fullmatch(old) else A2).search(read('index.html')).group(0)


base = run(['git', 'rev-parse', 'HEAD']).strip()
base1 = A1.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
base2 = A2.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
cur2 = A2.search(read('index.html')).group(0)
if cur2 != base2 and 'Round 14465' in read(cur2):
    print('prep: the tree already carries the queue row (%s)' % cur2)
    cur1 = cur2
else:
    s2 = read(base2)
    old_fn = 'function dlPct11950(p) {\n'
    new_fn = ('function dlPct11950(p, it) {\n'
              '  /* Round 14465 (downloader): the queue draws its rows from a number alone, so a batch row said "Downloading 90%" while the\n'
              '     server was converting - the same lie Round 14419 took off the card, still told on the rows. A row whose task is converting\n'
              '     says so; a server with no phase keeps its number. */\n'
              '  if (it && it.phase === "convert") {\n'
              '    var want = String((it.body && it.body.vformat) || "").toUpperCase();\n'
              '    return want ? T("Converting to {f}...").replace("{f}", want) : T("Converting the file...");\n'
              '  }\n')
    old_prog = ('runTask(it.body, function (p) { clearWakeQ(); it.progress = p; if (it._st && it._st.isConnected && it.status === "running") it._st.textContent = dlPct11950(p); else qRender();')
    new_prog = ('runTask(it.body, function (p, st) { clearWakeQ(); it.progress = p; it.phase = st && st.phase; if (it._st && it._st.isConnected && it.status === "running") it._st.textContent = dlPct11950(p, it); else qRender();')
    for old, new in [(old_fn, new_fn), (old_prog, new_prog)]:
        if s2.count(old) != 1:
            sys.exit('prep: anchor %r appears %d times' % (old[:60], s2.count(old)))
        s2 = s2.replace(old, new, 1)
    if s2.count('dlPct11950(it.progress)') != 3:
        sys.exit('prep: dlPct11950(it.progress) appears %d times, expected 3' % s2.count('dlPct11950(it.progress)'))
    s2 = s2.replace('dlPct11950(it.progress)', 'dlPct11950(it.progress, it)')
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur1 = relink(base2, [base1])
    print('prep: the queue row says when the server is converting (%s -> %s)' % (base2, cur1))

note = read(NOTE)
if '## Round 14465 (downloader lane)' not in note:
    section = '''
## Round 14465 (downloader lane): the queue's rows say when the server is converting

Round 14419 gave the server a `phase` and taught the card's status line to say "Converting to WEBM..." while it converts. The queue's rows
read the progress number alone, so a batch of two said "Downloading 90%" for as long as the conversion took - the same lie, on the surface
a batch actually uses. Measured on this tree with a task answering `running`, `progress: 90`, `phase: "convert"`: the running row read
"Video - Fixture clipDownloading 90%Cancel" while the second row waited.

`dlPct11950` takes the row's item as well as its number now, and a row whose task is in `convert` says "Converting to WEBM..." for the
format it asked for, or "Converting the file..." when it asked for none. The queue's progress callback takes the whole status and records
the phase on the row, so a re-render keeps the sentence, and the two screen-reader tags read the same sentence as the row. Both strings
already existed from Round 14419 - this round adds none. A server with no phase keeps its number, and the guard holds that too.

Guard: `tests/round14465-the-queue-says-when-the-server-is-converting.browser.cjs` - red on the base with
"the running row says it is converting: \\"Video - Fixture clipDownloading 90%Cancel\\"".
'''
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

w13 = read(W13)
if 'Round 14407 claim ref' not in w13:
    write(W13, w13 + '''
## Round 14407 claim ref - a note from the downloader lane, for the ledger

Round 14407 (downloader, the file that came as another format says so) landed at 799740ce on 2026-12-26, and its `refs/claims/14407`
disappeared while the round was still in flight: the claim was gone before the landing finished, so for part of that round the number
looked free to every other lane. Nothing collided - the round landed under its own number - but the ledger should show the claim ref
going early rather than a lane never having claimed it. Read from `git ls-remote origin refs/claims/14407` during the round (absent) and
again after the merge (absent, as it should be). Passed on by the downloader lane at the request of the desk.
''')
    idx = read(INDEX)
    m = re.search(r'\| \[w13\.md\]\(lane-notes/w13\.md\) \| (\d+) \|', idx)
    if m:
        write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the note for w13 is added')
else:
    print('prep: the note for w13 is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = ['scripts/prep-14465.py', INDEX, NOTE, W13, 'index.html', cur1, 'scripts/bundles.manifest', G]
module = 'scripts/patch-14465.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base2], cwd=ROOT, check=True)

mod = open(os.path.join(ROOT, module)).read()
try:
    theirs = subprocess.run(['git', 'show', 'origin/main:' + base2], cwd=ROOT, capture_output=True, check=True).stdout
except subprocess.CalledProcessError:
    theirs = None
if theirs is not None:
    h = hashlib.sha256(theirs).hexdigest()
    pat = re.compile(r'^WHOLEFILE_(\d+) = "%s [0-9a-f]+ absent"$' % re.escape(base2), re.M)
    if pat.search(mod):
        mod = pat.sub(lambda m: 'WHOLEFILE_%s = "%s %s absent"' % (m.group(1), base2, h), mod, count=1)
open(os.path.join(ROOT, module), 'w').write(mod)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base2)
print('patch ' + module)
