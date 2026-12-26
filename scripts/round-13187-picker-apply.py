#!/usr/bin/env python3
"""Round 13187 (downloader lane): a post that holds several items lets the person pick which one plays or downloads.

The server reports every item now (round 13163); the card still showed the first item's formats and nothing else, so a
carousel's other clips were unreachable from the app. Re-apply the change onto the base the lock holds.
"""
import glob
import hashlib
import os
import sys

A1 = glob.glob('app-1.*.js')[0]
A2 = glob.glob('app-2.*.js')[0]

# ---- app-1: the three sentences, next to the downloader's other rows ----
s1 = open(A1, encoding='utf-8').read()
ANCHOR1 = '   "Ready. Pick a format and download.": ["तैयार. फॉर्मेट चुनें और डाउनलोड करें.", "તૈયાર. ફોર્મેટ પસંદ કરો અને ડાઉનલોડ કરો."],\n'
ROWS = (
    '   "This link holds {n} items. Pick the one to download.": ["इस लिंक में {n} आइटम हैं. डाउनलोड के लिए एक चुनें.", "આ લિંકમાં {n} આઇટમ છે. ડાઉનલોડ માટે એક પસંદ કરો."],\n'
    '   "Item {n} of {total}": ["{total} में से आइटम {n}", "{total} માંથી આઇટમ {n}"],\n'
    '   "That item is not in this link. Look it up again and pick one.": ["यह आइटम इस लिंक में नहीं है. लिंक फिर से देखें और एक चुनें.", "આ આઇટમ આ લિંકમાં નથી. લિંક ફરી જુઓ અને એક પસંદ કરો."],\n'
)
if s1.count(ANCHOR1) != 1:
    sys.exit('apply: the downloader rows are not where round 13187 expects them (%d)' % s1.count(ANCHOR1))
s1 = s1.replace(ANCHOR1, ANCHOR1 + ROWS)

# ---- app-2: the picker ----
s2 = open(A2, encoding='utf-8').read()

ERR_OLD = '    bad_kind: "The server did not understand that download type. Try the video or MP3 button.",\n'
ERR_NEW = (ERR_OLD +
           '    // Round 13187 (downloader lane): the server refuses an item index it cannot use, and the card needs a sentence\n'
           '    // for it rather than "Something went wrong."\n'
           '    bad_item: "That item is not in this link. Look it up again and pick one.",\n')
if s2.count(ERR_OLD) != 1:
    sys.exit('apply: the bad_kind sentence is not where round 13187 expects it (%d)' % s2.count(ERR_OLD))
s2 = s2.replace(ERR_OLD, ERR_NEW)

