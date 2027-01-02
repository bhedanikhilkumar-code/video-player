#!/usr/bin/env python3
# Round 13895 (w11): the look chip said the look was on when the store refused it and the page stayed light.
import glob, hashlib, os, subprocess, sys

OLD = """          prefs.theme = lk.theme; prefs.accent = accentOK943 ? lk.accent : "default"; prefs.accentCustom = lk.accentCustom; prefs.palette534 = lk.palette534 || "";
          savePrefs(); applyAccent(); applyTheme();
          toast(T("Look on: {name}").replace("{name}", lk.name));"""

NEW = """          /* Round 13895 (w11): the look chip wrote the look's theme and colour, called savePrefs() without reading what it
             returned, repainted and said "Look on: Night look". savePrefs() puts prefs back to what the store holds when it
             refuses, so the repaint drew the OLD colours and the sentence described a state the page was not in - measured:
             the page stayed light with no oled and no accent while the note said the look was on. The write decides now, as
             rounds 13810, 13824, 13847, 13856, 13871 and 13883 made it decide on their controls. */
          prefs.theme = lk.theme; prefs.accent = accentOK943 ? lk.accent : "default"; prefs.accentCustom = lk.accentCustom; prefs.palette534 = lk.palette534 || "";
          if (savePrefs() === false) {
            applyAccent(); applyTheme();
            if (typeof storageWarn === "function") storageWarn();
            return;
          }
          applyAccent(); applyTheme();
          toast(T("Look on: {name}").replace("{name}", lk.name));"""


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
    if 'Round 13895' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the look-on anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    s = s.replace(OLD, NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the look chip no longer says a look is on when the store refused it')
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
