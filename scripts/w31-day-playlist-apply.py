#!/usr/bin/env python3
"""Round <N> (w31): Save day as playlist holds the day's rows the size set aside too.

Measured on the tip that carries 16360 and the Copy this day round, at 390x844, the history size at 20, the store holding
25 rows all from today:

  "Save day as playlist" saved a playlist named "Today" with 20 items - the other 5 rows of that same day, which the size
  set aside, were left out of the playlist that carries the day's name.

The chip carried only the ids of the rows the list draws. The rows the size set aside are in the device's history too.

One change: the day's set-aside rows are found by the label the chip already carries and join the playlist with their own
titles.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'heldPlTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-save-day-as-playlist-holds-the-rows-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-day-playlist-guard.tpl.cjs'

A_ONE = '  function histDayShown15066(ids) { var shown = libSearchShown5638($("histList")); if (!shown) return ids; return ids.filter(function (id) { return shown[id]; }); } function histDayToPlaylist() {\n    var ids = histDayShown15066(this._ids || []); if (!ids.length) { window.toastFail9064(T("The filters hide every video - nothing to save.")); return; }\n    var items = [];\n    ids.forEach(function (id) { var hi = findIn(lib.hist, id); if (hi >= 0) items.push({ id: id, title: lib.hist[hi].title || "" }); });\n    libToPlaylist(items, this._lab || T("Saved day"));\n  }'
N_ONE = '  function histDayShown15066(ids) { var shown = libSearchShown5638($("histList")); if (!shown) return ids; return ids.filter(function (id) { return shown[id]; }); } function histDayToPlaylist() {\n    var ids = histDayShown15066(this._ids || []);\n    /* Round {N} (w31): the playlist named after the day held only the rows the list draws, and the rows the size set\n       aside are in the device\'s history too - so "Today" came out with 20 of the day\'s 25 videos and the other five were\n       silently left out (measured at 390x844, size 20, 25 rows all from today: playlist "Today" (20)). The day\'s\n       set-aside rows are found by the label this chip already carries and join the playlist with their own titles. */\n    var labPlTODAY = this._lab || "";\n    var heldPlTODAY = [];\n    if (labPlTODAY && typeof histHeldNow395 === "function" && typeof histDayLabel === "function") { heldPlTODAY = histHeldNow395().filter(function (x) { return x && x.id && typeof x.ts === "number" && histDayLabel(x.ts) === labPlTODAY; }); }\n    if (!ids.length && !heldPlTODAY.length) { window.toastFail9064(T("The filters hide every video - nothing to save.")); return; }\n    var items = [];\n    ids.forEach(function (id) { var hi = findIn(lib.hist, id); if (hi >= 0) items.push({ id: id, title: lib.hist[hi].title || "" }); });\n    heldPlTODAY.forEach(function (x) { if (!items.some(function (y) { return y.id === x.id; })) items.push({ id: x.id, title: x.title || "" }); });\n    libToPlaylist(items, this._lab || T("Saved day"));\n  }'.replace("{N}", NUM)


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
        raise SystemExit('round %s: the Save day as playlist anchor appears %d times' % (NUM, s.count(A_ONE)))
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
