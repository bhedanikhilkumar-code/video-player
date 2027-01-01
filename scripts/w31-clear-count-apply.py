"""Round <N> (w31): Clear history counts the rows it removes from the store too.

Measured on the tip at 390x844, the history size at 20, the store holding 25 rows (20 drawn, 5 set aside by the size):

  Clear history emptied the store - 25 rows gone - and the note read "History cleared · 20 videos", the count of the
  rows the list drew. The store's own rows were removed and never counted.

Round 16294 taught the clear to take the rows the store held but this tab never drew; the number it reports was left on
the drawn rows only, and storeUnpinTODAY was computed inside the all-pinned guard alone.

One change: the rows the store holds and the tab never drew are counted before that guard, so the note names what it
removed.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'storeGoneCountTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-clear-history-counts-the-rows-the-store-held.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-clear-count-guard.tpl.cjs'

A_ONE = '    var storeUnpinTODAY = 0;'
N_ONE = '    var storeUnpinTODAY = 0;\n    /* Round {N} (w31): the clear removes the rows the store held but this tab never drew, and the note counted only\n       the ones it drew - measured at 390x844, size 20, 25 rows in the store: the toast read "History cleared · 20\n       videos" over 25 removed. The store\'s own removed rows are counted here, once, before the pinned guard that\n       already used this number. */\n    try { var rawStoreTODAY = JSON.parse(localStorage.getItem(LIB_KEY) || "null"); if (rawStoreTODAY && Array.isArray(rawStoreTODAY.hist)) { storeUnpinTODAY = rawStoreTODAY.hist.filter(function (x) { return x && x.id && x.keep320 !== true && !snap.some(function (y) { return y && y.id === x.id; }); }).length; } } catch (eStoreTODAY) { storeUnpinTODAY = 0; } /* storeGoneCountTODAY */'.replace("{N}", NUM)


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
        raise SystemExit('round %s: the Clear history anchor appears %d times' % (NUM, s.count(A_ONE)))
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
