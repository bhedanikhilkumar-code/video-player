#!/usr/bin/env python3
# 16741 (w11): the next chapter chip names the chapter that sits past the end.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16741'
A1 = '      if (target < 0) { setFailMsg5553("This is the last chapter."); return; }'
N1 = ('      if (target < 0) {\n'
      '        /* Round ' + NUM + ' (w11): a chapter list can arrive from a longer copy of the same file, and 12828 stopped\n'
      '           Next from seeking to a chapter that starts past the end of this one. It then said "This is the last\n'
      '           chapter." beside a list that visibly carries more - measured on the base with a twelve-second file\n'
      '           whose list is 0:02 and 10:00: Next at 0:02 said "This is the last chapter." while the 10:00 row sat\n'
      '           right there in the list. The sentence now names that case; a file whose list really ends here keeps\n'
      '           the old sentence. */\n'
      '        var beyond' + NUM + ' = 0;\n'
      '        l.forEach(function (ch) { if (ch.t > cur + 0.5 && len12828 && ch.t >= len12828) beyond' + NUM + '++; });\n'
      '        setFailMsg5553(beyond' + NUM + ' ? "This is the last chapter in this file - the next one starts past its end." : "This is the last chapter.");\n'
      '        return;\n'
      '      }')
TR_ANCHOR = '"This is the last chapter.": ['
TR_NEW = ('"This is the last chapter in this file - the next one starts past its end.": ["\u092f\u0939 \u0907\u0938 \u095e\u093c\u093e\u0907\u0932 \u0915\u093e \u0906\u0916\u093c\u093f\u0930\u0940 \u0905\u0927\u094d\u092f\u093e\u092f \u0939\u0948 - \u0905\u0917\u0932\u093e \u0907\u0938\u0915\u0947 \u0905\u0902\u0924 \u0915\u0947 \u0906\u0917\u0947 \u0936\u0941\u0930\u0942 \u0939\u094b\u0924\u093e \u0939\u0948\u0964", '
          '"\u0a86 \u0a86 \u0aab\u0abe\u0a87\u0ab2\u0aa8\u0ac1\u0a82 \u0a9b\u0ac7\u0ab2\u0acd\u0ab2\u0ac1\u0a82 \u0a9a\u0ac7\u0aaa\u0acd\u0a9f\u0ab0 \u0a9b\u0ac7 - \u0a86\u0a97\u0ab3\u0aa8\u0ac1\u0a82 \u0aa4\u0ac7\u0aa8\u0abe \u0a85\u0a82\u0aa4 \u0aaa\u0a9b\u0ac0 \u0ab6\u0ab0\u0ac2 \u0a9d\u0abe\u0aaf \u0a9b\u0ac7."], ')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
hits = [c for c in named if A1 in io.open(c, encoding='utf8').read()]
tabs = [c for c in named if TR_ANCHOR in io.open(c, encoding='utf8').read()]
print('apply: the next chip is in ' + str(hits) + ', the sentence table in ' + str(tabs))
if len(hits) != 1 or len(tabs) != 1:
    print('apply: REFUSED - expected one bundle each'); sys.exit(3)
renames = {}
for path, old, new, label in ((hits[0], A1, N1, 'the past-the-end sentence'),
                              (tabs[0], TR_ANCHOR, TR_NEW + TR_ANCHOR, 'its Hindi and Gujarati rows')):
    b = io.open(path, encoding='utf8').read()
    if ('beyond' + NUM) in b or TR_NEW in b:
        print('apply: ' + path + ' already carries ' + label)
    else:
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
