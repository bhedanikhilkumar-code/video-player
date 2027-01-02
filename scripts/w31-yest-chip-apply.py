"""Round <N> (w31): the Yesterday chip queues the rows the size set aside too.

Measured on the tip that carries the Today-chip round, at 390x844, the history size at 20:

  - 25 rows last watched yesterday: the "Yesterday" chip added 20 videos to the queue and left the other 5 out;
  - 20 rows today and 5 yesterday: the chip said "Nothing in history was last watched yesterday" and queued nothing,
    while the device held all five of yesterday's rows.

The chip walked lib.hist, the rows the list draws. The rows the size set aside are in the device's history too.

One change: yesterday's set-aside rows join the pool the chip filters, inside the same 50-video cap.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'poolYESTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-yesterday-chip-queues-the-rows-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-yest-chip-guard.tpl.cjs'

A_ONE = '      lib.hist.filter(function (h) { return h && h.id && typeof h.ts === "number" && h.ts >= start && h.ts < end; }).sort(function (a, b) { return a.ts - b.ts; }).forEach(function (h) {'
N_ONE = '      /* Round {N} (w31): the chip walked the rows the list draws, and the rows the size sets aside are in the device\'s\n         history too - so "Yesterday" queued 20 of yesterday\'s 25 videos, and with today\'s rows filling the list it said\n         nothing was watched yesterday at all (measured at 390x844, size 20). The day\'s set-aside rows join the pool,\n         inside the same 50-video cap. */\n      (function () { var poolYESTODAY = lib.hist.slice(); if (typeof histHeldNow395 === "function") { histHeldNow395().forEach(function (x) { if (x && x.id && typeof x.ts === "number" && x.ts >= start && x.ts < end) poolYESTODAY.push(x); }); } return poolYESTODAY; })().filter(function (h) { return h && h.id && typeof h.ts === "number" && h.ts >= start && h.ts < end; }).sort(function (a, b) { return a.ts - b.ts; }).forEach(function (h) {'.replace("{N}", NUM)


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
    if s.count(A_ONE) != 1:
        raise SystemExit('round %s: the Yesterday chip anchor appears %d times' % (NUM, s.count(A_ONE)))
    s = s.replace(A_ONE, N_ONE, 1)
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
