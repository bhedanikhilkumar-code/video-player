#!/usr/bin/env python3
"""Round NUM (w31): the history cap line says where the older rows are, and the search reaches them.

Measured on origin/main `720c146a` (bundle app-1.ddbd4bd895.js) at 390x844 with 400 history rows in the store and the
size set to 20:

- the list draws 20 rows and the line under it reads "History holds the last 20 videos - older ones are dropped."
  The store still holds all 400, and pressing the "History size" chip once draws all 400 without a reload - the rows
  were never dropped.
- searching "number 100", a row that is on this device and older than the cap, says "Nothing matches. Try another word."
  because the search only ever looked at the 20 rows the cap draws.
- searching "history video" says "Showing 20 of 20", so the summary counts the drawn rows only.

Three changes, one round:
1. the rows the cap sets aside at load are kept aside instead of forgotten, and the history search looks at them too -
   the cap still draws only its own rows;
2. the line tells the truth when the store holds more than the cap: "History holds the last {n} videos - {m} older
   entries stay on this device and are not shown." The old sentence stays for a list the cap is holding at its number,
   and round 13743's kept-rows sentence stays for a list over the cap that the cap is not hiding anything from;
3. a row that is on screen only because the word reached past the cap carries a small "older entry" mark.

Nothing is written, deleted or moved: the rows set aside are read, never saved back, and the store keeps every row it
had (measured after: 400 rows still in vp-library.v1).
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-history-cap-line-says-where-the-older-rows-are.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-hist-held-guard.tpl.cjs'

A_LIB = 'var lib = { hist: [], favs: [], queue: [], later: [] };'
A_LOAD = 'if (Array.isArray(savedLib.hist)) { lib.hist = keepRows9418(savedLib.hist, "hist"); histCapNow(); }'
A_CAPMAX = 'window.__vpHistCapMax = histCapMax395;'
A_VIEW = ('function histView() { var v = typeof histSort !== "undefined" && histSort ? histSort.view(lib.hist) : '
          'lib.hist; if (prefs.histUnwatched === true)')
A_EARLY = 'if (!(lib.hist.length >= cap10059)) return;'
A_TERN = ('p10059.textContent = lib.hist.length > cap10059\n'
          '      ? T("History holds the last {n} videos - older ones are dropped, except the {k} you kept.").replace("{n}", cap10059).replace("{k}", kept10059)\n'
          '      : T("History holds the last {n} videos - older ones are dropped.").replace("{n}", cap10059);')
A_CALL = 'if (ul === histList) histCapNote10059();'
A_HOOK = 'window.__vpHistCapNote10059 = histCapNote10059;'
A_SAVE = '    var ok = saveLibInner();'
A_SEARCH = ('function applyLibSearch() {\n    if (!libSearch) return;\n    var qNow = libSearch.value.trim();')

# Two older guards pin the sentence this round corrects, in the very state it corrects it in. They are updated here, with
# the fact each one now pins written beside it.
G_13743 = 'tests/round13743-the-history-cap-note-names-the-rows-it-keeps.browser.cjs'
A_13743 = ("    if (!/older ones are dropped/.test(b.note)) problems.push('the ordinary cap sentence is gone: \"' + b.note + '\"');")
N_13743 = ("    /* Round %s (w31): the five rows the cap set aside at load are still in the store, so the note names them instead of\n"
           "       promising a drop that did not happen - the same fact this guard was written for, one state further on. */\n"
           "    if (!/5 older entries stay on this device and are not shown/.test(b.note)) problems.push('the note does not name the rows the cap set aside: \"' + b.note + '\"');")

G_10059 = 'tests/round10059-the-history-list-says-what-it-keeps.browser.cjs'
A_10059 = ("  assert.ok(big.text.indexOf('History holds the last 20 videos - older ones are dropped.') >= 0, 'a history cut at twenty says what it keeps: ' + JSON.stringify(big.text.slice(-220)));")
N_10059 = ("  // Round %s (w31): the forty rows the cap set aside are still in the store, and the note counts them now - the same\n"
           "  // promise this guard was written for, told with the number of rows it is about.\n"
           "  assert.ok(big.text.indexOf('History holds the last 20 videos - 40 older entries stay on this device and are not shown.') >= 0, 'a history cut at twenty says what it keeps and where the rest are: ' + JSON.stringify(big.text.slice(-260)));")
A_TR = ('"History holds the last {n} videos - older ones are dropped.": ["इतिहास में आखिरी {n} वीडियो ही रहते हैं - उससे पुराने हट जाते हैं.", '
        '"ઇતિહાસમાં છેલ્લા {n} વિડિયો જ રહે છે - તેનાથી જૂના નીકળી જાય છે."],')

N_LIB = ('var lib = { hist: [], favs: [], queue: [], later: [] };\n'
         '  /* Round %s (w31): the rows the history cap sets aside at load are still in the store, so the search can reach\n'
         '     them and the cap line can count them. Read only - nothing here is written back or deleted. */\n'
         '  var histHeld395 = [];') % NUM

N_LOAD = ('if (Array.isArray(savedLib.hist)) { var keptH395 = keepRows9418(savedLib.hist, "hist"); lib.hist = keptH395.slice(); histCapNow();\n'
          '        /* Round %s (w31): the cap took these rows out of the list, not out of the device - the store still holds\n'
          '           them (measured: 400 stored, 20 drawn, 400 still stored). They are kept here so a search can find them. */\n'
          '        var inMemH395 = {}; lib.hist.forEach(function (x) { if (x && x.id) inMemH395[x.id] = 1; });\n'
          '        histHeld395 = keptH395.filter(function (x) { return x && x.id && !inMemH395[x.id]; }); }') % NUM

N_CAPMAX = ('window.__vpHistCapMax = histCapMax395;\n'
            '  /* Round %s (w31): the rows the cap is not drawing, newest first, minus any row the list holds again (the size\n'
            '     chip refills the list from the store, and a row must not be counted or drawn twice). */\n'
            '  function histHeldNow395() {\n'
            '    if (!histHeld395.length) return [];\n'
            '    var haveH395 = {}; lib.hist.forEach(function (x) { if (x && x.id) haveH395[x.id] = 1; });\n'
            '    return histHeld395.filter(function (x) { return x && x.id && !haveH395[x.id]; });\n'
            '  }\n'
            '  function histHeldIds395() { var outH395 = {}; histHeldNow395().forEach(function (x) { outH395[x.id] = 1; }); return outH395; }\n'
            '  window.__vpHeldRows395 = function () { return histHeldNow395().length; };') % NUM

N_VIEW = ('function histView() {\n'
          '    /* Round %s (w31): a word in the library search box is looked for in the rows the cap sets aside too - the cap is\n'
          '       about what the list draws, not about what the device holds (measured: "number 100" matched nothing while the\n'
          '       row sat in the store). No word means the list is the list, exactly as before. */\n'
          '    var poolH395 = (typeof libSearchOn5638 === "function" && libSearchOn5638()) ? lib.hist.concat(histHeldNow395()) : lib.hist;\n'
          '    var v = typeof histSort !== "undefined" && histSort ? histSort.view(poolH395) : poolH395; if (prefs.histUnwatched === true)') % NUM

N_EARLY = ('var heldN10059 = histHeldNow395().length;\n'
           '    /* Round %s (w31): with a word in the box the list is a set of matches and the older rows it reached are drawn\n'
           '       and marked, so this line would be claiming rows are not shown while they are. The summary line speaks for a\n'
           '       search; this line is about the list. */\n'
           '    if (typeof libSearchOn5638 === "function" && libSearchOn5638()) return;\n'
           '    if (!(lib.hist.length >= cap10059 || heldN10059 > 0)) return;') % NUM

N_TERN = ('p10059.textContent = heldN10059 > 0\n'
          '      ? T("History holds the last {n} videos - {m} older entries stay on this device and are not shown.").replace("{n}", cap10059).replace("{m}", heldN10059)\n'
          '      : lib.hist.length > cap10059\n'
          '        ? T("History holds the last {n} videos - older ones are dropped, except the {k} you kept.").replace("{n}", cap10059).replace("{k}", kept10059)\n'
          '        : T("History holds the last {n} videos - older ones are dropped.").replace("{n}", cap10059);')

N_CALL = 'if (ul === histList) { histCapNote10059(); histOlderMark395(); }'

N_HOOK = ('window.__vpHistCapNote10059 = histCapNote10059;\n'
          '  /* Round %s (w31): a row that is on screen only because the word reached past the cap says so on itself, in the\n'
          '     list, where the row is. Nothing is marked when the cap is drawing its own rows. */\n'
          '  function histOlderMark395() {\n'
          '    if (!histList) return;\n'
          '    Array.prototype.forEach.call(histList.querySelectorAll(".hist-older-395"), function (m) { if (m.parentNode) m.parentNode.removeChild(m); });\n'
          '    if (typeof libSearchOn5638 !== "function" || !libSearchOn5638()) return;\n'
          '    var heldM395 = histHeldIds395();\n'
          '    Array.prototype.forEach.call(histList.querySelectorAll("li[data-vid]"), function (li) {\n'
          '      var idM395 = li.getAttribute("data-vid");\n'
          '      if (!idM395 || !heldM395[idM395]) return;\n'
          '      var m = document.createElement("span"); m.className = "hist-older-395";\n'
          '      m.style.cssText = "margin-left:6px;font-size:11px;opacity:.75";\n'
          '      m.textContent = T("older entry"); li.appendChild(m);\n'
          '    });\n'
          '  }\n'
          '  window.__vpHeldMark395 = histOlderMark395;\n'
          '  /* Round %s (w31): the crossing above, in one place - paint the library again only when the box crosses between\n'
          '     empty and a word, and only when there is something set aside to draw. The paint is deferred so it cannot re-enter\n'
          '     the pass that asked for it, and a box that had focus keeps it. */\n'
          '  var histHeldPainted395 = "plain";\n'
          '  function histHeldPaint395(hasWord) {\n'
          '    var stH395 = hasWord ? "word" : "plain";\n'
          '    if (stH395 === histHeldPainted395) return;\n'
          '    histHeldPainted395 = stH395;\n'
          '    if (!histHeld395.length) return;\n'
          '    var hadFocus395 = document.activeElement === libSearch;\n'
          '    setTimeout(function () {\n'
          '      try { renderLib(); } catch (eH395) {}\n'
          '      if (hadFocus395) { try { libSearch.focus(); } catch (eF395) {} }\n'
          '    }, 0);\n'
          '  }\n'
          '  window.__vpHeldPaint395 = histHeldPaint395;\n'
          '  /* Round %s (w31): a row only counts as set aside while the store still holds it. The size chip writes the list\n'
          '     back after it trims, so the rows it deleted are gone from the store - and the line must stop counting them\n'
          '     (measured: after the chip took the store from 400 to 100 the line still said 300 older entries stay on this\n'
          '     device). This reads the store once per save and keeps only the rows that are still in it. */\n'
          '  function histHeldPrune395() {\n'
          '    if (!histHeld395.length) return;\n'
          '    var stH395 = null;\n'
          '    try { stH395 = JSON.parse(localStorage.getItem(LIB_KEY) || "null"); } catch (eP395) { stH395 = null; }\n'
          '    if (!stH395 || !Array.isArray(stH395.hist)) return;\n'
          '    var liveH395 = {}; stH395.hist.forEach(function (x) { if (x && x.id) liveH395[x.id] = 1; });\n'
          '    histHeld395 = histHeld395.filter(function (x) { return x && x.id && liveH395[x.id]; });\n'
          '  }\n'
          '  window.__vpHeldPrune395 = histHeldPrune395;') % (NUM, NUM, NUM)

N_SAVE = ('    var ok = saveLibInner();\n'
          '    /* Round %s (w31): a save is the moment rows leave the store, so it is the moment the rows set aside are\n'
          '       re-checked against it. */\n'
          '    if (ok && typeof histHeldPrune395 === "function") histHeldPrune395();') % NUM

N_SEARCH = ('function applyLibSearch() {\n'
            '    if (!libSearch) return;\n'
            '    var qNow = libSearch.value.trim();\n'
            '    /* Round %s (w31): the history list draws the rows the cap holds, and with a word in the box it also draws the\n'
            '       rows the cap set aside, so the word can reach them. That drawn set only changes when the box goes from empty\n'
            '       to a word or back, and typing alone repaints nothing (measured: the row was in the store and the list never\n'
            '       drew it), so the crossing is where the history list is painted again. */\n'
            '    if (typeof histHeldPaint395 === "function") histHeldPaint395(!!qNow);') % NUM

N_TR = (A_TR + '\n'
        '   "History holds the last {n} videos - {m} older entries stay on this device and are not shown.": '
        '["इतिहास में आखिरी {n} वीडियो ही दिखते हैं - {m} पुरानी प्रविष्टियाँ इस डिवाइस पर रहती हैं और नहीं दिखतीं.", '
        '"ઇતિહાસમાં છેલ્લા {n} વિડિયો જ દેખાય છે - {m} જૂની એન્ટ્રીઓ આ ડિવાઇસ પર રહે છે અને દેખાતી નથી."],\n'
        '   "older entry": ["पुरानी प्रविष्टि", "જૂની એન્ટ્રી"],')


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    # The bundle is the one the tree's own page names: after a landing has moved the base, git ls-files still lists the
    # bundle the commit before it carried, and patching that name reads a file the tree no longer has.
    html_now = read('index.html')
    named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html_now)
    if not named:
        raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
    s = read(old)
    pairs = [
        ('lib declaration', A_LIB, N_LIB),
        ('load trim', A_LOAD, N_LOAD),
        ('cap max hook', A_CAPMAX, N_CAPMAX),
        ('histView head', A_VIEW, N_VIEW),
        ('cap note early return', A_EARLY, N_EARLY),
        ('cap note sentence', A_TERN, N_TERN),
        ('fillList hook', A_CALL, N_CALL),
        ('cap note export', A_HOOK, N_HOOK),
        ('translation entry', A_TR, N_TR),
        ('applyLibSearch head', A_SEARCH, N_SEARCH),
        ('saveLib head', A_SAVE, N_SAVE),
    ]
    for name, anchor, _new in pairs:
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    for name, anchor, new in pairs:
        s = s.replace(anchor, new, 1)
    for path_, anchor_, new_ in ((G_13743, A_13743, N_13743), (G_10059, A_10059, N_10059)):
        t_ = read(path_)
        if t_.count(anchor_) != 1:
            raise SystemExit('round %s: %s does not carry its sentence once (%d)' % (NUM, path_, t_.count(anchor_)))
        write(path_, t_.replace(anchor_, new_ % NUM, 1))
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    html = read('index.html')
    if html.count('src="%s"' % old) != 1:
        raise SystemExit('round %s: index.html does not name %s once' % (NUM, old))
    write('index.html', html.replace('src="%s"' % old, 'src="%s"' % name))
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
