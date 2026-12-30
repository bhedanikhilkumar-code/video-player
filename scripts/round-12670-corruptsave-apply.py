#!/usr/bin/env python3
"""Round N (worker 19): a recovered copy can be saved before it is cleared.

The storage card tells a person that a recovered copy is the only copy of data the app could not read, that a backup does not
include it, and to copy it out first - and the row offered only Clear. The advice named a way out that did not exist.

Measured on the tree that carries the sentence: the recovered-copy row's only chip is "Clear", aria "Clear Recovered copy
(vp-corrupt-vp-notes.v1)". It now also carries "Save a copy", which downloads the stored bytes exactly, and no other row does.
"""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must('        var cl = document.createElement("button"); cl.type = "button"; cl.className = "chip";',
     '        // Round N (worker 19): a recovered copy is the only copy of data the app could not read, the backup does not carry\n'
     '        // it, and the card says so - but the row offered only Clear, so the sentence told the person to copy it out with no\n'
     '        // way to do it. The bytes are downloaded exactly as stored, before any second tap.\n'
     '        var saveCopyN = null;\n'
     '        if (it[0].indexOf("vp-corrupt-") === 0) {\n'
     '          saveCopyN = document.createElement("button"); saveCopyN.type = "button"; saveCopyN.className = "chip";\n'
     '          saveCopyN.style.cssText = "align-self:start;margin-top:3px";\n'
     '          saveCopyN.textContent = T("Save a copy");\n'
     '          saveCopyN.setAttribute("aria-label", T("Save a copy of {k}").replace("{k}", it[0]));\n'
     '          saveCopyN.addEventListener("click", function () {\n'
     '            var rawN = ""; try { rawN = String(localStorage.getItem(it[0]) || ""); } catch (eRawN) { rawN = ""; }\n'
     '            try {\n'
     '              var aN = document.createElement("a");\n'
     '              aN.href = URL.createObjectURL(new Blob([rawN], { type: "text/plain" }));\n'
     '              aN.download = "video-player-recovered-" + it[0].replace(/^vp-corrupt-/, "").replace(/[^A-Za-z0-9._-]/g, "_") + ".txt";\n'
     '              document.body.appendChild(aN); aN.click(); aN.remove();\n'
     '              setTimeout(function () { URL.revokeObjectURL(aN.href); }, 4000);\n'
     '              toast(T("Recovered copy saved as a text file"));\n'
     '            } catch (eSaveN) { window.toastFail9064(T("Could not save that copy - the browser would not make the file.")); }\n'
     '          });\n'
     '        }\n'
     '        var cl = document.createElement("button"); cl.type = "button"; cl.className = "chip";',
     'the clear chip')

must('        r.appendChild(cell9463); r.appendChild(cl);',
     '        r.appendChild(cell9463); if (saveCopyN) r.appendChild(saveCopyN); r.appendChild(cl);',
     'the row assembly')

