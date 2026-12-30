"""Round <N> (w31): the rate-backlog card follows a removal.

Measured on the tip at 390x844, the history size at 20, 25 unrated rows in the store:

  remove one row from history and the "Rate backlog" card still reads "25 videos have no rating yet - Showing 5 of 25."
  over a store of 24, until something else repaints the whole library.

The card's painter only ran from the full library repaint. Every history removal repaints through renderHistOnly13380, and
that repaint now runs the card's painter too.

One change: the painter is named on window and called from the removal repaint.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'rateBacklogNamedTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-rate-backlog-follows-a-removal.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-rate-follow-guard.tpl.cjs'

A_ONE = '      card.querySelector("summary").textContent = T("Rate backlog");'
N_ONE = '      card.querySelector("summary").textContent = T("Rate backlog");\n      /* Round {N} (w31): the painter is named here so the removal paths can run it - the card kept its numbers after a\n         row left history (measured at 390x844, size 20, 25 unrated rows: "25 videos have no rating yet" before and\n         after a removal that took the store to 24). */\n      window.__vpRateBacklogPaint239 = paint; /* rateBacklogNamedTODAY */'.replace("{N}", NUM)
A_TWO = 'function renderHistOnly13380() {\n    var keep = null;'
N_TWO = 'function renderHistOnly13380() {\n    /* Round {N} (w31): every history removal repaints through here, and the rate-backlog card above the lists was not\n       among the lines repainted - it kept the numbers it had (measured at 390x844, 25 unrated rows, one removed: the\n       card still read "25 videos have no rating yet" over a store of 24). Its painter runs with this repaint. */\n    if (typeof window.__vpRateBacklogPaint239 === "function") window.__vpRateBacklogPaint239();\n    var keep = null;'.replace("{N}", NUM)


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
    for anchor, replacement, what in ((A_ONE, N_ONE, 'rate backlog painter'), (A_TWO, N_TWO, 'history repaint')):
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
