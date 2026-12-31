"""Round <N> (w31): the rating backlog counts the rows the size set aside.

Measured on the tip at 390x844, the history size at 20, the store holding 25 unrated rows (20 drawn, 5 set aside by the
size):

  the "Rate backlog" card read "20 videos have no rating yet - Showing 5 of 20." over a device holding twenty-five
  unrated videos, and its list could never offer the five.

The card counted favourites and the rows the list draws. The rows the size sets aside are history too.

One change: they are counted in the backlog, once each, beside the drawn rows.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'rbHeldTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-rate-backlog-counts-the-rows-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-rate-backlog-guard.tpl.cjs'

A_ONE = '      lib.favs.concat(lib.hist).forEach(function (x) { if (!x || !x.id || seen[x.id]) return; seen[x.id] = 1; if (!(m[x.id] >= 1)) todo.push(x); });'
N_ONE = '      lib.favs.concat(lib.hist).forEach(function (x) { if (!x || !x.id || seen[x.id]) return; seen[x.id] = 1; if (!(m[x.id] >= 1)) todo.push(x); });\n      /* Round {N} (w31): this counter and the list under it read favourites and the rows the list draws - the rows the\n         size sets aside are history too, and they ask for stars like any other (measured at 390x844, size 20, 25 rows\n         with 5 set aside, none rated: "20 videos have no rating yet" over twenty-five). They are counted here, once. */\n      if (typeof histHeldNow395 === "function") histHeldNow395().forEach(function (x) { if (!x || !x.id || seen[x.id]) return; seen[x.id] = 1; if (!(m[x.id] >= 1)) todo.push(x); }); /* rbHeldTODAY */'.replace("{N}", NUM)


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
        raise SystemExit('round %s: the rate backlog anchor appears %d times' % (NUM, s.count(A_ONE)))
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
