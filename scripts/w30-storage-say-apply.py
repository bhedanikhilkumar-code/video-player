#!/usr/bin/env python3
"""Round w30 (storage check): the two substitutions this round makes to app-1.

Run from the tree root, after the prep has reset to the base. It edits the base bundle in place; the prep then
relinks it (scripts/vp-relink.cjs), which renames the file and rewrites index.html and scripts/bundles.manifest.

Both anchors are asserted to occur exactly once: a silent no-op here is a round that lands nothing.
"""
import glob
import sys

OLD_PANEL = ('var panel = document.createElement("div"); panel.className = "pl-paste"; '
             'panel.id = "storChkPanel"; panel.hidden = true;')

SAY = ('     /* Round w30: the panel is a region a person can read, not an answer they hear. The summary '
       'sentence goes into a live region of its own beside the chip, so pressing Storage check says what it found. */'
       '     var say = document.createElement("span"); say.id = "storChkSay"; say.className = "sr-only"; '
       'say.setAttribute("role", "status"); say.setAttribute("aria-live", "polite"); '
       'say.setAttribute("aria-atomic", "true"); host.parentNode.insertBefore(say, host);')

OLD_APPEND = 'panel.appendChild(h);'

WRITE = ('       /* Round w30: the same sentence, said once, into the live region beside the chip. */'
         '       if (say) { var saidW30 = m.blocked ? T("Could not read this device\'s storage - the browser is '
         'blocking it.") : T("Used by this app") + ": " + kb(m.tot) + " (" + pct + "%) " + T("of about 5 MB"); '
         'if (say.textContent !== saidW30) say.textContent = saidW30; }')


def main():
    files = [f for f in glob.glob('app-1.*.js') if 'storChkSay' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w30-apply: expected one app-1 bundle without the fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    for anchor, add in ((OLD_PANEL, SAY), (OLD_APPEND, WRITE)):
        n = text.count(anchor)
        if n != 1:
            sys.exit('w30-apply: anchor %r occurs %d times in %s' % (anchor[:40], n, path))
        text = text.replace(anchor, anchor + add, 1)
    open(path, 'w', encoding='utf-8').write(text)
    print('w30-apply: patched ' + path)


if __name__ == '__main__':
    main()

# --- WHOLEFILE pairs for this base ---
WHOLEFILE_0 = "index.html c2ae149397893385d9f8902c98e149dcb0101af71b5805ee7b1fcd97ecf678f9 fed986c9d8ac8167f843027127ae165652571bca77acd8bc7fb174169b0670c5"
WHOLEFILE_1 = "app-1.06b766b847.js 990a0a98d1fda544d6e9311d9a6f9b748381b52ba2e3c6db68b797e87a6bb98d absent"
WHOLEFILE_2 = "scripts/bundles.manifest e9e9cc2296ce663d34d349b5ab8bbfd0f58513de39b3ce07bd30f8beadf07136 d5263a7428966a4e7e9d44d2f0ae7cf8bcab7fa1087aec0879fee072f09646da"
