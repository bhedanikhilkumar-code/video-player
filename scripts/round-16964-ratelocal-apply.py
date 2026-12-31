#!/usr/bin/env python3
# 16964 (w11): the rating card names a local file honestly.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16964'
A1 = '    if (!id) { if (typeof window.toast === "function") window.toastFail9064(T("Load a video first, then rate it.")); return; }'
N1 = ('    if (!id) {\n'
      '      /* Round ' + NUM + ' (w11): the stars are keyed by the video id, so a local file has no rating - but the refusal said\n'
      '         "Load a video first, then rate it." while a video was open in the player. Measured with a local file loaded:\n'
      '         tapping a star answered "Load a video first, then rate it." and nothing was stored. A local file gets its own\n'
      '         sentence now; with nothing open at all the old one is still right. */\n'
      '      var lpRate' + NUM + ' = document.getElementById("lpVideo");\n'
      '      var localRate' + NUM + ' = !!(lpRate' + NUM + ' && !lpRate' + NUM + '.hidden && lpRate' + NUM + '.src);\n'
      '      if (typeof window.toast === "function") window.toastFail9064(T(localRate' + NUM + ' ? "Ratings are for videos opened from a link." : "Load a video first, then rate it."));\n'
      '      return;\n'
      '    }')
TR_ANCHOR = '"Load a video first, then rate it.": ['
TR_NEW = ('"Ratings are for videos opened from a link.": ["\u0930\u0947\u091f\u093f\u0902\u0917 \u0909\u0928 \u0935\u0940\u0921\u093f\u092f\u094b \u0915\u0947 \u0932\u093f\u090f \u0939\u0948 \u091c\u094b \u0932\u093f\u0902\u0915 \u0938\u0947 \u0916\u094b\u0932\u0947 \u0917\u090f \u0939\u094b\u0902\u0964", '
          '"\u0ab0\u0ac7\u0a9f\u0abf\u0a82\u0a97 \u0a8f \u0ab5\u0abf\u0aa1\u0abf\u0aaf\u0acb \u0aae\u0abe\u0a9f\u0ac7 \u0a9b\u0ac7 \u0a9c\u0ac7 \u0ab2\u0abf\u0a82\u0a95\u0aa5\u0ac0 \u0a96\u0acb\u0ab2\u0ab5\u0abe\u0aae\u0abe\u0a82 \u0a86\u0ab5\u0ac7."], ')
html = io.open('index.html', encoding='utf8').read()
if ('localRate' + NUM) in html:
    print('apply: index.html already carries the local-file sentence')
else:
    if html.count(A1) != 1:
        print('apply: REFUSED - the star anchor is in %d places' % html.count(A1)); sys.exit(3)
    html = html.replace(A1, N1)
    print('apply: index.html carries the local-file sentence')
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
tabs = [c for c in named if TR_ANCHOR in io.open(c, encoding='utf8').read()]
print('apply: the sentence table is in ' + str(tabs))
if len(tabs) != 1:
    print('apply: REFUSED - expected the table in one bundle'); sys.exit(4)
path = tabs[0]
b = io.open(path, encoding='utf8').read()
if TR_NEW in b:
    print('apply: ' + path + ' already carries its Hindi and Gujarati rows')
else:
    if b.count(TR_ANCHOR) != 1:
        print('apply: REFUSED - the table anchor is in %d places' % b.count(TR_ANCHOR)); sys.exit(5)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b.replace(TR_ANCHOR, TR_NEW + TR_ANCHOR))
    print('apply: ' + path + ' carries its Hindi and Gujarati rows')
renames = {}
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
        print('apply: REFUSED - index.html does not name ' + new); sys.exit(6)
io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
print('apply: ' + str(renames))
sys.exit(0)
