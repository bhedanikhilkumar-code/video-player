#!/usr/bin/env python3
"""Round <N> (w31): Queue this day queues the day's rows the size set aside too.

Measured on the tip that carries 16360 and the day-chip rounds, at 390x844, the history size at 20, the store holding 25
rows all from today:

  "Queue this day" added 20 videos to the queue - the other 5 rows of that same day, which the size set aside, were left
  out of the queue the chip names after the day.

The chip carried only the ids of the rows the list draws. The rows the size set aside are in the device's history too.

One change: the chip carries the heading's own label, the day's set-aside rows are found by it and join the queue with
their own titles, inside the same 50-video cap and the same duplicate and full-queue counting.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'heldTitleQTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-queue-this-day-queues-the-rows-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-queue-day-guard.tpl.cjs'

A_ONE = '    var ids = this._ids || [], added = 0, skipped = 0, full7414 = 0;'
N_ONE = '    var ids = (this._ids || []).slice(), added = 0, skipped = 0, full7414 = 0;\n    /* Round {N} (w31): the chip queued only the rows the list draws, and the rows the size sets aside are in the\n       device\'s history too - so "Queue this day" left five of the day\'s videos out (measured at 390x844, size 20,\n       25 rows all from today: 20 queued, the other 5 of the same day not). The day\'s set-aside rows are found by the\n       label this chip now carries and join the queue with their own titles, inside the same 50-video cap. */\n    var labQTODAY = this._lab || "";\n    var heldTitleQTODAY = {};\n    if (labQTODAY && typeof histHeldNow395 === "function" && typeof histDayLabel === "function") { var seenQTODAY = {}; ids.forEach(function (id) { seenQTODAY[id] = 1; }); histHeldNow395().forEach(function (x) { if (!x || !x.id || typeof x.ts !== "number" || histDayLabel(x.ts) !== labQTODAY) return; heldTitleQTODAY[x.id] = x.title || ""; if (!seenQTODAY[x.id]) { seenQTODAY[x.id] = 1; ids.push(x.id); } }); }'.replace("{N}", NUM)

A_LAB = 'hb._ids = idsN2; hb.addEventListener("click", histDayQueue);'
N_LAB = 'hb._ids = idsN2; hb._lab = labN; hb.addEventListener("click", histDayQueue);'

A_TWO = '      lib.queue.push({ id: id, title: (hi >= 0 && lib.hist[hi].title) || titleFor(id) }); added++;'
N_TWO = '      lib.queue.push({ id: id, title: (hi >= 0 && lib.hist[hi].title) || heldTitleQTODAY[id] || titleFor(id) }); added++;'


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
    for anchor, replacement, what in ((A_LAB, N_LAB, 'queue chip label'), (A_ONE, N_ONE, 'Queue this day'), (A_TWO, N_TWO, 'Queue this day push')):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s anchor appears %d times' % (NUM, what, s.count(anchor)))
        s = s.replace(anchor, replacement, 1)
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
