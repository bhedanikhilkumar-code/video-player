#!/usr/bin/env python3
# 16696 (w11): the typed chapter list counts the lines it could not read.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16696'
EDITS = [
 ('      var added = 0, pastEnd = 0, full = 0, near = 0;',
  '      var added = 0, pastEnd = 0, full = 0, near = 0, noTime' + NUM + ' = 0;'),
 ('        if (!m) return;',
  '        if (!m) { if (ln.trim()) noTime' + NUM + '++; return; }'),
 ('        if (!isFinite(sec)) return;',
  '        if (!isFinite(sec)) { noTime' + NUM + '++; return; }'),
 ('      if (near) msg.textContent += " " + near + " " + T("skipped: too close to a chapter you already have.");',
  '      if (near) msg.textContent += " " + near + " " + T("skipped: too close to a chapter you already have.");\n'
  '      /* Round ' + NUM + ' (w11): a pasted line with no time at the start, or a time like 9:99 that is not a time, was\n'
  '         dropped before any counter saw it, so a ten-line list that landed six chapters said "Added 6 chapters." as if\n'
  '         the other four had never been written. 6082 counted the near-duplicate lines and 12745 stopped the format hint\n'
  '         from claiming no times were found, but these lines stayed invisible. They are counted and named now, and a\n'
  '         blank line is still not a line. */\n'
  '      if (noTime' + NUM + ') msg.textContent += " " + noTime' + NUM + ' + " " + T("skipped: no time at the start of the line.");'),
]
TR_ANCHOR = '"skipped: too close to a chapter you already have.": ['
TR_NEW = ('"skipped: no time at the start of the line.": ["\u091b\u094b\u0921\u093c\u093e: \u092a\u0902\u0915\u094d\u0924\u093f \u0915\u0940 \u0936\u0941\u0930\u0941\u0906\u0924 \u092e\u0947\u0902 \u0938\u092e\u092f \u0928\u0939\u0940\u0902 \u0939\u0948\u0964", '
          '"\u0a9b\u0acb\u0aa1\u0acd\u0aaf\u0ac1\u0a82: \u0ab2\u0ac0\u0a9f\u0ac0\u0aa8\u0ac0 \u0ab6\u0ab0\u0ac2\u0a86\u0aa4\u0aae\u0abe\u0a82 \u0ab8\u0aae\u0aaf \u0aa8\u0aa5\u0ac0."], ')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
hits = [c for c in named if EDITS[0][0] in io.open(c, encoding='utf8').read()]
print('apply: the paste handler is in ' + str(hits))
if len(hits) != 1:
    print('apply: REFUSED - expected the paste handler in one bundle'); sys.exit(3)
path = hits[0]
b = io.open(path, encoding='utf8').read()
if ('noTime' + NUM) in b:
    print('apply: ' + path + ' already carries the count')
else:
    for old, new in EDITS:
        if b.count(old) != 1:
            print('apply: REFUSED - an anchor is in %d places in %s' % (b.count(old), path)); sys.exit(4)
        b = b.replace(old, new)
    if b.count(TR_ANCHOR) != 1:
        print('apply: REFUSED - the sentence row anchor is in %d places' % b.count(TR_ANCHOR)); sys.exit(5)
    b = b.replace(TR_ANCHOR, TR_NEW + TR_ANCHOR)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: ' + path + ' carries the count and its Hindi and Gujarati rows')
data = open(path, 'rb').read()
num = path.split('.')[0].split('-')[1]
newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
renames = {}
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
        print('apply: REFUSED - index.html does not name ' + new); sys.exit(6)
io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
print('apply: ' + str(renames))
sys.exit(0)
