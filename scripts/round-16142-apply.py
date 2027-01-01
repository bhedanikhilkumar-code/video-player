#!/usr/bin/env python3
# 16142 (w11): the archive result line names what actually took the row, the cap or a row it could not read.
import glob, hashlib, io, os, sys

NUM = sys.argv[1]
M = 'archSplit' + NUM

OLD_INIT = 'var archDrop10147 = 0;'
NEW_INIT = ('var archDrop10147 = 0;\n'
            '          /* Round ' + NUM + ' (w11): the shelf\'s cleaner drops two kinds of row - one it cannot read, and one\n'
            '             past the shelf\'s 200 - and both were counted into one number that the result line then blamed on the\n'
            '             cap. Measured on the base: a backup carrying four readable parked rows and one row with a short id,\n'
            '             imported onto an empty shelf, said "The archive holds 200 videos at most, so one parked row was left\n'
            '             out." The cap took nothing; the row could not be read. The two counts are kept apart here and each\n'
            '             gets its own sentence below. */\n'
            '          var archUnread' + NUM + ' = 0;')

OLD_COUNT = ('if (Array.isArray(archParsed8247)) archDrop10147 = Math.max(0, archParsed8247.length - archClean8247.length);')
NEW_COUNT = ('if (Array.isArray(archParsed8247)) {\n'
             '                var archReadable' + NUM + ' = archParsed8247.filter(function (x) { return x && typeof x.id === "string" && /^[a-zA-Z0-9_-]{11}$/.test(x.id); }).length;\n'
             '                archUnread' + NUM + ' = Math.max(0, archParsed8247.length - archReadable' + NUM + ');\n'
             '              }')

OLD_LINE = 'if (archDrop10147 === 1) add7650(T("The archive holds 200 videos at most, so one parked row was left out."), true);'
NEW_LINE = ('if (archUnread' + NUM + ' === 1) add7650(T("One parked row could not be read, so it was left out."), true);\n'
            '        else if (archUnread' + NUM + ' > 1) add7650(T("{n} parked rows could not be read, so they were left out.").replace("{n}", archUnread' + NUM + '), true);\n'
            '        ' + OLD_LINE)

TR_ANCHOR = '  Object.assign(TR_MSG, {\n    "They are still on this device, not in the lists.":'
TR_NEW = ('  Object.assign(TR_MSG, {\n'
          '    "One parked row could not be read, so it was left out.": ["\u090f\u0915 \u0938\u0947\u0935 \u092a\u0902\u0915\u094d\u0924\u093f \u092a\u0922\u093c\u0940 \u0928\u0939\u0940\u0902 \u091c\u093e \u0938\u0915\u0940, \u0907\u0938\u0932\u093f\u090f \u0935\u0939 \u091b\u094b\u0921\u093c \u0926\u0940 \u0917\u0908.", "\u0a8f\u0a95 \u0ab8\u0ac7\u0ab5 \u0aaa\u0a82\u0a95\u0acd\u0aa4\u0abf \u0ab5\u0abe\u0a82\u0a9a\u0ac0 \u0aa8 \u0ab6\u0a95\u0abe\u0a88, \u0aa4\u0ac7\u0aa5\u0ac0 \u0aa4\u0ac7 \u0a9b\u0acb\u0aa1\u0ac0 \u0aa6\u0ac7\u0ab5\u0abe\u0a88."],\n'
          '    "{n} parked rows could not be read, so they were left out.": ["{n} \u0938\u0947\u0935 \u092a\u0902\u0915\u094d\u0924\u093f\u092f\u093e\u0901 \u092a\u0922\u093c\u0940 \u0928\u0939\u0940\u0902 \u091c\u093e \u0938\u0915\u0940\u0902, \u0907\u0938\u0932\u093f\u090f \u0935\u0947 \u091b\u094b\u0921\u093c \u0926\u0940 \u0917\u0908\u0902.", "{n} \u0ab8\u0ac7\u0ab5 \u0aaa\u0a82\u0a95\u0acd\u0aa4\u0abf\u0a93 \u0ab5\u0abe\u0a82\u0a9a\u0ac0 \u0aa8 \u0ab6\u0a95\u0abe\u0a88, \u0aa4\u0ac7\u0aa5\u0ac0 \u0aa4\u0ac7 \u0a9b\u0acb\u0aa1\u0ac0 \u0aa6\u0ac7\u0ab5\u0abe\u0a88."],\n'
          '  });\n' + TR_ANCHOR)


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if M in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD_COUNT) == 1]
    print('apply: the archive result line is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the archive result line in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if M in b:
        print('apply: the archive line already names the unreadable rows')
    else:
        for what, needle in (('drop counter', OLD_INIT), ('cleaner count', OLD_COUNT), ('cap sentence', OLD_LINE), ('TR_MSG anchor', TR_ANCHOR)):
            if b.count(needle) != 1:
                print('apply: REFUSED - the %s is in %d places' % (what, b.count(needle)))
                return 4
        b = (b.replace(OLD_INIT, NEW_INIT).replace(OLD_COUNT, NEW_COUNT)
              .replace(OLD_LINE, NEW_LINE).replace(TR_ANCHOR, TR_NEW))
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = html.replace(path, newname)
        # the manifest names every bundle by hash: a line left for the old name is a removal no patch script authored
        mf = 'scripts/bundles.manifest'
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
    if newname not in html:
        print('apply: REFUSED - index.html does not name ' + newname)
        return 5
    io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
    print('apply: ' + newname + ' carries the split count')
    return 0


if __name__ == '__main__':
    sys.exit(main())
