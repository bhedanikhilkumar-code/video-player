#!/usr/bin/env python3
# 16402 (w11): the after-finishing rating card's stars report which rating is set.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16402'
MARK = 'afterRatePressed' + NUM
OLD = ('var b = document.createElement("button"); b.type = "button"; b.className = "rate-star"; b.textContent = "★";\n'
       '        b.setAttribute("aria-label", n + " " + T(n > 1 ? "stars" : "star"));')
NEW = ('var b = document.createElement("button"); b.type = "button"; b.className = "rate-star"; b.textContent = "★";\n'
       '        /* Round ' + NUM + ' (w11): this card built five buttons that said what each one rates and never said which one is\n'
       '           set - the info row beside the player has reported its chosen star since 16233/16244, and this card, the one a\n'
       '           person meets the moment a video ends, reported nothing. Each star now carries its pressed state, set when the\n'
       '           card is built from the rating this video already has and re-set after a tap. */\n'
       '        var afterRate' + NUM + ' = 0; try { afterRate' + NUM + ' = Number((window.__vpRateMap9905() || {})[id]) || 0; } catch (eARP' + NUM + ') {}\n'
       '        b.setAttribute("aria-pressed", String(afterRate' + NUM + ' === n));\n'
       '        b.setAttribute("aria-label", n + " " + T(n > 1 ? "stars" : "star"));')
OLD2 = 'try { window.dispatchEvent(new Event("vp-rate-changed")); } catch (e) {}'
NEW2 = ('try { window.dispatchEvent(new Event("vp-rate-changed")); } catch (e) {}\n'
        '          /* Round ' + NUM + ' (w11): the tap is what changes the rating, so the pressed state is re-set here from the map\n'
        '             the write just landed in, the way the info row re-reads it in its own paint. */\n'
        '          try { var nowRate' + NUM + ' = Number((window.__vpRateMap9905() || {})[id]) || 0;\n'
        '            [].forEach.call(wrap.querySelectorAll(".rate-star"), function (x, k) { x.setAttribute("aria-pressed", String(nowRate' + NUM + ' === (k + 1))); }); } catch (eARP2' + NUM + ') {}')
html = io.open('index.html', encoding='utf8').read()
bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
if not hit:
    hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD) == 1]
print('apply: the after-finish rating card is in ' + str(hit))
if len(hit) != 1:
    print('apply: REFUSED - expected the card in exactly one bundle'); sys.exit(3)
path = hit[0]
b = io.open(path, encoding='utf8').read()
if MARK in b:
    print('apply: the card already reports its pressed star')
else:
    if b.count(OLD) != 1 or b.count(OLD2) < 1:
        print('apply: REFUSED - the star builder is in %d places, the rate-changed dispatch in %d' % (b.count(OLD), b.count(OLD2))); sys.exit(4)
    b = b.replace(OLD, NEW)
    at = b.index('rate-after-stars')
    head, tail = b[:at], b[at:]
    if OLD2 not in tail:
        print('apply: REFUSED - the rate-changed dispatch is not inside the card'); sys.exit(6)
    tail = tail.replace(OLD2, NEW2, 1)
    b = head + tail
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: the card reports its pressed star')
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
print('apply: ' + newname + ' carries the pressed state')
sys.exit(0)
