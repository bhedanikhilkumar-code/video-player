#!/usr/bin/env python3
# 15066 (w11): the history card's per-day chips save the rows the search hid.
#
# Each day group in Recently watched carries "Copy day" and "Save day as playlist", and both work from ids snapshotted when
# the group was drawn. The search hides rows afterwards, so with every row of today hidden both chips still saved today's
# videos: "Save day as playlist" made a playlist called Today with two videos the card was not showing.
#
# One helper reads the rows the card is drawing at press time, and both chips go through it. When the search hides every
# row of the day, the chip says so instead of saving them.
import glob, hashlib, io, os, re, subprocess, sys

IDS_OLD = 'var ids = this._ids || []; if (!ids.length) return;'
IDS_NEW = ('var ids = histDayShown15066(this._ids || []); if (!ids.length) { '
           'window.toastFail9064(T("The filters hide every video - nothing to save.")); return; }')
HELPER = ('function histDayShown15066(ids) { var shown = libSearchShown5638($("histList")); if (!shown) return ids; '
          'return ids.filter(function (id) { return shown[id]; }); } ')
ANCHOR = 'function histDayToPlaylist() {'
MARK = 'histDayShown15066'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(IDS_OLD) == 3]
    print('apply: the day chips are in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the day chips in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the day chips already follow the search')
    else:
        # three chips snapshot the day: Clear, Copy and Save as playlist. All three act on the rows the card draws now,
        # so all three narrow; Clear is the destructive one (round 5630's lesson about Clear all wiping hidden rows).
        if b.count(IDS_OLD) != 3:
            print('apply: REFUSED - the day id snapshot is in %d places' % b.count(IDS_OLD))
            return 4
        if b.count(ANCHOR) != 1:
            print('apply: REFUSED - the playlist day chip anchor is in %d places' % b.count(ANCHOR))
            return 5
        b = b.replace(IDS_OLD, IDS_NEW).replace(ANCHOR, HELPER + ANCHOR)
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = io.open('index.html', encoding='utf8').read()
        if path not in html:
            print('apply: index.html does not name ' + path)
            return 6
        io.open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
        print('apply: relinked ' + path + ' -> ' + newname)
    for cmd in (['sh', 'scripts/check-bundles.sh', '--write'], ['sh', 'scripts/check-bundles.sh']):
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode != 0:
            print('apply: ' + ' '.join(cmd) + ' failed: ' + (p.stdout + p.stderr).strip())
            return 7
    ln = 'docs/lane-notes/w11.md'
    try:
        cur = io.open(ln, encoding='utf8').read()
    except IOError:
        cur = ''
    if 'Round 15066' not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 15066 (w11): the history card's per-day chips save the rows the search hid.\n\n"
            "Each day group in Recently watched carries \"Copy day\" and \"Save day as playlist\", and both work from ids\n"
            "snapshotted when the group was drawn. The search hides rows afterwards, so with every row of today hidden\n"
            "\"Save day as playlist\" made a playlist called Today with two videos the card was not showing, and said \"Saved\n"
            "as playlist: Today (2)\".\n"
            "One helper reads the rows the card is drawing at press time and both chips go through it; when the search hides\n"
            "every row of the day the chip says \"The filters hide every video - nothing to save.\" instead.\n"
            "Red first: the guard seeds two of today's rows, searches for a word that matches nothing, presses the chip and\n"
            "finds the playlist on the base. It also holds the other side: with the search cleared the day is still saved.\n")
        print('apply: lane note written')
    print('apply: the day chips follow the search')
    return 0


if __name__ == '__main__':
    sys.exit(main())
