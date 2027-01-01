#!/usr/bin/env python3
"""Round 16591 (w2): save-all-undo-removes-the-saved-rows."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16618'
G = 'tests/round16618-save-all-undo-keeps-its-own-list.browser.cjs'
PREP = 'scripts/prep-module-16618.py'
MARK = 'Round 16618'

NOTE_L = '''          /* Round ROUNDNNN (w2): this Undo put the old list back in memory and said "Watch later restored", but the save
             under it merged the two videos it had just added straight back in - this tab had written them a moment ago, so
             the merge read them as another tab's rows. Measured at 390x844 on the base: after Undo Watch later still held
             [vid01, vid00, vid02] and a reload showed the same three. The rows the Undo takes back are marked dropped
             before the save, the shape every other library removal uses, and a refused save clears the marks again. */'''

NOTE_F = '''          /* Round ROUNDNNN (w2): same shape as the Save all to Watch later Undo beside it - this one put the old list back
             in memory and said "Favourites restored", but the save under it merged the two videos it had just added back in.
             Measured at 390x844 on the base: after Undo favourites still held [vid00, vid02, vid01] and a reload showed the
             same three. The rows the Undo takes back are marked dropped before the save. */'''

NOTE_R = """    /* Round ROUNDNNN (w2): a video saved again a moment after an Undo went missing - the Undo marks the rows it took
       back dropped for fifteen seconds, and the mark is keyed by the video id, so the next Save all's rows were filtered
       out of the store while its note said they were saved. Measured at 390x844: Save all to Watch later, Undo, then Save
       all to favourites left favourites holding only the row it had. The drop mark on the rows a save adds is cleared
       before the save - the person is asking for them again, and a revive here would outrank the next Undo's mark. */"""

HUNKS = [["the list-scoped drop marks the merge reads", "  function libDropClear7472(ids) { for (var iC7472 = 0; iC7472 < (ids || []).length; iC7472++) { delete libDropped7472[ids[iC7472]]; } }", "  function libDropClear7472(ids) { for (var iC7472 = 0; iC7472 < (ids || []).length; iC7472++) { delete libDropped7472[ids[iC7472]]; } }\n  /* Round ROUNDNNN (w2): a drop mark was keyed by the video id alone, so an Undo in one list took the same videos out of\n     every list for fifteen seconds - measured at 390x844: Save all to Watch later, Undo, then Save all to favourites of the\n     same three videos said \"2 videos saved to favourites\" and the store kept none of them. A removal a list makes marks\n     itself here, keyed by that list as well, and the merge reads that mark for its own list only. The id-only marks the\n     rest of the app writes are still read everywhere, so nothing else changes. */\n  var libDroppedList7472 = {};\n  function libDropListKey7472(listD, idD) { return 'L:' + listD + ':' + idD; }\n  function libDropMarkList7472(listD, idsD) { for (var iL = 0; iL < (idsD || []).length; iL++) { if (idsD[iL]) libDroppedList7472[libDropListKey7472(listD, idsD[iL])] = Date.now(); } }\n  function libDropListClear7472(listD, idsD) { for (var iCl = 0; iCl < (idsD || []).length; iCl++) { if (idsD[iCl]) delete libDroppedList7472[libDropListKey7472(listD, idsD[iCl])]; } }\n  function libDroppedListFresh7472(listD, idD) { var atDl = libDroppedList7472[libDropListKey7472(listD, idD)]; return typeof atDl === \"number\" && Date.now() - atDl < 15000; }\n  /* The stored and broadcast payload carries both kinds of mark in one map, so a key that names a list goes to the list\n     map and every other key is the id-only mark it always was. */\n  function libDropListTake7472(keysD) {\n    for (var iT = 0; iT < (keysD || []).length; iT++) {\n      var keyT = keysD[iT];\n      if (typeof keyT !== \"string\" || !keyT) continue;\n      if (keyT.indexOf('L:') === 0) libDroppedList7472[keyT] = Date.now();\n      else libDropped7472[keyT] = Date.now();\n    }\n  }"], ["the payload carries the list marks too", "    Object.keys(libDropped7472).forEach(function (idD7472) { if (nowD7472 - libDropped7472[idD7472] < 15000) outD7472[idD7472] = libDropped7472[idD7472]; });", "    Object.keys(libDropped7472).forEach(function (idD7472) { if (nowD7472 - libDropped7472[idD7472] < 15000) outD7472[idD7472] = libDropped7472[idD7472]; });\n    Object.keys(libDroppedList7472).forEach(function (keyD7472) { if (nowD7472 - libDroppedList7472[keyD7472] < 15000) outD7472[keyD7472] = libDroppedList7472[keyD7472]; });"], ["the merge knows which list it is merging", "function libMergeList7472(storedList, baseList, curList, clearedSince7472) {", "function libMergeList7472(storedList, baseList, curList, clearedSince7472, listKey7472) {"], ["the unchanged-tab branch honours the list mark", "      return kept7472.filter(function (x) { return !(x && x.id && libDroppedFresh7472(x.id)); });", "      return kept7472.filter(function (x) { return !(x && x.id && (libDroppedFresh7472(x.id) || (listKey7472 && libDroppedListFresh7472(listKey7472, x.id)))); });"], ["the union honours the list mark", "    return ids.filter(function (id) { return !libDroppedFresh7472(id); }).map(function (id) {", "    return ids.filter(function (id) { return !(libDroppedFresh7472(id) || (listKey7472 && libDroppedListFresh7472(listKey7472, id))); }).map(function (id) {"], ["the queue merge names its list", "libMergeList7472(stored7472.queue, libBase7472.queue, lib.queue, clearedSince7472(\"queue\"))", "libMergeList7472(stored7472.queue, libBase7472.queue, lib.queue, clearedSince7472(\"queue\"), \"queue\")"], ["the favourites merge names its list", "libMergeList7472(stored7472.favs, libBase7472.favs, lib.favs, clearedSince7472(\"favs\"))", "libMergeList7472(stored7472.favs, libBase7472.favs, lib.favs, clearedSince7472(\"favs\"), \"favs\")"], ["the Watch later merge names its list", "libMergeList7472(stored7472.later, libBase7472.later, lib.later, clearedSince7472(\"later\"))", "libMergeList7472(stored7472.later, libBase7472.later, lib.later, clearedSince7472(\"later\"), \"later\")"], ["the history merge names its list", "libMergeList7472(stored7472.hist, libBase7472.hist, lib.hist, clearedSince7472(\"hist\"))", "libMergeList7472(stored7472.hist, libBase7472.hist, lib.hist, clearedSince7472(\"hist\"), \"hist\")"], ["the broadcast queue merge names its list", "libMergeList7472(o.queue, base7472.queue, lib.queue)", "libMergeList7472(o.queue, base7472.queue, lib.queue, null, \"queue\")"], ["the broadcast favourites merge names its list", "libMergeList7472(o.favs, base7472.favs, lib.favs)", "libMergeList7472(o.favs, base7472.favs, lib.favs, null, \"favs\")"], ["the broadcast Watch later merge names its list", "libMergeList7472(o.later, base7472.later, lib.later)", "libMergeList7472(o.later, base7472.later, lib.later, null, \"later\")"], ["the broadcast history merge names its list", "libMergeList7472(o.hist, base7472.hist, lib.hist)", "libMergeList7472(o.hist, base7472.hist, lib.hist, null, \"hist\")"], ["the save reads both kinds of stored mark", "if (stored7472 && stored7472.dropped7472 && typeof stored7472.dropped7472 === \"object\") libDropMark7472(Object.keys(stored7472.dropped7472));", "if (stored7472 && stored7472.dropped7472 && typeof stored7472.dropped7472 === \"object\") libDropListTake7472(Object.keys(stored7472.dropped7472));"], ["the broadcast reads both kinds of mark", "if (o.dropped7472 && typeof o.dropped7472 === \"object\") libDropMark7472(Object.keys(o.dropped7472));", "if (o.dropped7472 && typeof o.dropped7472 === \"object\") libDropListTake7472(Object.keys(o.dropped7472));"], ["the Watch later Undo marks its own list", "          libDropMark7472(goneL16591);", "          libDropMarkList7472('later', goneL16591);"], ["the Watch later Undo clears its own list on a refused save", "          if (okL16591 === false) goneL16591.forEach(function (idL) { if (libDropped7472) delete libDropped7472[idL]; });", "          if (okL16591 === false) libDropListClear7472('later', goneL16591);"], ["the favourites Undo takes its rows back out of the store", "T(\"videos saved to favourites\"), function () { lib.favs = snapF; saveLib(); renderLib(); }, T(\"Favourites restored\"));", "T(\"videos saved to favourites\"), function () {\n          /* Round ROUNDNNN (w2): this Undo put the old list back in memory and said \"Favourites restored\", but the save\n             under it merged the videos it had just added straight back in. Measured at 390x844 on the base: after Undo\n             favourites still held [vid00, vid02, vid01] and a reload showed the same three. The rows the Undo takes back\n             are marked dropped for this list before the save, so the merge lets them go and no other list loses them. */\n          var keepF16618 = {}; snapF.forEach(function (xF) { keepF16618[xF.id] = 1; });\n          var goneF16618 = lib.favs.filter(function (xF) { return !keepF16618[xF.id]; }).map(function (xF) { return xF.id; });\n          lib.favs = snapF;\n          libDropMarkList7472('favs', goneF16618);\n          var okF16618 = saveLib(); renderLib();\n          if (okF16618 === false) {\n            libDropListClear7472('favs', goneF16618);\n            window.toastFail9064(T(\"Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.\"));\n          }\n        }, T(\"Favourites restored\"));"]]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAxNjAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlLCBzYXZlcyB0aGUgcXVldWUgdG8gZmF2b3VyaXRlcywg
cHJlc3NlcyBVbmRvLCBzYXZlcyB0aGUgc2FtZSB2aWRlb3MgdG8gV2F0Y2gKLy8gbGF0ZXIgb24gdGhlIHNhbWUgcGFnZSwgYW5k
IGJvb3RzIG9uY2UgbW9yZSB0byByZWFkIGJvdGggbGlzdHMgYWZ0ZXIgdGhlIHJlbG9hZC4KLy8gUnVuOiBub2RlIHRlc3RzL3Jv
dW5kMTY2MTgtc2F2ZS1hbGwtdW5kby1rZWVwcy1pdHMtb3duLWxpc3QuYnJvd3Nlci5janMKLy8gUm91bmQgMTY2MTggKHcyKTog
dGhlIFVuZG8gdW5kZXIgIlNhdmUgYWxsIHRvIGZhdm91cml0ZXMiIHB1dCB0aGUgb2xkIGxpc3QgYmFjayBpbiBtZW1vcnkgYW5k
IHNhaWQgIkZhdm91cml0ZXMKLy8gcmVzdG9yZWQiLCBidXQgdGhlIHNhdmUgdW5kZXIgaXQgbWVyZ2VkIHRoZSB2aWRlb3MgaXQg
aGFkIGp1c3QgYWRkZWQgc3RyYWlnaHQgYmFjayBpbi4gTWVhc3VyZWQgYXQgMzkweDg0NCBvbiB0aGUgYmFzZToKLy8gYWZ0ZXIg
VW5kbyBmYXZvdXJpdGVzIHN0aWxsIGhlbGQgW3ZpZDAwLCB2aWQwMiwgdmlkMDFdIGFuZCBhIHJlbG9hZCBzaG93ZWQgdGhlIHNh
bWUgdGhyZWUuIEFuZCB0aGUgbWFyayBhIHJlbW92YWwgd3JpdGVzCi8vIGlzIGtleWVkIGJ5IHRoZSB2aWRlbyBpZCBhbG9uZSwg
c28gdGhlIHNhbWUgVW5kbyB0b29rIHRob3NlIHZpZGVvcyBvdXQgb2YgZXZlcnkgbGlzdCBmb3IgZmlmdGVlbiBzZWNvbmRzIC0g
YSBTYXZlIGFsbCB0bwovLyBXYXRjaCBsYXRlciBzdHJhaWdodCBhZnRlciBpdCBzYWlkICIyIHZpZGVvcyBzYXZlZCB0byBXYXRj
aCBsYXRlciIgYW5kIHRoZSBzdG9yZSBrZXB0IG5vbmUgb2YgdGhlbS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3Nl
cnQvc3RyaWN0Jyk7Cgpwcm9jZXNzLmNoZGlyKF9fZGlybmFtZSArICcvLi4nKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNz
LmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVp
Z2h0OiA4NDQgfSk7CiAgYXdhaXQgcC5hZGRJbml0U2NyaXB0KCgpID0+IHsKICAgIHRyeSB7CiAgICAgIGlmICghbG9jYWxTdG9y
YWdlLmdldEl0ZW0oJ3ZwLWd1YXJkLXNlZWRlZCcpKSB7CiAgICAgICAgT2JqZWN0LmtleXMobG9jYWxTdG9yYWdlKS5mb3JFYWNo
KChrKSA9PiB7IGlmIChrLmluZGV4T2YoJ3ZwLScpID09PSAwKSBsb2NhbFN0b3JhZ2UucmVtb3ZlSXRlbShrKTsgfSk7CiAgICAg
ICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLWd1YXJkLXNlZWRlZCcsICcxJyk7CiAgICAgICAgbG9jYWxTdG9yYWdlLnNldEl0
ZW0oJ3ZwLXRvdXIudjEnLCAnMScpOwogICAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3Ry
aW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAgICAgICBsb2Nh
bFN0b3JhZ2Uuc2V0SXRlbSgndnAtcGxheWxpc3RzLnYxJywgSlNPTi5zdHJpbmdpZnkoW10pKTsKICAgICAgICBsb2NhbFN0b3Jh
Z2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsKICAgICAgICAgIHF1ZXVlOiBbCiAgICAgICAgICAg
IHsgaWQ6ICd2aWQwMGFiY2RlZicsIHRpdGxlOiAnUTAnLCB0czogMSB9LAogICAgICAgICAgICB7IGlkOiAndmlkMDFhYmNkZWYn
LCB0aXRsZTogJ1ExJywgdHM6IDIgfSwKICAgICAgICAgICAgeyBpZDogJ3ZpZDAyYWJjZGVmJywgdGl0bGU6ICdRMicsIHRzOiAz
IH0KICAgICAgICAgIF0sCiAgICAgICAgICBoaXN0OiBbXSwKICAgICAgICAgIGxhdGVyOiBbXSwKICAgICAgICAgIGZhdnM6IFt7
IGlkOiAndmlkMDFhYmNkZWYnLCB0aXRsZTogJ1ExJyB9XQogICAgICAgIH0pKTsKICAgICAgfQogICAgfSBjYXRjaCAoZSkge30K
ICB9KTsKICBjb25zdCByZWFkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBsaWIgPSBKU09OLnBhcnNlKGxv
Y2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1saWJyYXJ5LnYxJykgfHwgJ3t9Jyk7CiAgICBjb25zdCB0ID0gZG9jdW1lbnQuZ2V0RWxl
bWVudEJ5SWQoJ3ZwVG9hc3QnKTsKICAgIHJldHVybiB7CiAgICAgIGxhdGVyOiAobGliLmxhdGVyIHx8IFtdKS5tYXAoKHgpID0+
IHguaWQpLnNvcnQoKSwKICAgICAgZmF2czogKGxpYi5mYXZzIHx8IFtdKS5tYXAoKHgpID0+IHguaWQpLnNvcnQoKSwKICAgICAg
dG9hc3Q6IHQgPyB0LnRleHRDb250ZW50LnRyaW0oKS5zbGljZSgwLCAxNjApIDogJycKICAgIH07CiAgfSk7CiAgY29uc3QgcHJl
c3NVbmRvID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Zw
VG9hc3QnKTsKICAgIGNvbnN0IGIgPSB0ICYmIFsuLi50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2J1dHRvbiwgW3JvbGU9ImJ1dHRvbiJd
JyldCiAgICAgIC5maW5kKChlKSA9PiAvdW5kby9pLnRlc3QoKGUudGV4dENvbnRlbnQgfHwgJycpICsgKGUuZ2V0QXR0cmlidXRl
KCdhcmlhLWxhYmVsJykgfHwgJycpKSAmJiAhZS5kaXNhYmxlZCk7CiAgICBpZiAoIWIpIHJldHVybiAnbm8gY2hpcCc7CiAgICBi
LmNsaWNrKCk7CiAgICByZXR1cm4gJ3VuZG8nOwogIH0pOwogIGNvbnN0IHRocmVlID0gWyd2aWQwMGFiY2RlZicsICd2aWQwMWFi
Y2RlZicsICd2aWQwMmFiY2RlZiddOwogIGNvbnN0IG9uZSA9IFsndmlkMDFhYmNkZWYnXTsKCiAgYXdhaXQgYm9vdCgpOwogIGF3
YWl0IHAud2FpdEZvclRpbWVvdXQoMTYwMCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IHRyeSB7IHdpbmRvdy52cEV4cGFu
ZFNlY3Rpb24oJ2xpYnJhcnknKTsgfSBjYXRjaCAoZSkge30gfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogIGNv
bnN0IHN0YXJ0ID0gYXdhaXQgcmVhZCgpOwogIGFzc2VydC5kZWVwRXF1YWwoc3RhcnQuZmF2cywgb25lLCAndGhlIGd1YXJkIHN0
YXJ0cyB3aXRoIG9uZSBmYXZvdXJpdGUsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoc3RhcnQuZmF2cykpOwogIGFzc2VydC5kZWVw
RXF1YWwoc3RhcnQubGF0ZXIsIFtdLCAndGhlIGd1YXJkIHN0YXJ0cyB3aXRoIGFuIGVtcHR5IFdhdGNoIGxhdGVyLCBnb3QgJyAr
IEpTT04uc3RyaW5naWZ5KHN0YXJ0LmxhdGVyKSk7CgogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBiID0gZG9jdW1l
bnQuZ2V0RWxlbWVudEJ5SWQoJ3F1ZXVlVG9GYXZCdG4nKTsgaWYgKGIpIGIuY2xpY2soKTsgfSk7CiAgYXdhaXQgcC53YWl0Rm9y
VGltZW91dCg5MDApOwogIGNvbnN0IGZhdmVkID0gYXdhaXQgcmVhZCgpOwogIGFzc2VydC5kZWVwRXF1YWwoZmF2ZWQuZmF2cywg
dGhyZWUsICdTYXZlIGFsbCBhZGRzIHRoZSB0d28gcXVldWUgdmlkZW9zIHRoYXQgd2VyZSBub3QgZmF2b3VyaXRlcywgZ290ICcg
KyBKU09OLnN0cmluZ2lmeShmYXZlZC5mYXZzKSk7CiAgYXNzZXJ0Lm1hdGNoKGZhdmVkLnRvYXN0LCAvMiB2aWRlb3Mgc2F2ZWQg
dG8gZmF2b3VyaXRlcy8sICd0aGUgbm90ZSBjb3VudHMgdGhlIHR3byBpdCBzYXZlZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShm
YXZlZC50b2FzdCkpOwoKICBhc3NlcnQuZXF1YWwoYXdhaXQgcHJlc3NVbmRvKCksICd1bmRvJywgJ3RoZSBmYXZvdXJpdGVzIG5v
dGUgb2ZmZXJzIFVuZG8nKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDEyMDApOwogIGNvbnN0IHVuZG9uZSA9IGF3YWl0IHJl
YWQoKTsKICBhc3NlcnQubWF0Y2godW5kb25lLnRvYXN0LCAvRmF2b3VyaXRlcyByZXN0b3JlZC8sICd0aGUgVW5kbyBzYXlzIHRo
ZSBsaXN0IGlzIGJhY2ssIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkodW5kb25lLnRvYXN0KSk7CiAgYXNzZXJ0LmRlZXBFcXVhbCh1
bmRvbmUuZmF2cywgb25lLCAnVW5kbyBsZWF2ZXMgZmF2b3VyaXRlcyB3aXRoIHRoZSByb3cgaXQgaGFkIGJlZm9yZSB0aGUgc2F2
ZSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeSh1bmRvbmUuZmF2cykpOwoKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3Qg
YiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdxdWV1ZVRvTGF0ZXJCdG4nKTsgaWYgKGIpIGIuY2xpY2soKTsgfSk7CiAgYXdh
aXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwogIGNvbnN0IHBhcmtlZCA9IGF3YWl0IHJlYWQoKTsKICBhc3NlcnQuZGVlcEVxdWFs
KHBhcmtlZC5sYXRlciwgdGhyZWUsICd0aGUgVW5kbyBvZiBmYXZvdXJpdGVzIGxlYXZlcyBXYXRjaCBsYXRlciBmcmVlIHRvIHRh
a2UgdGhlIHNhbWUgdmlkZW9zLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHBhcmtlZC5sYXRlcikpOwogIGFzc2VydC5tYXRjaChw
YXJrZWQudG9hc3QsIC8zIHZpZGVvcyBzYXZlZCB0byBXYXRjaCBsYXRlci8sICdhbmQgaXRzIG5vdGUgY291bnRzIHRoZSB0aHJl
ZSBpdCBzYXZlZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShwYXJrZWQudG9hc3QpKTsKCiAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0
VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1h
aW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiA5MDAwMCB9KS5jYXRjaCgoKSA9PiB7fSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91
dCgxNDAwKTsKICBjb25zdCBhZnRlciA9IGF3YWl0IHJlYWQoKTsKICBhc3NlcnQuZGVlcEVxdWFsKGFmdGVyLmZhdnMsIG9uZSwg
J2Zhdm91cml0ZXMgc3RheSBhcyB0aGUgVW5kbyBsZWZ0IHRoZW0gYWZ0ZXIgYSByZWxvYWQsIGdvdCAnICsgSlNPTi5zdHJpbmdp
ZnkoYWZ0ZXIuZmF2cykpOwogIGFzc2VydC5kZWVwRXF1YWwoYWZ0ZXIubGF0ZXIsIHRocmVlLCAnYW5kIHRoZSB2aWRlb3Mgc2F2
ZWQgdG8gV2F0Y2ggbGF0ZXIgYXJlIHN0aWxsIHRoZXJlIGFmdGVyIGEgcmVsb2FkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFm
dGVyLmxhdGVyKSk7CiAgY29uc29sZS5sb2coJ1BBU1MgdGhlIFNhdmUgYWxsIFVuZG8gdGFrZXMgaXRzIG93biBsaXN0IGJhY2sg
d2l0aG91dCB0YWtpbmcgdGhlIHNhbWUgdmlkZW9zIG91dCBvZiB0aGUgb3RoZXIgbGlzdCcpOwp9KTsK
"""


