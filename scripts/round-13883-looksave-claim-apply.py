#!/usr/bin/env python3
# Round 13883 (w11): the "Save the current look" control said the look was saved when the store refused it.
import glob, hashlib, os, subprocess, sys

OLD = """        prefs.looks301 = prefs.looks301.filter(function (x) { return x.name.toLowerCase() !== nm.toLowerCase(); });
        prefs.looks301.push({ name: nm, theme: prefs.theme, accent: prefs.accent, accentCustom: prefs.accentCustom, palette534: prefs.palette534 || "" });
        savePrefs(); looksPaint301();
        toast(T("Look saved: {name}").replace("{name}", nm));"""

NEW = """        /* Round 13883 (w11): this handler added the named look, called savePrefs() without reading what it returned, repainted
           and said "Look saved: Night look". With the store refusing, measured through the app's own chip: the store kept no
           look, the row painted none, a reload showed none, and the note line carried the claim and the refusal at once - the
           claim first. The write decides now, as rounds 13810, 13824, 13847, 13856 and 13871 made it decide on their controls.
           The look the person already had is what the store holds, so a refused save puts that list back and paints it. */
        var looksBefore13883 = prefs.looks301.slice();
        prefs.looks301 = prefs.looks301.filter(function (x) { return x.name.toLowerCase() !== nm.toLowerCase(); });
        prefs.looks301.push({ name: nm, theme: prefs.theme, accent: prefs.accent, accentCustom: prefs.accentCustom, palette534: prefs.palette534 || "" });
        if (savePrefs() === false) {
          prefs.looks301 = looksBefore13883; looksPaint301();
          if (typeof storageWarn === "function") storageWarn();
          return;
        }
        looksPaint301();
        toast(T("Look saved: {name}").replace("{name}", nm));"""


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
    if 'looksBefore13883' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the look-save anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    s = s.replace(OLD, NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the look save no longer claims a look the store refused')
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
