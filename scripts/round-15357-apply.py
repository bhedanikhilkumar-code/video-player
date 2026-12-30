#!/usr/bin/env python3
# 15357 (w11): the shuffle-play toast says how many saved videos did not fit in the queue.
import glob, hashlib, io, os, re, sys

NUM = sys.argv[1]
OLD_CALL = 'var snapA475 = lib.queue.slice(), spA475 = qPos, saA475 = qAfter;\n      queueShuffleFill10144(pool);'
NEW_CALL = ("var snapA475 = lib.queue.slice(), spA475 = qPos, saA475 = qAfter;\n"
            "      var dropped15357 = queueShuffleFill10144(pool);\n"
            "      var say15357 = dropped15357 > 0 ? T(\"Playing {a} of the {b} saved videos in shuffled order.\").replace(\"{a}\", String(lib.queue.length)).replace(\"{b}\", String(pool.length)) : T(\"Playing everything saved in shuffled order: \") + lib.queue.length + \" \" + (lib.queue.length === 1 ? T(\"video\") : T(\"videos\")) + \".\";")
OLD_TOAST = 'T("Playing everything saved in shuffled order: ") + lib.queue.length + " " + (lib.queue.length === 1 ? T("video") : T("videos")) + "."'
NEW_TOAST = 'say15357'
TR_ANCHOR = '  (function () {\n    var btn = $("qAllShufBtn475");'
TR_NEW = ('  Object.assign(TR_MSG, {\n'
          '    "Playing {a} of the {b} saved videos in shuffled order.": ["{b} में से {a} सेव वीडियो शफ़ल क्रम में चल रहे हैं.", "{b} માંથી {a} સાચવેલા વિડિયો શફલ ક્રમમાં ચાલે છે."]\n'
          '  });\n' + TR_ANCHOR)
MARK = 'dropped15357'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD_CALL) == 1]
    print('apply: the shuffle chip is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the shuffle chip in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the shuffle toast already names what did not fit')
    else:
        for what, needle in (('shuffle fill call', OLD_CALL), ('shuffle toast', OLD_TOAST), ('shuffle module', TR_ANCHOR)):
            if b.count(needle) != 1:
                print('apply: REFUSED - the %s is in %d places' % (what, b.count(needle)))
                return 4
        b = b.replace(OLD_CALL, NEW_CALL).replace(OLD_TOAST, NEW_TOAST).replace(TR_ANCHOR, TR_NEW)
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = html.replace(path, newname)
        io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
        mf = 'scripts/bundles.manifest'
        try:
            m = io.open(mf, encoding='utf8').read()
            oldline = path + ' ' + path.split('.')[1]
            newline = newname + ' ' + newname.split('.')[1]
            if oldline in m:
                m = m.replace(oldline, newline)
            else:
                m = '\n'.join([l for l in m.split('\n') if not l.startswith(path + ' ')])
                m = newline + '\n' + m if m.strip() else newline + '\n'
            io.open(mf, 'w', encoding='utf8', newline='\n').write(m)
            print('apply: manifest names ' + newname)
        except IOError:
            print('apply: no manifest to update')
        print('apply: bundle renamed to ' + newname)
    else:
        print('apply: bundle name unchanged')
    ln = 'docs/lane-notes/w11.md'
    try:
        cur = io.open(ln, encoding='utf8').read()
    except IOError:
        cur = ''
    if 'Round %s' % NUM not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\n## %s (w11): the shuffle-play toast says how many saved videos did not fit in the queue.\n\n"
            "\"Shuffle play everything\" fills the queue from the saved lists up to the 50-video cap and then said\n"
            "\"Playing everything saved in shuffled order: 50 videos.\" - a claim about everything saved, over a queue that\n"
            "took fifty of sixty. The cap's own refusal (\"{n} not added: the queue is full at 50 videos.\") is a second\n"
            "toast that the success line replaces, so the last sentence a person reads still claimed the whole library.\n"
            "It now says \"Playing 50 of the 60 saved videos in shuffled order.\" when something was left out, and keeps\n"
            "the plain sentence when nothing was.\n"
            "Red first: sixty unwatched favourites, the chip pressed, and the toast claimed everything saved over a\n"
            "fifty-video queue. The guard also holds the other side - ten favourites give the plain sentence with no\n"
            "\"of\" in it.\n" % NUM)
        print('apply: lane note written')
    md = 'docs/lane-notes.md'
    try:
        row = io.open(md, encoding='utf8').read()
        total = len(re.findall(r'^## ', io.open(ln, encoding='utf8').read(), re.M))
        new_row, n = re.subn(r'(\| \[w11\.md\]\(lane-notes/w11\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(total) + m.group(2), row, count=1)
        if n == 1 and new_row != row:
            io.open(md, 'w', encoding='utf8', newline='\n').write(new_row)
            print('apply: lane-notes.md row set to %d sections' % total)
        else:
            print('apply: lane-notes.md row already at %d sections' % total)
    except IOError:
        print('apply: no docs/lane-notes.md to update')
    print('apply: done')
    return 0


if __name__ == '__main__':
    sys.exit(main())
