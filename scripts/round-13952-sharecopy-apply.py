#!/usr/bin/env python3
# Round 13952 (w11): the share-link sentences put the count and the name after the Hindi verb.
import sys

EDITS = [
    (
        '''T("Share link copied for") + " \\"" + pl.name + "\\". " + T("Anyone who opens it can add this playlist.")''',
        '''T("Share link copied for {name}.").replace("{name}", "\\"" + pl.name + "\\"") + " " + T("Anyone who opens it can add this playlist.")''',
    ),
    (
        '''T("Added the shared playlist") + " \\"" + added + "\\"."''',
        '''T("Added the shared playlist {name}.").replace("{name}", "\\"" + added + "\\"")''',
    ),
    (
        '''T("Anyone who opens it can add these") + " " + shown7399 + " " + (shown7399 === 1 ? T("video") : T("videos")) + "."''',
        '''(shown7399 === 1 ? T("Anyone who opens it can add this one video.") : T("Anyone who opens it can add these {n} videos.").replace("{n}", shown7399))''',
    ),
]

ANCHOR = '''"Share link copied for": ["के लिए शेयर लिंक कॉपी हुआ", "માટે શેર લિંક કોપી થઈ"]'''

ROWS = ANCHOR + ''',
    "Share link copied for {name}.": ["{name} के लिए शेयर लिंक कॉपी हुआ.", "{name} માટે શેર લિંક કોપી થઈ."],
    "Added the shared playlist {name}.": ["शेयर की गई प्लेलिस्ट {name} जुड़ गई.", "શેર કરેલી પ્લેલિસ્ટ {name} ઉમેરાઈ."],
    "Anyone who opens it can add this one video.": ["जो भी इसे खोलेगा वह यह एक वीडियो जोड़ सकता है.", "જે પણ આ ખોલશે તે આ એક વીડિયો ઉમેરી શકશે."],
    "Anyone who opens it can add these {n} videos.": ["जो भी इसे खोलेगा वह ये {n} वीडियो जोड़ सकता है.", "જે પણ આ ખોલશે તે આ {n} વીડિયો ઉમેરી શકશે."]'''


def main():
    path = 'index.html'
    s = open(path, encoding='utf8').read()
    if 'Share link copied for {name}.' in s:
        print('apply: already applied')
        return 0
    for old, new in EDITS:
        n = s.count(old)
        if n < 1:
            print('apply: anchor not found (%d): %s' % (n, old[:70]))
            return 2
        s = s.replace(old, new)
    open(path, 'w', encoding='utf8').write(s)
    # the rows live in the bundle the page loads
    import glob, hashlib, os, subprocess
    html = open('index.html', encoding='utf8').read()
    app1 = next((c for c in sorted(glob.glob('app-1.*.js')) if c in html), None)
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 4
    b = open(app1, encoding='utf8').read()
    if 'Share link copied for {name}.' in b:
        print('apply: rows already in the bundle')
        return 0
    if b.count(ANCHOR) != 1:
        print('apply: the row anchor appears %d times in %s, expected 1' % (b.count(ANCHOR), app1))
        return 3
    b = b.replace(ANCHOR, ROWS)
    # the QR hint line lives in the bundle, not in index.html
    b_old = 'T("Anyone who opens it can add these") + " " + items.length + " " + (items.length === 1 ? T("video") : T("videos")) + "."'
    b_new = '(items.length === 1 ? T("Anyone who opens it can add this one video.") : T("Anyone who opens it can add these {n} videos.").replace("{n}", items.length))'
    if b.count(b_old) != 1:
        print('apply: the bundle hint anchor appears %d times, expected 1' % b.count(b_old))
        return 8
    b = b.replace(b_old, b_new)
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
    print('apply: the share-link sentences carry their count and name inside the translated sentence')
    return 0


if __name__ == '__main__':
    sys.exit(main())
