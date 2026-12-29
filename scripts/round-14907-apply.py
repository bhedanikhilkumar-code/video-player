#!/usr/bin/env python3
# 14907 (w11): History's text-file export saves the rows the search hid.
#
# histTxtBtn builds its file from histView() alone. Favourites (round 5643) and Watch later narrow that view with
# libSearchNarrow5638 before building the file, so a search that hides every row refuses with "Nothing to save - the
# filters hide every video in <list>."; history did not, so it wrote the hidden rows and said "History saved as a text
# file". It narrows the same way now. package.json is not written here: the version is the lander's (main, 05:34).
import glob, hashlib, io, os, re, subprocess, sys

OLD = 'var hv7364 = histView();'
NEW = 'var hv7364 = libSearchNarrow5638(histView(), histList);'
# the sentence moves with the rows: a search that hides some of the history must not be described as the whole list
MSG_OLD = '"video-player-history.txt", "History saved as a text file");'
MSG_NEW = ('"video-player-history.txt", T("History saved as a text file") + (lib.hist.length > hv7364.length ? " " + '
           'T("{n} of {m} videos - your search and filters narrow the file.").replace("{n}", hv7364.length).replace("{m}", '
           'lib.hist.length) : ""));')
MARK = 'var hv7364 = libSearchNarrow5638(histView(), histList);'  # the copy path already calls the helper, so the marker is the assignment


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD) == 1]
    if not hit:
        hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    print('apply: the history text export is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the history text export in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the history text export already follows the search')
    else:
        if b.count(MSG_OLD) != 1:
            print('apply: REFUSED - the history export sentence is in %d places' % b.count(MSG_OLD))
            return 6
        b = b.replace(OLD, NEW).replace(MSG_OLD, MSG_NEW)
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = io.open('index.html', encoding='utf8').read()
        if path not in html:
            print('apply: index.html does not name ' + path)
            return 5
        io.open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
        print('apply: relinked ' + path + ' -> ' + newname)
    for cmd in (['sh', 'scripts/check-bundles.sh', '--write'], ['sh', 'scripts/check-bundles.sh']):
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode != 0:
            print('apply: ' + ' '.join(cmd) + ' failed: ' + (p.stdout + p.stderr).strip())
            return 6
    ln = 'docs/lane-notes/w11.md'
    try:
        cur = io.open(ln, encoding='utf8').read()
    except IOError:
        cur = ''
    if 'Round 14907' not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 14907 (w11): History's text-file export saves the rows the search hid.\n\n"
            "histTxtBtn built its file from histView() and never from the search, so with two history rows and a search that\n"
            "hid both, the card showed 0 of 2 and the button wrote a 141-byte file listing the hidden rows while the toast\n"
            "said \"History saved as a text file\". Favourites (5643) and Watch later narrow that view with\n"
            "libSearchNarrow5638; history does now, so it refuses with \"Nothing to save - the filters hide every video in\n"
            "history.\" like its two siblings.\n"
            "Red first: the guard presses all eleven card-view exports with a search that hides every row - the three text\n"
            "files, the three .m3u chips, the three copy buttons and the two playlist buttons - and requires each to name the\n"
            "filter and write no file. On the base history's text export wrote a file and said nothing; the other ten already\n"
            "named the filter. The same guard holds the other half of the rule: the library backup is the store, not the\n"
            "card's view, so it still saves every row with the search on.\n")
        print('apply: lane note written')
    print('apply: the history text export follows the search')
    return 0


if __name__ == '__main__':
    sys.exit(main())
