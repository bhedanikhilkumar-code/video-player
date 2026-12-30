#!/usr/bin/env python3
# 15009 (w11): the Continue-watching copy ignores the search, because its rows are not the rows the helper reads.
#
# libSearchShown5638 learns which rows a card is drawing from "li[data-vid]". The Continue-watching card's rows carry
# data-libvid instead (round 5629 named them that on purpose, so the long-press sheet leaves them alone), so the helper
# found no rows, answered null, and libSearchNarrow5638 handed the whole list back: with two unfinished videos and a search
# that hid both, the copy said "Continue watching list copied" over two hidden rows.
#
# The repair is in the helper - a row is a row under either name - and the refusal moves with it: with rows in the store
# but none on screen, the sentence names the filter instead of telling the person to watch something new.
import glob, hashlib, io, os, re, subprocess, sys

SCAN = re.compile(r'Array\.prototype\.forEach\.call\(ul\.querySelectorAll\("li\[data-vid\]"\), function \(li\) \{\s*'
                  r'if \(!li\.dataset \|\| !li\.dataset\.vid\) return;\s*any = true;\s*'
                  r'if \(li\.style\.display === "none"\) return;\s*seen\[li\.dataset\.vid\] = 1;\s*\}\);')
SCAN_NEW = ('Array.prototype.forEach.call(ul.querySelectorAll("li[data-vid], li[data-libvid]"), function (li) { '
            'var rid15009 = li.dataset && (li.dataset.vid || li.dataset.libvid); if (!rid15009) return; any = true; '
            'if (li.style.display === "none") return; seen[rid15009] = 1; });')
MSG_OLD = '"Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here.", "Continue watching list copied"'
MSG_NEW = ('(lib.hist.filter(continueEligible266).length ? "The filters hide every video - nothing to save." : '
           '"Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here."), "Continue watching list copied"')
MARK = 'rid15009'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if SCAN.search(io.open(n, encoding='utf8').read())]
    print('apply: the row reader is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the row reader in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the row reader already knows both names')
    else:
        # two readers have the same scan: libSearchShown5638 (the library search) and libVisibleRows9457 (the queue's own
        # filter box). The Continue-watching card's rows are invisible to both, so both learn the second name.
        if len(SCAN.findall(b)) != 2:
            print('apply: REFUSED - the row scan is in %d places, expected 2' % len(SCAN.findall(b)))
            return 4
        if b.count(MSG_OLD) != 1:
            print('apply: REFUSED - the copy sentence pair is in %d places' % b.count(MSG_OLD))
            return 5
        b = SCAN.sub(SCAN_NEW, b, count=2).replace(MSG_OLD, MSG_NEW)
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
    if 'Round 15009' not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 15009 (w11): the Continue-watching copy ignores the search, because its rows are not the rows the helper reads.\n\n"
            "libSearchShown5638 learns which rows a card is drawing from li[data-vid]. The Continue-watching card's rows carry\n"
            "data-libvid instead (round 5629 named them that on purpose, so the long-press sheet leaves them alone), so the\n"
            "helper found no rows, answered null, and libSearchNarrow5638 handed the whole list back: with two unfinished\n"
            "videos and a search that hid both, the copy said \"Continue watching list copied\" over two hidden rows.\n"
            "The repair is in the helper - a row is a row under either name - and the refusal moves with it: with rows in the\n"
            "store but none on screen, the sentence names the filter instead of telling the person to watch something new.\n"
            "Red first: the guard seeds two unfinished rows, searches for a word that matches nothing, and presses Copy; on the\n"
            "base it says the list was copied. It also holds the other side: with the search cleared the same button still\n"
            "copies the card.\n")
        print('apply: lane note written')
    print('apply: the row reader knows both names')
    return 0


if __name__ == '__main__':
    sys.exit(main())
