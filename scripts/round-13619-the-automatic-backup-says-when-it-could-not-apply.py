#!/usr/bin/env python3
# Round 13619 (w11): the automatic backup says when it could not save one.
import glob, hashlib, os, subprocess, sys

ROUND = '13619'

OLD = """        if (bkSavedCount12728() < 3) return;
        vpSaveBackup282(); bkMark();
        toast(T("Backup downloaded automatically."));"""

NEW = """        if (bkSavedCount12728() < 3) return;
        // Round 13619 (w11): this timer ran the backup inside a bare catch and then toasted "Backup downloaded
        // automatically." whether or not a file left the device - and this is the one backup nobody asked for, so a person
        // who never clicked anything was told their library was safe. The save reports whether it started; the toast says
        // which happened, and the record that a backup was made is written only when one was.
        var bkAutoOk = vpSaveBackup282();
        if (bkAutoOk === false) { toast(T("Could not save an automatic backup - export one from the library.")); return; }
        bkMark();
        toast(T("Backup downloaded automatically."));"""

TR_OLD = """    "Backup downloaded automatically.": ["""
TR_NEW = """    "Could not save an automatic backup - export one from the library.": ["\u0911\u091f\u094b\u092e\u0947\u091f\u093f\u0915 \u092c\u0948\u0915\u0905\u092a \u0938\u0947\u0935 \u0928\u0939\u0940\u0902 \u0939\u094b \u0938\u0915\u093e - \u0932\u093e\u0907\u092c\u094d\u0930\u0947\u0930\u0940 \u0938\u0947 \u090f\u0915 \u092c\u0948\u0915\u0905\u092a \u090f\u0915\u094d\u0938\u092a\u094b\u0930\u094d\u091f \u0915\u0930\u0947\u0902.", "\u0a93\u0a9f\u0acb\u0aae\u0ac7\u0a9f\u0abf\u0a95 \u0aac\u0ac7\u0a95\u0a85\u0aaa \u0ab8\u0ac7\u0ab5 \u0aa5\u0a88 \u0ab6\u0a95\u0acd\u0aaf\u0ac1\u0a82 \u0aa8\u0ab9\u0ac0\u0a82 - \u0ab2\u0abe\u0a87\u0aac\u0acd\u0ab0\u0ac7\u0ab0\u0ac0\u0aae\u0abe\u0a82\u0aa5\u0ac0 \u0a8f\u0a95 \u0aac\u0ac7\u0a95\u0a85\u0aaa \u0a8f\u0a95\u0acd\u0ab8\u0aaa\u0acb\u0ab0\u0acd\u0a9f \u0a95\u0ab0\u0acb."],
""" + TR_OLD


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
    if 'var bkAutoOk = vpSaveBackup282();' in s:
        print('apply: already applied')
        return 0
    for name, anchor in (('auto', OLD), ('tr', TR_OLD)):
        if s.count(anchor) != 1:
            print('apply: the %s anchor appears %d times, expected 1' % (name, s.count(anchor)))
            return 2
    s = s.replace(OLD, NEW).replace(TR_OLD, TR_NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the automatic backup says when it could not save one')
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
