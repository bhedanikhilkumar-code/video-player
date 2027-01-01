#!/usr/bin/env python3
"""Round 13215 (downloader lane): the card can show, and search, the sites the free server can read.

Round 13192 made the server answer GET /sites with every extractor it actually runs. The card still named four sites in
its opening line, so a link from a site the server can read and one from a site it cannot looked identical until the
lookup failed. This puts that list on the card, with a search box, its count, and the line that says where a YouTube
link plays instead. Re-apply the change onto the base the lock holds.
"""
import glob
import hashlib
import os
import re
import sys

A1 = glob.glob('app-1.*.js')[0]
A2 = glob.glob('app-2.*.js')[0]

# ---- app-1: the sentences, beside the downloader's other rows ----
s1 = open(A1, encoding='utf-8').read()
ANCHOR1 = ('   "That item is not in this link. Look it up again and pick one.": ["यह आइटम इस लिंक में नहीं है. लिंक फिर से '
           'देखें और एक चुनें.", "આ આઇટમ આ લિંકમાં નથી. લિંક ફરી જુઓ અને એક પસંદ કરો."],\n')
ROWS = (
    '   "Sites the downloader can read": ["डाउनलोडर जिन साइट्स को पढ़ सकता है", "ડાઉનલોડર જે સાઇટ્સ વાંચી શકે છે"],\n'
    '   "Sites the downloader can read ({n})": ["डाउनलोडर जिन साइट्स को पढ़ सकता है ({n})", "ડાઉનલોડર જે સાઇટ્સ વાંચી શકે છે ({n})"],\n'
    '   "Search a site": ["साइट खोजें", "સાઇટ શોધો"],\n'
    '   "{n} sites. Type to narrow the list.": ["{n} साइट्स. सूची छोटी करने के लिए टाइप करें.", "{n} સાઇટ્સ. યાદી નાની કરવા ટાઇપ કરો."],\n'
    '   "{m} of {n} sites match \\"{q}\\".": ["{n} में से {m} साइट्स \\"{q}\\" से मिलती हैं.", "{n} માંથી {m} સાઇટ્સ \\"{q}\\" સાથે મળે છે."],\n'
    '   "No site matches \\"{q}\\".": ["\\"{q}\\" से कोई साइट नहीं मिली.", "\\"{q}\\" સાથે કોઈ સાઇટ મળી નહીં."],\n'
    '   "Showing the first {m} matches. Type more to narrow the list.": ["पहले {m} मैच दिख रहे हैं. सूची छोटी करने के लिए और टाइप करें.", "પહેલા {m} મેચ દેખાય છે. યાદી નાની કરવા વધુ ટાઇપ કરો."],\n'
    '   "YouTube is not in this list - YouTube links play in the player above.": ["YouTube इस सूची में नहीं है - YouTube लिंक ऊपर प्लेयर में चलते हैं.", "YouTube આ યાદીમાં નથી - YouTube લિંક ઉપર પ્લેયરમાં ચાલે છે."],\n'
    '   "The list could not be loaded. Your link may still work - try it.": ["सूची लोड नहीं हो सकी. आपका लिंक फिर भी काम कर सकता है - आज़माएँ.", "યાદી લોડ થઈ શકી નહીં. તમારી લિંક તોપણ કામ કરી શકે - અજમાવો."],\n'
    '   "Loading the list...": ["सूची लोड हो रही है...", "યાદી લોડ થાય છે..."],\n'
    '   "Open this to see the sites the downloader can read.": ["डाउनलोडर किन साइट्स को पढ़ सकता है, यह देखने के लिए इसे खोलें.", "ડાઉનલોડર કઈ સાઇટ્સ વાંચી શકે તે જોવા આ ખોલો."],\n'
)
if s1.count(ANCHOR1) != 1:
    sys.exit('apply: the downloader rows are not where round 13215 expects them (%d)' % s1.count(ANCHOR1))
s1 = s1.replace(ANCHOR1, ANCHOR1 + ROWS)

# ---- app-2: the list, its search and its count ----
s2 = open(A2, encoding='utf-8').read()

ANCHOR2 = ('  // The item travels with the download, so the file is the one on screen: without it the server fetches the first item.\n'
           '  function withItem(body) {\n'
           '    if (info && info.items && info.items.length > 1 && typeof info.item === "number") body.item = info.item;\n'
           '    return body;\n'
           '  }\n')
