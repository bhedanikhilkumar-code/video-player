#!/usr/bin/env python3
# 16288 (w11): the Recommended card only lists files.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16288'
MARK = 'p505hist' + NUM
OLD = 'Object.keys(hist).forEach(function (k) { if (!hist[k] || typeof hist[k] !== "object") { delete hist[k]; junk505++; } });'
NEW = ('Object.keys(hist).forEach(function (k) { var p505 = String(k).split("|"); if (!hist[k] || typeof hist[k] !== "object" || p505.length < 3 || String(k).indexOf("file:") !== 0) { delete hist[k]; junk505++; } });\n'
       '      /* Round ' + NUM + ' (w11): the shelf is a list of files, and this reader took every key in the store - a key that is\n'
       '         not "file:<name>|<size>|<modified>" painted a row of its own. Measured on the base with two real files and one\n'
       '         stray key "garbage": three rows, the third reading "garbage - Opened once" with a Play button for a file the\n'
       '         app never had, and the stray key counted against the 40-file cap. The de-dupe loop below already refused these\n'
       '         keys; the row list and the cap do too now, and the cleaned map is written back once like the junk filter. */')
html = io.open('index.html', encoding='utf8').read()
bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
if not hit:
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD) == 1]
print('apply: the Recommended reader is in ' + str(hit))
if len(hit) != 1:
    print('apply: REFUSED - expected the Recommended reader in exactly one bundle'); sys.exit(3)
path = hit[0]
b = io.open(path, encoding='utf8').read()
if MARK in b:
    print('apply: already refuses non-file keys')
else:
    if b.count(OLD) != 1:
        print('apply: REFUSED - the junk filter is in %d places' % b.count(OLD)); sys.exit(4)
    b = b.replace(OLD, NEW + '\n      var ' + MARK + ' = 1;')
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: the Recommended card refuses non-file keys')
data = open(path, 'rb').read()
num = path.split('.')[0].split('-')[1]
newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
if newname != path:
    os.rename(path, newname)
    html = html.replace(path, newname)
    mf = 'scripts/bundles.manifest'
    m = io.open(mf, encoding='utf8').read()
    oldline = path + ' ' + path.split('.')[1]
    newline = newname + ' ' + newname.split('.')[1]
    if oldline in m: m = m.replace(oldline, newline)
    else:
        m = '\n'.join([l for l in m.split('\n') if not l.startswith(path + ' ')])
        m = newline + '\n' + m if m.strip() else newline + '\n'
    io.open(mf, 'w', encoding='utf8', newline='\n').write(m)
if newname not in html:
    print('apply: REFUSED - index.html does not name ' + newname); sys.exit(5)
io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
print('apply: ' + newname + ' carries the file-only rule')
sys.exit(0)
