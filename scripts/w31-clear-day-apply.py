#!/usr/bin/env python3
"""Round <N> (w31): Clear this day takes the day's rows the size set aside too.

Measured on the tip that carries 16305, at 390x844, the history size at 20, the store holding 25 rows all from today:

  "Clear this day" said "Day removed from history." and took the 20 rows the list drew - the store kept the other 5 of
  that same day, the list refilled with them under the same heading, and a size of 200 after a reload drew the day again.

16305 stopped this chip wiping the set-aside rows of other days, and its flag still does that. This round is the other
half: the set-aside rows that belong to the day being cleared are marked as removed on purpose before the save, so the
save drops exactly them and keeps the other days'.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'dayHeldTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-clear-this-day-takes-the-day-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-clear-day-guard.tpl.cjs'

A_ONE = 'hc._ids = idsN2; hc.addEventListener("click", histDayClear);'
N_ONE = 'hc._ids = idsN2; hc._lab = labN; hc.addEventListener("click", histDayClear);'

A_TWO = '    if (setAside16305) window.__vpKeepSetAside395 = true;'
N_TWO = '    /* Round {N} (w31): the rows the size set aside that belong to the day being cleared go with it, and only the other\n       days\' set-aside rows stay - 16305 stopped this chip wiping them all, which left the day itself behind when every\n       set-aside row was from that day (measured at 390x844, size 20, 25 rows all from today: "Day removed from\n       history", 20 removed, the other 5 of the same day still in the store and back under the same heading). The rows\n       are marked as removed on purpose, so the save drops exactly them and keeps the other days\'. The chip carries the\n       heading\'s own label now, which is the label histDayLabel gives every row of that day. */\n    if (this._lab && typeof histHeldNow395 === "function" && typeof histDayLabel === "function" && typeof libDropMark7472 === "function") {\n      var labTODAY = this._lab;\n      var dayHeldTODAY = histHeldNow395().filter(function (x) { return x && x.id && typeof x.ts === "number" && histDayLabel(x.ts) === labTODAY; }).map(function (x) { return x.id; });\n      if (dayHeldTODAY.length) libDropMark7472(dayHeldTODAY);\n    }\n    if (setAside16305) window.__vpKeepSetAside395 = true;'


A_THREE = '    var drop = {}; ids.forEach(function (id) { drop[id] = 1; });'
N_THREE = '    var drop = {}; ids.forEach(function (id) { drop[id] = 1; });\n    /* Round X (w31): the day\'s set-aside rows belong to this day too, so the resume record that points at one of\n       them goes with the day - measured at 390x844, size 20, 25 rows all today with the resume box on a set-aside\n       row: "Day removed from history", store 0, and the box still offering the deleted video. */\n    var labDropTODAY = this._lab;\n    var dayHeldRowsTODAY = [];\n    if (labDropTODAY && typeof histHeldNow395 === "function" && typeof histDayLabel === "function") histHeldNow395().forEach(function (x) { if (x && x.id && typeof x.ts === "number" && histDayLabel(x.ts) === labDropTODAY) { drop[x.id] = 1; if (x.keep320 !== true) dayHeldRowsTODAY.push(x); } });'.replace("{N}", NUM)
A_FOUR = '    if (lib.hist.length === snapH.length) { window.toastFail9064(T("That day only has kept rows - unpin them first.")); return; }'
N_FOUR = '    /* Round {N} (w31): the refusal counted only the rows the list draws, so a day whose drawn rows are all pinned was\n       refused with "That day only has kept rows" while unpinned rows of that same day sat in the store (measured at\n       390x844, size 20, 20 pinned drawn + 5 unpinned set aside: nothing removed, the note naming a reason that was\n       not true). The day\'s removable set-aside rows count here too. */\n    if (lib.hist.length === snapH.length && !(dayHeldRowsTODAY && dayHeldRowsTODAY.length)) { window.toastFail9064(T("That day only has kept rows - unpin them first.")); return; }'.replace("{N}", NUM)
A_FIVE = '      var ok13105 = true;\n      lib.hist = snapH; saveLib(); renderLib();'
N_FIVE = '      var ok13105 = true;\n      /* Round {N} (w31): the undo put back the rows the list drew and left the day\'s set-aside rows gone - measured\n         at 390x844, size 20, 25 rows all today: Clear this day, store 0, Undo, store 20 and the other five never came\n         back. They are revived and put back here, with the same save. */\n      var backHeldTODAY = (typeof dayHeldRowsTODAY !== "undefined" && dayHeldRowsTODAY) ? dayHeldRowsTODAY : [];\n      if (backHeldTODAY.length) { var backIdsTODAY = backHeldTODAY.map(function (x) { return x && x.id; }); if (typeof libDropClear7472 === "function") libDropClear7472(backIdsTODAY); if (typeof libRevive7472 === "function") libRevive7472(backIdsTODAY); }\n      lib.hist = snapH; saveLib(); renderLib();\n      if (backHeldTODAY.length) { backHeldTODAY.forEach(function (x) { if (x && x.id && findIn(lib.hist, x.id) < 0) lib.hist.push(x); }); saveLib(); renderLib(); }'.replace("{N}", NUM)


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
    for anchor, replacement, what in ((A_ONE, N_ONE, 'day chip label'), (A_TWO, N_TWO, 'Clear this day save'), (A_THREE, N_THREE, 'day drop map'), (A_FOUR, N_FOUR, 'refusal gate'), (A_FIVE, N_FIVE, 'undo restore')):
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
