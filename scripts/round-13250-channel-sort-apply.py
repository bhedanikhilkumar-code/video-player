#!/usr/bin/env python3
# Round 13250 (w11): the queue's channel sort keeps half of round 5656's promise. It moves the rows it cannot name to the
# end and says nothing about them, and its direction is a closure variable while the order it applied is saved - so after
# a reload the queue is still Z to A and the chip reads "Sort by channel". Both are the defects 5656 fixed for rating and
# play-count, one field over.
import glob
import sys

ROUND = '13250'

ROW_ANCHOR = '    "Sort by channel": ["\u091a\u0948\u0928\u0932 \u0938\u0947 \u0915\u094d\u0930\u092e", "\u0a9a\u0ac7\u0aa8\u0ab2\u0aa5\u0ac0 \u0a95\u0acd\u0ab0\u0aae"],'
ROWS = ROW_ANCHOR + '''
    "Sort: channels A to Z": ["\u0915\u094d\u0930\u092e: \u091a\u0948\u0928\u0932 A \u0938\u0947 Z", "\u0a95\u0acd\u0ab0\u0aae: \u0a9a\u0ac7\u0aa8\u0ab2 A \u0aa5\u0ac0 Z"],
    "1 video with no channel stayed at the end": ["1 \u092c\u093f\u0928\u093e \u091a\u0948\u0928\u0932 \u0935\u093e\u0932\u093e \u0935\u0940\u0921\u093f\u092f\u094b \u0905\u0902\u0924 \u092e\u0947\u0902 \u0930\u0939\u093e", "1 \u0a9a\u0ac7\u0aa8\u0ab2 \u0ab5\u0a97\u0ab0\u0aa8\u0acb \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0a85\u0a82\u0aa4\u0ac7 \u0ab0\u0ab9\u0acd\u0aaf\u0acb"],
    "videos with no channel stayed at the end": ["\u092c\u093f\u0928\u093e \u091a\u0948\u0928\u0932 \u0935\u093e\u0932\u0947 \u0935\u0940\u0921\u093f\u092f\u094b \u0905\u0902\u0924 \u092e\u0947\u0902 \u0930\u0939\u0947", "\u0a9a\u0ac7\u0aa8\u0ab2 \u0ab5\u0a97\u0ab0\u0aa8\u0abe \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0a85\u0a82\u0aa4\u0ac7 \u0ab0\u0ab9\u0acd\u0aaf\u0abe"],'''

DIR_OLD = '    var nextAz = true;'
DIR_NEW = '''    // Round ROUNDNUM (w11): the direction was a closure variable, so the queue stayed sorted Z to A across a reload while
    // the chip read "Sort by channel" - it could not say what order the person was looking at. It is stored now, in a key
    // of its own: the rating chip's vp-qdir5655.v1 is not this chip's to write.
    var CHANDIR_KEY = "vp-qchan5655.v1", chanDir = "";
    try { var cd = localStorage.getItem(CHANDIR_KEY); chanDir = (cd === "az" || cd === "za") ? cd : ""; } catch (e) { chanDir = ""; }
    function chanDirSet(v) { chanDir = v; try { if (v) localStorage.setItem(CHANDIR_KEY, v); else localStorage.removeItem(CHANDIR_KEY); } catch (e) {} }
    var nextAz = chanDir !== "az";'''

PAINT_OLD = '    function paint294() { btn.textContent = nextAz ? T("Sort by channel") : T("Sort: channels Z to A"); btn.setAttribute("aria-label", T("Sort queue by channel, A to Z")); }'
PAINT_NEW = '''    function paint294() { btn.textContent = chanDir === "az" ? T("Sort: channels A to Z") : chanDir === "za" ? T("Sort: channels Z to A") : T("Sort by channel"); btn.setAttribute("aria-label", T("Sort queue by channel, A to Z")); }'''

ERR_OLD = '      resetShuffle(); var okLib7443_13 = saveLib(); renderLib(); showLibErr("");'
ERR_NEW = '''      resetShuffle(); var okLib7443_13 = saveLib(); renderLib();
      // Round ROUNDNUM (w11): the rows with no channel are moved to the end and nothing said so, where the rating sort
      // beside it names how many it left behind. The account is the point: a row that moved without a reason is a row the
      // person cannot find.
      showLibErr(unknown.length ? (unknown.length === 1 ? T("1 video with no channel stayed at the end") : unknown.length + " " + T("videos with no channel stayed at the end")) : "");'''

FLIP_OLD = '      nextAz = !nextAz; paint294();'
FLIP_NEW = '      chanDirSet(nextAz ? "az" : "za"); nextAz = !nextAz; paint294();'


def patch(path, old, new, label):
    with open(path, encoding='utf8') as fh:
        s = fh.read()
    if new.replace('ROUNDNUM', ROUND) in s:
        print('apply: %s already applied' % label)
        return 0
    if s.count(old) != 1:
        print('apply: %s has %d anchors, expected 1' % (label, s.count(old)))
        return 2
    with open(path, 'w', encoding='utf8') as fh:
        fh.write(s.replace(old, new.replace('ROUNDNUM', ROUND)))
    print('apply: %s done' % label)
    return 0


if __name__ == '__main__':
    app1 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-1.*.js') or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        sys.exit(3)
    for old, new, label in ((ROW_ANCHOR, ROWS, 'the three sentences'),
                            (DIR_OLD, DIR_NEW, 'the stored direction'),
                            (PAINT_OLD, PAINT_NEW, 'the chip label'),
                            (ERR_OLD, ERR_NEW, 'the count line'),
                            (FLIP_OLD, FLIP_NEW, 'the direction write')):
        rc = patch(app1, old, new, label)
        if rc:
            sys.exit(rc)

    # The bundle's name carries the first ten hex of its own content and index.html names it (scripts/check-bundles.sh): a
    # bundle edited without a rename keeps the old name, and a returning visitor keeps the older bytes the name was cached
    # with. The rename, the relink and the manifest go with the edit.
    import hashlib
    import os
    import subprocess
    data = open(app1, 'rb').read()
    newname = 'app-1.%s.js' % hashlib.sha1(data).hexdigest()[:10]
    if newname != app1:
        os.rename(app1, newname)
        html = open('index.html', encoding='utf8').read()
        if app1 not in html:
            print('apply: index.html does not name %s' % app1)
            sys.exit(4)
        open('index.html', 'w', encoding='utf8').write(html.replace(app1, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: the manifest could not be rewritten: ' + (r.stderr or r.stdout).strip())
            sys.exit(5)
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: the bundles do not check out: ' + (r.stdout + r.stderr).strip())
            sys.exit(6)
        print('apply: relinked %s -> %s' % (app1, newname))
    else:
        print('apply: %s is already named for its content' % app1)
    open('/tmp/round-%s-bundle.txt' % ROUND, 'w').write(app1 + '\n' + newname + '\n')
