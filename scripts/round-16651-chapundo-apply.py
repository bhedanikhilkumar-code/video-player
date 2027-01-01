#!/usr/bin/env python3
# 16651 (w11): the auto-chapter split offers your own chapters back.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16651'
OLD = ('        list.length = 0; fresh.forEach(function (x) { list.push(x); });\n'
       '        chSave(); chRender();')
NEW = ('        var mine' + NUM + ' = list.slice();\n'
       '        list.length = 0; fresh.forEach(function (x) { list.push(x); });\n'
       '        chSave(); chRender();\n'
       '        /* Round ' + NUM + ' (w11): the split cleared the chapter list before it wrote its own parts, so a person who\n'
       '           had marked their own chapters lost them to one tap with nothing said and no way back - measured on a\n'
       '           twelve-minute file: a chapter at 2:00 became Part 1/2/3 and the toast line stayed empty. The app already\n'
       '           offers its own Undo note for the other destructive tap in this box (Clear loop), so the split offers the\n'
       '           same here when it has something of the person\'s to give back. */\n'
       '        if (mine' + NUM + '.length && typeof toastUndo === "function") {\n'
       '          toastUndo(T("Chapters split every {n} min.").replace("{n}", m) + " " + T("Your own chapters were replaced."), function () {\n'
       '            var now' + NUM + ' = chCur(); if (!now' + NUM + ') return;\n'
       '            now' + NUM + '.length = 0; mine' + NUM + '.forEach(function (x) { now' + NUM + '.push(x); });\n'
       '            chSave(); chRender();\n'
       '          }, T("Your own chapters are back."));\n'
       '        }')
TR_ANCHOR = '"Chapter added at ": ["\u0905\u0927\u094d\u092f\u093e\u092f \u091c\u0941\u0921\u093c\u093e: ", "\u0a9a\u0ac7\u0aaa\u0acd\u0a9f\u0ab0 \u0a89\u0aae\u0ac7\u0ab0\u0abe\u0aaf\u0ac1\u0a82: "],'
TR_NEW = (TR_ANCHOR + '    "Your own chapters were replaced.": ["\u0906\u092a\u0915\u0947 \u0905\u092a\u0928\u0947 \u0905\u0927\u094d\u092f\u093e\u092f \u092c\u0926\u0932 \u0926\u093f\u090f \u0917\u090f.", "\u0aa4\u0aae\u0abe\u0ab0\u0abe \u0aaa\u0acb\u0aa4\u0abe\u0aa8\u0abe \u0a9a\u0ac7\u0aaa\u0acd\u0a9f\u0ab0 \u0aac\u0aa6\u0ab2\u0abe\u0a88 \u0a97\u0aaf\u0abe."], '
          '    "Your own chapters are back.": ["\u0906\u092a\u0915\u0947 \u0905\u092a\u0928\u0947 \u0905\u0927\u094d\u092f\u093e\u092f \u0935\u093e\u092a\u0938 \u0906 \u0917\u090f.", "\u0aa4\u0aae\u0abe\u0ab0\u0abe \u0aaa\u0acb\u0aa4\u0abe\u0aa8\u0abe \u0a9a\u0ac7\u0aaa\u0acd\u0a9f\u0ab0 \u0aaa\u0abe\u0a9b\u0abe \u0a86\u0ab5\u0ac0 \u0a97\u0aaf\u0abe."],')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
pages = [c for c in named if OLD in io.open(c, encoding='utf8').read()]
tables = [c for c in named if TR_ANCHOR in io.open(c, encoding='utf8').read()]
print('apply: the split is in ' + str(pages) + ', the sentence table in ' + str(tables))
if len(pages) != 1 or len(tables) != 1:
    print('apply: REFUSED - expected the split in one bundle and the table in one bundle'); sys.exit(3)
renames = {}
for path, pairs, label in ((pages[0], ((OLD, NEW),), 'the undo offer'),
                           (tables[0], ((TR_ANCHOR, TR_NEW),), 'its Hindi and Gujarati rows')):
    b = io.open(path, encoding='utf8').read()
    if ('mine' + NUM) in b or TR_NEW in b:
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