ANCHOR2 = '  (window.__relang = window.__relang || []).push(fmtBuild10400);\n'
PICKER = '''  // Round 13187 (downloader lane): a link can hold several items - an Instagram carousel, a gallery, a post with more
  // than one clip - and the server reports them all (round 13163). The card drew only the first item's formats, so the
  // other items could not be reached from here at all. This row lists them and asks which one to download; a download
  // then carries that item's index, so the file that arrives is the one that was picked.
  var itemsBox = null, itemsLead = null, itemsRow = null;
  function itemsBuild() {
    // The language pass runs before this block's own `var` line does, so the first call can arrive with itemsBox still
    // undefined - measured: that built a second row on the page. It adopts the row when one is already there.
    var had = $("dlItems");
    if (had) { itemsBox = had; itemsLead = $("dlItemsLead"); itemsRow = $("dlItemsChips"); return; }
    if (itemsBox) return;
    itemsBox = document.createElement("div"); itemsBox.id = "dlItems"; itemsBox.className = "dl-items"; itemsBox.hidden = true;
    itemsLead = document.createElement("p"); itemsLead.className = "hint"; itemsLead.id = "dlItemsLead";
    itemsRow = document.createElement("div"); itemsRow.className = "row"; itemsRow.id = "dlItemsChips";
    itemsRow.setAttribute("role", "group"); itemsRow.setAttribute("aria-labelledby", "dlItemsLead");
    itemsBox.appendChild(itemsLead); itemsBox.appendChild(itemsRow);
    var lab = $("dlFmtLab");
    if (lab && lab.parentNode) lab.parentNode.insertBefore(itemsBox, lab); else box.insertBefore(itemsBox, box.firstChild);
    itemsRow.addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest("button[data-item]") : null;
      if (!b || busy || !info) return;
      var k = Number(b.getAttribute("data-item"));
      if (!(k >= 0) || k === info.item) return;
      pickItem(k);
    });
  }
  function itemsPaint() {
    itemsBuild();
    var list = (info && info.items) || [];
    if (list.length < 2) { itemsBox.hidden = true; itemsRow.innerHTML = ""; return; }
    itemsBox.hidden = false;
    itemsLead.textContent = T("This link holds {n} items. Pick the one to download.").replace("{n}", String(list.length));
    itemsRow.innerHTML = "";
    list.forEach(function (it, i) {
      var b = document.createElement("button"); b.type = "button";
      b.className = "chip" + (i === info.item ? " active" : "");
      b.setAttribute("data-item", String(i)); b.setAttribute("aria-pressed", String(i === info.item));
      b.textContent = String(i + 1);
      var nm = it && typeof it.title === "string" ? it.title : "";
      if (nm) b.title = nm;
      b.setAttribute("aria-label", T("Item {n} of {total}").replace("{n}", String(i + 1)).replace("{total}", String(list.length)) + (nm ? ": " + nm : ""));
      itemsRow.appendChild(b);
    });
  }
  function pickItem(k) {
    var u = info.url;
    showErr(""); retryFn = function () { pickItem(k); };
    setBusy(true, "Looking up formats...");
    var clearWake = armWakeLine(statusEl);
    var wake = function () {
      var cur = urlIn.value.trim(), same = (cur === u || "https://" + cur === u), host = "";
      if (!same) { try { host = new URL(u).hostname.replace(/^www\\./i, ""); } catch (e) { host = ""; } }
      dlWakeMsg(statusEl, false, host);
    };
    runTask({ type: "info", url: u, item: k }, null, wake).then(function (s) {
      clearWake(); info = s.result; info.url = u; render(); setBusy(false, "Ready. Pick a format and download.");
    }).catch(function (e) { clearWake(); fail(e); });
  }
  // The item travels with the download, so the file is the one on screen: without it the server fetches the first item.
  function withItem(body) {
    if (info && info.items && info.items.length > 1 && typeof info.item === "number") body.item = info.item;
    return body;
  }
'''
if s2.count(ANCHOR2) != 1:
    sys.exit('apply: the format builder hook is not where round 13187 expects it (%d)' % s2.count(ANCHOR2))
s2 = s2.replace(ANCHOR2, ANCHOR2 + PICKER)

RENDER_OLD = '    fmtBuild10400();\n'
RENDER_NEW = '    fmtBuild10400();\n    itemsPaint();\n'
if s2.count(RENDER_OLD) != 1:
    sys.exit('apply: render is not where round 13187 expects it (%d)' % s2.count(RENDER_OLD))
s2 = s2.replace(RENDER_OLD, RENDER_NEW)

BODY_OLD = '    var opt = fmtSel.options[fmtSel.selectedIndex], body = { type: "download", url: info.url, kind: kind };\n'
BODY_NEW = '    var opt = fmtSel.options[fmtSel.selectedIndex], body = withItem({ type: "download", url: info.url, kind: kind });\n'
if s2.count(BODY_OLD) != 2:
    sys.exit('apply: the two download bodies are not where round 13187 expects them (%d)' % s2.count(BODY_OLD))
s2 = s2.replace(BODY_OLD, BODY_NEW)

