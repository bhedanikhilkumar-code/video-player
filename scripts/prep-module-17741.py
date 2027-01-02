#!/usr/bin/env python3
"""Round 17741 (w29): an empty queue is answered as an empty queue."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '17741'
PREP = 'scripts/prep-module-17741.py'
GUARD = 'tests/round17741-clear-watched-says-when-the-queue-is-empty.browser.cjs'
GUARD_SRC = '/tmp/guard17741.cjs'
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
def show(path, ref):
    r = subprocess.run(['git', 'show', ref + ':' + path], cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0:
        # The base this landing names may be newer than the objects this clone holds: fetch it once, then read again.
        subprocess.run(['timeout', '120', 'git', 'fetch', '-q', 'origin', ref], cwd=ROOT, check=False)
        r = subprocess.run(['git', 'show', ref + ':' + path], cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit('prep: cannot read %s at %s: %s' % (path, ref, r.stderr.strip()[:200]))
    return r.stdout
page0 = show('index.html', base)
man0 = show('scripts/bundles.manifest', base)
named = re.findall(r'app-1\.[0-9a-f]{10}\.js', page0)
if len(named) != 1:
    sys.exit('prep: the base page names %d app-1 bundles' % len(named))
base1 = named[0]
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page0)
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man0)
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-\d\.[0-9a-f]{10}\.js', f) and ('"%s"' % f) not in page0:
        os.remove(os.path.join(ROOT, f)); print('prep: swept a stray bundle ' + f)
s = show(base1, base)
if 'Nothing in the queue to clear.' in s:
    print('prep: the tree already carries the change'); cur = base1
else:
    a1 = 'if (n <= 0) { if (keptPin.length) {'
    assert s.count(a1) == 1, 'the refusal branch is not unique'
    s = s.replace(a1, '''if (n <= 0) {
      /* Round 17741 (w29): the queue's Clear watched read the queue position and nothing else, so with the queue emptied
         (Clear queue, then the rows that played live on in history) it answered "No watched videos before the current
         one." - a sentence about a playing row that was not there - while the chip sat enabled. Measured through the UI:
         three watched rows in history, queue 0, chip pressed, store untouched and that line beside it. An empty queue is
         now answered as an empty queue; the not-watched-above branch and a real clear keep their own lines word for word. */
      if (!lib.queue.length) { showLibErr(T("Nothing in the queue to clear.")); return; }
      if (keptPin.length) {''')
    a2 = 'var clearPlayedBtn = $("clearPlayedBtn");'
    assert s.count(a2) == 1, 'the chip line is not unique'
    s = s.replace(a2, 'Object.assign(TR_MSG, {"Nothing in the queue to clear.": ["\u0915\u0924\u093e\u0930 \u092e\u0947\u0902 \u0938\u093e\u095e\u093c \u0915\u0930\u0928\u0947 \u0915\u094b \u0915\u0941\u091b \u0928\u0939\u0940\u0902 \u0939\u0948.", "\u0a95\u0aa4\u0abe\u0ab0\u0aae\u0abe\u0a82 \u0ab8\u0abe\u0aab \u0a95\u0ab0\u0ab5\u0abe \u0a9c\u0ac7\u0ab5\u0ac1\u0a82 \u0a95\u0a82\u0a88 \u0aa8\u0aa5\u0ac0."]}); // round 17741\n  ' + a2)
    raw = s.encode('utf-8')
    cur = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, cur), 'wb').write(raw)
    if cur != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page0.replace(base1, cur))
    io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man0.replace(base1, cur))
    subprocess.run(['node', '--check', os.path.join(ROOT, cur)], cwd=ROOT, check=True)
    print('prep: an empty queue is answered as an empty queue (' + cur + ')')
with io.open(os.path.join(ROOT, GUARD), 'w', encoding='utf-8', newline=chr(10)) as fh:
    fh.write(io.open(GUARD_SRC, encoding='utf-8').read())
_self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
if _self != _dst:
    io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
FILES = ['index.html', cur, 'scripts/bundles.manifest', GUARD, 'package.json', PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
subprocess.run(['rm', '-rf', os.path.join(ROOT, 'tests/fixtures/__pycache__')], check=False)
subprocess.run(['chmod', '-R', 'a-w', os.path.join(ROOT, 'tests/fixtures')], check=False)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