must('  (function () {\n    var card = $("storageCard298"), rows = $("storageRows298"), hint = $("storageHint298"), sum = $("storageSum298");',
     '  // Round N (worker 19): the words the recovered-copy row\'s new chip needs, in both languages.\n'
     '  Object.assign(TR_MSG, {\n'
     '    "Save a copy": ["\\u090f\\u0915 \\u0915\\u0949\\u092a\\u0940 \\u0938\\u0947\\u0935 \\u0915\\u0930\\u0947\\u0902", "\\u0a8f\\u0a95 \\u0aa8\\u0a95\\u0ab2 \\u0ab8\\u0abe\\u0a9a\\u0ab5\\u0acb"],\n'
     '    "Save a copy of {k}": ["\\u0907\\u0938\\u0915\\u0940 \\u0915\\u0949\\u092a\\u0940 \\u0938\\u0947\\u0935 \\u0915\\u0930\\u0947\\u0902: {k}", "\\u0a86\\u0aa8\\u0ac0 \\u0aa8\\u0a95\\u0ab2 \\u0ab8\\u0abe\\u0a9a\\u0ab5\\u0acb: {k}"],\n'
     '    "Recovered copy saved as a text file": ["\\u0930\\u093f\\u0915\\u0935\\u0930 \\u0915\\u0940 \\u0917\\u0908 \\u0915\\u0949\\u092a\\u0940 \\u091f\\u0947\\u0915\\u094d\\u0938\\u094d\\u091f \\u092b\\u093c\\u093e\\u0907\\u0932 \\u092e\\u0947\\u0902 \\u0938\\u0947\\u0935 \\u0939\\u094b \\u0917\\u0908.", "\\u0ab0\\u0abf\\u0a95\\u0ab5\\u0ab0 \\u0a95\\u0ab0\\u0ac7\\u0ab2\\u0ac0 \\u0aa8\\u0a95\\u0ab2 \\u0a9f\\u0ac7\\u0a95\\u0acd\\u0ab8\\u0acd\\u0a9f \\u0aab\\u0abe\\u0a87\\u0ab2\\u0aae\\u0abe\\u0a82 \\u0ab8\\u0abe\\u0a9a\\u0ab5\\u0abe\\u0a88."],\n'
     '    "Could not save that copy - the browser would not make the file.": ["\\u0935\\u0939 \\u0915\\u0949\\u092a\\u0940 \\u0938\\u0947\\u0935 \\u0928\\u0939\\u0940\\u0902 \\u0939\\u094b \\u0938\\u0915\\u0940 - \\u092c\\u094d\\u0930\\u093e\\u0909\\u091c\\u093c\\u0930 \\u0928\\u0947 \\u092b\\u093c\\u093e\\u0907\\u0932 \\u0928\\u0939\\u0940\\u0902 \\u092c\\u0928\\u093e\\u0908.", "\\u0a8f \\u0aa8\\u0a95\\u0ab2 \\u0ab8\\u0abe\\u0a9a\\u0ab5\\u0ac0 \\u0ab6\\u0a95\\u0abe\\u0a88 \\u0aa8\\u0ab9\\u0ac0\\u0a82 - \\u0aac\\u0acd\\u0ab0\\u0abe\\u0a89\\u0a9d\\u0ab0\\u0ac7 \\u0aab\\u0abe\\u0a87\\u0ab2 \\u0aac\\u0aa8\\u0abe\\u0ab5\\u0ac0 \\u0aa8\\u0ab9\\u0ac0\\u0a82."]\n'
     '  });\n'
     '  (function () {\n    var card = $("storageCard298"), rows = $("storageRows298"), hint = $("storageHint298"), sum = $("storageSum298");',
     'the card setup')

NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round N - a recovered copy can be saved before it is cleared"
NOTE_TEXT = NOTE_HEAD + """

The storage card says a recovered copy is the only copy of data the app could not read, that a backup does not include it, and
to copy it out first - and that row offered only Clear. The sentence named a way out that did not exist: the only route to the
bytes was a browser devtools console.

Measured: the recovered-copy row's only chip was "Clear", with the accessible name "Clear Recovered copy (vp-corrupt-vp-notes.v1)".

It carries "Save a copy" now, beside the clear chip, on recovered-copy rows and no others. It downloads the stored value exactly
as it sits on the device - not a tidied or re-serialised version - as video-player-recovered-<store>.txt, and says so when the
browser refuses to make the file.

Proved by driving it: tests/roundN-a-recovered-copy-can-be-saved-before-it-is-cleared.browser.cjs puts a truncated notes store on
the device, finds the recovered copy's row, clicks Save a copy, and asserts the downloaded file equals the stored string byte for
byte and that its name carries the store; then asserts a readable store's row has no such chip. On the tree before this round it
fails by name with the row's chips listed as Clear only.
"""
_note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(_note.rstrip('\n') + '\n\n' + NOTE_TEXT)

# The lane-note index carries each lane's section count and the total across every lane; this round appends a section, so both
# go up. Read from the tree, not assumed: other rounds land between this round's prep and its commit.
IDX_PATH = 'docs/lane-notes.md'
import re as _re
_secs = sum(1 for _line in open(NOTE_PATH, encoding='utf-8') if _line.startswith('## '))
_idx = open(IDX_PATH, encoding='utf-8').read()
_row = _re.compile(r'(\| \[w19\.md\]\(lane-notes/w19\.md\) \| )(\d+)( \|)')
_tot = _re.compile(r'(\d+)( sections in all)')
_m = _row.search(_idx)
_t = _tot.search(_idx)
if not _m or not _t:
    sys.exit('apply: the lane-note index has no w19 row or no total line to raise')
_old = int(_m.group(2))
_idx = _row.sub(lambda mm: mm.group(1) + str(_secs) + mm.group(3), _idx, count=1)
_idx = _tot.sub(lambda mm: str(int(mm.group(1)) + (_secs - _old)) + mm.group(2), _idx, count=1)
open(IDX_PATH, 'w', encoding='utf-8').write(_idx)
print('lane-note index: w19 at %d sections, total %+d' % (_secs, _secs - _old))

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)
print('applied the recovered-copy save round ->', name)
