#!/usr/bin/env python3
# 14686 (w11): the Dust off favourites card names the favourites it does not show.
#
# pick() slices the dusty favourites to five, the card's button says "Queue these 5", and the rest are never mentioned -
# while the card already filters the whole list and so holds the count. The Rate backlog card (14663) and the most-watched
# card ("Top 5 of {n} videos") name what they leave out; this one does too, in the sentence 14663 added.
import glob, hashlib, io, os, re, subprocess, sys

OLD = 'all.hidden = list.length < 2; all.textContent = T("Queue these {n}").replace("{n}", list.length);'
NEW = ('all.hidden = list.length < 2;\n'
       '      /* Round 14686 (w11): pick() slices the dusty favourites to five and the card offered "Queue these 5" with no word\n'
       '         about the rest, so a person with eight dusty favourites never learned three were there. The card already\n'
       '         filters the whole list; that count is named now, in the sentence the Rate backlog card uses. */\n'
       '      var dustTotal14686 = (function () {\n'
       '        var hb = histRowById11368(), qd = {};\n'
       '        for (var qi = 0; qi < lib.queue.length; qi++) { var qq = lib.queue[qi]; if (qq && qq.id) qd[qq.id] = 1; }\n'
       '        return lib.favs.filter(function (x) { return x && x.id && !hb[x.id] && !qd[x.id]; }).length;\n'
       '      })();\n'
       '      all.textContent = T("Queue these {n}").replace("{n}", list.length) + (dustTotal14686 > list.length ? " \\u00b7 " + T("Showing 5 of {n}.").replace("{n}", dustTotal14686) : "");')


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD) == 1]
    print('apply: the dust card line is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the dust card line in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if 'dustTotal14686' in b:
        print('apply: the card already names the rows it does not show')
    else:
        io.open(path, 'w', encoding='utf8', newline='\n').write(b.replace(OLD, NEW))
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
    if 'Round 14686' not in curln:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 14686 (w11): the Dust off favourites card named the rows it does not show.\n\n"
            "pick() slices the dusty favourites to five and the card offered \"Queue these 5\" with no word about the\n"
            "rest, so eight dusty favourites read as five. The card already filters the whole list, so the count was in\n"
            "hand; it now ends with \"Showing 5 of 8.\", the sentence round 14663 added for the Rate backlog card.\n"
            "Red first: the guard seeded eight favourites with no history and no queue, and failed on the base with the\n"
            "card carrying no such sentence; it passes on the fixed tree.\n")
        print('apply: lane note written')
    print('apply: the dust card names the rows it does not show')
    return 0


if __name__ == '__main__':
    sys.exit(main())
