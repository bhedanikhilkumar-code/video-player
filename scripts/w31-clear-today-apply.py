#!/usr/bin/env python3
"""Round <N> (w31): Clear today keeps the rows the size set aside.

Measured on the tip that carries 16247, at 390x844, the history size at 20, the store holding 20 rows watched today and
5 older rows beyond the size:

  "Clear today" said "20 videos removed" and the store came back with 0 rows - the five older rows, never drawn and never
  counted, left the device with it. Raising the size to 200 afterwards drew nothing, and the Undo the toast offered put
  the twenty back without them.

The cause is the save, not the filter: clearing today's rows empties the drawn list, and a list that went from N rows to
none is the app's own signal for "the whole list was cleared", so the save wrote an empty history over a store that still
held five rows.

One change: that signal only fires when the store holds nothing outside this tab's own baseline. With rows the size set
aside in the store, the merge keeps them, the list stays what it was, and the Undo puts today's rows back beside them.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'keepAside395'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-clear-today-keeps-the-rows-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-clear-today-guard.tpl.cjs'
GUARD2 = 'tests/round%s-todays-list-ticks-off-a-held-row.browser.cjs' % NUM
TEMPLATE2 = 'scripts/w31-today-order-guard.tpl.cjs'

A_CLEAR = '/* Round 16271 (w31): a list this tab emptied is a clear only when the store holds nothing else in it. The\n           history keeps a size, so the store holds rows the list never drew: clearing today\'s rows emptied the list\n           and this save wrote an empty history over five rows it had never shown (measured at 390x844, size 20, 20\n           rows today and 5 older: "20 videos removed", store 25 -> 0, and nothing came back at size 200). Rows the\n           store holds outside this tab\'s own baseline are not this tab\'s to clear - the merge below keeps them. */\n        function libStoreKeepsOutside7472(k) {\n          var baseIdsK = {};\n          (Array.isArray(libBase7472[k]) ? libBase7472[k] : []).forEach(function (x) { if (x && x.id) baseIdsK[x.id] = 1; });\n          return (Array.isArray(stored7472[k]) ? stored7472[k] : []).some(function (x) { return x && x.id && !baseIdsK[x.id]; });\n        }\n        ["queue", "favs", "later", "hist"].forEach(function (k) {\n          var was = Array.isArray(libBase7472[k]) ? libBase7472[k].length : 0;\n          var now = Array.isArray(lib[k]) ? lib[k].length : 0;\n          if (was > 0 && now === 0 && !libStoreKeepsOutside7472(k)) {'
N_CLEAR = ('        /* Round %s (w31): Clear today removes today\'s rows and leaves the rows the history size set aside where\n'
           '           they are - but an emptied list is this save\'s own signal for "the whole list was cleared", so the store\n'
           '           was written empty over rows it had never drawn (measured at 390x844, size 20, 20 rows today and 5 older:\n'
           '           "20 videos removed", store 25 -> 0, and nothing came back at size 200). Clear today says so here, for the\n'
           '           length of its own save; Clear everything says nothing, and still empties the store. Round 16271 tried this\n'
           '           with "the store holds nothing outside this tab\'s baseline", which also stopped Clear everything from\n'
           '           clearing the rows it had set aside (measured: "History cleared - 20 videos", store kept 5 older rows and\n'
           '           one written by another tab, and the next open drew them again). */\n'
           '        ["queue", "favs", "later", "hist"].forEach(function (k) {\n'
           '          var was = Array.isArray(libBase7472[k]) ? libBase7472[k].length : 0;\n'
           '          var now = Array.isArray(lib[k]) ? lib[k].length : 0;\n'
           '          if (was > 0 && now === 0 && !(k === "hist" && window.__vpKeepSetAside395 === true)) {') % NUM


A_SAVE = ('      var okLib7433_5 = saveLib(); renderLib();')
N_SAVE = ('      var keepAside395 = false;\n'
          '      if (!lib.hist.length && typeof histHeldNow395 === "function") keepAside395 = histHeldNow395().length > 0;\n'
          '      if (keepAside395) window.__vpKeepSetAside395 = true;\n'
          '      var okLib7433_5 = saveLib();\n'
          '      window.__vpKeepSetAside395 = false;\n'
          '      renderLib();')


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    html_now = read('index.html')
    named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html_now)
    if not named:
        raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
    s = read(old)
    if ALREADY_MARKER in s:
        print('round %s: %s already carries this round - nothing to do' % (NUM, old))
        return old, old
    for anchor, replacement, what in ((A_CLEAR, N_CLEAR, 'clear-signal'), (A_SAVE, N_SAVE, 'Clear today save')):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s anchor appears %d times' % (NUM, what, s.count(anchor)))
        s = s.replace(anchor, replacement, 1)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    write('index.html', html_now.replace('src="%s"' % old, 'src="%s"' % name))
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
    write(GUARD2, read(TEMPLATE2).replace('%NUM%', NUM))
    print('round %s: %s -> %s, guards %s %s' % (NUM, old, new, GUARD, GUARD2))
