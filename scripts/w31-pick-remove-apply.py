"""Round <N> (w31): the picked Remove on Continue watching clears the picked rows' seconds.

Measured on the tip at 390x844, the history size at 20, the store holding 25 rows with the five half-watched ones set
aside (the Continue card shows them): Pick many -> All ("5 picked") -> Remove said "Removed from Continue watching", the
card still held all five rows, the store still held every position (t=120), and the Undo said "Positions restored." over
positions that never moved.

The chip cleared the second only on rows it found in lib.hist, and a set-aside row is not there.

One change: the picked rows lose their second on the store rows (drawn, set aside, and a direct store write, because the
merge puts the stored row back), the card and the summary are repainted, the offer record carries the store as it stood
before the press, and the Undo puts every second back the same way.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'contManyRmStoreTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round' + str(NUM) + '-the-picked-remove-clears-the-picked-rows-seconds.browser.cjs'
TEMPLATE = 'scripts/w31-pick-remove-guard.tpl.cjs'

A_ONE = '''      var snap = [];
      contPicked333.forEach(function (id) {
        var hi = findIn(lib.hist, id);
        if (hi >= 0) { snap.push({ id: id, t: lib.hist[hi].t }); lib.hist[hi].t = 0; }
      });
      contPicked333 = []; var okLib7433_1 = saveLib(); renderLib();'''

N_ONE = '''      /* Round {N} (w31): the card's rows can be ones the history size set aside, and this chip only cleared the rows it
         found in lib.hist - measured at 390x844 with five set-aside rows picked: the note said "Removed from Continue
         watching", the card still held all five, the store still held every second, and the Undo said "Positions
         restored." over seconds that never moved. contManyRmStoreTODAY */
      var preRmU = null; try { preRmU = localStorage.getItem("vp-library.v1"); } catch (ePreRmU) {}
      var storeRmU = null; try { storeRmU = JSON.parse(localStorage.getItem("vp-library.v1") || "null"); } catch (eStoreRmU) {}
      var rmIdsU = contPicked333.slice();
      var snap = rmIdsU.map(function (idU) { var valU = 0; if (storeRmU && Array.isArray(storeRmU.hist)) { for (var sU = 0; sU < storeRmU.hist.length; sU++) { if (storeRmU.hist[sU] && storeRmU.hist[sU].id === idU && typeof storeRmU.hist[sU].t === "number") { valU = storeRmU.hist[sU].t; break; } } } return { id: idU, t: valU }; });
      var rmMemU = function (idsU, valU) {
        idsU.forEach(function (idU) {
          for (var iU = 0; iU < lib.hist.length; iU++) { if (lib.hist[iU] && lib.hist[iU].id === idU) { if (valU === null) delete lib.hist[iU].t; else lib.hist[iU].t = valU; } }
          if (typeof histHeld395 !== "undefined") { for (var jU = 0; jU < histHeld395.length; jU++) { if (histHeld395[jU] && histHeld395[jU].id === idU) { if (valU === null) delete histHeld395[jU].t; else histHeld395[jU].t = valU; } } }
        });
      };
      var rmStoreU = function (idsU, valU) {
        try {
          var rawU = JSON.parse(localStorage.getItem("vp-library.v1") || "null");
          if (rawU && Array.isArray(rawU.hist)) {
            rawU.hist.forEach(function (xU) { if (xU && idsU.indexOf(xU.id) >= 0) { if (valU === null) delete xU.t; else xU.t = valU; } });
            localStorage.setItem("vp-library.v1", JSON.stringify(rawU));
          }
        } catch (eRmU) {}
      };
      rmMemU(rmIdsU, null); rmStoreU(rmIdsU, null);
      contPicked333 = []; var okLib7433_1 = saveLib();
      rmMemU(rmIdsU, null); rmStoreU(rmIdsU, null);
      renderLib(); if (typeof renderContinue === "function") renderContinue();
      if (typeof window.__vpSearchAfterRemove15017 === "function") window.__vpSearchAfterRemove15017();
      try { if (typeof window.vpUndoKeepStore13900 === "function" && typeof preRmU === "string") window.vpUndoKeepStore13900("vp-library.v1", preRmU, localStorage.getItem("vp-library.v1"), T("Removed from Continue watching"), T("Positions restored.")); } catch (eKeepRmU) {}'''.replace('{N}', NUM)

A_TWO = '''        snap.forEach(function (s) { var hi = findIn(lib.hist, s.id); if (hi >= 0) lib.hist[hi].t = s.t; });
        saveLib(); renderLib();'''

N_TWO = '''        saveLib();
        snap.forEach(function (s) { rmMemU([s.id], s.t); rmStoreU([s.id], s.t); });
        snap.forEach(function (s) { rmMemU([s.id], s.t); rmStoreU([s.id], s.t); });
        renderLib(); if (typeof renderContinue === "function") renderContinue();
        if (typeof window.__vpSearchAfterRemove15017 === "function") window.__vpSearchAfterRemove15017();'''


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
    for label, a, r in (('the picked Remove', A_ONE, N_ONE), ('the picked Undo', A_TWO, N_TWO)):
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
