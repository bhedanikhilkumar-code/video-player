#!/usr/bin/env python3
# 17000 (w11): a deleted chapter says so, offers the undo, and releases a loop anchored on it.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17000'
OLD = '      del.addEventListener("click", function () { list.splice(list.indexOf(ch), 1); chSave(); chRender(); });'
NEW = '''      del.addEventListener("click", function () {
        /* Round NUM (w11): one tap on the x removed a chapter with no note and no undo, and when that chapter was the one
           the practice loop was set to, the loop kept running and the status line kept naming a chapter that was gone.
           Measured on the base: the loop set from "Loop this chapter 1:00", then its x - the row disappeared, the line still
           said "Looping chapter 1:00 - 4:00.", and nothing offered the chapter back. The delete says so now, offers the
           undo, and a loop anchored on that chapter is released with the reason. */
        var atNUM = list.indexOf(ch), goneNUM = { t: ch.t, n: ch.n };
        var heldNUM = (loopA !== null && loopB !== null && Math.abs(loopA - ch.t) < 0.5) ? { a: loopA, b: loopB } : null;
        list.splice(atNUM, 1); chSave(); chRender();
        if (heldNUM) { resetLocalLoop(); chRender(); }
        var saidNUM = T("Chapter {t} deleted.").replace("{t}", chFmt(goneNUM.t));
        if (heldNUM) saidNUM += " " + T("Its chapter loop was released too.");
        var backNUM = function () {
          var l = chCur(); if (!l) return;
          l.splice(Math.min(atNUM, l.length), 0, goneNUM);
          l.sort(function (x, y) { return x.t - y.t; });
          chSave(); chRender();
          if (heldNUM) { loopA = heldNUM.a; loopB = heldNUM.b; lpLoopCount = 0; loopText(); setChLoopNote411(heldNUM.a, heldNUM.b); chRender(); }
        };
        if (window.toastUndo) window.toastUndo(saidNUM, backNUM, T("Chapter restored")); else toast(saidNUM);
      });'''.replace('NUM', NUM)
TR_ANCHOR = '"Chapter loop off.": ['
TR_NEW = ('"Chapter {t} deleted.": ["\u0905\u0927\u094d\u092f\u093e\u092f {t} \u0939\u091f\u093e \u0926\u093f\u092f\u093e \u0917\u092f\u093e\u0964", '
          '"\u0aaa\u0acd\u0ab0\u0a95\u0ab0\u0aa3 {t} \u0aa6\u0ac2\u0ab0 \u0a95\u0ab0\u0acd\u0aaf\u0ac1\u0a82."], '
          '"Its chapter loop was released too.": ["\u0909\u0938\u0915\u093e \u0905\u0927\u094d\u092f\u093e\u092f \u0932\u0942\u092a \u092d\u0940 \u091b\u094b\u0921\u093c \u0926\u093f\u092f\u093e \u0917\u092f\u093e\u0964", '
          '"\u0aa4\u0ac7\u0aa8\u0acb \u0aaa\u0acd\u0ab0\u0a95\u0ab0\u0aa3 \u0ab2\u0ac2\u0aaa \u0aaa\u0aa3 \u0a9b\u0acb\u0aa1\u0ac0 \u0aa6\u0ac0\u0aa7\u0acb."], '
          '"Chapter restored": ["\u0905\u0927\u094d\u092f\u093e\u092f \u0935\u093e\u092a\u0938 \u0906 \u0917\u092f\u093e", '
          '"\u0aaa\u0acd\u0ab0\u0a95\u0ab0\u0aa3 \u0aaa\u0abe\u0a9b\u0ac1\u0a82 \u0a86\u0ab5\u0acd\u0aaf\u0ac1\u0a82"], ')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
targets = [c for c in named if OLD in io.open(c, encoding='utf8').read()]
print('apply: the delete handler is in ' + str(targets))
if len(targets) != 1:
    print('apply: REFUSED - expected the delete handler in one bundle'); sys.exit(3)
handler = targets[0]
b = io.open(handler, encoding='utf8').read()
if ('gone' + NUM) in b:
    print('apply: ' + handler + ' already carries the delete sentence')
else:
    io.open(handler, 'w', encoding='utf8', newline='\n').write(b.replace(OLD, NEW))
    print('apply: ' + handler + ' carries the delete sentence')
tabs = [c for c in named if TR_ANCHOR in io.open(c, encoding='utf8').read()]
print('apply: the sentence table is in ' + str(tabs))
if len(tabs) != 1:
    print('apply: REFUSED - expected the table in one bundle'); sys.exit(4)
path = tabs[0]
t = io.open(path, encoding='utf8').read()
if TR_NEW in t:
    print('apply: ' + path + ' already carries its Hindi and Gujarati rows')
else:
    if t.count(TR_ANCHOR) != 1:
        print('apply: REFUSED - the table anchor is in %d places' % t.count(TR_ANCHOR)); sys.exit(5)
    io.open(path, 'w', encoding='utf8', newline='\n').write(t.replace(TR_ANCHOR, TR_NEW + TR_ANCHOR))
    print('apply: ' + path + ' carries its Hindi and Gujarati rows')
mf = 'scripts/bundles.manifest'
m = io.open(mf, encoding='utf8').read()
for old in (handler, path):
    data = open(old, 'rb').read()
    num = old.split('.')[0].split('-')[1]
    new = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if new == old:
        continue
    os.rename(old, new)
    html = html.replace(old, new)
    oldline = old + ' ' + old.split('.')[1]
    newline = new + ' ' + new.split('.')[1]
    if oldline in m:
        m = m.replace(oldline, newline)
    else:
        m = '\n'.join([l for l in m.split('\n') if not l.startswith(old + ' ')])
        m = newline + '\n' + m if m.strip() else newline + '\n'
    print('apply: renamed ' + old + ' to ' + new)
    if new not in html:
        print('apply: REFUSED - index.html does not name ' + new); sys.exit(6)
io.open(mf, 'w', encoding='utf8', newline='\n').write(m)
io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
print('apply: done')
sys.exit(0)
