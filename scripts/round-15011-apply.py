#!/usr/bin/env python3
# 15011 (w11): the Continue-watching text export and queue chip name the filter when the search hides every row.
#
# contVisible() already follows the search, so with a search that hides both unfinished videos the text export and the queue
# chip find nothing - and both answer "Nothing to continue yet. Watch any video for 10 seconds and it will wait for you
# here.", which sends the person to watch a video that is already in their history and only hidden from the card. Neither
# takes the store: both refuse. The sentence is what is wrong. The copy button got the filter sentence in round 15009.
import glob, hashlib, io, os, subprocess, sys

EMPTY = '"Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here."'
FILTER = '"The filters hide every video - nothing to save."'
TXT_OLD = ('if (!hit.length) { window.toastFail9064(T(' + EMPTY + ')); return; }')
TXT_NEW = ('if (!hit.length) { window.toastFail9064(T(lib.hist.filter(continueEligible266).length ? ' + FILTER + ' : ' + EMPTY + ')); return; }')
QUE_OLD = ('if (!anyEligible12534) { window.toastFail9064(T(' + EMPTY + ')); return; }')
QUE_NEW = ('if (!anyEligible12534) { window.toastFail9064(T(lib.hist.filter(continueEligible266).length ? ' + FILTER + ' : ' + EMPTY + ')); return; }')
MARK = 'lib.hist.filter(continueEligible266).length ? "The filters hide every video'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(MARK) == 2]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(TXT_OLD) == 1 and io.open(n, encoding='utf8').read().count(QUE_OLD) == 1]
    print('apply: the two buttons are in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the two buttons in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if b.count(MARK) == 2:
        print('apply: both buttons already name the filter')
    else:
        for name, old in (('text export', TXT_OLD), ('queue chip', QUE_OLD)):
            if b.count(old) != 1:
                print('apply: REFUSED - the %s sentence is in %d places' % (name, b.count(old)))
                return 4
        b = b.replace(TXT_OLD, TXT_NEW).replace(QUE_OLD, QUE_NEW)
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
    if 'Round 15011' not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 15011 (w11): the Continue-watching text export and queue chip name the filter.\n\n"
            "contVisible() already follows the search, so with a search that hid both unfinished videos the text export and\n"
            "the queue chip found nothing - and both answered \"Nothing to continue yet. Watch any video for 10 seconds and it\n"
            "will wait for you here.\", sending the person to watch a video that was already in their history and only hidden\n"
            "from the card. Neither takes the store: both refuse, and the sentence is what is wrong.\n"
            "Red first: the guard seeds two unfinished rows, searches for a word that matches nothing, and presses both; on the\n"
            "base each says there is nothing to continue. It also holds the other side: with the search cleared the text export\n"
            "writes its file and the chip adds both videos to the queue.\n")
        print('apply: lane note written')
    print('apply: both buttons name the filter')
    return 0


if __name__ == '__main__':
    sys.exit(main())
