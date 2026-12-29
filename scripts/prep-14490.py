#!/usr/bin/env python3
"""Round 14490 (downloader): the card and the queue say when the server is trimming.

App round, two bundles: the string lives in app-1's TR_MSG, the two status lines in app-2. Re-runnable; land.py runs this inside the lock.
"""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
G = 'tests/round14490-the-card-says-when-the-server-is-trimming.browser.cjs'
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
cur1 = A1.search(read('index.html')).group(0)
cur2 = A2.search(read('index.html')).group(0)
if cur1 != base1 and cur2 != base2 and 'Round 14490' in read(cur1) and 'Round 14490' in read(cur2):
    print('prep: the tree already carries both halves (%s / %s)' % (cur1, cur2))
else:
    s1 = read(base1)
    anchor = '  TR_MSG["Converting the file..."]'
    if s1.count(anchor) != 1:
        sys.exit('prep: the converting sentence anchor appears %d times' % s1.count(anchor))
    s1 = s1.replace(anchor,
                    '  /* Round 14490 (downloader): the trim is a step of its own, said in its own words - the server names it and the\n'
                    '     card called it a download at 90% like the convert before Round 14419. */\n'
                    '  TR_MSG["Trimming the clip..."] = ["क्लिप काटी जा रही है...", "ક્લિપ કાપવામાં આવી રહી છે..."];\n' + anchor, 1)
    write(base1, s1)
    subprocess.run(['node', '--check', os.path.join(ROOT, base1)], cwd=ROOT, check=True)
    cur1 = relink(base1, [base2])

    s2 = read(base2)
    old_card = '      if (st && st.phase === "convert") {'
    new_card = ('      /* Round 14490 (downloader): the trim between the download and the convert is a step of its own, and the card said\n'
                '         "Downloading... 90%" through it. The server names the step; a server with no phase keeps the line it had. */\n'
                '      if (st && st.phase === "trim") { statusEl.textContent = T("Trimming the clip..."); return; }\n' + old_card)
    old_row = '  if (it && it.phase === "convert") {'
    new_row = ('  /* Round 14490 (downloader): the row says the trim too - the queue draws its text from this function, so without it a\n'
               '     trimmed batch still read "Downloading 90%" while the server was cutting. */\n'
               '  if (it && it.phase === "trim") return T("Trimming the clip...");\n' + old_row)
    for old, new in [(old_card, new_card), (old_row, new_row)]:
        if s2.count(old) != 1:
            sys.exit('prep: card anchor %r appears %d times' % (old[:50], s2.count(old)))
        s2 = s2.replace(old, new, 1)
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur2 = relink(base2, [cur1])
    print('prep: the trim is said (%s -> %s, %s -> %s)' % (base1, cur1, base2, cur2))

note = read(NOTE)
if '## Round 14490 (downloader lane)' not in note:
    section = '''
## Round 14490 (downloader lane): the card and the queue say when the server is trimming

The server names its steps since Round 14419 (`phase`: `download`, `trim`, `convert`) and the card learned to say "Converting" for the
last one. The trim between them still said "Downloading... 90%": measured on this tree with a task answering `running`, `progress: 90`,
`phase: "trim"`, the card read "Downloading... 90%" and a queued row read "Video - Fixture clipDownloading 90%".

The trim is its own sentence now, "Trimming the clip...", on the card and on the queue row, with its Hindi and Gujarati rows beside the
format sentences they belong to. A server that sends no phase keeps the line it had, which the guard holds as its third case.

Guard: `tests/round14490-the-card-says-when-the-server-is-trimming.browser.cjs` - red on the base with
"the card says it is trimming: \\"Downloading... 90%\\"", and it also holds the queue row and the no-phase case.

Measured while doing this, for the next round: a cancel during the trim answers "You cancelled this download." in the error line, the
DELETE reaches the server and the saved task record is cleared - but the poll keeps painting progress under it, so with a server that
does not act on the cancel the card reads "Downloading... 90%" again one tick later, under the red line that says it stopped.
'''
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = ['scripts/prep-14490.py', INDEX, NOTE, 'index.html', cur1, cur2, 'scripts/bundles.manifest', G]
module = 'scripts/patch-14490.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1, base2], cwd=ROOT, check=True)

mod = open(os.path.join(ROOT, module)).read()
for old in (base1, base2):
    try:
        theirs = subprocess.run(['git', 'show', 'origin/main:' + old], cwd=ROOT, capture_output=True, check=True).stdout
    except subprocess.CalledProcessError:
        continue
    h = hashlib.sha256(theirs).hexdigest()
    pat = re.compile(r'^WHOLEFILE_(\d+) = "%s [0-9a-f]+ absent"$' % re.escape(old), re.M)
    if pat.search(mod):
        mod = pat.sub(lambda m: 'WHOLEFILE_%s = "%s %s absent"' % (m.group(1), old, h), mod, count=1)
open(os.path.join(ROOT, module), 'w').write(mod)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1 + ' ' + base2)
print('patch ' + module)
