#!/usr/bin/env python3
"""Round w17: a note on a device file is named by the file, and its row does not open a link that cannot exist."""
import glob, sys

OLD_ROW = '''        var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.style.textAlign = "left";
        b.textContent = "\\uD83D\\uDCDD " + (titleFor(id) || id) + " - " + firstLine;
        b.setAttribute("aria-label", T("Open this video and see its note") + ": " + (titleFor(id) || id));'''

NEW_ROW = '''        var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.style.textAlign = "left";
        /* Round w17: a note on a device file was listed under the store's own key - "file:fixture-30s.mp4|94872|1798311261951"
           - because titleFor() only knows links, so the fallback printed the key. The row names the file now. */
        var name381 = titleFor(id);
        if (!name381 && /^file:/.test(id)) name381 = id.replace(/^file:/, "").split("|")[0];
        b.textContent = "\\uD83D\\uDCDD " + (name381 || id) + " - " + firstLine;
        b.setAttribute("aria-label", T("Open this video and see its note") + ": " + (name381 || id));'''

OLD_CLICK = '''        b.addEventListener("click", function () {
          if (id !== curId) { linkInput.value = "https://youtu.be/" + id; loadVideo(null, null, -1, false); }
          var nc = $("ctl-notes"); if (nc && nc.scrollIntoView) nc.scrollIntoView({ behavior: window.vpReducedMotion() ? "auto" : "smooth", block: "start" });'''

NEW_CLICK = '''        b.addEventListener("click", function () {
          /* Round w17: the row built "https://youtu.be/" + the store key for a device file, so a tap asked the player for a
             link that cannot exist. A file cannot be reopened from a link at all - the row says what to do instead. */
          if (/^file:/.test(id)) {
            var st381 = $("noteStatus"); if (st381) st381.textContent = T("Open this file again to see its note.");
          } else if (id !== curId) { linkInput.value = "https://youtu.be/" + id; loadVideo(null, null, -1, false); }
          var nc = $("ctl-notes"); if (nc && nc.scrollIntoView) nc.scrollIntoView({ behavior: window.vpReducedMotion() ? "auto" : "smooth", block: "start" });'''

OLD_TR = '''    "Open this video and see its note": ["यह वीडियो खोलें और इसका नोट देखें", "આ વીડિયો ખોલો અને તેની નોંધ જુઓ"]'''
NEW_TR = '''    "Open this video and see its note": ["यह वीडियो खोलें और इसका नोट देखें", "આ વીડિયો ખોલો અને તેની નોંધ જુઓ"],
    "Open this file again to see its note.": ["इस फ़ाइल का नोट देखने के लिए इसे दोबारा खोलें.", "આ ફાઇલની નોંધ જોવા માટે તેને ફરી ખોલો."]'''

def main():
    files = [f for f in glob.glob('app-1.*.js') if 'name381' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-notelib-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    for name, old, new in (('row', OLD_ROW, NEW_ROW), ('click', OLD_CLICK, NEW_CLICK), ('tr', OLD_TR, NEW_TR)):
        n = text.count(old)
        if n != 1:
            sys.exit('w17-notelib-apply: anchor %s occurs %d times in %s' % (name, n, path))
        text = text.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(text)
    print('w17-notelib-apply: patched ' + path)

if __name__ == '__main__':
    main()
