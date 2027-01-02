#!/usr/bin/env python3
# 14458 (w11): a refused rating is said out loud - the writer the rating row tests for is actually reachable.
#
# The info card's rating row (round 61) writes through window.vpSafeSet475 when it can, and falls back to a bare try/catch
# when it cannot. Round 14375 made the row honest by letting the writer decide what is said: a refused write leaves the map
# alone and "lets its own storage sentence do the talking". Measured on the base: that sentence never comes. vpSafeSet475 is
# a function inside the main closure and was never put on window - only vpStorageWarn475 was - so `typeof
# window.vpSafeSet475 === "function"` is false in the page, the fallback runs, the refusal is swallowed with ok=false, and a
# person who taps a star on a full store gets silence: no rating saved, no word that it was not. Exposing the writer next to
# the warning it already exposes puts every inline caller (the rating row, the A-Z sort save, the rest) on the answered path.
import glob, hashlib, os, subprocess, sys

ANCHOR = '  window.vpStorageWarn475 = storageWarn; // downloader block lives outside this closure'
ADDED = (ANCHOR + '\n'
         '  /* Round 14458 (w11): the writer that answers was never reachable from the inline scripts. Round 14375 made the rating\n'
         '     row call it "when it can" and let its storage sentence do the talking; measured with the store refusing the write,\n'
         '     the sentence never came, because only the warning was exposed and the writer stayed inside this closure - so the row\n'
         '     took its own bare catch and said nothing at all. The writer is exposed next to the warning it uses. */\n'
         '  window.vpSafeSet475 = vpSafeSet475;')


def main():
    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if open(n, encoding='utf8').read().count(ANCHOR) == 1]
    print('apply: the storage-warning line is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the anchor in exactly one bundle')
        return 3
    path = hit[0]
    b = open(path, encoding='utf8').read()
    if 'window.vpSafeSet475 = vpSafeSet475;' in b:
        print('apply: the writer is already exposed')
    else:
        open(path, 'w', encoding='utf8').write(b.replace(ANCHOR, ADDED))
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = open('index.html', encoding='utf8').read()
        if path not in html:
            print('apply: index.html does not name ' + path)
            return 5
        open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
        print('apply: relinked ' + path + ' -> ' + newname)
    for cmd in (['sh', 'scripts/check-bundles.sh', '--write'], ['sh', 'scripts/check-bundles.sh']):
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode != 0:
            print('apply: ' + ' '.join(cmd) + ' failed: ' + (p.stdout + p.stderr).strip())
            return 6
    print('apply: the writer that answers a refused write is reachable from the page')
    return 0


if __name__ == '__main__':
    sys.exit(main())
