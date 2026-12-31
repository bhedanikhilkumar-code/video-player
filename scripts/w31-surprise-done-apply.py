"""Round <N> (w31): the Watch later dice skips the finished videos the size set aside.

Measured on the current tip at 390x844, the history size at 20, the store holding 20 rows from today and 5 finished rows
from three days ago (set aside by the size), Watch later holding "held finished 0" (that finished video) and "unwatched
one" (never watched):

  the dice chip, whose own description is "plays a random unwatched pick", played "held finished 0" - a video the person
  had already finished - because the finished map it reads is built from the rows the list draws.

One change: the rows the size set aside count as finished too.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'heldDoneSurpriseTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-watch-later-dice-skips-the-finished-rows-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-surprise-done-guard.tpl.cjs'

A_ONE = '    var done = {}; lib.hist.forEach(function (h) { if (h && h.id && h.done) done[h.id] = 1; });'
N_ONE = '    var done = {}; lib.hist.forEach(function (h) { if (h && h.id && h.done) done[h.id] = 1; });\n    /* Round {N} (w31): the dice promises an unwatched pick, and "unwatched" is read from the finished rows of\n       history - but only the rows the size draws. A finished video the size set aside read as unwatched, and the\n       dice played a video the person had already finished (measured at 390x844, size 20, Watch later holding one\n       finished video whose history row was set aside and one never watched). The set-aside rows count too. */\n    if (typeof histHeldNow395 === "function") { histHeldNow395().forEach(function (h) { if (h && h.id && h.done) done[h.id] = 1; }); } /* heldDoneSurpriseTODAY */'.replace("{N}", NUM)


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
        raise SystemExit('round %s: the Watch later dice anchor appears %d times' % (NUM, s.count(A_ONE)))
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
