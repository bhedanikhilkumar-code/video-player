#!/usr/bin/env python3
"""Round NUM (w29): a playlist saved as a file keeps a name that is not in Latin letters.

The three save chips (JSON, .txt, .m3u) built the file name with `pl.name.replace(/[^\\w -]+/g, "")`, which strips every
letter outside A-Z: a playlist called "सिनेमा" saved as "playlist-list.json". They keep Unicode letters and digits now, so the
file says which playlist it is; a Latin name comes out exactly as before.
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-playlist-files-keep-a-non-latin-name.browser.cjs' % NUM
TEMPLATE = 'scripts/w29-plname-guard.tpl.cjs'

OLD = 'pl.name.replace(/[^\\w -]+/g, "").trim().replace(/\\s+/g, "-").slice(0, 40)'
NEW = ('/* Round %s (w29): this stripped every letter outside A-Z, so a playlist named in Devanagari or Gujarati saved as\n'
       '   "playlist-list.json" - the file did not say which playlist it was. Unicode letters and digits stay now. */\n'
       'pl.name.replace(/[^\\p{L}\\p{M}\\p{N}_ -]+/gu, "").trim().replace(/\\s+/g, "-").slice(0, 40)') % NUM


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
    if 'p{L}' in s and OLD not in s:
        print('round %s: already applied in %s' % (NUM, old))
        return old, old
    if s.count(OLD) != 3:
        raise SystemExit('round %s: the file-name line appears %d times' % (NUM, s.count(OLD)))
    s = s.replace(OLD, NEW)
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