def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8', newline='') as fh:
        return fh.read()


def write(p, t):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


base = os.environ.get('VP_BASE') or (ARG if re.fullmatch(r'[0-9a-f]{40}', ARG) else '') or run(['git', 'rev-parse', 'HEAD']).strip()
named = re.findall(r'app-1\.[0-9a-f]{10}\.js', run(['git', 'show', base + ':index.html']))
if len(named) != 1:
    sys.exit('prep: the base page names %d app-1 bundles' % len(named))
base1 = named[0]
onbase = run(['git', 'ls-tree', base, '--name-only']).split()
strays = [f for f in onbase if re.fullmatch(r'app-1\.[0-9a-f]{10}\.js', f) and f != base1]
if strays:
    sys.exit('prep: the base carries app-1 bundle(s) the page does not name: ' + ', '.join(strays))

for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-1\.[0-9a-f]{10}\.js', f) and f != base1 and f not in onbase:
        os.remove(os.path.join(ROOT, f))
        print('prep: swept a leftover bundle ' + f)
write('index.html', run(['git', 'show', base + ':index.html']))
write('scripts/bundles.manifest', run(['git', 'show', base + ':scripts/bundles.manifest']))

if MARK in run(['git', 'show', base + ':' + base1]):
    cur = base1
    print('prep: the tree already carries the change')
else:
    s = run(['git', 'show', base + ':' + base1])
    for what, anchor, repl in HUNKS:
        if s.count(anchor) != 1:
            sys.exit('prep: the %s anchor appears %d times' % (what, s.count(anchor)))
        s = s.replace(anchor, repl.replace('ROUNDNNN', N), 1)
    raw = s.encode('utf-8')
    new_name = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    with open(os.path.join(ROOT, new_name), 'wb') as fh:
        fh.write(raw)
    if new_name != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    write('index.html', read('index.html').replace(base1, new_name))
    man = read('scripts/bundles.manifest')
    write('scripts/bundles.manifest', man.replace('%s %s' % (base1, base1.split('.')[1]), '%s %s' % (new_name, new_name.split('.')[1])))
    subprocess.run(['node', '--check', os.path.join(ROOT, new_name)], cwd=ROOT, check=True)
    cur = A1.search(read('index.html')).group(0)
    print('prep: save-all-undo-keeps-its-own-list (%s -> %s)' % (base1, cur))

write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())

try:
    _self = os.path.abspath(__file__)
    _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as _e:
    print('prep: could not write itself into the tree: ' + str(_e))

FILES = ['index.html', cur, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
