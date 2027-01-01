#!/usr/bin/env python3
"""Round <N> (w3): a backup with too many parked rows names the ones the shelf left out."""
import hashlib, io, os, re, sys
MARKER = 'archClean388Cap'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')

A1 = """  window.__vpArchClean388 = function (v) {
    if (!Array.isArray(v)) return [];
    return v.filter(function (x) { return x && validItem(x); }).slice(0, 200);
  };"""
B1 = A1 + """
  /* Round {N} (w3): the shelf's cleaner keeps the first 200, and the import counted its cap drop from the cleaner's
     answer - so a backup carrying 250 parked rows kept 200, said "Archive restored: 200.", and never named the 50.
     This counts what the 200 takes, from the rows the cleaner accepts, before the cap. */
  window.__vpArchClean388Cap = function (v) {
    if (!Array.isArray(v)) return 0;
    var capOk388 = v.filter(function (x) { return x && validItem(x); }).length;
    return capOk388 > 200 ? capOk388 - 200 : 0;
  };""".replace('{N}', NUM)

A2 = "              var archClean8247 = window.__vpArchClean388(archParsed8247);"
B2 = A2 + """
              /* Round {N} (w3): the cap drop is counted before the cleaner takes it, so the result line can name the
                 parked rows the shelf could not keep - the sentence for it is already below. */
              if (window.__vpArchClean388Cap) archDrop10147 += window.__vpArchClean388Cap(archParsed8247);""".replace('{N}', NUM)


def read(p): return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


html = read('index.html')
named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html)
if not named:
    raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
old = named.group(1)
if not os.path.exists(old):
    raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
s = read(old)
if MARKER in s:
    print('round %s: %s already carries this round - nothing to do' % (NUM, old))
    raise SystemExit(0)
if s.count(A1) != 1:
    raise SystemExit('round %s: anchor for the shelf cleaner matched %d times' % (NUM, s.count(A1)))
if s.count(A2) != 1:
    raise SystemExit('round %s: anchor for the import count matched %d times' % (NUM, s.count(A2)))
s = s.replace(A1, B1).replace(A2, B2)
write(old, s)
new = 'app-1.' + hashlib.sha1(s.encode('utf-8')).hexdigest()[:10] + '.js'
os.rename(old, new)
write('index.html', html.replace(old, new))
if os.path.exists('scripts/bundles.manifest'):
    write('scripts/bundles.manifest', read('scripts/bundles.manifest').replace(old, new))
print('round %s: patched %s -> %s' % (NUM, old, new))
