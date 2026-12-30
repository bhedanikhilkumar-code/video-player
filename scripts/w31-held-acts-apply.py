"""Round <N> (w31): Remove and Keep reach the rows the search drew from beyond the size.

Measured on the tip at 390x844, the history size at 20, the store holding 25 rows (20 drawn, 5 set aside). Searching a
word that only the set-aside rows carry shows the "older entries match this word - Show them" chip; pressing it draws
those rows into the list, marked "older entry". On those rows:

  - Remove did nothing at all: no note, the row stayed, the store still held all 25 rows after a reload;
  - Keep did nothing at all either.

Both chips looked the row up in lib.hist, and a set-aside row is not there. Both now work on the store row, Remove with
the same note and Undo the drawn rows get.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'heldKeepRoundTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-remove-and-keep-reach-the-rows-the-search-drew.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-held-acts-guard.tpl.cjs'

A_ONE = '      var i = findIn(lib.hist, item.id);\n      // Round 7457:'
N_ONE = '      /* Round X (w31): the rows the search\'s "Show them" chip draws are in the store but not in lib.hist, and this\n         Remove chip only looked in lib.hist - pressing it on an "older entry" did nothing at all, with no message\n         (measured at 390x844, size 20, 25 rows, 5 set aside). The store row goes, with the same note and Undo the\n         drawn rows get, and the Undo puts it back. */\n      if (findIn(lib.hist, item.id) < 0 && typeof histHeld395 !== "undefined") {\n        var hiHeldTODAY = -1;\n        for (var kHeldTODAY = 0; kHeldTODAY < histHeld395.length; kHeldTODAY++) { if (histHeld395[kHeldTODAY] && histHeld395[kHeldTODAY].id === item.id) { hiHeldTODAY = kHeldTODAY; break; } }\n        if (hiHeldTODAY >= 0) {\n          var heldRowTODAY = histHeld395[hiHeldTODAY];\n          histHeld395.splice(hiHeldTODAY, 1);\n          if (typeof libDropMark7472 === "function") libDropMark7472([item.id]);\n          /* Round X (w31): the drawn rows take vp-resume.v1 with them (round 9443); a row the search drew from the\n             store must too - measured: removing the older entry the resume box pointed at left the box still offering\n             the deleted video. The record goes with the row and the Undo puts it back. */\n          var resHeldTODAY = null, resGoneHeldTODAY = false;\n          try { resHeldTODAY = localStorage.getItem("vp-resume.v1"); } catch (eHeldRes) {}\n          try { var rkHeldTODAY = JSON.parse(resHeldTODAY || "null"); if (rkHeldTODAY && rkHeldTODAY.id === item.id) { try { localStorage.removeItem("vp-resume.v1"); } catch (eHeldRes2) {} resGoneHeldTODAY = true; var rbHeldTODAY = $("resumeBox"); if (rbHeldTODAY) rbHeldTODAY.hidden = true; } } catch (eHeldRes3) {}\n          var okHeldTODAY = saveLib(); renderHistOnly13380();\n          /* Round {N} (w31): the drawn rows refresh the search summary above the list after they go (round 15017); a\n             row the search drew from the store must too - measured: with "zebra" in the box the line still read\n             "Showing 5 of 25 videos" over four matches. */\n          setTimeout(function () { if (typeof window.__vpSearchAfterRemove15017 === "function") window.__vpSearchAfterRemove15017(); }, 0);\n          if (okHeldTODAY !== false) {\n            if (typeof libSay === "function") libSay(T("Removed from history."));\n            window.__vpRemoveArm14416 = Date.now(); window.__vpRemoveMoved14416 = false;\n            toastUndo(T("Removed from history."), function () {\n              if (typeof libDropClear7472 === "function") libDropClear7472([item.id]);\n              if (typeof libRevive7472 === "function") libRevive7472([item.id]);\n              if (findIn(lib.hist, item.id) < 0) lib.hist.push(heldRowTODAY);\n              if (resGoneHeldTODAY && resHeldTODAY) { try { localStorage.setItem("vp-resume.v1", resHeldTODAY); } catch (eHeldRes4) {} var rbBackTODAY = $("resumeBox"); if (rbBackTODAY) rbBackTODAY.hidden = false; }\n              saveLib(); renderLib();\n            });\n          }\n          return;\n        }\n      }\n      var i = findIn(lib.hist, item.id);\n      // Round 7457:'.replace("{N}", NUM)
A_TWO = '      var hi320 = findIn(lib.hist, item.id); if (hi320 < 0) return;'
N_TWO = '      var hi320 = findIn(lib.hist, item.id);\n      /* Round {N} (w31): same hole, same rows - Keep on an "older entry" the search drew did nothing, because the\n         row lives in the store and not in lib.hist. The store row is turned over, and the chip says so. */\n      if (hi320 < 0) {\n        var heldKeepTODAY = null;\n        if (typeof histHeld395 !== "undefined") { for (var kKeepTODAY = 0; kKeepTODAY < histHeld395.length; kKeepTODAY++) { if (histHeld395[kKeepTODAY] && histHeld395[kKeepTODAY].id === item.id) { heldKeepTODAY = histHeld395[kKeepTODAY]; break; } } }\n        if (!heldKeepTODAY) return;\n        var turnOnTODAY = heldKeepTODAY.keep320 !== true;\n        if (turnOnTODAY) heldKeepTODAY.keep320 = true; else delete heldKeepTODAY.keep320;\n        var okKeepTODAY = true;\n        try { var rawKeepTODAY = JSON.parse(localStorage.getItem(LIB_KEY) || "null"); if (rawKeepTODAY && Array.isArray(rawKeepTODAY.hist)) { rawKeepTODAY.hist.forEach(function (x) { if (x && x.id === item.id) { if (turnOnTODAY) x.keep320 = true; else delete x.keep320; } }); localStorage.setItem(LIB_KEY, JSON.stringify(rawKeepTODAY)); } } catch (eKeepTODAY) { okKeepTODAY = false; }\n        if (!okKeepTODAY) { if (turnOnTODAY) delete heldKeepTODAY.keep320; else heldKeepTODAY.keep320 = true; window.toastFail9064(T("Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.")); renderLib(); return; }\n        renderLib();\n        toast(turnOnTODAY ? T("Kept in history") : T("No longer kept"));\n        return;\n      } /* heldKeepRoundTODAY */'.replace("{N}", NUM)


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
    for anchor, replacement, what in ((A_ONE, N_ONE, 'row Remove'), (A_TWO, N_TWO, 'row Keep')):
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
