#!/usr/bin/env python3
# 14663 (w11): the Rate backlog card says how many of the unrated videos it is not showing.
#
# The card lists five unrated videos (todo.slice(0, 5)) under a counter that counts every unrated video in favourites
# and history, so with seven unrated it shows five and the sentence above them reads as the whole backlog. The app's own
# cap sentences name what they leave out (rounds 14467 and 14496 for the downloads and bin caps); this one says it too.
import glob, hashlib, io, os, re, subprocess, sys

OLD = '$("rbCount").textContent = rbBack ? (rbFav ? rbBack + " \\u00b7 " + rbFav : rbBack) : rbFav;'
NEW = ('var rbCap14663 = todo.length > 5 ? T("Showing 5 of {n}.").replace("{n}", todo.length) : "";\n'
       '      /* Round 14663 (w11): the list draws five rows and the counter counts them all, so the five read as the whole\n'
       '         backlog. The line names the rest, in the words the downloads and bin caps already use. */\n'
       '      $("rbCount").textContent = (rbBack ? (rbFav ? rbBack + " \\u00b7 " + rbFav : rbBack) : rbFav) + (rbCap14663 ? " \\u00b7 " + rbCap14663 : "");')

ANCHOR = ('"of your favourite is rated": ["\u0906\u092a\u0915\u093e \u092a\u0938\u0902\u0926\u0940\u0926\u093e \u0930\u0947\u091f\u0947\u0921 \u0939\u0948", '
          '"\u0aa4\u0aae\u0abe\u0ab0\u0acb \u0aaa\u0ab8\u0a82\u0aa6\u0ac0\u0aa6\u0acb \u0ab0\u0ac7\u0a9f\u0ac7\u0aa1 \u0a9b\u0ac7"]\n  });')
ROW = ('"of your favourite is rated": ["\u0906\u092a\u0915\u093e \u092a\u0938\u0902\u0926\u0940\u0926\u093e \u0930\u0947\u091f\u0947\u0921 \u0939\u0948", '
       '"\u0aa4\u0aae\u0abe\u0ab0\u0acb \u0aaa\u0ab8\u0a82\u0aa6\u0ac0\u0aa6\u0acb \u0ab0\u0ac7\u0a9f\u0ac7\u0aa1 \u0a9b\u0ac7"],\n'
       '    "Showing 5 of {n}.": ["{n} \u092e\u0947\u0902 \u0938\u0947 5 \u0926\u093f\u0916 \u0930\u0939\u0947 \u0939\u0948\u0902.", '
       '"{n} \u0aae\u0abe\u0a82\u0aa5\u0ac0 5 \u0aa6\u0ac7\u0a96\u0abe\u0aaf \u0a9b\u0ac7."]\n  });')


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD) == 1]
    print('apply: the rate backlog counter is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the rate backlog counter in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if 'rbCap14663' in b:
        print('apply: the card already names the rows it does not show')
    else:
        if b.count(ANCHOR) != 1:
            print('apply: REFUSED - the translation row this round sits beside is not in exactly one place')
            return 4
        b = b.replace(OLD, NEW).replace(ANCHOR, ROW)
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
    if 'Round 14663' not in curln:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 14663 (w11): the Rate backlog card named the rows it does not show.\n\n"
            "The card draws five unrated videos (todo.slice(0, 5)) under a counter that counts every unrated video in\n"
            "favourites and history, so with seven unrated the five read as the whole backlog and two never appeared.\n"
            "The counter now ends with \"Showing 5 of 7.\", the shape the downloads cap (14467) and the bin cap (14496)\n"
            "already use. Red first: the guard seeded seven unrated favourites and failed on the base with the card text\n"
            "carrying no such sentence, and it passes on the fixed tree.\n")
        print('apply: lane note written')
    print('apply: the rate backlog card names the rows it does not show')
    return 0


if __name__ == '__main__':
    sys.exit(main())
