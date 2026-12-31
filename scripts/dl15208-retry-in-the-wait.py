#!/usr/bin/env python3
"""Round 15208 (downloader): the Retry chip offered during the wait does what it says."""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '15208'
G = 'tests/round%s-the-retry-chip-in-the-wait-does-what-it-says.browser.cjs' % N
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


def readbase(rev, path):
    try:
        return read(path)
    except FileNotFoundError:
        return run(['git', 'show', rev + ':' + path])


def relink(old):
    named = set(re.findall(r'app-[1-5]\.[0-9a-f]{10}\.js', read('index.html')))
    for f in sorted(os.listdir(ROOT)):
        if re.fullmatch(r'app-[1-5]\.[0-9a-f]{10}\.js', f) and f not in named and f != old:
            os.remove(os.path.join(ROOT, f))
    subprocess.run(['node', 'scripts/vp-relink.cjs', old], cwd=ROOT, check=True, capture_output=True)
    return (A1 if A1.fullmatch(old) else A2).search(read('index.html')).group(0)


base = os.environ.get('VP_BASE') or (ARG if re.fullmatch(r'[0-9a-f]{40}', ARG) else '') or run(['git', 'rev-parse', 'HEAD']).strip()
base2 = A2.search(run(['git', 'show', base + ':index.html'])).group(0)

cur2 = A2.search(read('index.html')).group(0)
if 'Round %s (downloader)' % N in read(cur2):
    print('prep: the tree already carries the change')
else:
    s2 = readbase(base, base2)
    old = '        if (retryFn) retryBtn.hidden = false;\n        return;\n'
    if s2.count(old) != 1:
        sys.exit('prep: the lost-branch anchor appears %d times' % s2.count(old))
    new = ('        /* Round %s (downloader): the chip has to do what it says. Measured: pressing Retry inside this window did\n'
           '           nothing at all - download() returns while the card is busy, so the press was swallowed and the person was\n'
           '           left watching the same line and pressing a chip that answers nothing. The press abandons this attempt and\n'
           '           starts a fresh one: the old task is marked cancelled so its poll can never paint over the new one (14493),\n'
           '           and a DELETE asks the server to stop it. */\n'
           '        retryFn = function () {\n'
           '          var rec = dlTaskRead13970();\n'
           '          if (rec && rec.id) {\n'
           '            window.__vpCancelAsked14017 = rec.id;\n'
           '            try { fetch(API + "/tasks/" + rec.id, { method: "DELETE" }).catch(function () {}); } catch (e) {}\n'
           '          }\n'
           '          setBusy(false, "");\n'
           '          download(kind);\n'
           '        };\n'
           '        retryBtn.hidden = false;\n'
           '        return;\n') % N
    s2 = s2.replace(old, new, 1)
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur2 = relink(base2)
    print('prep: the chip in the wait starts a fresh attempt (%s -> %s)' % (base2, cur2))

note = read(NOTE)
if '## Round %s (downloader lane)' % N not in note:
    section = '''
## Round %s (downloader lane): the Retry chip in the wait does what it says

15183 put the Retry chip on the dropped-connection line so a person had something to press while the card was still retrying. Measured
the same night: pressing it did nothing. `download()` returns while the card is busy, so the press was swallowed - no request left the
page, the line did not change, and the chip answered nothing. A visible control that ignores a press is the same kind of wrong as a
sentence nobody measured.

The press now abandons the attempt in flight and starts a fresh one: the old task is marked cancelled so its poll can never paint over
the new one (14493's rule), a DELETE asks the server to stop it, and the card is free to start again. One press, one new task, one file.

Guard: `%s` - a stubbed server whose polls drop until the chip appears, then a press with the server answering: a second task starts,
exactly one file is saved, and the abandoned task is asked to stop.
''' % (N, G)
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = [INDEX, NOTE, 'index.html', cur2, 'scripts/bundles.manifest', G,
         'scripts/dl15208-retry-in-the-wait.py', 'scripts/dl15208-retry-in-the-wait-prep.sh']
module = 'scripts/patch-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base2], cwd=ROOT, check=True)
mod = open(os.path.join(ROOT, module)).read()
try:
    theirs = subprocess.run(['git', 'show', 'origin/main:' + base2], cwd=ROOT, capture_output=True, check=True).stdout
    h = hashlib.sha256(theirs).hexdigest()
    pat = re.compile(r'^WHOLEFILE_(\d+) = "%s [0-9a-f]+ absent"$' % re.escape(base2), re.M)
    if pat.search(mod):
        mod = pat.sub(lambda m: 'WHOLEFILE_%s = "%s %s absent"' % (m.group(1), base2, h), mod, count=1)
except subprocess.CalledProcessError:
    pass
open(os.path.join(ROOT, module), 'w').write(mod)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base2)
print('patch ' + module)
