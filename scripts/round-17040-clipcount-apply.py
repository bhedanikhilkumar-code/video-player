#!/usr/bin/env python3
# 17040 (w11): a typed clip batch counts every line it could not read.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17040'
OLD_DECL = "var ta=$('clipTypedTa586'),added=0,skipped=0"
NEW_DECL = "var ta=$('clipTypedTa586'),added=0,skipped=0,noTimes" + NUM + "=0"
OLD_IGN = "if(!nums||nums.length<2)return"
NEW_IGN = ("if(!nums||nums.length<2){noTimes" + NUM + "++;return}")
OLD_SAY = ("state.textContent=added?(added===1?T('Added 1 range to the batch.'):T('Added {n} ranges to the batch.').replace('{n}',added))"
           "+(skipped?' '+T('{n} skipped (outside the file, too long, or batch full).').replace('{n}',skipped):'')")
NEW_SAY = ("/* Round " + NUM + " (w11): a line with no two times in it was returned on and never counted, so a four-line paste that\n"
           "           landed one range said \"Added 1 range to the batch. 2 skipped (outside the file, too long, or batch full).\" - three\n"
           "           lines had gone and the sentence accounted for two. The chapter paste box was fixed for this in 6082; the typed\n"
           "           clip batch counts them now and names the reason. */\n"
           "      state.textContent=added?(added===1?T('Added 1 range to the batch.'):T('Added {n} ranges to the batch.').replace('{n}',added))"
           "+(noTimes" + NUM + "?(noTimes" + NUM + "===1?' '+T('1 line has no two times in it.'):' '+T('{n} lines have no two times in them.').replace('{n}',noTimes" + NUM + ")):'')"
           "+(skipped?' '+T('{n} skipped (outside the file, too long, or batch full).').replace('{n}',skipped):'')")
TR_ANCHOR = '"Added 1 range to the batch.": ['
TR_NEW = ('"1 line has no two times in it.": ["1 \u092a\u0902\u0915\u094d\u0924\u093f \u092e\u0947\u0902 \u0926\u094b \u0938\u092e\u092f \u0928\u0939\u0940\u0902 \u0939\u0948\u0902\u0964", "1 \u0ab2\u0ac0\u0a9f\u0ac0\u0aae\u0abe\u0a82 \u0aac\u0ac7 \u0ab8\u0aae\u0aaf \u0aa8\u0aa5\u0ac0."], '
          '"{n} lines have no two times in them.": ["{n} \u092a\u0902\u0915\u094d\u0924\u093f\u092f\u094b\u0902 \u092e\u0947\u0902 \u0926\u094b \u0938\u092e\u092f \u0928\u0939\u0940\u0902 \u0939\u0948\u0902\u0964", "{n} \u0ab2\u0ac0\u0a9f\u0ac0\u0a93\u0aae\u0abe\u0a82 \u0aac\u0ac7 \u0ab8\u0aae\u0aaf \u0aa8\u0aa5\u0ac0."], ')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
targets = [c for c in named if OLD_DECL in io.open(c, encoding='utf8').read()]
if len(targets) != 1:
    print('apply: REFUSED - expected the batch handler in one bundle, got ' + str(targets)); sys.exit(3)
path = targets[0]
b = io.open(path, encoding='utf8').read()
if ('noTimes' + NUM) in b:
    print('apply: ' + path + ' already counts the lines without two times')
else:
    for old, new in ((OLD_DECL, NEW_DECL), (OLD_IGN, NEW_IGN), (OLD_SAY, NEW_SAY)):
        if b.count(old) != 1:
            print('apply: REFUSED - anchor in %d places: %s' % (b.count(old), old[:50])); sys.exit(4)
        b = b.replace(old, new)
    if TR_NEW not in b:
        if b.count(TR_ANCHOR) != 1:
            print('apply: REFUSED - the table anchor is in %d places' % b.count(TR_ANCHOR)); sys.exit(5)
        b = b.replace(TR_ANCHOR, TR_NEW + TR_ANCHOR)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: ' + path + ' counts the lines without two times, with Hindi and Gujarati rows')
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