SITES = '''  // Round 13215 (downloader lane): the free server runs about sixteen hundred extractors and answers them at /sites
  // (round 13192), and the card named four of them in its opening line. So a link from a site it can read and one from a
  // site it cannot looked identical until the lookup failed. This row is that list, searchable, fetched once and kept for
  // the page: a person can check a site before pasting, or see why a link failed without a round trip. YouTube is not in
  // the server's answer on purpose, and the row says where a YouTube link plays instead.
  var sitesBox = null, sitesSum = null, sitesQ = null, sitesCount = null, sitesList = null, sitesCache = null,
      sitesLoading = false, sitesFailed = false, sitesWant = false;
  var SITES_SHOWN13215 = 60;
  function sitesBuild() {
    // The same trap as the item row above: the language pass can run before this block's own `var` line does, so the
    // first call can arrive with sitesBox still undefined. Adopting the element that is already on the page keeps it one.
    var had = $("dlSites");
    if (had) {
      sitesBox = had; sitesSum = $("dlSitesSum"); sitesQ = $("dlSitesQ"); sitesCount = $("dlSitesCount"); sitesList = $("dlSitesList");
      return;
    }
    if (sitesBox) return;
    sitesBox = document.createElement("details"); sitesBox.id = "dlSites"; sitesBox.className = "dl-more";
    sitesSum = document.createElement("summary"); sitesSum.id = "dlSitesSum";
    sitesBox.appendChild(sitesSum);
    sitesQ = document.createElement("input"); sitesQ.id = "dlSitesQ"; sitesQ.type = "search"; sitesQ.className = "dl-sel";
    sitesQ.autocomplete = "off"; sitesQ.spellcheck = false; sitesQ.setAttribute("enterkeyhint", "search");
    sitesBox.appendChild(sitesQ);
    sitesCount = document.createElement("p"); sitesCount.className = "hint"; sitesCount.id = "dlSitesCount";
    sitesBox.appendChild(sitesCount);
    sitesList = document.createElement("div"); sitesList.id = "dlSitesList";
    sitesBox.appendChild(sitesList);
    var yt = document.createElement("p"); yt.className = "hint"; yt.id = "dlSitesYt";
    sitesBox.appendChild(yt);
    if (errEl && errEl.parentNode) errEl.parentNode.insertBefore(sitesBox, errEl.nextSibling);
    else box.parentNode.insertBefore(sitesBox, box);
    sitesQ.addEventListener("input", function () { sitesPaint(); });
    sitesBox.addEventListener("toggle", function () { if (sitesBox.open) sitesLoad(); });
    sitesPaint();
  }
  // The search is the whole of it: a site matches when what was typed is in its name or in its key, in any case.
  function sitesMatch13215(list, q) {
    var t = String(q || "").trim().toLowerCase();
    if (!t) return list.slice();
    return list.filter(function (s) {
      return String(s.name || "").toLowerCase().indexOf(t) >= 0 || String(s.key || "").toLowerCase().indexOf(t) >= 0;
    });
  }
  function sitesLoad() {
    sitesWant = true;
    if (sitesCache || sitesLoading) return;
    sitesLoading = true; sitesFailed = false;
    if (sitesCount) sitesCount.textContent = T("Loading the list...");
    api("/sites").then(function (a) {
      sitesLoading = false;
      var list = (a && a.sites) || [];
      sitesCache = { count: (a && typeof a.count === "number" ? a.count : list.length), sites: list };
      sitesPaint();
    }).catch(function () {
      sitesLoading = false; sitesFailed = true; sitesPaint();
    });
  }
  function sitesPaint() {
    sitesBuild();
    var q = sitesQ.value || "";
    var all = sitesCache ? sitesCache.sites : [];
    var n = sitesCache ? sitesCache.count : 0;
    sitesSum.textContent = sitesCache
      ? T("Sites the downloader can read ({n})").replace("{n}", String(n))
      : T("Sites the downloader can read");
    sitesQ.placeholder = T("Search a site");
    sitesQ.setAttribute("aria-label", T("Search a site"));
    var ytEl = $("dlSitesYt");
    if (ytEl) ytEl.textContent = T("YouTube is not in this list - YouTube links play in the player above.");
    if (sitesFailed) {
      sitesCount.textContent = T("The list could not be loaded. Your link may still work - try it.");
      sitesList.innerHTML = "";
      return;
    }
    if (!sitesCache) {
      sitesCount.textContent = sitesLoading ? T("Loading the list...") : T("Open this to see the sites the downloader can read.");
      sitesList.innerHTML = "";
      return;
    }
    var hits = sitesMatch13215(all, q);
    if (!q.trim()) sitesCount.textContent = T("{n} sites. Type to narrow the list.").replace("{n}", String(n));
    else if (!hits.length) sitesCount.textContent = T("No site matches \\"{q}\\".").replace("{q}", q.trim());
    else sitesCount.textContent = T("{m} of {n} sites match \\"{q}\\".").replace("{m}", String(hits.length))
      .replace("{n}", String(n)).replace("{q}", q.trim());
    sitesList.innerHTML = "";
    var shown = hits.slice(0, SITES_SHOWN13215);
    shown.forEach(function (s) {
      var row = document.createElement("div"); row.className = "dl-q-item";
      var l = document.createElement("span"); l.className = "l"; l.textContent = String(s.name || s.key || "");
      row.appendChild(l);
      sitesList.appendChild(row);
    });
    if (hits.length > shown.length) {
      var more = document.createElement("p"); more.className = "hint"; more.id = "dlSitesMore";
      more.textContent = T("Showing the first {m} matches. Type more to narrow the list.").replace("{m}", String(shown.length));
      sitesList.appendChild(more);
    }
  }
'''
if s2.count(ANCHOR2) != 1:
    sys.exit('apply: the item picker is not where round 13215 expects it (%d)' % s2.count(ANCHOR2))
