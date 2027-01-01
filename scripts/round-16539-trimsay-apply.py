#!/usr/bin/env python3
# 16539 (w11): a trim chip that cannot move an end says why.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16539'
HELPER = ('var refuseWhy' + NUM + '="", refuseAt' + NUM + '=0;\n'
          '    /* Round ' + NUM + ' (w11): every trim chip refused in silence when its end could not move - measured on the base\n'
          '       with a 0:10-0:12 loop: A+ stopped at 0:11.5 (the 0.5 s the two ends must keep between them) and said nothing,\n'
          '       and A- at the start of the file and B+ at the end of the file did the same, with the chip live the whole time.\n'
          '       Halve and Double already say why they cannot go further; the four trim chips say it now, once per press rather\n'
          '       than once per 200 ms while the chip is held. */\n'
          '    function refuse' + NUM + '(why){ var t' + NUM + '=Date.now();\n'
          '      if(refuseWhy' + NUM + '===why&&t' + NUM + '-refuseAt' + NUM + '<1200)return;\n'
          '      refuseWhy' + NUM + '=why; refuseAt' + NUM + '=t' + NUM + ';\n'
          '      var say=why==="start"?T("The loop already starts at the beginning of the video.")\n'
          '        :why==="end"?T("The loop already runs to the end of the video.")\n'
          '        :T("The loop is already as small as it can get.");\n'
          '      try{ if(typeof toast==="function") toast(say); }catch(e){} }\n'
          '    function step7558(d){')
REPL = (
    ('function step7558(d){', HELPER),
    ('if(d==="a-"){ if(loopA===null)return; loopA=Math.max(0,rnd7558(loopA-trimStep7569)); }',
     'if(d==="a-"){ if(loopA===null)return; if(loopA<=0){ refuse' + NUM + '("start"); return; } loopA=Math.max(0,rnd7558(loopA-trimStep7569)); }'),
    ('if(loopA+trimStep7569>loopB-GAP7558)return;', 'if(loopA+trimStep7569>loopB-GAP7558){ refuse' + NUM + '("gap"); return; }'),
    ('if(loopB-trimStep7569<loopA+GAP7558)return;', 'if(loopB-trimStep7569<loopA+GAP7558){ refuse' + NUM + '("gap"); return; }'),
    ('if(loopA!==null&&loopB+trimStep7569>lim)return;', 'if(loopA!==null&&loopB+trimStep7569>lim){ refuse' + NUM + '("end"); return; }'),
)
TR_ANCHOR = ('"The loop already runs to the end of the video.": ["\u0932\u0942\u092a \u092a\u0939\u0932\u0947 \u0938\u0947 \u0935\u0940\u0921\u093f\u092f\u094b \u0915\u0947 \u0905\u0902\u0924 \u0924\u0915 \u0939\u0948.", '
             '"\u0ab2\u0ac2\u0aaa \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb\u0aa8\u0abe \u0a85\u0a82\u0aa4 \u0ab8\u0ac1\u0aa7\u0ac0 \u0a9b\u0ac7."],')
TR_NEW = (TR_ANCHOR + '    "The loop already starts at the beginning of the video.": ["\u0932\u0942\u092a \u092a\u0939\u0932\u0947 \u0938\u0947 \u0935\u0940\u0921\u093f\u092f\u094b \u0915\u0940 \u0936\u0941\u0930\u0941\u0906\u0924 \u0938\u0947 \u0939\u0948.", '
          '"\u0ab2\u0ac2\u0aaa \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb\u0aa8\u0ac0 \u0ab6\u0ab0\u0ac2\u0a86\u0aa4\u0aa5\u0ac0 \u0a9b\u0ac7."],')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
pages = [c for c in named if 'function step7558(d){' in io.open(c, encoding='utf8').read()]
tables = [c for c in named if TR_ANCHOR in io.open(c, encoding='utf8').read()]
print('apply: the trim chips are in ' + str(pages) + ', the sentence table in ' + str(tables))
if len(pages) != 1 or len(tables) != 1:
    print('apply: REFUSED - expected the chips in one bundle and the table in one bundle'); sys.exit(3)
renames = {}
for path, pairs, label in ((pages[0], REPL, 'the trim refusal sentence'),
                           (tables[0], ((TR_ANCHOR, TR_NEW),), 'its Hindi and Gujarati row')):
    b = io.open(path, encoding='utf8').read()
    if ('refuse' + NUM) in b or TR_NEW in b:
        print('apply: ' + path + ' already carries ' + label)
    else:
        for old, new in pairs:
            if b.count(old) != 1:
                print('apply: REFUSED - an anchor is in %d places in %s' % (b.count(old), path)); sys.exit(4)
            b = b.replace(old, new)
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
        print('apply: ' + path + ' carries ' + label)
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
        print('apply: REFUSED - index.html does not name ' + new); sys.exit(5)
io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
print('apply: ' + str(renames))
sys.exit(0)
