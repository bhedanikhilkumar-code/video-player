#!/usr/bin/env python3
# 15042 (w11): the Recently-watched "Queue unfinished" chip adds the rows the card is hiding.
#
# histQueueBtn walked lib.hist, so a search or a chip that hid every row still added the hidden videos to the queue and said
# "2 videos added to the queue". The card's own view is histView() narrowed by the search, which is what the history card's
# copy, text export and playlist paths use. The refusal moves with the rows too: with qualifying videos in the store but
# none on screen it names the filter, and a history that holds nothing half-watched keeps the sentence that describes it.
import glob, hashlib, io, os, re, subprocess, sys

# the row walk is not unique on its own (five lists walk their store that way), so it is anchored to this chip's own setup
A_RE = re.compile(r'(var snap = lib\.queue\.slice\(\), sp = qPos, add = \[\], eligible = 0, leftOut = 0;\s*)'
                  r'lib\.hist\.forEach\(function \(h\) \{')
A_NEW = r'\1libSearchNarrow5638(histView(), histList).forEach(function (h) {'
B_OLD = ('if (!add.length) { showLibErr(eligible && leftOut ? T("The queue is full at " + QUEUE_CAP + " videos.") : '
         'T("No unfinished videos to add to the queue.")); return; }')
B_NEW = ('if (!add.length) { var anyUnfin15042 = lib.hist.some(function (h) { return h && h.id && h.done !== true && h.t >= 10 && '
         'findIn(lib.queue, h.id) < 0; }); showLibErr(eligible && leftOut ? T("The queue is full at " + QUEUE_CAP + " videos.") : '
         'T(anyUnfin15042 ? "The filters hide every video - nothing to save." : "No unfinished videos to add to the queue.")); return; }')
MARK = 'anyUnfin15042'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(B_OLD) == 1]
    print('apply: the Queue-unfinished chip is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the chip in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the chip already follows the card')
    else:
        if len(A_RE.findall(b)) != 1:
            print('apply: REFUSED - the row walk is in %d places' % len(A_RE.findall(b)))
            return 4
        if b.count(B_OLD) != 1:
            print('apply: REFUSED - the refusal is in %d places' % b.count(B_OLD))
            return 5
        b = A_RE.sub(A_NEW, b, count=1).replace(B_OLD, B_NEW)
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
    if 'Round 15042' not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 15042 (w11): the Recently-watched \"Queue unfinished\" chip adds the rows the card is hiding.\n\n"
            "histQueueBtn walked lib.hist, so a search or a chip that hid every row still added the hidden videos to the\n"
            "queue and said \"2 videos added to the queue\". It walks the card now - libSearchNarrow5638(histView(), histList),\n"
            "the same view the history copy, text export and playlist paths read.\n"
            "The refusal moves with the rows: with qualifying videos in the store but none on screen it names the filter, and a\n"
            "history that holds nothing half-watched keeps \"No unfinished videos to add to the queue.\"\n"
            "Red first: the guard seeds a two-video queue and two unfinished history rows, searches for a word that matches\n"
            "nothing, and presses the chip; on the base the queue goes to four and the toast says two videos were added. It also\n"
            "holds the other two cases: with the search cleared both videos are added, and a finished history gets the\n"
            "unfinished sentence.\n")
        print('apply: lane note written')
    print('apply: the chip follows the card')
    return 0


if __name__ == '__main__':
    sys.exit(main())
