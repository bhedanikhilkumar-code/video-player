#!/usr/bin/env python3
"""Round w17: the storage card's sentence follows a language switch."""
import glob, sys

OLD_WRITE = '''if (say) { var saidW30 = m.blocked ? T("Could not read this device's storage - the browser is blocking it.") : T("Used by this app") + ": " + kb(m.tot) + " (" + pct + "%) " + T("of about 5 MB"); if (say.textContent !== saidW30) say.textContent = saidW30; }'''

NEW_WRITE = '''if (say) {
        /* Round w17: the sentence a language switch left on screen stayed in the old language - a screen reader user
           changed language and the card kept reading the previous one. The facts the sentence was built from are kept
           here, so a switch can say the same thing again in the language that is now chosen. */
        say._chk13902 = { blocked: !!m.blocked, tot: m.tot, pct: pct };
        var saidW30 = m.blocked ? T("Could not read this device's storage - the browser is blocking it.") : T("Used by this app") + ": " + kb(m.tot) + " (" + pct + "%) " + T("of about 5 MB"); if (say.textContent !== saidW30) say.textContent = saidW30;
      }'''

OLD_HOOK = '''    var lg = LANGS.indexOf(prefs.lang) >= 0 ? prefs.lang : "en";
    document.documentElement.lang = lg;'''

NEW_HOOK = '''    var lg = LANGS.indexOf(prefs.lang) >= 0 ? prefs.lang : "en";
    document.documentElement.lang = lg;
    /* Round w17: sentences already on screen are said again in the language now chosen, instead of sitting there in
       the previous one. The storage card keeps the facts its sentence was built from; the note's own words are stored
       translated, so they follow on the next note rather than being re-worded here. */
    try { if (typeof window.__vpLangRepaint13902 === "function") window.__vpLangRepaint13902(); } catch (eL13902) {}'''

HELPER_ANCHOR = '''    var say = document.createElement("span"); say.id = "storChkSay";'''
HELPER = '''    /* Round w17: the storage sentence is rebuilt from the facts it was first built from, so a language switch does not
       leave the previous language in the live region beside the chip. */
    window.__vpLangRepaint13902 = function () {
      var el = document.getElementById("storChkSay");
      if (!el || !el._chk13902) return;
      var f = el._chk13902;
      var words = f.blocked ? T("Could not read this device's storage - the browser is blocking it.")
        : T("Used by this app") + ": " + kb(f.tot) + " (" + f.pct + "%) " + T("of about 5 MB");
      if (el.textContent !== words) el.textContent = words;
    };
''' + HELPER_ANCHOR

def main():
    files = [f for f in glob.glob('app-1.*.js') if '__vpLangRepaint13902' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-lang-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    for name, old, new in (('write', OLD_WRITE, NEW_WRITE), ('hook', OLD_HOOK, NEW_HOOK), ('helper', HELPER_ANCHOR, HELPER)):
        n = text.count(old)
        if n != 1:
            sys.exit('w17-lang-apply: anchor %s occurs %d times in %s' % (name, n, path))
        text = text.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(text)
    print('w17-lang-apply: patched ' + path)

if __name__ == '__main__':
    main()