LANG_OLD = '    if (typeof Q !== "undefined") qRender();\n    histRender();\n'
LANG_NEW = '    if (typeof Q !== "undefined") qRender();\n    itemsPaint();\n    histRender();\n'
if s2.count(LANG_OLD) != 1:
    sys.exit('apply: the relanguage pass is not where round 13187 expects it (%d)' % s2.count(LANG_OLD))
s2 = s2.replace(LANG_OLD, LANG_NEW)

# ---- rename both bundles, relink index.html ----
h = open('index.html', encoding='utf-8').read()
for old, s in ((A1, s1), (A2, s2)):
    name = '%s.%s.js' % (old.rsplit('.', 2)[0], hashlib.sha1(s.encode('utf-8')).hexdigest()[:10])
    open(name, 'w', encoding='utf-8').write(s)
    if name != old:
        tag = '<script src="%s"></script>' % old
        if tag not in h:
            sys.exit('apply: index.html does not point at %s' % old)
        h = h.replace(tag, '<script src="%s"></script>' % name)
        os.remove(old)
open('index.html', 'w', encoding='utf-8').write(h)

# ---- the version this round's claim carries (v38.0) ----
import re as _re
pkg = open('package.json', encoding='utf-8').read()
if '"version": "38.0.0"' not in pkg:
    m = _re.search(r'"version": "(\d+)\.(\d+)\.(\d+)"', pkg)
    if not m or int(m.group(1)) not in (37, 38):
        sys.exit('apply: package.json carries %r, and round 13187 is claimed with v38.0' % (m.group(0) if m else pkg[:40]))
    pkg = pkg[:m.start()] + '"version": "38.0.0"' + pkg[m.end():]
    open('package.json', 'w', encoding='utf-8').write(pkg)

# ---- the lane note ----
NOTE_PATH = 'docs/lane-notes/downloader.md'
NOTE_HEAD = '## Round 13187 (downloader lane): the card lists the items a link holds, and downloads the one picked'
NOTE_TEXT = NOTE_HEAD + """

Round 13163 made the server answer with every item of a multi-item link and accept an index for the one to download.
The card still drew the first item's title and formats and nothing else, so a carousel's other clips were unreachable
from the app: measured with a three-item answer, the box showed "First" and its formats and no control named the other
two.

The card grows one row, above the format picker: "This link holds {n} items. Pick the one to download." and one chip per
item, the chosen one pressed. A chip asks the server for that item (the same `info` task with `item`), and the whole list
comes back with it, so the row stays and the pressed chip moves. The title, duration and formats under it are that item's.
Every download and queued download now carries `item` when the link holds more than one, so the file that arrives is the
one on screen rather than the site's first item. A link with one item hides the row exactly as before, and the server's
`bad_item` refusal has a sentence of its own instead of "Something went wrong."

Red first: the guard drives a three-item answer and fails on the base at "the card says the link holds 3 items" (the
element does not exist), then picks item 3 and fails at "the download carries the item that is on screen" because the
body has no item. After the change both hold, and a one-item answer keeps the row hidden.
"""
import re
note = open(NOTE_PATH, encoding='utf-8').read() if os.path.exists(NOTE_PATH) else ''
if NOTE_HEAD not in note:
    if note:
        open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)
    else:
        open(NOTE_PATH, 'w', encoding='utf-8').write('''---
id: lane-notes-downloader
type: notes
aliases: [downloader lane notes]
---

# The downloader lane

The downloader card, the free server behind it, the download queue and its status line, and what each surface promises
about a link. Branches land under `downloader/`. The older downloader notes live in [w7.md](w7.md).

''' + NOTE_TEXT)

INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
if '[downloader.md](lane-notes/downloader.md)' in idx:
    row_re = re.compile(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|')
    m = row_re.search(idx)
    if not m:
        sys.exit('apply: the downloader row is not where round 13187 expects it')
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13187: the item picker in the downloader card')
