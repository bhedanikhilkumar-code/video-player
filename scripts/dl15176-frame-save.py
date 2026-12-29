#!/usr/bin/env python3
"""Round 15176 (downloader): a save that fails does not take the app away, and the card claims nothing it did not see."""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '15176'
G = 'tests/round%s-a-save-that-fails-does-not-take-the-app-away.browser.cjs' % N
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
A2 = re.compile(r'app-2\.[0-9a-f]{10}\.js')

HELPERS = '''  /* Round %(N)s (downloader): the save goes through a frame that is never shown, and the card offers Save again beside
     Play. Measured 2026-12-28: with the save as a page-level anchor, a file route that dropped the connection or answered
     500 after a good check took the app away - the browser put its own error page where the card had been, and the address
     that was copied went with it. A frame cannot do that: a load that fails inside it leaves the page it sits in alone.
     The card does not say the save failed. A frame from another origin reports nothing back - no event, no status, no
     body - so a sentence about it would be a claim nobody made, which is the thing this lane keeps taking out. Save again
     is offered whether the save worked or not: the file is still on the server, so the way out needs no false word. */
  function saveFrame%(N)s(url) {
    if (!url) return;
    var f = document.createElement("iframe");
    f.hidden = true;
    f.src = url;
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 600000);
  }
  function saveAgain%(N)s() {
    var play = $("dlPlayBtn");
    if (!play || !play.parentNode) return;
    var btn = $("dlSaveAgainBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "dlSaveAgainBtn";
      btn.className = "chip";
      btn.addEventListener("click", function () { saveFrame%(N)s(lastFile); });
      play.parentNode.appendChild(btn);
    }
    btn.textContent = T("Save");
    btn.setAttribute("aria-label", T("Save"));
    btn.hidden = false;
  }
''' % {'N': N}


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


def relink(old, keep):
    for f in sorted(os.listdir(ROOT)):
        if (A1.fullmatch(f) or A2.fullmatch(f)) and f not in keep and f != old:
            os.remove(os.path.join(ROOT, f))
    subprocess.run(['node', 'scripts/vp-relink.cjs', old], cwd=ROOT, check=True, capture_output=True)
    return A2.search(read('index.html')).group(0)


base = os.environ.get('VP_BASE') or (ARG if re.fullmatch(r'[0-9a-f]{40}', ARG) else '') or run(['git', 'rev-parse', 'HEAD']).strip()
base1 = A1.search(run(['git', 'show', base + ':index.html'])).group(0)
base2 = A2.search(run(['git', 'show', base + ':index.html'])).group(0)


def current2():
    try:
        name = A2.search(read('index.html')).group(0)
    except Exception:
        return base2, ''
    try:
        return name, read(name)
    except FileNotFoundError:
        return name, ''


cur_name, cur_body = current2()
if 'Round %s (downloader)' % N in cur_body:
    print('prep: the tree already carries the change')
    cur1, cur2 = A1.search(read('index.html')).group(0), A2.search(read('index.html')).group(0)
else:
    s2 = readbase(base, base2)
    old1 = 'lastFile = fileOne8878; $("dlPlayBtn").hidden = false; nameKept13204(s.name); var a = document.createElement("a"); a.href = fileOne8878; a.download = s.name || ""; document.body.appendChild(a); a.click(); a.remove();'
    if s2.count(old1) != 1:
        sys.exit('prep: the single-download save anchor appears %d times' % s2.count(old1))
    s2 = s2.replace(old1, 'lastFile = fileOne8878; $("dlPlayBtn").hidden = false; nameKept13204(s.name); saveFrame%s(fileOne8878); saveAgain%s();' % (N, N), 1)

    old2 = ('    var a13970 = document.createElement("a");\n'
            '    a13970.href = fileOne13970; a13970.download = s.name || "";\n'
            '    document.body.appendChild(a13970); a13970.click(); a13970.remove();\n')
    if s2.count(old2) != 1:
        sys.exit('prep: the resumed-download save anchor appears %d times' % s2.count(old2))
    s2 = s2.replace(old2, '    saveFrame%s(fileOne13970); saveAgain%s();\n' % (N, N), 1)

    old3 = '  function dlTaskFinish13970(rec, s) {'
    if s2.count(old3) != 1:
        sys.exit('prep: the helper anchor appears %d times' % s2.count(old3))
    s2 = s2.replace(old3, HELPERS + old3, 1)
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur1 = base1
    cur2 = relink(base2, [base1])
    print('prep: the save goes through a hidden frame and Save again is offered (%s -> %s)' % (base2, cur2))

note = read(NOTE)
if '## Round %s (downloader lane)' % N not in note:
    section = '''
## Round %s (downloader lane): a save that fails does not take the app away

After a good check the card handed the browser a page-level anchor, so a file route that died (dropped connection, 500) did not fail
inside the app - the browser left the app for the file address and put its own error page where the card had been. The address the
person had copied was gone with it. 15053 fixed this for a file the server refuses outright (404/410, which still says so with Retry);
this is the same hole for a route that answers the check and then dies.

The save goes through a frame that is never shown now, which is what the queue row has always done, and the app stays where it is.

The card claims nothing it did not see. A cross-origin frame reports nothing back - no event, no status, no body - so the card cannot
know the save failed, and it says nothing about it; the finished line stays the true thing it was when it was written. What the card
offers instead is **Save again** beside Play, always, whether the save worked or not: the file is still on the server, so that is the
way out without a false word. The chip re-saves the same address; it does not start a new task.

A second press of Download still re-downloads the whole file (no Range request), which is what the button says it does - it is not a
false claim, so it stays.

Guard: `%s` - three finished answers against a stubbed server (the file arrives, the route drops, the route answers 500) plus the
404 shape 15053 owns.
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
         'scripts/dl15176-frame-save.py', 'scripts/dl15176-frame-save-prep.sh']
module = 'scripts/patch-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base2], cwd=ROOT, check=True)
mod = open(os.path.join(ROOT, module)).read()
for old in (base2,):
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
print('delete ' + base2)
print('patch ' + module)
