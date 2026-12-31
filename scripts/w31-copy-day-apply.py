#!/usr/bin/env python3
"""Round <N> (w31): Copy this day copies the day's rows the size set aside too.

Measured on the tip that carries 16360, at 390x844, the history size at 20, the store holding 25 rows all from today:

  "Copy this day" said "Day copied to clipboard" and put 20 numbered lines on the clipboard - the other 5 rows of that
  same day, which the size set aside, were left out of the copy.

The chip carried only the ids of the rows the list draws. The rows the size set aside are in the device's history too.

One change: the chip carries the heading's own label, the day's set-aside rows are found by it, and they join the copied
list with their own titles.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'heldCopyTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-copy-this-day-copies-the-rows-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-copy-day-guard.tpl.cjs'

A_ONE = 'hcp._ids = idsN2; hcp.addEventListener("click", histDayCopy);'
N_ONE = 'hcp._ids = idsN2; hcp._lab = labN; hcp.addEventListener("click", histDayCopy);'

A_TWO = '  function histDayCopy() {\n    var ids = histDayShown15066(this._ids || []); if (!ids.length) { window.toastFail9064(T("The filters hide every video - nothing to save.")); return; }\n    var btn = this;\n    var text = ids.map(function (id, i) {\n      var hi = findIn(lib.hist, id);\n      return (i + 1) + ". " + ((hi >= 0 && lib.hist[hi].title) || titleFor(id) || id) + "\\nhttps://youtu.be/" + id;\n    }).join("\\n");'
N_TWO = '  function histDayCopy() {\n    var ids = histDayShown15066(this._ids || []);\n    /* Round {N} (w31): the chip carried only the rows the list draws, and the rows the size set aside are in the device\'s\n       history too - so "Day copied to clipboard" went up over a list missing five of that day\'s videos (measured at\n       390x844, size 20, 25 rows all from today: 20 lines copied, the other 5 of the same day left out). The day\'s\n       set-aside rows are found by the same label the heading carries and join the list, so the copy is the whole day. */\n    var labCopyTODAY = this._lab || "";\n    var heldCopyTODAY = [];\n    if (labCopyTODAY && typeof histHeldNow395 === "function" && typeof histDayLabel === "function") { heldCopyTODAY = histHeldNow395().filter(function (x) { return x && x.id && typeof x.ts === "number" && histDayLabel(x.ts) === labCopyTODAY; }); }\n    if (!ids.length && !heldCopyTODAY.length) { window.toastFail9064(T("The filters hide every video - nothing to save.")); return; }\n    var btn = this;\n    var pairsTODAY = ids.map(function (id) { var hi = findIn(lib.hist, id); return { id: id, title: (hi >= 0 && lib.hist[hi].title) || titleFor(id) || id }; });\n    heldCopyTODAY.forEach(function (x) { if (!pairsTODAY.some(function (y) { return y.id === x.id; })) pairsTODAY.push({ id: x.id, title: x.title || titleFor(x.id) || x.id }); });\n    var text = pairsTODAY.map(function (p2, i) {\n      return (i + 1) + ". " + p2.title + "\\nhttps://youtu.be/" + p2.id;\n    }).join("\\n");'.replace("{N}", NUM)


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
    for anchor, replacement, what in ((A_ONE, N_ONE, 'copy chip label'), (A_TWO, N_TWO, 'Copy this day')):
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
