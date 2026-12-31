#!/usr/bin/env python3
# 14746 (w11): Copy ratings follows the card, like every other copy chip in the favourites card.
#
# "Copy ratings" built its list from the raw store (lib.favs), so with a search on it copied every rated favourite the card
# was hiding - and with nothing left on screen it still said "Rated favourites copied". Rounds 5643 and 5649 made the other
# copy chips follow the card; this one was left.
import glob, hashlib, io, os, re, subprocess, sys

EDITS = [
    ('var rated = lib.favs.map(function (it, i) { return { it: it, r: vpRateOf(it.id), i: i }; })',
     'var rated = libSearchNarrow5638(favView(), favList).map(function (it, i) { return { it: it, r: vpRateOf(it.id), i: i }; })'),
    ('"Rated favourites copied", favCopyRatedBtn, function (it) { return " (" + byId[it.id] + " ★)"; });',
     '"Rated favourites copied", favCopyRatedBtn, function (it) { return " (" + byId[it.id] + " ★)"; }, null, favList);'),
]


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    marker = 'libSearchNarrow5638(favView(), favList).map'
    hit = [n for n in bundles if all(io.open(n, encoding='utf8').read().count(o) == 1 for o, _ in EDITS)]
    if not hit:
        # a second run on an already-applied tree: the old line is gone, the new one is there
        hit = [n for n in bundles if marker in io.open(n, encoding='utf8').read()]
    print('apply: the copy ratings chip is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the copy ratings chip in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if marker in b:
        print('apply: the chip already follows the card')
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
    if 'Round 14746' not in curln:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 14746 (w11): Copy ratings follows the card.\n\n"
            "The chip built its list from the raw store, so with a search on it copied every rated favourite the card was\n"
            "hiding, and with nothing left on screen it still said \"Rated favourites copied\". The other copy chips in this\n"
            "card have followed the card since rounds 5643 and 5649; this one does now, and its empty case names the filter\n"
            "(round 14712's shape).\n"
            "Red first: the guard seeded two rated favourites, searched for a word that matches nothing, pressed Copy\n"
            "ratings, and the base copied the hidden rows and said so; the fixed tree names the filter instead.\n")
        print('apply: lane note written')
    print('apply: the copy ratings chip follows the card')
    return 0


if __name__ == '__main__':
    sys.exit(main())
