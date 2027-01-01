#!/usr/bin/env python3
# 17336 (w11): remove-duplicates answers on an empty queue.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17336'
OLD = ('addEventListener("click", function () {\n'
       '    // Round 292 fix 5: rows before the qAfter removal pointer shifting down never moved')
NEW = ('addEventListener("click", function () {\n'
       '    /* Round ' + NUM + ' (w11): with nothing in the queue this chip did nothing and said nothing - no toast, no panel, no\n'
       '       queue note - while the two chips beside it answer ("The queue is already empty." from Clear, "Nothing to continue\n'
       '       yet..." from Continue). Measured on an empty library: the press redrew the panel and left no word behind, so a\n'
       '       person could not tell it from a broken chip. It answers in Clear\'s own sentence now. */\n'
       '    if (!lib.queue.length) { toast(T("The queue is already empty.")); return; }\n'
       '    // Round 292 fix 5: rows before the qAfter removal pointer shifting down never moved')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
targets = [c for c in named if OLD in io.open(c, encoding='utf8').read()]
print('apply: the remove-duplicates handler is in ' + str(targets))
if len(targets) != 1:
    print('apply: REFUSED - expected the handler in one bundle'); sys.exit(3)
path = targets[0]
b = io.open(path, encoding='utf8').read()
if ('Round ' + NUM) in b:
    print('apply: ' + path + ' already answers on an empty queue')
else:
    io.open(path, 'w', encoding='utf8', newline='\n').write(b.replace(OLD, NEW))
    print('apply: ' + path + ' answers on an empty queue')
data = open(path, 'rb').read()
num = path.split('.')[0].split('-')[1]
new = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
if new != path:
    os.rename(path, new)
    html = html.replace(path, new)
    mf = 'scripts/bundles.manifest'
    m = io.open(mf, encoding='utf8').read()
    oldline = path + ' ' + path.split('.')[1]
    newline = new + ' ' + new.split('.')[1]
    if oldline in m:
        m = m.replace(oldline, newline)
    else:
        m = '\n'.join([l for l in m.split('\n') if not l.startswith(path + ' ')])
        m = newline + '\n' + m if m.strip() else newline + '\n'
    io.open(mf, 'w', encoding='utf8', newline='\n').write(m)
    if new not in html:
        print('apply: REFUSED - index.html does not name ' + new); sys.exit(6)
    io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
    print('apply: renamed ' + path + ' to ' + new)
print('apply: done')
sys.exit(0)
