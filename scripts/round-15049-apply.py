#!/usr/bin/env python3
# 15049 (w11): the three library cards' "Add all" chips add the rows the search hid.
#
# Favourites, Watch later and Recently watched each carry a "Play all" and an "Add all" chip, built from one listTools
# table. Both handlers passed the card's view and never the search, so with a search that hid every row "Add all" put the
# hidden videos in the queue and said nothing at all - no toast, no refusal, the queue simply grew.
#
# The table names each card's list now, and both handlers narrow the view by it with libSearchNarrow5638, the same call the
# library's copy and export paths use.
import glob, hashlib, io, os, subprocess, sys

# the table's own shape is untouched: renderListTools keeps its buttons at index 2 and 3, so a third element would take the
# play button's place. The list element is looked up from the header id instead.
T_OLD = ('var listTools = [["lhFavs", function () { return favView(); }], ["lhLater", function () { return laterView(); }], '
         '["lhHist", function () { return histView(); }]];')
T_NEW = (T_OLD[:-2] + ']\n  var listOf15049 = { lhFavs: "favList", lhLater: "laterList", lhHist: "histList" };')
P_OLD = 'a.addEventListener("click", function () { listPlay(x[1]()); });'
P_NEW = 'a.addEventListener("click", function () { listPlay(libSearchNarrow5638(x[1](), $(listOf15049[x[0]]))); });'
A_OLD = 'b.addEventListener("click", function () { listAdd(x[1]()); });'
A_NEW = 'b.addEventListener("click", function () { listAdd(libSearchNarrow5638(x[1](), $(listOf15049[x[0]]))); });'
MARK = 'listOf15049'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(T_OLD) == 1]
    print('apply: the list tools table is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the list tools table in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the chips already follow the search')
    else:
        for name, old in (('table', T_OLD), ('play handler', P_OLD), ('add handler', A_OLD)):
            if b.count(old) != 1:
                print('apply: REFUSED - the %s is in %d places' % (name, b.count(old)))
                return 4
        b = b.replace(T_OLD, T_NEW).replace(P_OLD, P_NEW).replace(A_OLD, A_NEW)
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
    if 'Round 15049' not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 15049 (w11): the three library cards' \"Add all\" chips add the rows the search hid.\n\n"
            "Favourites, Watch later and Recently watched each carry a \"Play all\" and an \"Add all\" chip, built from one\n"
            "listTools table. Both handlers passed the card's view and never the search, so with a search that hid every row\n"
            "\"Add all\" put the hidden videos in the queue and said nothing at all - no toast, no refusal, the queue simply\n"
            "grew (0 -> 2 in the guard).\n"
            "The table names each card's list now and both handlers narrow the view by it with libSearchNarrow5638, the same\n"
            "call the library's copy and export paths use.\n"
            "Red first: the guard hides every history row with a search, presses Add all, and finds two videos in the queue;\n"
            "then the same on Favourites. It also holds the other side: with the search cleared both chips still add their\n"
            "cards.\n")
        print('apply: lane note written')
    print('apply: the chips follow the search')
    return 0


if __name__ == '__main__':
    sys.exit(main())
