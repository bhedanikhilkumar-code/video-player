#!/usr/bin/env python3
"""Round NUM (w14): the import preview names the practice loops it would bring back.

Measured on origin/main `8aca3d205` at 390x844 with two remembered practice loops and nothing else in the device: Export
backup writes settings["vp-lploops.v1"] with both rows, and importing that file on a fresh device opens the preview with

    This backup file would add: Restore points +1. Nothing changes until you confirm.

- the loops are not named, and on a file that carries only loops the dialog has nothing to mention at all and never opens,
while the import then writes them. The dialog exists to say "Nothing changes until you confirm"; a store that arrives
without being counted breaks that promise.

The fix counts the loops this device does not already hold - the same comparison the import's own merge makes - against
the store's own 25, and names them the way every other store is named: "Practice loops +2".
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-import-preview-names-the-practice-loops-it-would-bring-back.browser.cjs' % NUM
TEMPLATE = 'scripts/w14-loops-preview-guard.tpl.cjs'

A_ANCHOR = "if(histShown14435)parts.push(T('Recent files')+' +'+histShown14435);"
N_ANCHOR = A_ANCHOR + ('''
      /* Round %s (w14): the preview named the five lists, the archive, the shelf, the positions, the collections, the
         recent files, the notes and the lyrics, and never the remembered practice loops - they ride the backup inside
         settings, so a file whose only content was loops imported with no dialog at all, while the sentence that dialog
         exists to say reads "Nothing changes until you confirm." Counted here the way the import merges them: loops this
         device does not hold yet, against the store's own 25. */
      var loopRowsN = (d.settings && d.settings['vp-lploops.v1'] && typeof d.settings['vp-lploops.v1'] === 'object' && !Array.isArray(d.settings['vp-lploops.v1'])) ? d.settings['vp-lploops.v1'] : {};
      var loopHaveN = {}; try { var loopNowN = JSON.parse(localStorage.getItem('vp-lploops.v1') || '{}'); if (loopNowN && typeof loopNowN === 'object' && !Array.isArray(loopNowN)) loopHaveN = loopNowN; } catch (eLoopN) {}
      var loopNewN = 0, seenLoopN = {};
      Object.keys(loopRowsN).forEach(function (k) { if (seenLoopN[k] || Object.prototype.hasOwnProperty.call(loopHaveN, k)) return; seenLoopN[k] = 1; loopNewN++; });
      var loopShownN = Math.min(loopNewN, Math.max(0, 25 - Object.keys(loopHaveN).length));
      if (loopShownN) parts.push(T("Practice loops") + ' +' + loopShownN);''') % NUM


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    html_now = read('index.html')
    named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html_now)
    if not named:
        raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
    s = read(old)
    if s.count(A_ANCHOR) != 1:
        raise SystemExit('round %s: the preview\'s recent-files push appears %d times' % (NUM, s.count(A_ANCHOR)))
    s = s.replace(A_ANCHOR, N_ANCHOR, 1)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    write('index.html', html_now.replace('src="%s"' % old, 'src="%s"' % name))
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    out = []
    for line in man:
        parts = line.split()
        out.append('%s %s' % (name, name.split('.')[1]) if parts and parts[0] == old else line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    return old, name


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    old, new = patch_bundle()
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
    print('round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
