#!/usr/bin/env python3
# 14805 (w11): the empty-filter sentence names the tag filter too.
#
# Typing "tag:" (or "tag: exam") and getting "A filter needs a word after the colon - try channel:name." tells the person to
# try a different filter from the one they were typing, while the app's own filter list two sentences away names both
# channel:name and tag:name. The sentence names both now.
import glob, hashlib, io, os, re, subprocess, sys

OLD_MSG = '"A filter needs a word after the colon - try channel:name."'
NEW_MSG = '"A filter needs a word after the colon - try channel:name or tag:name."'
OLD_ROW = ('"A filter needs a word after the colon - try channel:name.": '
           '["\u092b\u093c\u093f\u0932\u094d\u091f\u0930 \u092e\u0947\u0902 \u0915\u094b\u0932\u0928 \u0915\u0947 \u092c\u093e\u0926 \u0936\u092c\u094d\u0926 \u0932\u093f\u0916\u0947\u0902 - \u091c\u0948\u0938\u0947 channel:name.", '
           '"\u0aab\u0abf\u0ab2\u0acd\u0a9f\u0ab0\u0aae\u0abe\u0a82 \u0a95\u0acb\u0ab2\u0aa8 \u0aaa\u0a9b\u0ac0 \u0ab6\u0aac\u0acd\u0aa6 \u0ab2\u0a96\u0acb - \u0a9c\u0ac7\u0aae \u0a95\u0ac7 channel:name."]')
NEW_ROW = ('"A filter needs a word after the colon - try channel:name or tag:name.": '
           '["\u092b\u093c\u093f\u0932\u094d\u091f\u0930 \u092e\u0947\u0902 \u0915\u094b\u0932\u0928 \u0915\u0947 \u092c\u093e\u0926 \u0936\u092c\u094d\u0926 \u0932\u093f\u0916\u0947\u0902 - \u091c\u0948\u0938\u0947 channel:name \u092f\u093e tag:name.", '
           '"\u0aab\u0abf\u0ab2\u0acd\u0a9f\u0ab0\u0aae\u0abe\u0a82 \u0a95\u0acb\u0ab2\u0aa8 \u0aaa\u0a9b\u0ac0 \u0ab6\u0aac\u0acd\u0aa6 \u0ab2\u0a96\u0acb - \u0a9c\u0ac7\u0aae \u0a95\u0ac7 channel:name \u0a85\u0aa5\u0ab5\u0abe tag:name."]')


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    marker = 'try channel:name or tag:name.'
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD_MSG) >= 1]
    if not hit:
        hit = [n for n in bundles if marker in io.open(n, encoding='utf8').read()]
    print('apply: the empty-filter sentence is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the empty-filter sentence in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if marker in b:
        print('apply: the sentence already names both filters')
    else:
        if b.count(OLD_ROW) != 1:
            print('apply: REFUSED - the translation row is not in exactly one place')
            return 4
        b = b.replace(OLD_ROW, NEW_ROW).replace(OLD_MSG, NEW_MSG)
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
    if True:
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
    if 'Round 14805' not in curln:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\nRound 14805 (w11): the empty-filter sentence names the tag filter too.\n\n"
            "Typing \"tag:\" and getting \"A filter needs a word after the colon - try channel:name.\" told the person to try\n"
            "a different filter from the one they were typing, while the app's own filter list names both channel:name and\n"
            "tag:name. The sentence names both now, in all three languages.\n"
            "Red first: the guard types \"tag:\" in the library search and requires the sentence to name tag:name; on the\n"
            "base it names only channel:name.\n")
        print('apply: lane note written')
    print('apply: the empty-filter sentence names both filters')
    return 0


if __name__ == '__main__':
    sys.exit(main())
