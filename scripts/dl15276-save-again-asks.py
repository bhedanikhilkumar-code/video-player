#!/usr/bin/env python3
"""Round 15276 (downloader): Save again asks the address first."""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '15276'
G = 'tests/round%s-save-again-asks-the-address-first.browser.cjs' % N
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
    old = '      btn.addEventListener("click", function () { saveFrame15176(lastFile); });\n'
    if s2.count(old) != 1:
        sys.exit('prep: the chip handler anchor appears %d times' % s2.count(old))
    new = ('      /* Round %s (downloader): the chip asks the address first, the way the download itself does. Measured: a card\n'
           '         left open past the server\'s fifteen minutes offered Save again, and pressing it saved an address the server no\n'
           '         longer serves - a GET went out, no file arrived, no sentence appeared, and the done line above it went on saying\n'
           '         the download would start. A file the server refuses (404/410) says so in the card\'s own sentence with Retry; a\n'
           '         check that cannot run from here still saves, because the file was just made and the save is what works (11810). */\n'
           '      btn.addEventListener("click", function () {\n'
           '        var againUrl = lastFile;\n'
           '        if (!againUrl) return;\n'
           '        oneThere14700(againUrl).then(function (there) {\n'
           '          if (!there) { fail({ code: "file_gone" }); return; }\n'
           '          saveFrame15176(againUrl);\n'
           '        }).catch(function () { saveFrame15176(againUrl); });\n'
           '      });\n') % N
    s2 = s2.replace(old, new, 1)
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur2 = relink(base2)
    print('prep: the chip asks the address first (%s -> %s)' % (base2, cur2))

note = read(NOTE)
if '## Round %s (downloader lane)' % N not in note:
    section = '''
## Round %s (downloader lane): Save again asks the address first

The server sweeps a file fifteen minutes after the task, and the card can sit open longer than that. Measured: the chip was still
offered, and pressing it saved an address the server no longer serves - a GET went out, no file arrived, no sentence appeared, and the
done line above went on saying the download would start. A visible control that answers nothing, and a line that stopped being true
without anyone noticing.

The chip asks the address first now (the same HEAD the download itself uses, 15053): a file the server refuses (404/410) says so in the
card's own sentence with Retry, and nothing is saved from it. A check that cannot run from here still saves - the file was just made and
the save is the thing that works (11810).

Guard: `%s` - one boot, two presses: the file there (a file arrives, nothing bad said) and the file swept (the sentence, Retry, and no
file saved).
''' % (N, G)
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = [INDEX, NOTE, 'index.html', 'package.json', cur2, 'scripts/bundles.manifest', G,
         'scripts/dl15276-save-again-asks.py', 'scripts/dl15276-save-again-asks-prep.sh']
module = '/tmp/patch-module-%s.py' % N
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
