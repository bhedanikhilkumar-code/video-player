#!/usr/bin/env python3
# 16518 (w11): a loop that stops on its own stops on B, not past it.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16518'
OLD_ONE = '    if(lpOnce7567){ lpOnce7567=false; lpOncePaint7567(); try{vid.pause();}catch(e){} loopText(); return; }'
NEW_ONE = ('    if(lpOnce7567){ lpOnce7567=false; lpOncePaint7567(); try{vid.pause();}catch(e){} '
           '/* Round ' + NUM + ' (w11): this pass ends on B, but the check runs on timeupdate, which lands up to a quarter '
           'second after the end - measured 8.32 s for a passage ending at 8.00, so the file came to rest past the end it '
           'was framed to. */ try{vid.currentTime=loopB;}catch(e){} loopText(); return; }')
OLD_DONE = ('    // the drill is over, so the player stops on B rather than looping a passage nobody is drilling\n'
            '    try{vid.pause();}catch(e){}')
NEW_DONE = ('    // the drill is over, so the player stops on B rather than looping a passage nobody is drilling\n'
            '    try{vid.pause();}catch(e){}\n'
            '    /* Round ' + NUM + ' (w11): the line above promised the player stops on B, and it stopped wherever the\n'
            '       timeupdate tick found it - measured 12.40 s for a passage ending at 12.00, so a counted drill ended past\n'
            '       the end of the passage and the loop line read B 0:12 over a playhead at 0:12.4. */\n'
            '    try{vid.currentTime=loopB;}catch(e){}')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
hit = [c for c in named if OLD_ONE in io.open(c, encoding='utf8').read()]
print('apply: the loop stop paths are in ' + str(hit))
if len(hit) != 1:
    print('apply: REFUSED - expected the loop stop paths in exactly one bundle'); sys.exit(3)
path = hit[0]
b = io.open(path, encoding='utf8').read()
if NEW_ONE in b:
    print('apply: the stop paths already land on B')
else:
    for old, new, label in ((OLD_ONE, NEW_ONE, 'Play once'), (OLD_DONE, NEW_DONE, 'the counted finish')):
        if b.count(old) != 1:
            print('apply: REFUSED - %s is in %d places' % (label, b.count(old))); sys.exit(4)
        b = b.replace(old, new)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: the stop paths land on B')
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
print('apply: ' + newname + ' stops on B')
sys.exit(0)
