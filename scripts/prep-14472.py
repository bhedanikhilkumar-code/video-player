#!/usr/bin/env python3
"""Round 14472 (downloader): a single download waiting behind other downloads is not told the server is waking.

App round, one bundle (app-2). Re-runnable; land.py runs this inside the lock.
"""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
G = 'tests/round14472-a-waiting-single-download-is-not-a-waking-server.browser.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'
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
if cur2 != base2 and 'Round 14472' in read(cur2):
    print('prep: the tree already carries the waiting line (%s)' % cur2)
    cur1 = cur2
else:
    s2 = read(base2)
    old = '}, function () { dlWakeMsg(statusEl); } , null, null, function (id) {'
    new = ('}, function () { dlWakeMsg(statusEl); }, null, function (ahead) {\n'
           '        /* Round 14472 (downloader): the server takes a fourth download into a line and answers "queued" with how many are ahead.\n'
           '           The card armed its waking line before the start request and only progress cleared it, so a download waiting behind three\n'
           '           others said the free server was waking up - about a server that had already answered. The queue rows have said this since\n'
           '           Round 13956; the card says the same two sentences now, and its waking line goes with them. */\n'
           '        clearWake();\n'
           '        statusEl.textContent = ahead > 0 ? T("Waiting for a free slot: {n} ahead.").replace("{n}", String(ahead)) : T("Waiting for a free slot.");\n'
           '      }, function (id) {')
    if s2.count(old) != 1:
        sys.exit('prep: anchor appears %d times' % s2.count(old))
    s2 = s2.replace(old, new, 1)
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur1 = relink(base2, [base1])
    print('prep: a waiting download says so (%s -> %s)' % (base2, cur1))

note = read(NOTE)
if '## Round 14472 (downloader lane)' not in note:
    section = '''
## Round 14472 (downloader lane): a waiting single download is not a waking server

The server takes a fourth concurrent download into a line and answers `status: "queued"` with `ahead` (Round 13956 taught the queue's rows
to say that). The card's own download never listened to it: the poll skipped progress while the status was `queued`, so the waking line the
card arms before the start request was never cleared. Measured on this tree with a task answering `queued`, `ahead: 2`, a single download:
the status line read "Waking up the free server. This can take up to a minute, please wait." - about a server that had already answered.

The card's download passes a waiting handler now: it clears the waking line and says the queue's own two sentences, "Waiting for a free
slot: 2 ahead." or "Waiting for a free slot." when the server does not say how many. Both strings are Round 13956's - this round adds
none - and the first progress report takes the line back, which is what it did before.

Guard: `tests/round14472-a-waiting-single-download-is-not-a-waking-server.browser.cjs` - red on the base with
"a queued download says it is waiting for a slot: \\"Waking up the free server. This can take up to a minute, please wait.\\"".
'''
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = ['scripts/prep-14472.py', INDEX, NOTE, 'index.html', cur1, 'scripts/bundles.manifest', G]
module = 'scripts/patch-14472.py'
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
