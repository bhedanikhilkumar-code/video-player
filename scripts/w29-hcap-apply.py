#!/usr/bin/env python3
"""Round NUM (w29): the history size chip names what it kept when pinned rows push past the new size.

Measured on the base: 30 rows, the 25 oldest pinned, the size at 200 -> tap to 20. The store kept the 25 pinned rows and
removed the 5 newest, and the line said "History trimmed to the newest 25 - 5 removed" - it named the wrong rows as the
ones kept. The line names the pinned rows instead when they are what held the list above the new size.
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-history-size-names-the-pinned-rows-it-kept.browser.cjs' % NUM
TEMPLATE = 'scripts/w29-hcap-guard.tpl.cjs'

A_LINE = ('T("History trimmed to the newest {n} - {m} removed").replace("{n}", lib.hist.length)'
          '.replace("{m}", gone7458.length),')
N_LINE = ('/* Round %s (w29): pinned rows count towards the size, so with more pinned rows than the new size the trim keeps\n'
          '   them and drops the newest unpinned ones - measured 30 rows, the 25 oldest pinned, size 200 -> 20: the store\n'
          '   held the 25 oldest and the line said "trimmed to the newest 25". The line names the pinned rows it kept. */\n'
          '          (function () {\n'
          '            if (lib.hist.length > histCapMax395()) {\n'
          '              return T("History trimmed - {m} removed").replace("{m}", gone7458.length) + " \\u00b7 " + lib.hist.length + " " + T(lib.hist.length === 1 ? "pinned video was kept" : "pinned videos were kept");\n'
          '            }\n'
          '            return T("History trimmed to the newest {n} - {m} removed").replace("{n}", lib.hist.length).replace("{m}", gone7458.length);\n'
          '          })(),') % NUM

A_KEY = '    "History trimmed to the newest {n} - {m} removed": ['
N_KEY = ('    /* Round %s (w29): the sentence the size chip says when pinned rows are what held the list above the new size. */\n'
         '    "History trimmed - {m} removed": ["\u0907\u0924\u093f\u0939\u093e\u0938 \u091b\u093e\u0901\u091f\u093e \u0917\u092f\u093e - {m} \u0939\u091f\u093e\u090f \u0917\u090f", "\u0a87\u0aa4\u0abf\u0ab9\u0abe\u0ab8 \u0a9f\u0acd\u0ab0\u0abf\u0aae \u0aa5\u0a88 - {m} \u0aa6\u0ac2\u0ab0 \u0aa5\u0aaf\u0abe"],\n'
         '    "History trimmed to the newest {n} - {m} removed": [') % NUM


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
    s = read(old)
    if 'History trimmed - {m} removed' in s and A_LINE not in s:
        print('round %s: already applied in %s' % (NUM, old))
        return old, old
    if s.count(A_LINE) != 1:
        raise SystemExit('round %s: the trim line appears %d times' % (NUM, s.count(A_LINE)))
    if s.count(A_KEY) != 1:
        raise SystemExit('round %s: the trim sentence key appears %d times' % (NUM, s.count(A_KEY)))
    s = s.replace(A_LINE, N_LINE, 1).replace(A_KEY, N_KEY, 1)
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
    print('round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
