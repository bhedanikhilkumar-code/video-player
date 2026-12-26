#!/usr/bin/env python3
"""Round 14033 (downloader): the wake-callback guard reads the signature instead of pinning it.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there.

    python3 scripts/prep-14033.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, and the module path.
"""
import glob
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14033'

OLD = "assert(/function runTask\\(body, onProg, onWake(?:, onPost)?\\)/.test(html), 'runTask takes onWake');"

NEW = '''// Round 14033 (downloader): the signature is read from the page instead of being pinned here. Round 7004 appended onPost and the
// line grew a hole for it; round 13990 appended onWait and onStart, and the same line went red again - not because runTask stopped
// taking the wake callback, which is what it is here to prove, but because the argument list moved. It reads the parameters the
// page actually has now, so the red that means "runTask stopped taking onWake, or stopped existing" is the only red left.
const runTaskParams = ((html.match(/function runTask\\(([^)]*)\\)/) || [])[1] || '');
assert(runTaskParams, 'the page still carries runTask');
assert(/\\bonWake\\b/.test(runTaskParams), 'runTask takes onWake');'''


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


def once(text, old, new, label):
    if text.count(old) != 1:
        raise SystemExit('prep: %s: expected one anchor, found %d' % (label, text.count(old)))
    return text.replace(old, new)


def named(prefix):
    tree = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, read('index.html'))
    head_html = subprocess.run(['git', 'show', 'HEAD:index.html'], cwd=ROOT, capture_output=True, text=True).stdout
    head = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, head_html)
    if not tree:
        raise SystemExit('prep: index.html names no app-%s bundle' % prefix)
    return tree.group(0), (head.group(0) if head else None)


# 1. the guard
g = 'tests/round534.test.cjs'
t = read(g)
if 'const runTaskParams' not in t:
    t = once(t, OLD, NEW, 'the guard: the signature is derived')
    write(g, t)
    print('prep: %s reads runTask\'s own signature' % g)
else:
    print('prep: %s already reads runTask\'s own signature' % g)

# 2. the lane note, the index row, the version
note = read('docs/lane-notes/downloader.md')
if '## Round 14033 (downloader lane)' not in note:
    section = '''
## Round 14033 (downloader lane): the wake-callback guard reads the signature instead of pinning it

`tests/round534.test.cjs` pinned `function runTask(body, onProg, onWake(?:, onPost)?)` against the page source. Round 7004 appended
`onPost` and the line grew an optional tail for it; round 13990 appended `onWait` and `onStart` for the download record, and the
line went red - not because `runTask` had stopped taking the wake callback, which is what it is there to prove, but because the
argument list moved. Measured on 5e733e32: `node tests/round534.test.cjs` fails with "runTask takes onWake" while the function
still takes it.

The guard reads the parameters the page actually has now and asserts `onWake` is one of them. What is left to go red is the thing
it names: the page carrying no `runTask`, or a `runTask` without the wake callback. `tests/round13494` got the same treatment in
round 14017; those two were the only guards in the tree that pin this signature.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

# 3. the plan
new1, head1 = named('1')
new2, head2 = named('2')
FILES = ['rounds/NUMBERS.md', 'scripts/prep-14033.py',
         'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round534.test.cjs']
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14033.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                module, base] + FILES + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
