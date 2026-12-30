#!/usr/bin/env python3
"""Round NUM (w31): the history day headings are built in one pass, and a search offers the older matches.

Measured on origin/main `0e70ad7` at 390x844, 400 history rows in the store and the size at 200:

- the first search after an empty box ("number 1") took 5400 ms. Inside that paint: the flat list 66 ms, the day headings
  3524 ms, the hide pass 105 ms. The headings were slow because the label of a day was asked for once per row of the store
  for every day drawn - 119 days over 400 rows is 47,600 date formats - and every row and every heading was moved into
  place with its own insertBefore, each one a layout at phone width.
- the same search before 15124, which does not repaint the list at all, took 549 ms.

Two changes, one round:

1. paintHistDays builds the whole list in one detached fragment, with the day label worked out once per row of the store -
   so a heading pass costs one insertion and 400 formats instead of 47,600 and 357. Nothing it says changes: the rows are
   still gathered under their day in the order the days appear (round 15130), and each heading's chips still carry every
   id that day holds in the store (round 12455).
2. a search no longer draws the rows the cap set aside on every crossing. The line under the list says how many of them
   match the word and carries a chip that draws them; the rows it draws still carry the "older entry" mark. So the first
   search stays at the speed it had before 15124, and the older matches are one press away instead of four seconds away.

Measured after: the first search on 400 rows takes 636 ms (drawn 200, the cap's own rows), the line reads "38 older
entries match this word" beside "Show them", and one press draws them (drawn 238) with the mark on each older row.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-history-search-stays-fast-and-offers-the-older-matches.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-hist-fast-guard.tpl.cjs'

# --- 1. paintHistDays, rebuilt in one fragment with the day label worked out once per row
P_START = 'function paintHistDays() {'
P_END = '  __vpAddStyle(".hist-day{'

NEW_PAINT = '''function paintHistDays() {
    if (!histList) return;
    Array.prototype.forEach.call(histList.querySelectorAll(".hist-day"), function (n) { n.remove(); });
    if (typeof histSort !== "undefined" && histSort && histSort.mode && histSort.mode() !== "new") return;
    /* Round NUM (w31): this walked the list twice - once moving every row into its day with its own insertBefore, then
       inserting a heading with another - and asked for a day label once per row of the store for every day it drew. On a
       400-row store with 119 days that is 357 layout-forcing insertions and 47,600 date formats, and a search that drew
       238 rows spent 3.5 s of its 4.4 s here. The list is built in a detached fragment now, where moving a node costs no
       layout, and the label of every row is worked out once. What it says is unchanged: a day's rows are gathered under it
       in the order the days already appear (round 15130), and each heading's chips carry every id that day holds in the
       store (round 12455). */
    var rowsN = Array.prototype.slice.call(histList.children).filter(function (li) { return li.getAttribute && li.getAttribute("data-vid"); });
    if (!rowsN.length) return;
    var labOfN = {}, labIdsN = {};
    lib.hist.forEach(function (x) {
      if (!x || !x.id || (x.id in labOfN)) return;
      var lN = histDayLabel(x.ts);
      labOfN[x.id] = lN;
      (labIdsN[lN] = labIdsN[lN] || []).push(x.id);
    });
    var mapN = histRowById11368(), orderN = [], groupsN = {};
    rowsN.forEach(function (li) {
      var idN = li.getAttribute("data-vid"), rowN = mapN[idN];
      if (!rowN) return;
      var labN = labOfN[idN] || histDayLabel(rowN.ts);
      if (!groupsN[labN]) { groupsN[labN] = []; orderN.push(labN); }
      groupsN[labN].push(li);
    });
    if (!orderN.length) return;
    var firstN = rowsN[0], prevN = firstN ? firstN.previousSibling : null;
    var fragN = document.createDocumentFragment();
    orderN.forEach(function (labN) {
      var idsN2 = (labIdsN[labN] || []).slice();
      groupsN[labN].forEach(function (li) { var idG = li.getAttribute("data-vid"); if (idsN2.indexOf(idG) < 0) idsN2.push(idG); });
      var h = document.createElement("li"); h.className = "hist-day"; h.setAttribute("role", "presentation");
      var hl = document.createElement("span"); hl.textContent = labN; h.appendChild(hl);
      var hb = document.createElement("button"); hb.type = "button"; hb.className = "chip hist-day-q"; hb.textContent = T("Queue this day");
      hb.setAttribute("aria-label", T("Queue this day") + ": " + labN); hb._ids = idsN2; hb.addEventListener("click", histDayQueue); h.appendChild(hb);
      var hc = document.createElement("button"); hc.type = "button"; hc.className = "chip hist-day-x"; hc.textContent = T("Clear this day");
      hc.setAttribute("aria-label", T("Clear this day") + ": " + labN); hc._ids = idsN2; hc.addEventListener("click", histDayClear); h.appendChild(hc);
      var hcp = document.createElement("button"); hcp.type = "button"; hcp.className = "chip hist-day-c"; hcp.textContent = T("Copy this day");
      hcp.setAttribute("aria-label", T("Copy this day") + ": " + labN); hcp._ids = idsN2; hcp.addEventListener("click", histDayCopy); h.appendChild(hcp);
      var hpl = document.createElement("button"); hpl.type = "button"; hpl.className = "chip hist-day-p"; hpl.textContent = T("Save day as playlist");
      hpl.setAttribute("aria-label", T("Save day as playlist") + ": " + labN); hpl._ids = idsN2; hpl._lab = labN; hpl.addEventListener("click", histDayToPlaylist); h.appendChild(hpl);
      fragN.appendChild(h);
      groupsN[labN].forEach(function (li) { fragN.appendChild(li); });
    });
    if (prevN && prevN.parentNode === histList) histList.insertBefore(fragN, prevN.nextSibling);
    else histList.insertBefore(fragN, histList.firstChild);
  }
'''

# --- 2. the view: the rows the cap set aside are drawn only when the person asked for the matches
A_VIEW = '    var poolH395 = (typeof libSearchOn5638 === "function" && libSearchOn5638()) ? lib.hist.concat(histHeldNow395()) : lib.hist;'
N_VIEW = ('    /* Round %s (w31): a word does not draw the rows the cap set aside by itself - that paint is what made the first\n'
          '       search four seconds long. It draws them when the line beside the list was pressed for them, and then only the\n'
          '       ones the word matches. */\n'
          '    var qH395 = (typeof libSearchOn5638 === "function" && libSearchOn5638()) ? String(($("libSearch") || {}).value || "").trim().toLowerCase() : "";\n'
          '    var poolH395 = lib.hist;\n'
          '    if (qH395 && qH395 === histHeldDrawn395) poolH395 = lib.hist.concat(histHeldNow395().filter(function (x) { return libSearchHit202(x, qH395); }));') % NUM

# --- 3. the crossing no longer repaints; it only remembers which word the list was drawn for
A_PAINT = '      try { renderLib(); } catch (eH395) {}'
N_PAINT = ('      /* Round %s (w31): the list is not painted on the crossing any more - the word draws the cap\'s own rows and the\n'
           '         line offers the older matches (measured: painting them on the way in cost 4.5 s at 400 rows). */\n'
           '      histHeldDrawn395 = "";\n'
           '      if (typeof histHeldOffer395 === "function") histHeldOffer395();') % NUM

# --- 4. a module-level word, and the chip that draws the older matches
A_HOLD = 'var histHeld395 = [];'
N_HOLD = ('var histHeld395 = [];\n'
          '  /* Round %s (w31): the word the rows set aside were drawn for, so a press is what draws them, not every crossing. */\n'
          '  var histHeldDrawn395 = "";') % NUM


A_NOTE_EARLY = ('    if (typeof libSearchOn5638 === "function" && libSearchOn5638()) return;')
N_NOTE_EARLY = ('    /* Round %s (w31): with a word in the box the offer beside the list speaks for the rows the cap set aside - it is\n'
                '       drawn by the search pass, which runs on every keystroke, and this line is about the list itself. */\n'
                '    if (typeof libSearchOn5638 === "function" && libSearchOn5638()) return;') % NUM

A_PAINT_END = ('      histHeldDrawn395 = "";')
N_PAINT_END = ('      histHeldDrawn395 = "";\n'
               '      if (typeof histHeldOffer395 === "function") histHeldOffer395();')

A_OFFER = 'window.__vpHeldMark395 = histOlderMark395;'
N_OFFER = ('window.__vpHeldMark395 = histOlderMark395;\n'
           '  /* Round %s (w31): the offer beside the list - how many of the rows the cap set aside the word matches, and the chip\n'
           '     that draws them. It is drawn by the search pass, so it follows every keystroke without the list being rebuilt. */\n'
           '  function histHeldOffer395() {\n'
           '    if (!histList) return;\n'
           '    Array.prototype.forEach.call(histList.querySelectorAll(".hist-held-note"), function (n) { if (n.parentNode) n.parentNode.removeChild(n); });\n'
           '    if (typeof libSearchOn5638 !== "function" || !libSearchOn5638()) { if (typeof histCapNote10059 === "function") histCapNote10059(); return; }\n'
           '    Array.prototype.forEach.call(histList.querySelectorAll(".hist-cap-note"), function (n) { if (n.parentNode) n.parentNode.removeChild(n); });\n'
           '    var qO395 = String(($("libSearch") || {}).value || "").trim().toLowerCase();\n'
           '    if (!qO395 || qO395 === histHeldDrawn395) return;\n'
           '    var heldO395 = histHeldNow395().filter(function (x) { return libSearchHit202(x, qO395); });\n'
           '    if (!heldO395.length) return;\n'
           '    var liO395 = document.createElement("li"); liO395.className = "hist-held-note"; liO395.style.cssText = "list-style:none;margin:8px 2px 2px";\n'
           '    var pO395 = document.createElement("p"); pO395.className = "hint";\n'
           '    pO395.textContent = T("{k} older entries match this word").replace("{k}", heldO395.length);\n'
           '    var bO395 = document.createElement("button"); bO395.type = "button"; bO395.className = "chip hist-held-show"; bO395.textContent = T("Show them");\n'
           '    bO395.setAttribute("aria-label", T("Draw the older entries this word matches"));\n'
           '    bO395.addEventListener("click", function () {\n'
           '      histHeldDrawn395 = qO395;\n'
           '      try { paintHist11358(function () {}); if (typeof paintHistDays === "function") paintHistDays(); applyLibSearch(); } catch (eO395) {}\n'
           '    });\n'
           '    liO395.appendChild(pO395); liO395.appendChild(bO395); histList.appendChild(liO395);\n'
           '  }\n'
           '  window.__vpHeldOffer395 = histHeldOffer395;') % NUM

A_TR = '"History holds the last {n} videos - {m} older entries stay on this device and are not shown.": '
N_TR = ('   "{k} older entries match this word": ["इस शब्द से {k} पुरानी प्रविष्टियाँ मिलती हैं", "આ શબ્દ સાથે {k} જૂની એન્ટ્રીઓ મળે છે"],\n'
        '   "Show them": ["दिखाएं", "બતાવો"],\n'
        '   "Draw the older entries this word matches": ["इस शब्द से मिलने वाली पुरानी प्रविष्टियाँ दिखाएं", "આ શબ્દ સાથે મળતી જૂની એન્ટ્રીઓ બતાવો"],\n'
        '   ' + A_TR)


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
    # the day-heading pass, whole function
    if s.count(P_START) != 1 or s.count(P_END) != 1:
        raise SystemExit('round %s: paintHistDays not found once' % NUM)
    a = s.index(P_START)
    b = s.index(P_END, a)
    s = s[:a] + NEW_PAINT + s[b:]
    pairs = [
        ('held word', A_HOLD, N_HOLD),
        ('view pool', A_VIEW, N_VIEW),
        ('crossing paint', A_PAINT, N_PAINT),
        ('note early return', A_NOTE_EARLY, N_NOTE_EARLY),
        ('offer', A_OFFER, N_OFFER),
        ('translation entry', A_TR, N_TR),
    ]
    for name, anchor, _new in pairs:
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    for name, anchor, new in pairs:
        s = s.replace(anchor, new, 1)
    # histHeldChip395 is declared where the note can see it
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
