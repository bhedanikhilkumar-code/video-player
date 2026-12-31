#!/usr/bin/env python3
"""Round <N> (w31): a refused lyrics-sync write is not called a restore."""
import hashlib, io, os, re, sys
MARKER = 'syncWrote467'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
A = 'function lyrSyncSave() { try { lyrSync = vpMergeSave467(LYR_SYNC_KEY, lyrSync, lyrSyncBase467, 0); lyrSyncBase467 = vpSnap467(lyrSync); return true; } catch (e) { storageWarn(); return false; } }'
B = """function lyrSyncSave() {
    /* Round {N} (w31): this answered true whenever the merge did not throw, and the merge swallows a refused write - so
       an import over a device whose storage was blocked said "Lyrics sync restored: 1." and then "Could not store the
       saved rows from that file", two sentences about one file that cannot both be true. It answers whether the store
       really holds the copy now, which is what the caller's rollback reads. */
    try {
      lyrSync = vpMergeSave467(LYR_SYNC_KEY, lyrSync, lyrSyncBase467, 0);
      lyrSyncBase467 = vpSnap467(lyrSync);
      var syncWrote467 = null;
      try { syncWrote467 = localStorage.getItem(LYR_SYNC_KEY); } catch (eRead467) { syncWrote467 = null; }
      return syncWrote467 !== null && typeof syncWrote467 !== "undefined";
    } catch (e) { storageWarn(); return false; }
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
if s.count(A) != 1: raise SystemExit('round %s: anchor for lyrSyncSave matched %d times' % (NUM, s.count(A)))
s = s.replace(A, B)
write(old, s)
new = 'app-1.' + hashlib.sha1(s.encode('utf-8')).hexdigest()[:10] + '.js'
os.rename(old, new)
write('index.html', html.replace(old, new))
if os.path.exists('scripts/bundles.manifest'):
    write('scripts/bundles.manifest', read('scripts/bundles.manifest').replace(old, new))
print('round %s: patched %s -> %s' % (NUM, old, new))
