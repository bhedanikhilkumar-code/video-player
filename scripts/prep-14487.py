#!/usr/bin/env python3
"""Round 14487 (downloader): a queued download that asked for captions and got none says so.

App round, one bundle (app-2). Re-runnable; land.py runs this inside the lock.
"""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
G = 'tests/round14487-a-queued-download-says-when-the-caption-did-not-come.browser.cjs'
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
if cur2 != base2 and 'Round 14487' in read(cur2):
    print('prep: the tree already carries the caption sentence (%s)' % cur2)
    cur1 = cur2
else:
    s2 = read(base2)
    old = '      it.usedFallback13260 = (s.used === "fallback");\n'
    new = ('      /* Round 14487 (downloader): the server sends captions only when the request asked for subtitles, and an empty list\n'
           '         means the site had none in the language picked (Round 13940). The card\'s single download has said that out loud\n'
           '         since; a queued row said nothing, so a batch saved the video without the caption the person picked and never\n'
           '         mentioned it. The same sentence, from the same string - a batch says it once for each row that lost its caption. */\n'
           '      if (Array.isArray(s.captions) && s.captions.length === 0) {\n'
           '        toast(T("This site had no caption in that language - the video was saved without captions."));\n'
           '      }\n'
           '      it.usedFallback13260 = (s.used === "fallback");\n')
    if s2.count(old) != 1:
        sys.exit('prep: anchor appears %d times' % s2.count(old))
    s2 = s2.replace(old, new, 1)
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur1 = relink(base2, [base1])
    print('prep: a queued download with no caption says so (%s -> %s)' % (base2, cur1))

note = read(NOTE)
if '## Round 14487 (downloader lane)' not in note:
    section = '''
## Round 14487 (downloader lane): a queued download that asked for captions and got none says so

The server sends `captions` only when the request asked for subtitles, and an empty list means the site had none in the language picked
(Round 13940). The card's single download has said that out loud since; a queued row said nothing. Measured on this tree with a queued
download that asked for `subs: ["en"]` and answered `captions: []`: the only note was "Added to the queue.", and the row finished
offering Save for a video saved without the caption the person picked.

The queue's done handler says the same sentence the single download says, from the same string - this round adds none - and says
nothing when the caption did arrive. A batch says it once for each row that lost its caption, which is the shape the toast queue
already coalesces.

Guard: `tests/round14487-a-queued-download-says-when-the-caption-did-not-come.browser.cjs` - red on the base with
"the batch says the site had no caption in that language: [\\"Added to the queue.\\"]", green after, and it holds the other side too:
a caption that did arrive says nothing.
'''
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = ['scripts/prep-14487.py', INDEX, NOTE, 'index.html', cur1, 'scripts/bundles.manifest', G]
module = 'scripts/patch-14487.py'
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
