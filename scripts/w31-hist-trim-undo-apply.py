#!/usr/bin/env python3
"""Round NUM (w31): the history size chip says what it deleted, and Undo puts it back.

Measured on origin/main `720c146a` at 390x844 with 400 history rows in the store and the size at 20: two presses of the
"History size" chip take the cap to 50 and then to 100, and the second press writes the trimmed list back - the store
goes from 400 rows to 100. Nothing on the way asks, and nothing on the way back is offered: measured on the toast, the
only button is the dismiss X, and the sentence is "History trimmed to the newest 100". Three hundred videos are gone for
good, and the person is told a count, not a loss.

Two changes, one round:
1. when the trim really removes rows, the line says how many went: "History trimmed to the newest {n} - {m} removed";
2. that line carries Undo, and Undo puts the removed rows back where they were, in their own order, and says so.

Nothing else moves: the sizes, the cap, the trim rule and the write results are untouched, and a press that removes
nothing still says "History now keeps up to {n} videos".
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-history-size-chip-says-what-it-removed-and-takes-it-back.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-hist-trim-undo-guard.tpl.cjs'

A_ROWS = '      var next = SIZES[(i + 1) % SIZES.length], before = lib.hist.length;'
A_TOAST = ('      if (okPrefs7458 !== false && okLib7458 !== false) { if (lib.hist.length < before) toast(T("History trimmed '
           'to the newest {n}").replace("{n}", lib.hist.length)); else toast(T("History now keeps up to {n} videos").replace("{n}", next)); }')
A_TR = '"History trimmed to the newest {n}": ['

N_ROWS = ('      var next = SIZES[(i + 1) %% SIZES.length], before = lib.hist.length;\n'
          '      /* Round %s (w31): the trim below writes the shortened list back, so the rows it takes are gone from the\n'
          '         device - the chip said a count and never a loss, and offered nothing back. The rows are kept here before the\n'
          '         trim runs, so the line can name what went and Undo can put it back. */\n'
          '      var rowsBefore7458 = lib.hist.slice();') % NUM

N_TOAST = ('      if (okPrefs7458 !== false && okLib7458 !== false) {\n'
           '        /* Round %s (w31): what the trim actually took, off the two lists, not off the difference of two counts. */\n'
           '        var gone7458 = [];\n'
           '        if (lib.hist.length < before) {\n'
           '          var have7458 = {}; lib.hist.forEach(function (x) { if (x && x.id) have7458[x.id] = 1; });\n'
           '          gone7458 = rowsBefore7458.filter(function (x) { return x && x.id && !have7458[x.id]; });\n'
           '        }\n'
           '        if (gone7458.length) toastUndo(\n'
           '          T("History trimmed to the newest {n} - {m} removed").replace("{n}", lib.hist.length).replace("{m}", gone7458.length),\n'
           '          function () {\n'
           '            var idsU7458 = {}; lib.hist.forEach(function (x) { if (x && x.id) idsU7458[x.id] = 1; });\n'
           '            var backU7458 = gone7458.filter(function (x) { return x && x.id && !idsU7458[x.id]; });\n'
           '            /* they are the older rows, so they go back at the end, in the order they held */\n'
           '            lib.hist = lib.hist.concat(backU7458);\n'
           '            var okU7458 = saveLib(); renderLib(); paint395();\n'
           '            if (okU7458 !== false) toast(T("History restored"));\n'
           '          }, T("History restored"));\n'
           '        else if (lib.hist.length < before) toast(T("History trimmed to the newest {n}").replace("{n}", lib.hist.length));\n'
           '        else toast(T("History now keeps up to {n} videos").replace("{n}", next));\n'
           '      }') % NUM

RESTORED_ROW = '"History restored": ["इतिहास वापस आ गया", "ઇતિહાસ પાછો આવ્યો"],\n'
N_TR = ('   "History trimmed to the newest {n} - {m} removed": ["इतिहास नए {n} तक छाँटी गई - {m} हटाए गए", '
        '"ઇતિહાસ નવા {n} સુધી ટ્રિમ થઈ - {m} દૂર થયા"],\n'
        '   %(RESTORED)s' + A_TR)


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    # The bundle is the one the tree's own page names: after a landing has moved the base, git ls-files still lists the
    # bundle the commit before it carried, and patching that name reads a file the tree no longer has.
    html_now = read('index.html')
    named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html_now)
    if not named:
        raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
    s = read(old)
    rest_row = '' if '"History restored": [' in s else RESTORED_ROW
    pairs = [
        ('chip rows', A_ROWS, N_ROWS),
        ('chip toast', A_TOAST, N_TOAST),
        ('translation entry', A_TR, N_TR % {'RESTORED': rest_row}),
    ]
    for name, anchor, _new in pairs:
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    for name, anchor, new in pairs:
        s = s.replace(anchor, new, 1)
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
    print('round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
