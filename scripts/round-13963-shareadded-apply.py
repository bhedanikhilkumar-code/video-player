#!/usr/bin/env python3
# Round 13963 (w11): the share-added sentence puts the count before the Hindi verb.
import glob, hashlib, os, subprocess, sys

OLD_Q = '''T("Added") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + " " + T("from the shared link.")'''
NEW_Q = '''(n === 1 ? T("Added one video from the shared link.") : T("Added {n} videos from the shared link.").replace("{n}", n))'''

ANCHOR = '''"from the shared link.": ["शेयर लिंक से.", "શેર લિંકથી."]'''
ROWS = ANCHOR + ''',
    "Added one video from the shared link.": ["शेयर लिंक से एक वीडियो जोड़ा गया.", "શેર લિંકથી એક વીડિયો ઉમેરાયો."],
    "Added {n} videos from the shared link.": ["शेयर लिंक से {n} वीडियो जोड़े गए.", "શેર લિંકથી {n} વીડિયો ઉમેરાયા."]'''


def main():
    s = open('index.html', encoding='utf8').read()
    if 'Added {n} videos from the shared link.' in s:
        print('apply: already applied')
        return 0
    n = s.count(OLD_Q)
    if n < 1:
        print('apply: the share-added anchor was not found')
        return 2
    s = s.replace(OLD_Q, NEW_Q)
    open('index.html', 'w', encoding='utf8').write(s)
    html = open('index.html', encoding='utf8').read()
    app1 = next((c for c in sorted(glob.glob('app-1.*.js')) if c in html), None)
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 4
    b = open(app1, encoding='utf8').read()
    if b.count(ANCHOR) != 1:
        print('apply: the row anchor appears %d times in %s, expected 1' % (b.count(ANCHOR), app1))
        return 3
    b = b.replace(ANCHOR, ROWS)
    open(app1, 'w', encoding='utf8').write(b)
    data = open(app1, 'rb').read()
    newname = 'app-1.%s.js' % hashlib.sha1(data).hexdigest()[:10]
    if newname != app1:
        os.rename(app1, newname)
        html = open('index.html', encoding='utf8').read()
        if app1 not in html:
            print('apply: index.html does not name %s' % app1)
            return 5
        open('index.html', 'w', encoding='utf8').write(html.replace(app1, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
            return 6
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
            return 7
        print('apply: relinked %s -> %s' % (app1, newname))
    print('apply: the share-added sentence carries its count inside the translated sentence (%d sites)' % n)
    return 0


if __name__ == '__main__':
    sys.exit(main())
