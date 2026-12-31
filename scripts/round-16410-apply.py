#!/usr/bin/env python3
# 16403 (w11): the after-finishing rating card says plainly that nothing is pressed.
import glob, hashlib, io, os, re, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16403'
MARK = 'Round ' + NUM + ' (w11): 16402 gave these five stars'
OLD = re.compile(r'        /\* Round 16402 \(w11\): this card built five buttons.*?b\.setAttribute\("aria-pressed", String\(afterRate16402 === n\)\);\n', re.S)
NEW = ('        /* Round ' + NUM + ' (w11): 16402 gave these five stars a pressed state, set when the card was built from the rating\n'
       '           the video already has - but the hook below builds this card only for a video with no rating, so that half could\n'
       '           never run: the card always opened with nothing pressed, which is the one thing it has to say, and the build-time\n'
       '           read of the store was a promise it could not keep. The stars say "not pressed" plainly now, and the tap still\n'
       '           re-sets them from the store, which is the only moment the state can change. */\n'
       '        b.setAttribute("aria-pressed", "false");\n')
html = io.open('index.html', encoding='utf8').read()
bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
if not hit:
    hit = [n for n in bundles if len(OLD.findall(io.open(n, encoding='utf8').read())) == 1]
print('apply: the after-finish rating card is in ' + str(hit))
if len(hit) != 1:
    print('apply: REFUSED - expected the card in exactly one bundle'); sys.exit(3)
path = hit[0]
b = io.open(path, encoding='utf8').read()
if MARK in b:
    print('apply: the card already says nothing is pressed')
else:
    if len(OLD.findall(b)) != 1:
        print('apply: REFUSED - the 16402 build-time read is in %d places' % len(OLD.findall(b))); sys.exit(4)
    b = OLD.sub(NEW, b)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: the card says nothing is pressed')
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
print('apply: ' + newname + ' carries the plain pressed state')
sys.exit(0)
