#!/usr/bin/env python3
# 17117 (w11): pause-at-moments refuses on a file that can never have a moment.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17117'
OLD = '  if (pmBtn) pmBtn.addEventListener("click", function () {\n    pauseMarks = !pauseMarks'
NEW = ('  if (pmBtn) pmBtn.addEventListener("click", function () {\n'
       '    /* Round ' + NUM + ' (w11): this chip turned pause-at-moments on for any file and answered "The video will pause at\n'
       '       each saved moment." Measured with a file opened from this device: its own neighbour "Save this moment" says "This\n'
       '       needs a saved video, not a file opened from this device.", the shift and clear chips are disabled because the file\n'
       '       has no moments, and the pause loop itself skips every tick while there is no saved video - so the sentence promised\n'
       '       a pause this file can never reach. It refuses in the same words now and leaves the setting alone. */\n'
       '    if (!curId) { toast(T("This needs a saved video, not a file opened from this device.")); return; }\n'
       '    pauseMarks = !pauseMarks')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
targets = [c for c in named if OLD in io.open(c, encoding='utf8').read()]
print('apply: the pause-at-moments handler is in ' + str(targets))
if len(targets) != 1:
    print('apply: REFUSED - expected the handler in one bundle'); sys.exit(3)
path = targets[0]
b = io.open(path, encoding='utf8').read()
if ('Round ' + NUM) in b:
    print('apply: ' + path + ' already refuses on a local file')
else:
    io.open(path, 'w', encoding='utf8', newline='\n').write(b.replace(OLD, NEW))
    print('apply: ' + path + ' refuses on a file with no saved video')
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
