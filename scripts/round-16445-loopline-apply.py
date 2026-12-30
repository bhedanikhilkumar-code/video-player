#!/usr/bin/env python3
# 16445 (w11): the local loop line asks for the end that is still missing.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16445'
MARK = 'Round ' + NUM + ' (w11)'
OLD = ':T("Set A, then set B at least 0.5 seconds later."));'
NEW = (':(loopA!==null?"\u00b7 "+T("Set B at least 0.5 seconds later."):T("Set A, then set B at least 0.5 seconds later.")));'
       '/* Round ' + NUM + ' (w11): with A set and B not, this line read "A 0:10 Set A, then set B at least 0.5 seconds'
       ' later." - two sentences glued by a space, and it asked for the end that was already set. */')
OLDTR = '"Set A, then set B at least 0.5 seconds later.": ["A चुनें, फिर कम से कम 0.5 सेकंड बाद B चुनें.", "A પસંદ કરો, પછી ઓછામાં ઓછા 0.5 સેકન્ડ બાદ B પસંદ કરો."],'
NEWTR = (OLDTR + '    "Set B at least 0.5 seconds later.": ["\u0915\u092e \u0938\u0947 \u0915\u092e 0.5 \u0938\u0947\u0915\u0902\u0921 \u092c\u093e\u0926 B \u091a\u0941\u0928\u0947\u0902.", '
         '"\u0a93\u0a9b\u0abe\u0aae\u0abe\u0a82 \u0a93\u0a9b\u0abe 0.5 \u0ab8\u0ac7\u0a95\u0a82\u0aa1 \u0aac\u0abe\u0aa6 B \u0aaa\u0ab8\u0a82\u0aa6 \u0a95\u0ab0\u0acb."],')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
pages = [c for c in named if OLD in io.open(c, encoding='utf8').read()]
tables = [c for c in named if OLDTR in io.open(c, encoding='utf8').read()]
print('apply: the loop line is in ' + str(pages) + ', its sentence table in ' + str(tables))
if len(pages) != 1 or len(tables) != 1:
    print('apply: REFUSED - expected the line in one bundle and the table in one bundle'); sys.exit(3)
renames = {}
for path, old, new, label in ((pages[0], OLD, NEW, 'the missing-end line'),
                              (tables[0], OLDTR, NEWTR, 'its Hindi and Gujarati row')):
    b = io.open(path, encoding='utf8').read()
    if new in b:
        print('apply: ' + path + ' already carries ' + label)
    else:
        if b.count(old) != 1:
            print('apply: REFUSED - ' + label + ' is in %d places in %s' % (b.count(old), path)); sys.exit(4)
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
