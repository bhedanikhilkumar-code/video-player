#!/usr/bin/env python3
# Round 13856 (w11): the share-card style chips said the style they could not save.
import glob, hashlib, os, subprocess, sys

OLD = """      b.addEventListener("click", function () { prefs.cardTheme = k; savePrefs(); render(); if (typeof toast === "function") toast(T("Share card style:") + " " + T(CARD_THEMES[k].name)); });"""

NEW = """      b.addEventListener("click", function () {
        /* Round 13856 (w11): the chip set the style, called savePrefs() without reading what it returned, repainted and said
           "Share card style: Sunrise". With the store refusing, measured: the store kept midnight, the chip painted
           midnight, a reload showed midnight, and the line carried the claim and the refusal at once. The write decides
           now, as rounds 13810, 13824 and 13847 made it decide on their controls. */
        var prevTheme13856 = prefs.cardTheme;
        prefs.cardTheme = k;
        if (savePrefs() === false) {
          prefs.cardTheme = prevTheme13856; render();
          if (typeof storageWarn === "function") storageWarn();
          return;
        }
        render();
        if (typeof toast === "function") toast(T("Share card style:") + " " + T(CARD_THEMES[k].name));
      });"""


def main():
    named = ''
    try:
        html = open('index.html', encoding='utf8').read()
        for cand in sorted(glob.glob('app-1.*.js')):
            if cand in html:
                named = cand
                break
    except OSError:
        named = ''
    app1 = named or (sorted(glob.glob('app-1.*.js')) or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'prevTheme13856' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the card-style anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    s = s.replace(OLD, NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the card-style chip no longer claims a style the store refused')
    data = open(app1, 'rb').read()
    newname = 'app-1.%s.js' % hashlib.sha1(data).hexdigest()[:10]
    if newname != app1:
        os.rename(app1, newname)
        html = open('index.html', encoding='utf8').read()
        if app1 not in html:
            print('apply: index.html does not name %s' % app1)
            return 4
        open('index.html', 'w', encoding='utf8').write(html.replace(app1, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
            return 5
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
            return 6
        print('apply: relinked %s -> %s' % (app1, newname))
    return 0


if __name__ == '__main__':
    sys.exit(main())
