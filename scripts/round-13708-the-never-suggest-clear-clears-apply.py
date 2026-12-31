#!/usr/bin/env python3
# Round 13708 (w11): the never-suggest clear clears.
import glob, hashlib, os, subprocess, sys

ROUND = '13708'

OLD = """if (window.vpConfirm) window.vpConfirm(T("Clear the never-suggest list") + "?", doClear); else doClear();"""
NEW = """/* Round 13708 (w11): this passed the callback where vpConfirm's OK label goes, so the dialog printed the whole function
           body as a button - "function doClear() { prefs.never316 = []; ... }" - and never called it: the list could not be
           cleared from the UI at all, and the dialog still said it would. The label is a label now and the clear runs on a yes. */
        if (window.vpConfirm) window.vpConfirm(T("Clear the never-suggest list") + "?", T("Clear")).then(function (ok) { if (ok) doClear(); }); else doClear();"""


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
    app1 = sys.argv[1] if len(sys.argv) > 1 else (named or (sorted(glob.glob('app-1.*.js')) or [''])[0])
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'T("Clear")).then(function (ok) { if (ok) doClear(); })' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    s = s.replace(OLD, NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the never-suggest clear clears')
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
    try:
        open('/tmp/round-%s-bundle.txt' % ROUND, 'w', encoding='utf8').write(app1 + '\n' + newname + '\n')
    except OSError as e:
        print('apply: could not record the bundle names: %s' % e)
        return 7
    return 0


if __name__ == '__main__':
    sys.exit(main())
