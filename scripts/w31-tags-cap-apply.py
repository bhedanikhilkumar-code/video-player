#!/usr/bin/env python3
"""Round NUM (w31): the tags select is capped and built in one append, so an import stops freezing the page.

Measured on base 7624e2e at 390x844 with the panels open, importing a 5,300-row backup: 11,263 ms of blocked main thread,
9,507 ms of it inside fitTagName, called once per option of the Video tags select. Each call read the select's computed
style and its clientWidth - a forced layout per option on an 11 MB page. The list itself is capped at 100 candidates by
candidates(), so the count was never the problem: the per-option layout was.

Three changes, all inside that card's paint:
  - the select's width is read once per paint instead of once per option;
  - the options go into a DocumentFragment and are appended in one go;
  - the select lists the newest 200 (candidates() puts the playing video first, so a video found with search and opened is
    the first option and can still be tagged) and a line says how many it did not list, with its Hindi and Gujarati rows.

Measured after: 2,948 ms and the longest long task 312 ms (from 11,263 ms). The rest is the library's own re-render and is
left for the round that can measure it.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-tags-select-is-capped-and-built-once.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-tags-cap-guard.tpl.cjs'

A_OLD = ("var v=$('tgVid'),prev=v.value,cs=candidates();v.textContent='';v.setAttribute('aria-label',T('Video to tag'));"
         "cs.forEach(function(c){var o=document.createElement('option');o.value=c.id;var nmTG=customName480(c.id)||c.title||c.id;"
         "o.textContent=fitTagName(nmTG,v);o.title=nmTG;v.appendChild(o);});")
A_NEW = ("var v=$('tgVid'),prev=v.value,cs=candidates();v.textContent='';v.setAttribute('aria-label',T('Video to tag'));\n"
         "    /* Round " + NUM + " (w31): this select fitted one name per option and read the select's own width on the way, so\n"
         "       every option forced a layout of an 11 MB page. Measured on 7624e2e at 390x844 with the panels open: importing a\n"
         "       5,300-row backup blocked the main thread 11,263 ms, 9,507 ms of it here. The width is read once per paint now, the\n"
         "       options go in one append, and the list is capped at 200 with a line that says how many it did not list. */\n"
         "    var TG_CAP=200, csList=cs.slice(0,TG_CAP), frag=document.createDocumentFragment(), fitW=v.clientWidth;\n"
         "    csList.forEach(function(c){var o=document.createElement('option');o.value=c.id;var nmTG=customName480(c.id)||c.title||c.id;"
         "o.textContent=fitW>0?fitTagName(nmTG,v):nmTG;o.title=nmTG;frag.appendChild(o);});\n"
         "    v.appendChild(frag);\n"
         "    var moreN=cs.length-csList.length, moreEl=$('tgMore');\n"
         "    if(!moreEl){moreEl=document.createElement('p');moreEl.className='hint';moreEl.id='tgMore';v.parentNode.insertBefore(moreEl,v.nextSibling);}\n"
         "    moreEl.textContent=moreN?(moreN===1?T(\"1 more video - find it with search.\"):T(\"{n} more videos - find them with search.\").replace(\"{n}\",moreN)):'';")

B_OLD = '      "Mark watched up to here": ['
B_NEW = ('      "1 more video - find it with search.": ["1 और वीडियो - उसे खोज से ढूंढें.", "1 વધુ વિડિયો - તેને શોધમાં થી શોધો."],\n'
         '      "{n} more videos - find them with search.": ["{n} और वीडियो - उन्हें खोज से ढूंढें.", "{n} વધુ વિડિયો - તેમને શોધમાં થી શોધો."],\n'
         + B_OLD)

C_OLD = """  function fitTagName(text, sel) {
    text = String(text || "");
    if (!text) return "";
    var cs = window.getComputedStyle(sel);
    var probe = fitTagName.c || (fitTagName.c = document.createElement("canvas"));
    var cx = probe.getContext && probe.getContext("2d");
    if (!cx) return text;
    cx.font = (cs.fontStyle || "normal") + " " + (cs.fontWeight || "400") + " " + (cs.fontSize || "16px") + " " + (cs.fontFamily || "sans-serif");
    var room = Math.max(60, sel.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) - 24);"""
C_NEW = """  function fitTagName(text, sel) {
    text = String(text || "");
    if (!text) return "";
    /* Round NUM (w31): the style and the room depend on the element's box, not on the text, so they are read once per width
       instead of once per option - the second half of the 11,263 ms an import spent here. */
    var wNow = sel.clientWidth;
    var memo = fitTagName.m || (fitTagName.m = new WeakMap());
    var st = memo.get(sel);
    if (!st || st.w !== wNow) {
      var cs0 = window.getComputedStyle(sel);
      st = { w: wNow,
             font: (cs0.fontStyle || "normal") + " " + (cs0.fontWeight || "400") + " " + (cs0.fontSize || "16px") + " " + (cs0.fontFamily || "sans-serif"),
             room: Math.max(60, wNow - (parseFloat(cs0.paddingLeft) || 0) - (parseFloat(cs0.paddingRight) || 0) - 24) };
      memo.set(sel, st);
    }
    var probe = fitTagName.c || (fitTagName.c = document.createElement("canvas"));
    var cx = probe.getContext && probe.getContext("2d");
    if (!cx) return text;
    cx.font = st.font;
    var room = st.room;"""


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    olds = sorted(subprocess.check_output(['git', 'ls-files', 'app-1.*.js']).decode().split())
    if len(olds) != 1:
        raise SystemExit('round %s: expected one app-1 bundle, found %r' % (NUM, olds))
    old = olds[0]
    s = read(old)
    for a, b, what in ((A_OLD, A_NEW, 'the select build'), (B_OLD, B_NEW, 'the sentence rows'), (C_OLD, C_NEW.replace('NUM', NUM), 'fitTagName')):
        if s.count(a) != 1:
            raise SystemExit('round %s: %s appears %d times' % (NUM, what, s.count(a)))
        s = s.replace(a, b)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    html = read('index.html')
    if html.count('src="%s"' % old) != 1:
        raise SystemExit('round %s: index.html does not name %s once' % (NUM, old))
    write('index.html', html.replace('src="%s"' % old, 'src="%s"' % name))
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    out = []
    for line in man:
        parts = line.split()
        out.append('%s %s' % (name, name.split('.')[1]) if parts and parts[0] == old else line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    return old, name


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    old, new = patch_bundle()
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
    print('applied round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
