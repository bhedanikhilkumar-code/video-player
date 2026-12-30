#!/usr/bin/env python3
"""Round w17: cancelling a download from the keyboard keeps the keyboard on the card."""
import glob, sys
OLD = '''    dlCancelAsked14017 = id;
    dlTaskClear13970();'''
NEW = '''    dlCancelAsked14017 = id;
    dlTaskClear13970();
    /* Round w17: cancelling hides the Cancel chip, and the chip held the keyboard - focus fell to the page body, so a
       keyboard user had to tab in from the top again. The card's own error line takes the keyboard once the cancel has
       been said; if there is no line to land on, the URL field does, because that is the next thing to do from here. */
    setTimeout(function () {
      try {
        var lineC = document.getElementById("dlError"), urlC = document.getElementById("dlUrl");
        if (lineC && !lineC.hidden && (lineC.textContent || "").trim()) { lineC.setAttribute("tabindex", "-1"); lineC.focus(); return; }
        if (urlC) urlC.focus();
      } catch (eC) {}
    }, 30);'''
def main():
    files = [f for f in glob.glob('app-2.*.js') if 'the card own error line takes the keyboard' not in open(f, encoding='utf-8').read() and 'the card\'s own error line takes the keyboard' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-cancel-apply: expected one app-2 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    n = text.count(OLD)
    if n != 1:
        sys.exit('w17-cancel-apply: anchor occurs %d times in %s' % (n, path))
    open(path, 'w', encoding='utf-8').write(text.replace(OLD, NEW, 1))
    print('w17-cancel-apply: patched ' + path)
if __name__ == '__main__':
    main()
