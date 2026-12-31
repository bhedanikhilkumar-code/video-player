#!/usr/bin/env python3
# 16769 (w11): the loop library filter row fits a phone.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16769'
OLD = '''<div style='display:grid;gap:8px;margin:10px 0'><input type='search' class='chip' id='loopSearch419' style='width:100%;min-width:0' dir='auto'><select class='chip' id='loopVideo419' style='width:100%;min-width:0'></select>'''
NEW = '''<div style='display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:10px 0'><input type='search' class='chip' id='loopSearch419' style='width:100%;min-width:0' dir='auto'><select class='chip' id='loopVideo419' style='width:calc(100% - 46px);min-width:0;max-width:100%'></select>'''
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
hits = [c for c in named if OLD in io.open(c, encoding='utf8').read()]
print('apply: the loop library row is in ' + str(hits))
if len(hits) != 1:
    print('apply: REFUSED - expected the row in one bundle'); sys.exit(3)
path = hits[0]
b = io.open(path, encoding='utf8').read()
if "width:calc(100% - 46px);min-width:0;max-width:100%'></select>" in b:
    print('apply: ' + path + ' already carries the fix')
else:
    if b.count(OLD) != 1:
        print('apply: REFUSED - the anchor is in %d places' % b.count(OLD)); sys.exit(4)
    # Round 16769 (w11): the card is a grid with one implicit column, and the column took the video select's
    # intrinsic width - the longest option - so on a phone the filter row was wider than the card it sits in
    # (measured at 390 px: the card 290, the select 336). The column is minmax(0,1fr) now, and the select is
    # capped at the card's width, so the row wraps inside the card instead of running past it.
    b = b.replace(OLD, NEW)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: ' + path + ' carries the fix')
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
        print('apply: REFUSED - index.html does not name ' + new); sys.exit(5)
io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
print('apply: ' + str(renames))
sys.exit(0)
