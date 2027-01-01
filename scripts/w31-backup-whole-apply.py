#!/usr/bin/env python3
"""Round NUM (w31): the backup carries the whole history, not the rows the list draws.

Measured on the tree that carries 15124 and kit21 to kit27 at 390x844, the size at 200:

  store 1000 rows -> video-player-backup-<date>.json holds history: 200
  store 300 rows  -> video-player-backup-<date>.json holds history: 200

The store is two halves in memory: lib.hist carries the rows the list draws, histHeld395 the rows the size set aside
(histHeldNow395 is the accessor the size line, the day chips and now the CSV export use). The backup walked lib.hist
alone, so a backup of a 1000-row history carried a fifth of it, and the file's own "notIncluded" sentence names offline
shelf copies and says nothing about the rest. The import side reports "History included: {n}" from that field, so a
restore would put back 200 rows and say so as if it were the history.

One change: the backup walks both halves, so the file carries the history the device holds.
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-backup-carries-the-whole-history.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-backup-whole-guard.tpl.cjs'

A_BACKUP = 'history: lib.hist.map(function (x) {'
N_BACKUP = ('history: (function () {\n'
            '        /* Round %s (w31): this walked lib.hist alone, which carries only the rows the list draws - the rows the\n'
            '           size set aside live in histHeld395. Measured: a 1000-row history exported 200 rows and the file said\n'
            '           nothing about the rest. Both halves go in now, so a restore brings back the history the device had. */\n'
            '        var allB395 = lib.hist.slice();\n'
            '        if (typeof histHeldNow395 === "function") { histHeldNow395().forEach(function (xB395) { if (xB395 && xB395.id) allB395.push(xB395); }); }\n'
            '        return allB395;\n'
            '      })().map(function (x) {') % NUM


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
    if N_BACKUP in s and s.count(A_BACKUP) == 0:
        print('round %s: already applied in %s' % (NUM, old))
        return old, old
    if s.count(A_BACKUP) != 1:
        import glob as _g, os as _o
        _idx = open('index.html', encoding='utf-8').read()
        _m = __import__('re').findall(r'app-1\.[0-9a-f]{10}\.js', _idx)
        print('DIAG index.html names: %s' % (sorted(set(_m))[:4],))
        for _n in sorted(set(_m))[:4]:
            if _o.path.exists(_n):
                _t = open(_n, encoding='utf-8', errors='replace').read()
                print('DIAG %s size=%d head=%r anchor=%d' % (_n, _o.path.getsize(_n), _t[:60], _t.count(A_BACKUP)))
            else:
                print('DIAG %s MISSING from the tree' % _n)
        for _f in sorted(_g.glob('app-*.js')):
            _t = open(_f, encoding='utf-8', errors='replace').read()
            print('DIAG file %s size=%d anchor=%d' % (_f, _o.path.getsize(_f), _t.count(A_BACKUP)))
        raise SystemExit('round %s: the backup walk appears %d times' % (NUM, s.count(A_BACKUP)))
    s = s.replace(A_BACKUP, N_BACKUP, 1)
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
