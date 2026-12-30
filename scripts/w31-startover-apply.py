"""Round <N> (w31): Start over clears the saved second on the store row.

Measured on the tip at 390x844, the history size at 20, the store holding 25 rows with the five half-watched ones set
aside (the Continue card shows them): pressing Start over on "zebra clip 0" said "Playing from the beginning", the card
still read "2:00 / 10:00", and the store still held t=120 - so the next open offered the same old second again.

The chip cleared the second on the card's own copy of the row, and the save wrote the store row back unchanged.

One change: the store row loses its position (drawn row, set-aside row, and a direct store write, because the merge puts
the stored row back), the card is repainted, and the Undo puts the position back the same way.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'startOverStoreTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round' + str(NUM) + '-start-over-clears-the-saved-second.browser.cjs'
TEMPLATE = 'scripts/w31-startover-guard.tpl.cjs'

A_ONE = '''        var hadSo = item.t; item.t = 0;
        var okSo = saveLib();'''

N_ONE = '''        /* Round {N} (w31): the card's row is a copy, so clearing its second and saving wrote the store row back
           unchanged - measured at 390x844: "Playing from the beginning", the row still reading 2:00 / 10:00, the store
           still holding t=120, and the next open offering the old second again. The store row loses its second here (and
           loses it again after the save, because the merge puts the stored row back), and the Undo restores it.
           startOverStoreTODAY */
        var hiSoU = findIn(lib.hist, item.id);
        var hadSo = (typeof item.t === "number") ? item.t : 0;
        var heldSoU = null;
        if (typeof histHeld395 !== "undefined") { for (var kSoU = 0; kSoU < histHeld395.length; kSoU++) { if (histHeld395[kSoU] && histHeld395[kSoU].id === item.id) { heldSoU = histHeld395[kSoU]; hadSo = histHeld395[kSoU].t; break; } } }
        if (hiSoU >= 0) { hadSo = lib.hist[hiSoU].t; delete lib.hist[hiSoU].t; }
        if (heldSoU) delete heldSoU.t;
        delete item.t;
        var okSo = saveLib();
        try {
          var rawSoU = JSON.parse(localStorage.getItem("vp-library.v1") || "null");
          if (rawSoU && Array.isArray(rawSoU.hist)) {
            var chSoU = false;
            rawSoU.hist.forEach(function (xSoU) { if (xSoU && xSoU.id === item.id && typeof xSoU.t === "number") { delete xSoU.t; chSoU = true; } });
            if (chSoU) localStorage.setItem("vp-library.v1", JSON.stringify(rawSoU));
          }
        } catch (eSoU) { okSo = false; }
        for (var kSoU2 = 0; kSoU2 < lib.hist.length; kSoU2++) { if (lib.hist[kSoU2] && lib.hist[kSoU2].id === item.id) delete lib.hist[kSoU2].t; }
        if (typeof histHeld395 !== "undefined") { for (var kSoU3 = 0; kSoU3 < histHeld395.length; kSoU3++) { if (histHeld395[kSoU3] && histHeld395[kSoU3].id === item.id) delete histHeld395[kSoU3].t; } }
        delete item.t;'''.replace('{N}', NUM)

A_TWO = '''        if (okSo === false || !recGoneSo) {
          item.t = hadSo; renderLib();'''

N_TWO = '''        if (okSo === false || !recGoneSo) {
          item.t = hadSo;
          try { var rawFailU = JSON.parse(localStorage.getItem("vp-library.v1") || "null"); if (rawFailU && Array.isArray(rawFailU.hist)) { rawFailU.hist.forEach(function (xFU) { if (xFU && xFU.id === item.id) xFU.t = hadSo; }); localStorage.setItem("vp-library.v1", JSON.stringify(rawFailU)); } } catch (eFailU) {}
          renderLib();'''.replace('{N}', NUM)

A_THREE = '''toastUndo(T("Playing from the beginning"), function () { item.t = hadSo; saveLib(); renderLib(); }, T("Position restored"));'''

N_THREE = '''toastUndo(T("Playing from the beginning"), function () {
          item.t = hadSo;
          var hiSoB = findIn(lib.hist, item.id); if (hiSoB >= 0) lib.hist[hiSoB].t = hadSo;
          if (typeof histHeld395 !== "undefined") { for (var kB = 0; kB < histHeld395.length; kB++) { if (histHeld395[kB] && histHeld395[kB].id === item.id) histHeld395[kB].t = hadSo; } }
          saveLib();
          try { var rawBackU = JSON.parse(localStorage.getItem("vp-library.v1") || "null"); if (rawBackU && Array.isArray(rawBackU.hist)) { rawBackU.hist.forEach(function (xBU) { if (xBU && xBU.id === item.id) xBU.t = hadSo; }); localStorage.setItem("vp-library.v1", JSON.stringify(rawBackU)); } } catch (eBackU) {}
          var hiSoB2 = findIn(lib.hist, item.id); if (hiSoB2 >= 0) lib.hist[hiSoB2].t = hadSo;
          if (typeof histHeld395 !== "undefined") { for (var kB2 = 0; kB2 < histHeld395.length; kB2++) { if (histHeld395[kB2] && histHeld395[kB2].id === item.id) histHeld395[kB2].t = hadSo; } }
          renderLib(); if (typeof renderContinue === "function") renderContinue();
        }, T("Position restored"));'''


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
        raise SystemExit('round ' + str(NUM) + ': index.html names no app-1 bundle')
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round ' + str(NUM) + ': index.html names ' + old + ' but the tree does not carry it')
    s = read(old)
    if ALREADY_MARKER in s:
        print('round ' + str(NUM) + ': ' + old + ' already carries this round - nothing to do')
        return old, old
    for label, a, r in (('the Start over second', A_ONE, N_ONE), ('the Start over refusal', A_TWO, N_TWO), ('the Start over Undo', A_THREE, N_THREE)):
        if s.count(a) != 1:
            raise SystemExit('round ' + str(NUM) + ': ' + label + ' anchor appears ' + str(s.count(a)) + ' times')
        s = s.replace(a, r, 1)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    write('index.html', html_now.replace('src="' + old + '"', 'src="' + name + '"'))
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    out = []
    for line in man:
        parts = line.split()
        out.append((name + ' ' + name.split('.')[1]) if parts and parts[0] == old else line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    return old, name


if __name__ == '__main__':
    if not re.match(r'^\d+$', str(NUM)):
        raise SystemExit('round ' + str(NUM) + ': set VP_NUM to the claimed number')
    old, new = patch_bundle()
    write(GUARD, read(TEMPLATE).replace('%NUM%', str(NUM)))
    print('round ' + str(NUM) + ': ' + old + ' -> ' + new + ', guard ' + GUARD)
