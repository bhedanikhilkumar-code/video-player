#!/usr/bin/env python3
# Round 13871 (w11): the Simple mode control said the mode was on when the store refused it.
import glob, hashlib, os, subprocess, sys

OLD = """  function setSimple(on) {
    prefs.simpleMode = on === true; savePrefs(); applySimple(); paintSimple();
    favCtlRender(); // Visibility and the five eligible shortcuts changed with the mode.
    toast(on ? T("Simple mode on - advanced cards hidden. Nothing is deleted.") : T("Simple mode off - everything is back."));
  }"""

NEW = """  function setSimple(on) {
    /* Round 13871 (w11): this control set the mode, called savePrefs() without reading what it returned, repainted and said
       "Simple mode on - advanced cards hidden. Nothing is deleted." With the store refusing, measured: the store kept no
       simpleMode, a reload showed the mode off, and the note line carried the claim and the refusal at once - the claim
       first. The write decides now, as rounds 13810, 13824, 13847 and 13856 made it decide on their controls. savePrefs()
       has already put prefs back to what the store holds, so the repaint below paints the mode the person really has. */
    prefs.simpleMode = on === true;
    var kept13871 = savePrefs();
    applySimple(); paintSimple();
    favCtlRender(); // Visibility and the five eligible shortcuts changed with the mode.
    if (kept13871 === false) {
      if (typeof storageWarn === "function") storageWarn();
      return;
    }
    toast(on ? T("Simple mode on - advanced cards hidden. Nothing is deleted.") : T("Simple mode off - everything is back."));
  }"""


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
    if 'kept13871' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the setSimple anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    s = s.replace(OLD, NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the Simple mode control no longer claims a mode the store refused')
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
