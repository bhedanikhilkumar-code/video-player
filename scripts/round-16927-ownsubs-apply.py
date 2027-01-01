#!/usr/bin/env python3
# 16933 (w11): the timing keys know the app's own subtitle file.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16927'
OLD = 'typeof window.__vpNoSubs13997 === "function" && window.__vpNoSubs13997()'
NEW = ('typeof window.__vpNoSubs' + NUM + ' === "function" && window.__vpNoSubs' + NUM + '()')
HELPER = ('  /* Round ' + NUM + ' (w11): __vpNoSubs13997 only knows the video\'s <track>, and a local file\'s subtitle file is the\n'
          '     app\'s own overlay - so with a subtitle file loaded and on screen, F6, F7, F8 and F9 all refused with "Subtitle\n'
          '     timing needs a subtitle file." and moved nothing. Measured with a local file and a one-cue .srt: the own row\n'
          '     was live and its chips moved the timing, while the keys answered "This file has no subtitles." C and Y were\n'
          '     taught the same lesson in 8141 and 9325; the timing keys ask the own row too now. */\n'
          '  window.__vpNoSubs' + NUM + ' = function () {\n'
          '    var own' + NUM + ' = document.getElementById("subOff314");\n'
          '    if (own' + NUM + ' && !own' + NUM + '.hidden) return "";\n'
          '    return (typeof window.__vpNoSubs13997 === "function") ? window.__vpNoSubs13997() : "";\n'
          '  };\n')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
hits = [c for c in named if OLD in io.open(c, encoding='utf8').read()]
print('apply: the timing keys are in ' + str(hits))
if len(hits) != 1:
    print('apply: REFUSED - expected the keys in one bundle'); sys.exit(3)
path = hits[0]
b = io.open(path, encoding='utf8').read()
if ('__vpNoSubs' + NUM) in b:
    print('apply: ' + path + ' already carries the helper')
else:
    if b.count(OLD) != 3:
        print('apply: REFUSED - the guard is in %d places, expected 3' % b.count(OLD)); sys.exit(4)
    anchor = '  document.addEventListener("keydown", function (e) {\n    // Round 319 fix 1:'
    if b.count(anchor) != 1:
        print('apply: REFUSED - the keydown anchor is in %d places' % b.count(anchor)); sys.exit(5)
    b = b.replace(anchor, HELPER + anchor)
    b = b.replace(OLD, NEW)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: ' + path + ' carries the helper and the three calls use it')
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
