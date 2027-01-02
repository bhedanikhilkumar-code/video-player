#!/usr/bin/env python3
# 17371 (w11): a device file that ends with nothing following says it ended.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17371'
OLD = ('    if (!lib.queue.length) return;\n'
       '    if (typeof window.__vpQLoop317 === "function" && window.__vpQLoop317()) return;\n'
       '    sayQueueLine12435(lib.queue.length === 1\n'
       '      ? T("This file ended. 1 video waits in the queue.")\n'
       '      : T("This file ended. {n} videos wait in the queue.").replace("{n}", lib.queue.length));\n')
NEW = ('    if (typeof window.__vpQLoop317 === "function" && window.__vpQLoop317()) return;\n'
       '    /* Round ' + NUM + ' (w11): with nothing following, the end said nothing at all - measured with the twenty-second webm\n'
       '       and an empty queue: 0:20 / 0:20, no toast, the queue line still reading the mode summary, and the player still\n'
       '       saying "Now playing" while nothing played. A saved video always says when its playback ran out, so a file says it\n'
       '       now too, and names the wait when the queue has rows. */\n'
       '    sayQueueLine12435(!lib.queue.length\n'
       '      ? T("This file ended.")\n'
       '      : (lib.queue.length === 1\n'
       '        ? T("This file ended. 1 video waits in the queue.")\n'
       '        : T("This file ended. {n} videos wait in the queue.").replace("{n}", lib.queue.length)));\n')
TR_OLD = '    "This file ended. 1 video waits in the queue.": ["यह फ़ाइल ख़त्म हुई. कतार में 1 वीडियो इंतज़ार कर रहा है.", "આ ફાઇલ પૂરી થઈ. કતારમાં 1 વિડિયો રાહ જોઈ રહ્યો છે."],\n'
TR_NEW = (TR_OLD +
          '    "This file ended.": ["यह फ़ाइल ख़त्म हुई.", "આ ફાઇલ પૂરી થઈ."],\n')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
targets = [c for c in named if OLD in io.open(c, encoding='utf8').read() and TR_OLD in io.open(c, encoding='utf8').read()]
print('apply: the file-ended path and the copy table are in ' + str(targets))
if len(targets) != 1:
    print('apply: REFUSED - expected both anchors in one bundle'); sys.exit(3)
path = targets[0]
b = io.open(path, encoding='utf8').read()
if ('Round ' + NUM) in b:
    print('apply: ' + path + ' already says the file ended')
else:
    for old in (OLD, TR_OLD):
        if b.count(old) != 1:
            print('apply: REFUSED - anchor in %d places' % b.count(old)); sys.exit(4)
    b = b.replace(OLD, NEW).replace(TR_OLD, TR_NEW)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: ' + path + ' says the file ended')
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
