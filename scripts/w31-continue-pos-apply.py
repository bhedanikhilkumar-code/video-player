"""Round <N> (w31): Remove on a Continue watching row takes the row off the card.

Measured on the tip at 390x844, the history size at 20, the store holding 25 rows, vp-resume.v1 pointing at zebravid000:

  the Continue card's Remove on "zebra clip 0" said "Removed from Continue watching - still undoable after the reload",
  the row stayed on the card at 1.2 s and at 4.2 s, the store still held the row at t=120, and a reload showed it again.

The chip cleared the saved second on the card's own copy of the item, and the save wrote the store row back unchanged.

Two changes: the store row loses its position (t=0) and the search summary is refreshed with it; the Undo puts the
position back on the store row and refreshes the summary again. The history row itself stays - only the Continue
position goes.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'continuePosTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round' + str(NUM) + '-remove-from-continue-takes-the-row-off-the-card.browser.cjs'
TEMPLATE = 'scripts/w31-continue-pos-guard.tpl.cjs'

A_ONE = '''        var had = item.t; item.t = 0; var okLib7433_6 = saveLib(); renderLib();'''

N_ONE = '''        /* Round {N} (w31): this Remove cleared the saved second on the Continue card's own copy of the item and not on
           the store row, so the save wrote the position straight back - measured at 390x844: the note said "Removed from
           Continue watching", the row stayed on the card, the store still held t=120, and a reload showed the same row
           again. The store row loses its position now, the in-memory copies are cleared again after the save (the merge
           puts the stored row back), and the Undo restores the position. continuePosTODAY */
        var hiContU = findIn(lib.hist, item.id);
        var had = (typeof item.t === "number") ? item.t : 0;
        var heldContU = null;
        if (typeof histHeld395 !== "undefined") { for (var kContU = 0; kContU < histHeld395.length; kContU++) { if (histHeld395[kContU] && histHeld395[kContU].id === item.id) { heldContU = histHeld395[kContU]; had = histHeld395[kContU].t; break; } } }
        if (hiContU >= 0) { had = lib.hist[hiContU].t; delete lib.hist[hiContU].t; }
        if (heldContU) delete heldContU.t;
        delete item.t;
        var okLib7433_6 = saveLib();
        try {
          var rawContU = JSON.parse(localStorage.getItem(LIB_KEY) || "null");
          if (rawContU && Array.isArray(rawContU.hist)) {
            var chContU = false;
            rawContU.hist.forEach(function (x) { if (x && x.id === item.id && typeof x.t === "number") { delete x.t; chContU = true; } });
            if (chContU) localStorage.setItem(LIB_KEY, JSON.stringify(rawContU));
          }
        } catch (eContU) { okLib7433_6 = false; }
        /* Round X (w31): the save rebuilds lib.hist, so the second clear looks the row up by id again. */
        for (var kContU2 = 0; kContU2 < lib.hist.length; kContU2++) { if (lib.hist[kContU2] && lib.hist[kContU2].id === item.id) delete lib.hist[kContU2].t; }
        if (typeof histHeld395 !== "undefined") { for (var kContU3 = 0; kContU3 < histHeld395.length; kContU3++) { if (histHeld395[kContU3] && histHeld395[kContU3].id === item.id) delete histHeld395[kContU3].t; } }
        delete item.t;
        renderLib();
        if (typeof renderContinue === "function") renderContinue();
        if (typeof window.__vpSearchAfterRemove15017 === "function") window.__vpSearchAfterRemove15017();'''.replace('{N}', NUM)

A_TWO = '''function () { item.t = had; saveLib(); renderLib(); if (frP.gone) window.__vpResumeRestore(frP.res); }'''

N_TWO = '''function () { var hiUndoU = findIn(lib.hist, item.id); if (hiUndoU >= 0) lib.hist[hiUndoU].t = had; item.t = had; if (typeof histHeld395 !== "undefined") { for (var kUndoU = 0; kUndoU < histHeld395.length; kUndoU++) { if (histHeld395[kUndoU] && histHeld395[kUndoU].id === item.id) histHeld395[kUndoU].t = had; } } saveLib(); try { var rawUndoU = JSON.parse(localStorage.getItem(LIB_KEY) || "null"); if (rawUndoU && Array.isArray(rawUndoU.hist)) { rawUndoU.hist.forEach(function (x) { if (x && x.id === item.id) x.t = had; }); localStorage.setItem(LIB_KEY, JSON.stringify(rawUndoU)); } } catch (eUndoU) {} var hiUndoU2 = findIn(lib.hist, item.id); if (hiUndoU2 >= 0) lib.hist[hiUndoU2].t = had; if (typeof histHeld395 !== "undefined") { for (var kUndoU2 = 0; kUndoU2 < histHeld395.length; kUndoU2++) { if (histHeld395[kUndoU2] && histHeld395[kUndoU2].id === item.id) histHeld395[kUndoU2].t = had; } } renderLib(); if (typeof renderContinue === "function") renderContinue(); if (typeof window.__vpSearchAfterRemove15017 === "function") window.__vpSearchAfterRemove15017(); if (frP.gone) window.__vpResumeRestore(frP.res); }'''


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
    for label, a, r in (('the Continue row Remove', A_ONE, N_ONE), ('the Continue row Undo', A_TWO, N_TWO)):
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