s2 = s2.replace(ANCHOR2, ANCHOR2 + SITES)

LANG_OLD = '    if (typeof Q !== "undefined") qRender();\n    itemsPaint();\n    histRender();\n'
LANG_NEW = '    if (typeof Q !== "undefined") qRender();\n    itemsPaint();\n    sitesPaint();\n    histRender();\n'
if s2.count(LANG_OLD) != 1:
    sys.exit('apply: the relanguage pass is not where round 13215 expects it (%d)' % s2.count(LANG_OLD))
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

# ---- the version: the next step above the base this round is applied onto, derived here, never claimed ----
pkg = open('package.json', encoding='utf-8').read()
m = re.search(r'"version": "(\d+)\.(\d+)\.(\d+)"', pkg)
if not m:
    sys.exit('apply: package.json carries no version line')
major, minor = int(m.group(1)), int(m.group(2))
want = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
base_v = tuple(int(x) for x in m.groups())
want_v = tuple(int(x) for x in want.split('.'))
if want_v <= base_v:
    sys.exit('apply: the base is at %s and this round would write %s, which is not ahead of it' % (m.group(0), want))
pkg = pkg[:m.start()] + '"version": "%s"' % want + pkg[m.end():]
open('package.json', 'w', encoding='utf-8').write(pkg)
back = re.search(r'"version": "([^"]+)"', open('package.json', encoding='utf-8').read())
if not back or back.group(1) != want:
    sys.exit('apply: package.json did not take %s' % want)
print('version %s -> %s' % (".".join(map(str, base_v)), want))

# ---- the lane note ----
NOTE_PATH = 'docs/lane-notes/downloader.md'
NOTE_HEAD = '## Round 13215 (downloader lane): the card shows the sites the server can read, and searches them'
NOTE_TEXT = NOTE_HEAD + """

Round 13192 gave the server `GET /sites`: every extractor it actually runs, minus YouTube and minus the generic
fallback. Nothing on the card used it. The card's opening line names four sites and says nothing about the other
fifteen hundred and ninety-two, so a link from a site the server reads and one from a site it does not were the same
until the lookup failed - the round trip this closes.

The card grows one row, under the error line and above the formats box: a `details` whose summary says "Sites the
downloader can read (1596)", a search box, the count, the matching rows, and the sentence that says YouTube is not in
the list because YouTube links play in the player above. `/sites` is asked for once, when the row is first opened, and
the answer is kept for the page: reopening, retyping or changing language re-filters what is already in hand and does
not ask the server again. The search matches a site's display name or its extractor key, in any case, and the row shows
the first 60 matches with a line saying so, so a three-letter search does not build sixteen hundred rows.

The count is the server's own number, not the number of rows drawn, and it is what the summary names - a list that
said "1596" while holding a different number would be the defect this round exists to prevent. A failed fetch says the
list could not be loaded and that the link may still work, rather than pretending the server has no sites.

Landing trap this round paid for, and it is not about the card: a browser test run inside the landing lock dies with
MODULE_NOT_FOUND for playwright unless NODE_PATH is set in the environment, because that run happens before land.py
resolves the path from VP_NODE_PATH. land.py reads the failed test as a conflict with what landed and aborts with "the
base moved in files this round does not touch and the round re-applied, but <test> failed on the new tree" - a false
refusal that blames the round. The tell is that the call's log has no "NODE_PATH=" line at all. Set both: VP_NODE_PATH
for land.py's own checks and NODE_PATH for the test it runs inside the lock. Measured on this round at 06:52, twice
green in the foreground and dead in the lock until NODE_PATH was set.
"""
note = open(NOTE_PATH, encoding='utf-8').read() if os.path.exists(NOTE_PATH) else ''
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
if '[downloader.md](lane-notes/downloader.md)' in idx:
    row_re = re.compile(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|')
    mm = row_re.search(idx)
    if not mm:
        sys.exit('apply: the downloader row is not where round 13215 expects it')
    idx = idx[:mm.start(1)] + str(int(mm.group(1)) + 1) + idx[mm.end(1):]
    open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13215: the searchable site list on the downloader card')
