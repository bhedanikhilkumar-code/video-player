#!/usr/bin/env python3
"""Round <N> (w3): clearing restore points stops turning automatic points off behind the person's back."""
import hashlib, io, os, re, sys
MARKER = 'rpOffClearW3'
NUM = os.environ.get('VP_NUM') or os.environ.get('VP_ROUND_NUMBER') or 'NUM'
A = '          if (it[0] === "vp-restorepoints.v1") { prefs.rpOff = true; savePrefs(); }'
B = """          /* Round {N} (w3): this press cleared the points and then turned automatic points off for good, while the
             card's own sentence - and round 16462 that wrote it - promised a new automatic point at the next load, so the
             space comes back. Measured: Clear, confirm, "Cleared - reloading...", the store gone, rpOff true, and after the
             reload nothing came back and nothing said automatic points had stopped. Clearing leaves that choice alone;
             the automatic point comes back as the card says. */
          /* rpOffClearW3: the clear no longer touches prefs.rpOff. */""".replace('{N}', NUM)


def read(p): return io.open(p, encoding='utf-8').read()
def write(p, t):
    d = os.path.dirname(p)
    if d: os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


html = read('index.html')
named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html)
if not named: raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
old = named.group(1)
s = read(old)
if MARKER in s:
    print('round %s: %s already carries this round' % (NUM, old)); raise SystemExit(0)
if s.count(A) != 1:
    raise SystemExit('round %s: anchor for the restore-point clear matched %d times' % (NUM, s.count(A)))
s = s.replace(A, B)
write(old, s)
new = 'app-1.' + hashlib.sha1(s.encode('utf-8')).hexdigest()[:10] + '.js'
os.rename(old, new)
write('index.html', html.replace(old, new))
if os.path.exists('scripts/bundles.manifest'):
    write('scripts/bundles.manifest', read('scripts/bundles.manifest').replace(old, new))
print('round %s: patched %s -> %s' % (NUM, old, new))
print('old %s' % old)
