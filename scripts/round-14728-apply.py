#!/usr/bin/env python3
# 14728 (w11): the favourites chips say the filter hid the rows, not that the list is empty.
#
# Shuffle play favourites, Queue unwatched favourites and Queue the best-rated favourites each narrow with
# libSearchNarrow5638, and each answered "No favourites to shuffle." / "No unwatched favourites to add to the queue." /
# "No favourites rated 4 or 5 stars to add." when a search had hidden every row of a list that still holds them. Round
# 14712 fixed the copy and export helpers the same way: count the rows the card holds and say which of the two it is.
import glob, hashlib, io, os, re, subprocess, sys

EDITS = [
    ('if (!pool.length) { showLibErr(T("No favourites to shuffle.")); return; }',
     'if (!pool.length) { var favRows14728a = favList && favList.querySelectorAll ? favList.querySelectorAll("li[data-vid]").length : 0; showLibErr(T(favRows14728a ? "The filters hide every video - nothing to save." : "No favourites to shuffle.")); return; }'),
    ('if (!add.length) { showLibErr(eligible && leftOut ? T("The queue is full at " + QUEUE_CAP + " videos.") : T("No unwatched favourites to add to the queue.")); return; }',
     'if (!add.length) { var favRows14728b = favList && favList.querySelectorAll ? favList.querySelectorAll("li[data-vid]").length : 0; showLibErr(T(eligible && leftOut ? "The queue is full at " + QUEUE_CAP + " videos." : favRows14728b ? "The filters hide every video - nothing to save." : "No unwatched favourites to add to the queue.")); return; }'),
    ('if (!add.length) { showLibErr(eligible && leftOut ? T("The queue is full at " + QUEUE_CAP + " videos.") : T("No favourites rated 4 or 5 stars to add.")); return; }',
     'if (!add.length) { var favRows14728c = favList && favList.querySelectorAll ? favList.querySelectorAll("li[data-vid]").length : 0; showLibErr(T(eligible && leftOut ? "The queue is full at " + QUEUE_CAP + " videos." : favRows14728c ? "The filters hide every video - nothing to save." : "No favourites rated 4 or 5 stars to add.")); return; }'),
]


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if all(io.open(n, encoding='utf8').read().count(o) == 1 for o, _ in EDITS)]
    print('apply: the favourites chips are in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the three favourites chips in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if 'favRows14728a' in b:
        print('apply: the chips already name the filter')
    else:
        for o, n2 in EDITS:
            b = b.replace(o, n2)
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
    t = io.open('package.json', encoding='utf8').read()
    m = re.search(r'"version":\s*"(\d+)\.(\d+)\.(\d+)"', t)
    if not m:
        print('apply: REFUSED - no readable version line in package.json')
        return 7
    maj, mnr, pat = int(m.group(1)), int(m.group(2)), int(m.group(3))
    cur = '%d.%d.%d' % (maj, mnr, pat)

    def bump(v):
        a, bb, c = [int(x) for x in v.split('.')]
        return '%d.0.0' % (a + 1) if bb >= 9 else '%d.%d.0' % (a, bb + 1)
    nxt = bump(cur)
    try:
        out = subprocess.run(['git', 'ls-remote', '--tags', 'origin'], capture_output=True, text=True, timeout=60).stdout
        tags = re.findall(r'refs/tags/(v\d+\.\d+\.\d+)$', out, re.M)
        if tags:
            live = max(tuple(int(x) for x in t[1:].split('.')) for t in tags)
            if tuple(int(x) for x in nxt.split('.')) <= live:
                nxt = bump('%d.%d.%d' % live)
            for _ in range(5):
                if ('v' + nxt) in tags:
                    nxt = bump(nxt)
                else:
                    break
    except Exception as e:
        print('apply: the live tags could not be read (' + str(e) + '), using the base step alone')
    io.open('package.json', 'w', encoding='utf8', newline='\n').write(t.replace('"version": "%s"' % cur, '"version": "%s"' % nxt, 1))
    print('apply: package.json version ' + cur + ' -> ' + nxt)
    ln = 'docs/lane-notes/w11.md'
    try:
        curln = io.open(ln, encoding='utf8').read()
    except IOError:
        curln = ''
    if 'Round 14728' not in curln:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 14728 (w11): the favourites chips name the filter that hid the rows.\n\n"
            "Shuffle play favourites, Queue unwatched favourites and Queue the best-rated favourites narrowed with\n"
            "libSearchNarrow5638 and, when nothing survived, said the list itself was empty - while the card still held\n"
            "the rows a search had hidden. Each counts the rows the card holds now and says which of the two it is, the\n"
            "shape round 14712 gave the copy and export helpers.\n"
            "Red first: the guard seeded three favourites (one rated 5), searched for a word that matches nothing, and each\n"
            "of the three chips answered the empty message on the base; the fixed tree names the filter.\n")
        print('apply: lane note written')
    print('apply: the favourites chips name the filter')
    return 0


if __name__ == '__main__':
    sys.exit(main())
