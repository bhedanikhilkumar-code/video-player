#!/usr/bin/env python3
# 16471 (w11): the Double chip says when the loop already runs to the end of the video.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16471'
OLD_A = ('      if(b-a<GAP7562){ tooSmall7577(); return; }\n'
         '      loopA=a; loopB=b; lpLoopCount=0;')
NEW_A = ('      if(b-a<GAP7562){ tooSmall7577(); return; }\n'
         '      /* Round ' + NUM + ' (w11): near the end of the file Double cannot keep its promise - it clamps to the file, so\n'
         '         the loop grows by a fraction and then stops growing at all, and that last press did nothing and said nothing\n'
         '         while the chip stayed live. Halve has had its own sentence for its limit since 7577; Double has one now. */\n'
         '      if(b-a<=len+0.01){ tooLong' + NUM + '(); return; }\n'
         '      loopA=a; loopB=b; lpLoopCount=0;')
OLD_B = 'function tooSmall7577(){ toast(T("The loop is already as small as it can get.")); }'
NEW_B = (OLD_B + '\n    function tooLong' + NUM + '(){ toast(T("The loop already runs to the end of the video.")); }')
TR_ANCHOR = '"The loop is already as small as it can get.": ["\u0932\u0942\u092a \u0907\u0938\u0938\u0947 \u091b\u094b\u091f\u093e \u0928\u0939\u0940\u0902 \u0939\u094b \u0938\u0915\u0924\u093e.", "\u0ab2\u0ac2\u0aaa \u0a86\u0aa8\u0abe\u0aa5\u0ac0 \u0aa8\u0abe\u0aa8\u0ac1\u0a82 \u0aa8 \u0aa5\u0a88 \u0ab6\u0a95\u0ac7."],'
TR_NEW = TR_ANCHOR + '    "The loop already runs to the end of the video.": ["\u0932\u0942\u092a \u092a\u0939\u0932\u0947 \u0938\u0947 \u0935\u0940\u0921\u093f\u092f\u094b \u0915\u0947 \u0905\u0902\u0924 \u0924\u0915 \u0939\u0948.", "\u0ab2\u0ac2\u0aaa \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb\u0aa8\u0abe \u0a85\u0a82\u0aa4 \u0ab8\u0ac1\u0aa7\u0ac0 \u0a9b\u0ac7."],'
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
pages = [c for c in named if OLD_A in io.open(c, encoding='utf8').read()]
tables = [c for c in named if TR_ANCHOR in io.open(c, encoding='utf8').read()]
print('apply: the size chips are in ' + str(pages) + ', the sentence table in ' + str(tables))
if len(pages) != 1 or len(tables) != 1:
    print('apply: REFUSED - expected the chips in one bundle and the table in one bundle'); sys.exit(3)
renames = {}
for path, pairs, label in ((pages[0], ((OLD_A, NEW_A), (OLD_B, NEW_B)), 'the end-of-file sentence'),
                           (tables[0], ((TR_ANCHOR, TR_NEW),), 'its Hindi and Gujarati row')):
    b = io.open(path, encoding='utf8').read()
    if NEW_A in b or TR_NEW in b:
        print('apply: ' + path + ' already carries ' + label)
    else:
        for old, new in pairs:
            if b.count(old) != 1:
                print('apply: REFUSED - an anchor is in %d places in %s' % (b.count(old), path)); sys.exit(4)
            b = b.replace(old, new)
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
        print('apply: ' + path + ' carries ' + label)
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        renames[path] = newname
mf = 'scripts/bundles.manifest'
m = io.open(mf, encoding='utf8').read()
for old, new in renames.items():
    html = html.replace(old, new)
    oldline = old + ' ' + old.split('.')[1]
    newline = new + ' ' + new.split('.')[1]
    if oldline in m:
        m = m.replace(oldline, newline)
    else:
        m = '\n'.join([l for l in m.split('\n') if not l.startswith(old + ' ')])
        m = newline + '\n' + m if m.strip() else newline + '\n'
io.open(mf, 'w', encoding='utf8', newline='\n').write(m)
for new in renames.values():
    if new not in html:
        print('apply: REFUSED - index.html does not name ' + new); sys.exit(5)
io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
print('apply: ' + str(renames))
sys.exit(0)
