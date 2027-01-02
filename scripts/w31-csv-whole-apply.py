#!/usr/bin/env python3
"""Round NUM (w31): the CSV export writes the whole history it promises, not the rows the list draws.

Measured on the tree that carries 15124 and kit21 to kit26 at 390x844, the size at 200:

  store 400 rows  -> video-player-history.csv holds 200 rows
  store 1000 rows -> video-player-history.csv holds 200 rows
  store 3000 rows -> video-player-history.csv holds 200 rows

and every one of them said "History saved as CSV · the whole history, filters ignored".

The store is two halves in memory: lib.hist carries the rows the list draws, histHeld395 the rows the size set aside
(histHeldNow395 is the accessor the size line and the day chips already use). The export walked lib.hist alone, so a
backup of a 1000-row history held 200 rows and the sentence beside it promised all of it.

One change: the export walks both halves, so the file is the history the sentence names. The sentence is unchanged, which
is the point - it becomes true.
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-csv-export-writes-the-whole-history.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-csv-whole-guard.tpl.cjs'

A_CSV = "lib.hist.forEach(function(x){rows.push([q(x.title||x.id)"
N_CSV = ("/* Round %s (w31): this walked lib.hist alone, which carries only the rows the list draws - the rows the size set\n"
         "   aside live in histHeld395. Measured: a 1000-row history exported 200 rows while the sentence said \"the whole\n"
         "   history, filters ignored\". Both halves are written now, so the file is the history the sentence names. */\n"
         "var allC395 = lib.hist.slice();\n"
         "if (typeof histHeldNow395 === \"function\") { histHeldNow395().forEach(function (xC395) { if (xC395 && xC395.id) allC395.push(xC395); }); }\n"
         "allC395.forEach(function(x){rows.push([q(x.title||x.id)") % NUM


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
    if s.count(A_CSV) != 1:
        raise SystemExit('round %s: the csv walk appears %d times' % (NUM, s.count(A_CSV)))
    s = s.replace(A_CSV, N_CSV, 1)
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
