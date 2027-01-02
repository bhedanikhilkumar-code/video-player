#!/usr/bin/env python3
"""Round <N> (w31): a playlist's watched count reads the watched mark the device holds.

Measured on the tip that carries 15399 and 15380, at 390x844, 240 history rows, the size at 200, a playlist of five videos
whose history rows are all finished and all beyond the size:

  the playlist's own row read "0/5 watched", and "Queue playlist unwatched" queued all five and said
  "Added 5 videos to the queue".

Every one of those answers comes from `findIn(lib.hist, x.id)` - the rows the list draws. The rows the size set aside live
in histHeld395, so a finished video whose row is beyond the size reads as unwatched: the count is wrong, the queue chip
queues finished videos, and the row's progress bar shows none.

One change: one helper answers "is this id watched" from both halves of the history, and the count, the bar and the three
unwatched filters ask it.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'plWatched395'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-a-playlists-watched-count-reads-the-whole-history.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-pl-watched-guard.tpl.cjs'

A_ANCHOR = 'var plList = $("plList"), plName = $("plName"), plMsg = $("plMsg");'
N_ANCHOR = (A_ANCHOR + '\n'
            '  /* Round %s (w31): every watched answer on a playlist came from findIn(lib.hist, id), which carries only the\n'
            '     rows the list draws - the rows the size set aside live in histHeld395. Measured: a playlist of five finished\n'
            '     videos, every one of them beyond the size, read "0/5 watched" and its queue chip queued all five. On window so\n'
            '     the count, the bar and the chips below all ask the same question. */\n'
            '  window.__plWatched395 = function (id) {\n'
            '    var hi395 = findIn(lib.hist, id);\n'
            '    if (hi395 >= 0 && lib.hist[hi395].done === true) return true;\n'
            '    if (typeof histHeldNow395 === "function") {\n'
            '      var held395 = histHeldNow395();\n'
            '      for (var i395 = 0; i395 < held395.length; i395++) { if (held395[i395] && held395[i395].id === id && held395[i395].done === true) return true; }\n'
            '    }\n'
            '    return false;\n'
            '  };') % NUM

A_FILTER = 'pl.items.filter(function (x) { var hi = findIn(lib.hist, x.id); return !(hi >= 0 && lib.hist[hi].done); });'
N_FILTER = 'pl.items.filter(function (x) { return !window.__plWatched395(x.id); });'

A_COUNT = ('var w = 0;\n'
           '      pl.items.forEach(function (x) { var hi = findIn(lib.hist, x.id); if (hi >= 0 && lib.hist[hi].done) w++; });')
N_COUNT = ('var w = 0;\n'
           '      pl.items.forEach(function (x) { if (window.__plWatched395(x.id)) w++; });')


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
    if ALREADY_MARKER in s:
        print('round %s: %s already carries this round - nothing to do' % (NUM, old))
        return old, old
    if s.count(A_ANCHOR) != 1:
        raise SystemExit('round %s: the playlist vars anchor appears %d times' % (NUM, s.count(A_ANCHOR)))
    if s.count(A_FILTER) != 2:
        raise SystemExit('round %s: the unwatched filter appears %d times (expected 2)' % (NUM, s.count(A_FILTER)))
    if s.count(A_COUNT) != 1:
        raise SystemExit('round %s: the watched count appears %d times' % (NUM, s.count(A_COUNT)))
    s = s.replace(A_ANCHOR, N_ANCHOR, 1)
    s = s.replace(A_FILTER, N_FILTER)
    s = s.replace(A_COUNT, N_COUNT, 1)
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
