#!/usr/bin/env python3
"""Round NUM (w31): the settings and single-list exports say what they can know, and carry a chip that copies the same file.

Measured on origin/main at 390x844: Export settings, without lists writes "Settings saved (no lists). Import this file on
another device to carry the same settings over." and Export <list> writes "200 videos saved - import this file on another
device to add them there." Both sentences are written as soon as the anchor click does not throw. With the click stubbed to
a no-op (a browser that silently blocks the download, the way Chrome refuses repeated automatic downloads) no file is
made and both cards keep claiming "saved" - the same false claim round NUM's sibling round removed from the full backup.

Two changes per path:
1. The line says the download started, not that the file was saved, and it names the chip that copies the same file:
   "Copy settings" beside the settings export, "Copy list" beside the one-list export. Both chips carry the exact bytes of
   that export file, so a blocked download still leaves the person a route to their data.
2. A start that throws (URL.createObjectURL refusing, the click throwing) is refused in words instead of claimed.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-settings-and-list-exports-name-the-chip-that-copies-them.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-export-chips-guard.tpl.cjs'

OLD_SET = '      var data = { app: full.app, version: full.version, exportedAt: full.exportedAt, settings: settingsWithoutLists27240(full.settings) };\n      var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });\n      var a = document.createElement("a"); a.href = URL.createObjectURL(blob);\n      var n = new Date(), day = n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0");\n      a.download = "video-player-settings-" + day + ".json";\n      document.body.appendChild(a); a.click(); a.remove();\n      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);\n      var msg = $("libBackupMsg"); if (msg) msg.textContent = T("Settings saved (no lists). Import this file on another device to carry the same settings over.");'
NEW_SET = '      /* Round NUM (w31): the settings export said "Settings saved (no lists)." as soon as the anchor click did not throw,\n         so a browser that silently blocks the download (no throw, no file) left a confident "saved" over an empty\n         downloads folder. The line says the download started now, names Copy settings - the chip beside this button that\n         carries the same bytes - and a start that throws is refused instead of claimed. */\n      var data = { app: full.app, version: full.version, exportedAt: full.exportedAt, settings: full.settings };\n      var text = JSON.stringify(data, null, 2);\n      window.__vpSetFileNUM = text;\n      var blob = new Blob([text], { type: "application/json" });\n      var a = document.createElement("a"), started = false;\n      try { a.href = URL.createObjectURL(blob); started = true; } catch (eUrl) { started = false; }\n      var n = new Date(), day = n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0");\n      a.download = "video-player-settings-" + day + ".json";\n      if (started) { try { document.body.appendChild(a); a.click(); a.remove(); } catch (eClick) { started = false; try { a.remove(); } catch (eRm) {} } }\n      if (started) setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);\n      var msg = $("libBackupMsg");\n      if (msg) msg.textContent = started ? T("Settings download started (no lists). Import this file on another device to carry the same settings over.") + " " + T("If no file appears, use Copy settings - it copies the same file to your clipboard.") : T("Could not save the file: this browser would not start the download. Nothing was saved - use the copy chip instead.");'
OLD_LIST = '      var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });\n      var a = document.createElement("a"); a.href = URL.createObjectURL(blob);\n      var d = new Date(), day = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");\n      a.download = "video-player-" + name + "-" + day + ".json";\n      document.body.appendChild(a); a.click(); a.remove();\n      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);\n      // Round 9787 (w2): exporting a list of one said "1 videos saved - ... add them there." The list cannot be empty here\n      // (the guard above returns), so n is at least 1 and one is the case that reads wrong.\n      var msg = $("libBackupMsg"); if (msg) msg.textContent = n + " " + T(n === 1 ? "video saved - import this file on another device to add it there." : "videos saved - import this file on another device to add them there.");'
NEW_LIST = '      /* Round NUM (w31): the same standard as the settings export. "200 videos saved" was written whenever the click did\n         not throw, so a silently blocked download left the claim standing with no file behind it. The line says the\n         download started, names Copy list beside this button, and a start that throws is refused instead of claimed. */\n      var text = JSON.stringify(data, null, 2);\n      window.__vpListFileNUM = text;\n      var blob = new Blob([text], { type: "application/json" });\n      var a = document.createElement("a"), started = false;\n      try { a.href = URL.createObjectURL(blob); started = true; } catch (eUrl) { started = false; }\n      var d = new Date(), day = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");\n      a.download = "video-player-" + name + "-" + day + ".json";\n      if (started) { try { document.body.appendChild(a); a.click(); a.remove(); } catch (eClick) { started = false; try { a.remove(); } catch (eRm) {} } }\n      if (started) setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);\n      var msg = $("libBackupMsg");\n      if (msg) msg.textContent = started ? n + " " + T(n === 1 ? "video download started - import this file on another device to add it there." : "videos download started - import this file on another device to add them there.") + " " + T("If no file appears, use Copy list - it copies the same file to your clipboard.") : T("Could not save the file: this browser would not start the download. Nothing was saved - use the copy chip instead.");'
CHIP_ANCHOR_SET = '    function paint() { btn.textContent = T("Export settings, without lists"); }'
CHIP_ANCHOR_LIST = '    if (window.__vpWnew283) window.__vpWnew283("Export just one list", "#libExpOne324");'
TR_ANCHOR = '    "Settings saved (no lists). Import this file on another device to carry the same settings over.": ["\\u0938\\u0947\\u091f\\u093f\\u0902\\u0917\\u094d\\u0938 \\u0938\\u0947\\u0935 \\u0939\\u0941\\u0908\\u0902 (\\u0932\\u093f\\u0938\\u094d\\u091f \\u0915\\u0947 \\u092c\\u093f\\u0928\\u093e). \\u0926\\u0942\\u0938\\u0930\\u0947 \\u0921\\u093f\\u0935\\u093e\\u0907\\u0938 \\u092a\\u0930 \\u0935\\u0939\\u0940 \\u0938\\u0947\\u091f\\u093f\\u0902\\u0917\\u094d\\u0938 \\u0932\\u093e\\u0928\\u0947 \\u0915\\u0947 \\u0932\\u093f\\u090f \\u092f\\u0939 \\u092b\\u093c\\u093e\\u0907\\u0932 \\u0907\\u092e\\u094d\\u092a\\u094b\\u0930\\u094d\\u091f \\u0915\\u0930\\u0947\\u0902.", "\\u0ab8\\u0ac7\\u0a9f\\u0abf\\u0a82\\u0a97\\u0acd\\u0ab8 \\u0ab8\\u0abe\\u0a9a\\u0ab5\\u0abe\\u0a88 (\\u0ab2\\u0abf\\u0ab8\\u0acd\\u0a9f \\u0ab5\\u0a97\\u0ab0). \\u0aac\\u0ac0\\u0a9c\\u0abe \\u0aa1\\u0abf\\u0ab5\\u0abe\\u0a87\\u0ab8 \\u0aaa\\u0ab0 \\u0a8f \\u0a9c \\u0ab8\\u0ac7\\u0a9f\\u0abf\\u0a82\\u0a97\\u0acd\\u0ab8 \\u0ab2\\u0abe\\u0ab5\\u0ab5\\u0abe \\u0a86 \\u0aab\\u0abe\\u0a87\\u0ab2 \\u0a87\\u0aae\\u0acd\\u0aaa\\u0acb\\u0ab0\\u0acd\\u0a9f \\u0a95\\u0ab0\\u0acb."]\n  });'
NEW_SET_CHIP = '    /* Round NUM (w31): the chip the settings line names. It copies the exact bytes of the last settings export, so a\n       download the browser swallowed still leaves a route to the file. */\n    var copySet = $("libCopySetNUM") || document.createElement("button");\n    copySet.type = "button"; copySet.className = "chip"; copySet.id = "libCopySetNUM";\n    copySet.textContent = T("Copy settings"); copySet.setAttribute("aria-label", T("Copy settings"));\n    if (!copySet.parentNode) btn.parentNode.insertBefore(copySet, btn.nextSibling);\n    copySet.addEventListener("click", function () {\n      var text = window.__vpSetFileNUM, m = $("libBackupMsg");\n      if (!text) { if (m) m.textContent = T("Nothing to copy yet - export it first, then the copy chip carries the same file."); return; }\n      function done(ok) {\n        if (m) m.textContent = ok ? T("Copied - paste it anywhere to keep it safe.") : T("Could not copy the file - this browser refused the clipboard.");\n        if (!ok && window.vpAsk) window.vpAsk(T("Copy settings"), text, { readonly: true, okLabel: T("Done") });\n      }\n      if (window.vpCopySafe) window.vpCopySafe(text, done);\n      else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });\n      else done(false);\n    });'
NEW_LIST_CHIP = '    /* Round NUM (w31): the chip the list line names, carrying the exact bytes of the last one-list export. */\n    var copyOne = $("libCopyOneNUM") || document.createElement("button");\n    copyOne.type = "button"; copyOne.className = "chip"; copyOne.id = "libCopyOneNUM";\n    copyOne.textContent = T("Copy list"); copyOne.setAttribute("aria-label", T("Copy list"));\n    if (!copyOne.parentNode) btn.parentNode.insertBefore(copyOne, btn.nextSibling);\n    copyOne.addEventListener("click", function () {\n      var text = window.__vpListFileNUM, m = $("libBackupMsg");\n      if (!text) { if (m) m.textContent = T("Nothing to copy yet - export it first, then the copy chip carries the same file."); return; }\n      function done(ok) {\n        if (m) m.textContent = ok ? T("Copied - paste it anywhere to keep it safe.") : T("Could not copy the file - this browser refused the clipboard.");\n        if (!ok && window.vpAsk) window.vpAsk(T("Copy list"), text, { readonly: true, okLabel: T("Done") });\n      }\n      if (window.vpCopySafe) window.vpCopySafe(text, done);\n      else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });\n      else done(false);\n    });'
TR_NEW = '  Object.assign(TR_MSG, {\n    "Copy settings": ["सेटिंग्स कॉपी करें", "સેટિંગ્સ કોપી કરો"],\n    "Copy list": ["लिस्ट कॉपी करें", "યાદી કોપી કરો"],\n    "Settings download started (no lists). Import this file on another device to carry the same settings over.": ["सेटिंग्स डाउनलोड शुरू हुईं (लिस्ट के बिना). दूसरे डिवाइस पर वही सेटिंग्स लाने के लिए यह फ़ाइल इम्पोर्ट करें.", "સેટિંગ્સ ડાઉનલોડ શરૂ થઈ (યાદી વગર). બીજા ડિવાઇસ પર એ જ સેટિંગ્સ લાવવા આ ફાઇલ ઇમ્પોર્ટ કરો."],\n    "If no file appears, use Copy settings - it copies the same file to your clipboard.": ["अगर फ़ाइल न दिखे तो सेटिंग्स कॉपी करें दबाएँ - वही फ़ाइल क्लिपबोर्ड पर कॉपी हो जाएगी.", "જો ફાઇલ ન દેખાય તો સેટિંગ્સ કોપી કરો દબાવો - એ જ ફાઇલ ક્લિપબોર્ડ પર કોપી થશે."],\n    "If no file appears, use Copy list - it copies the same file to your clipboard.": ["अगर फ़ाइल न दिखे तो लिस्ट कॉपी करें दबाएँ - वही फ़ाइल क्लिपबोर्ड पर कॉपी हो जाएगी.", "જો ફાઇલ ન દેખાય તો યાદી કોપી કરો દબાવો - એ જ ફાઇલ ક્લિપબોર્ડ પર કોપી થશે."],\n    "video download started - import this file on another device to add it there.": ["वीडियो डाउनलोड शुरू हुआ - यह फ़ाइल दूसरे डिवाइस पर खोलकर उसे जोड़ें.", "વીડિયો ડાઉનલોડ શરૂ થયો - આ ફાઇલ બીજા ડિવાઇસ પર ખોલીને તેને ઉમેરો."],\n    "videos download started - import this file on another device to add them there.": ["वीडियो डाउनलोड शुरू हुए - उन्हें वहाँ जोड़ने के लिए यह फ़ाइल दूसरे डिवाइस पर इम्पोर्ट करें.", "વીડિયો ડાઉનલોડ શરૂ થયા - તેને ત્યાં ઉમેરવા આ ફાઇલ બીજા ડિવાઇસ પર ઇમ્પોર્ટ કરો."],\n    "Copied - paste it anywhere to keep it safe.": ["कॉपी हो गया - सुरक्षित रखने के लिए कहीं भी पेस्ट करें.", "કોપી થયું - સુરક્ષિત રાખવા માટે ક્યાંય પેસ્ટ કરો."],\n    "Could not copy the file - this browser refused the clipboard.": ["फ़ाइल कॉपी नहीं हो सकी - ब्राउज़र ने क्लिपबोर्ड मना कर दिया.", "ફાઇલ કોપી નથઈ શકી - બ્રાઉઝરે ક્લિપબોર્ડ ના કર્યું."],\n    "Could not save the file: this browser would not start the download. Nothing was saved - use the copy chip instead.": ["फ़ाइल सेव नहीं हो सकी: ब्राउज़र ने डाउनलोड शुरू नहीं किया. कुछ सेव नहीं हुआ - कॉपी चिप दबाएँ.", "ફાઇલ સાચવાઈ નથઈ - બ્રાઉઝરે ડાઉનલોડ શરૂ ન કર્યો. કંઈ સાચવાયું નથયું - કોપી ચિપ દબાવો."],\n    "Nothing to copy yet - export it first, then the copy chip carries the same file.": ["अभी कॉपी करने को कुछ नहीं - पहले एक्सपोर्ट करें, फिर कॉपी चिप वही फ़ाइल देता है.", "હજી કોપી કરવા માટે કંઈ નથી - પહેલા એક્સપોર્ટ કરો, પછી કોપી ચિપ એ જ ફાઇલ આપે."]\n  });'


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    olds = sorted(subprocess.check_output(['git', 'ls-files', 'app-1.*.js']).decode().split())
    if len(olds) != 1:
        raise SystemExit('round %s: expected one app-1 bundle, found %r' % (NUM, olds))
    old = olds[0]
    s = read(old)
    for name, anchor in (('settings block', OLD_SET), ('list block', OLD_LIST),
                         ('settings chip anchor', CHIP_ANCHOR_SET), ('list chip anchor', CHIP_ANCHOR_LIST),
                         ('translation anchor', TR_ANCHOR)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    mset = re.search(r'exportedAt: full\.exportedAt, settings: (.+?) \};', OLD_SET)
    if not mset:
        raise SystemExit('round %s: the settings expression is not where this round expects it' % NUM)
    s = s.replace(OLD_SET, NEW_SET.replace('NUM', NUM).replace('settings: full.settings', 'settings: ' + mset.group(1)), 1)
    s = s.replace(OLD_LIST, NEW_LIST.replace('NUM', NUM), 1)
    s = s.replace(CHIP_ANCHOR_SET, CHIP_ANCHOR_SET + '\n' + NEW_SET_CHIP.replace('NUM', NUM), 1)
    s = s.replace(CHIP_ANCHOR_LIST, CHIP_ANCHOR_LIST + '\n' + NEW_LIST_CHIP.replace('NUM', NUM), 1)
    s = s.replace(TR_ANCHOR, TR_ANCHOR + '\n' + TR_NEW, 1)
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
    updated = []
    src = 'scripts/guards'
    if os.path.isdir(src):
        for f in sorted(os.listdir(src)):
            if f.endswith('.browser.cjs'):
                write(os.path.join('tests', f), read(os.path.join(src, f)))
                updated.append(os.path.join('tests', f))
    print('applied round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
    if updated:
        print('updated older guards: %s' % ' '.join(updated))
