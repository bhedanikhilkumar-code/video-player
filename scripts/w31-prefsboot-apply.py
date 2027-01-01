#!/usr/bin/env python3
"""Round <N> (w31): a blocked prefs write does not wipe the defaults the app boots on."""
import hashlib, io, os, re, sys

MARKER = 'prefsKeepDefaultsN1'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-a-blocked-prefs-write-does-not-stop-the-app.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-prefsboot-guard.tpl.cjs'

A = """      var kept = JSON.parse(localStorage.getItem("vp-prefs.v1") || "{}");
        if (kept && typeof kept === "object") {
          Object.keys(prefs).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(kept, k)) delete prefs[k]; });
          Object.keys(kept).forEach(function (k2) { prefs[k2] = kept[k2]; });
        }"""
B = """      var kept = JSON.parse(localStorage.getItem("vp-prefs.v1") || "{}");
        /* Round {N} (w31): a refused write put the stored copy back by DELETING every key the copy did not have, and the
           copy is whatever was saved last - so on a device where storage is blocked the app lost the defaults it boots
           on, threw while drawing (Cannot read properties of undefined) and never finished starting. Only the keys the
           copy actually carries are put back now; a default the store never held stays a default. */
        if (kept && typeof kept === "object") {
          Object.keys(kept).forEach(function (k2) { if (Object.prototype.hasOwnProperty.call(prefs, k2) || kept[k2] !== undefined) prefs[k2] = kept[k2]; });
        }""".replace('{N}', NUM)

def read(p): return io.open(p, encoding='utf-8').read()
def write(p, t):
    d = os.path.dirname(p)
    if d: os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)

html = read('index.html')
named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html)
if not named: raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
old = named.group(1)
if not os.path.exists(old): raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
s = read(old)
if MARKER in s:
    print('round %s: %s already carries this round - nothing to do' % (NUM, old)); raise SystemExit(0)
if s.count(A) != 1: raise SystemExit('round %s: anchor for savePrefs matched %d times' % (NUM, s.count(A)))
s = s.replace(A, B)
write(old, s)
new = 'app-1.' + hashlib.sha1(s.encode('utf-8')).hexdigest()[:10] + '.js'
os.rename(old, new)
write('index.html', html.replace(old, new))
if os.path.exists('scripts/bundles.manifest'):
    write('scripts/bundles.manifest', read('scripts/bundles.manifest').replace(old, new))
if os.path.exists(TEMPLATE):
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
print('round %s: patched %s -> %s, guard %s' % (NUM, old, new, GUARD))
