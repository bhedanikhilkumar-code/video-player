#!/usr/bin/env python3
"""Round NUM (w31): a bulk import no longer hands every list row an inline style for a ripple nobody sees.

Measured on origin/main at 390x844: a 10,000-row import left a --ci inline style on 48 library rows (12 per list - the
library cascade's animation index), and the cascade ran on every fill the import made. Chrome's invalidation trace put
the reason there: "Inline CSS style declaration was mutated on LI class='lib-item'" 48 times, with "Related style rule" on
the same rows 178 times.

What this round changes: the import raises one flag for a file over 50 rows, and the cascade stands down while it fills.
A small import and every ordinary fill keep the cascade exactly as it was - that ripple on a fresh little list is the
thing that makes it feel like something arrived.

Honest note on speed: an ablation with the app's low-fx mode (which turns the cascade off among other things) ran the same
import in 796-817 ms against 1,305-1,403 ms. Removing only the cascade did NOT reproduce that: 1,387-1,472 ms. So this
round is claimed on the DOM shape (48 rows with an inline style -> 0), not on a stopwatch, and the low-fx difference is
left for the round that can name what else it turns off.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD_A = 'tests/round%s-a-bulk-import-leaves-no-inline-style.browser.cjs' % NUM
GUARD_B = 'tests/round%s-b-a-small-import-keeps-the-cascade.browser.cjs' % NUM
TPL_A = 'scripts/w31-bulk-cascade-guard-a.tpl.cjs'
TPL_B = 'scripts/w31-bulk-cascade-guard-b.tpl.cjs'

A1_OLD = '  fillList = (function (orig) {\n    return function (ul, items) {'
A1_NEW = ('  /* Round NUM (w31): a bulk import is not the fresh little list the cascade decorates. The import path raises this\n'
          '     flag while it fills, and the cascade below leaves those fills alone - no --ci on the rows, no restart class, no\n'
          '     cleanup timer. A small import and every ordinary fill keep the cascade exactly as it was. */\n'
          '  var vpBulkFill9847 = false;\n'
          '  window.__vpBulkFill9847 = function (v) { vpBulkFill9847 = !!v; };\n'
          + A1_OLD)

A2_OLD = '        if (window.vpReducedMotion() || document.documentElement.classList.contains("low-fx")) return r;\n'
A2_NEW = A2_OLD + '        if (vpBulkFill9847) return r;\n'

A3_OLD = '        var fv = Array.isArray(d.favourites) ? d.favourites : (Array.isArray(d.favs) ? d.favs : []);\n'
A3_NEW = A3_OLD + '''        /* Round NUM (w31): a file this size is a bulk restore, not a fresh little list. The cascade is decoration for the
           first twelve rows of a list someone just built; on a restore of thousands of rows it wrote a --ci inline style on
           every list's rows for a ripple nobody sees. It stands down for the length of this import. */
        try {
          var bulk9847 = q.length + fv.length + (Array.isArray(d.later) ? d.later.length : 0) + (Array.isArray(d.history) ? d.history.length : 0);
          if (bulk9847 > 50 && typeof window.__vpBulkFill9847 === "function") { window.__vpBulkFill9847(true); setTimeout(function () { window.__vpBulkFill9847(false); }, 2000); }
        } catch (e9847) {}
'''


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
    for a, b, what in ((A1_OLD, A1_NEW.replace('NUM', NUM), 'the cascade wrapper'), (A2_OLD, A2_NEW, 'the reduced-motion line'), (A3_OLD, A3_NEW.replace('NUM', NUM), 'the import favourites line')):
        if s.count(a) != 1:
            raise SystemExit('round %s: %s appears %d times' % (NUM, what, s.count(a)))
        s = s.replace(a, b, 1)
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
    write(GUARD_A, read(TPL_A).replace('%NUM%', NUM))
    write(GUARD_B, read(TPL_B).replace('%NUM%', NUM))
    print('applied round %s: %s -> %s, guards %s %s' % (NUM, old, new, GUARD_A, GUARD_B))
