"""Round <N> (w31): Clear all on Continue watching clears the rows the size set aside.

Measured on the tip at 390x844, the history size at 20, the store holding 25 rows of which the five half-watched ones
are set aside (not drawn in Recently watched), the Continue card showing those five:

  pressing "Clear all" said "Continue watching cleared - still undoable after the reload", the card still held all five
  rows, the store still held every position (t=120), the Undo said "All positions restored" over positions that never
  moved, and a reload showed the same five rows.

The chip cleared the saved second on the card's own copies of the rows; the store was written back unchanged.

One change: the positions are cleared on the store rows (drawn, set aside, and a direct store write, because the merge
puts the stored row back), the card and the search summary are repainted, and the Undo puts every position back the same
way. The history rows themselves stay.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'contClearAllTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round' + str(NUM) + '-clear-all-on-continue-clears-the-rows-the-size-set-aside.browser.cjs'
TEMPLATE = 'scripts/w31-cont-clear-guard.tpl.cjs'

A_ONE = '''    var snap = hit.map(function (h) { return [h.id, h.t]; });
    hit.forEach(function (h) { h.t = 0; });
    var okLib7437_11 = saveLib(); renderLib();
    if (okLib7437_11 !== false) toastUndo(T("Continue watching cleared"), function () { snap.forEach(function (p) { lib.hist.forEach(function (h) { if (h.id === p[0]) h.t = p[1]; }); }); saveLib(); if (typeof renderContinue === "function") renderContinue(); renderLib(); }, T("All positions restored"));'''

N_ONE = '''    /* Round {N} (w31): the positions come from the store, not from the card's own copies - the card's item is a copy
       and its saved second is not what the store holds. */
    var storeSnapU = null; try { storeSnapU = JSON.parse(localStorage.getItem("vp-library.v1") || "null"); } catch (eSnapU) {}
    var snap = hit.map(function (h) { var valU = h.t; if (storeSnapU && Array.isArray(storeSnapU.hist)) { for (var sU = 0; sU < storeSnapU.hist.length; sU++) { if (storeSnapU.hist[sU] && storeSnapU.hist[sU].id === h.id && typeof storeSnapU.hist[sU].t === "number") { valU = storeSnapU.hist[sU].t; break; } } } return [h.id, valU]; });
    /* Round {N} (w31): the card's rows can be ones the history size set aside, and this chip cleared the saved second on
       the card's own copies - measured at 390x844 with five half-watched rows set aside: the note said "Continue watching
       cleared", the card still held all five, the store still held every position, and the Undo said "All positions
       restored" over positions that never moved. The positions go on the store rows now, the card and the summary are
       repainted with them gone, and the Undo puts every position back. contClearAllTODAY */
    var preClearU = null; try { preClearU = localStorage.getItem("vp-library.v1"); } catch (ePreU) {}
    var clearIdsU = snap.map(function (pU) { return pU[0]; });
    var clearMemU = function (idsU, valU) {
      idsU.forEach(function (idU) {
        for (var iU = 0; iU < lib.hist.length; iU++) { if (lib.hist[iU] && lib.hist[iU].id === idU) { if (valU === null) delete lib.hist[iU].t; else lib.hist[iU].t = valU; } }
        if (typeof histHeld395 !== "undefined") { for (var jU = 0; jU < histHeld395.length; jU++) { if (histHeld395[jU] && histHeld395[jU].id === idU) { if (valU === null) delete histHeld395[jU].t; else histHeld395[jU].t = valU; } } }
      });
    };
    var clearStoreU = function (idsU, valU) {
      try {
        var rawU = JSON.parse(localStorage.getItem("vp-library.v1") || "null");
        if (rawU && Array.isArray(rawU.hist)) {
          rawU.hist.forEach(function (xU) { if (xU && idsU.indexOf(xU.id) >= 0) { if (valU === null) delete xU.t; else xU.t = valU; } });
          localStorage.setItem("vp-library.v1", JSON.stringify(rawU));
        }
      } catch (eU) {}
    };
    clearMemU(clearIdsU, null); clearStoreU(clearIdsU, null);
    var okLib7437_11 = saveLib();
    clearMemU(clearIdsU, null); clearStoreU(clearIdsU, null);
    renderLib(); if (typeof renderContinue === "function") renderContinue();
    if (typeof window.__vpSearchAfterRemove15017 === "function") window.__vpSearchAfterRemove15017();
    if (okLib7437_11 !== false) toastUndo(T("Continue watching cleared"), function () {
      /* Round X (w31): the save runs first and the positions are written back after it - the merge writes the store
         from this tab's rows, and a set-aside row is not among them, so a write before the save was overwritten. */
      try {
        saveLib();
        snap.forEach(function (pU) { clearMemU([pU[0]], pU[1]); clearStoreU([pU[0]], pU[1]); });
        snap.forEach(function (pU) { clearMemU([pU[0]], pU[1]); clearStoreU([pU[0]], pU[1]); });
        renderLib(); if (typeof renderContinue === "function") renderContinue();
        if (typeof window.__vpSearchAfterRemove15017 === "function") window.__vpSearchAfterRemove15017();
        window.__kit61undo = "ok:" + snap.length;
      } catch (eKU) { window.__kit61undo = "err:" + String((eKU && eKU.message) || eKU); }
    }, T("All positions restored"));
    /* Round X (w31): the note a person sees is the offer note, and its Undo reloads the page and restores the store as
       it was before the clear. The clear's own save cannot write that "before" for a set-aside row, so the record is left
       here with the store exactly as it stood before this press. */
    try { if (typeof window.vpUndoKeepStore13900 === "function" && typeof preClearU === "string") window.vpUndoKeepStore13900("vp-library.v1", preClearU, localStorage.getItem("vp-library.v1"), T("Continue watching cleared"), T("All positions restored")); } catch (eKeepU) {}'''.replace('{N}', NUM)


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
    if s.count(A_ONE) != 1:
        raise SystemExit('round ' + str(NUM) + ': the Clear all anchor appears ' + str(s.count(A_ONE)) + ' times')
    s = s.replace(A_ONE, N_ONE, 1)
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
