#!/usr/bin/env python3
# 15003 (w11): History's "Save unfinished as playlist" saves the rows the card is hiding.
#
# The button built its list from lib.hist alone, so a search or a chip that hid every row still produced a "Continue
# watching" playlist out of the hidden rows and said so. Favourites and Watch later have followed the card since rounds
# 238, 7387 and 5642, and history's text export since 14907; this is the last of the three history paths.
#
# The sentence is repaired with the rows: with qualifying rows hidden it names the filter, and with rows on screen that are
# all finished it still says there are no unfinished videos. package.json is not written here - the version is the lander's.
import glob, hashlib, io, os, subprocess, sys

A_OLD = 'var items = lib.hist.filter(function (x) { return x && !x.done && typeof x.t === "number" && x.t >= 10; });'
A_NEW = 'var items = libSearchNarrow5638(histView(), histList).filter(function (x) { return x && !x.done && typeof x.t === "number" && x.t >= 10; });'
B_OLD = 'if (!items.length) { window.toastFail9064(T("No unfinished videos with a saved position yet.")); return; }'
B_NEW = ('if (!items.length) { var unfin15003 = lib.hist.filter(function (x) { return x && !x.done && typeof x.t === "number" && x.t >= 10; }).length; '
         'window.toastFail9064(T(unfin15003 ? "The filters hide every video - nothing to save." : "No unfinished videos with a saved position yet.")); return; }')
C_OLD = 'libToPlaylist(items, T("Continue watching"));'
C_NEW = 'libToPlaylist(items, T("Continue watching"), histList);'
MARK = 'libSearchNarrow5638(histView(), histList).filter(function (x) { return x && !x.done'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(A_OLD) == 1]
    print('apply: the Continue-watching button is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the button in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the button already follows the card')
    else:
        for name, old in (('rows', A_OLD), ('sentence', B_OLD), ('playlist call', C_OLD)):
            if b.count(old) != 1:
                print('apply: REFUSED - the %s line is in %d places' % (name, b.count(old)))
                return 4
        b = b.replace(A_OLD, A_NEW).replace(B_OLD, B_NEW).replace(C_OLD, C_NEW)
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
    if 'Round 15003' not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 15003 (w11): History's Continue-watching playlist saves the rows the card is hiding.\n\n"
            "histPlBtn built its list from lib.hist and never from the card. With two unfinished history rows and a search\n"
            "that hid both, the card showed 0 rows and the button made \"Continue watching\" with 2 videos and said \"Saved\n"
            "as playlist\". Favourites and Watch later have followed the card since rounds 238, 7387 and 5642, and history's\n"
            "text export since 14907; this was the last of the three history paths.\n"
            "The sentence moves with the rows: with qualifying rows hidden it names the filter, and with rows on screen that\n"
            "are all finished it still says there are no unfinished videos - a filter sentence there would be a lie.\n"
            "Red first: the guard seeds two unfinished rows, searches for a word that matches nothing, presses the button and\n"
            "finds a playlist of two hidden videos on the base. It also holds the other two cases: with nothing hidden the\n"
            "two rows still become a playlist, and with only finished rows the sentence is about unfinished videos.\n")
        print('apply: lane note written')
    print('apply: the button follows the card')
    return 0


if __name__ == '__main__':
    sys.exit(main())
