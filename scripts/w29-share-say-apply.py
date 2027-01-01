#!/usr/bin/env python3
"""Round NUM (w29): the share card still says what it will send after the copy.

Measured on the base with three videos queued: the card painted "3 videos", and pressing Copy link replaced that same
line with "Link copied." - at the moment the person needs to know what went to the clipboard, the count is gone. The
painted sentence is kept and the confirmation is written beside it. No number changes.
"""
import hashlib
import io
import json
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-share-card-says-what-was-copied.browser.cjs' % NUM
TEMPLATE = 'scripts/w29-share-say-guard.tpl.cjs'

A_COUNT = "+(a.length>50?' \u00b7 '+T('Only the first 50 videos go in.'):'');"
N_COUNT = (A_COUNT + "\n     /* Round %s (w29): the line above is what this card sends, and the Copy link handler below used to\n"
           "        overwrite it with \"Link copied.\" - so the count, and the first-50 note, vanished at the moment the copy\n"
           "        happened. Kept here and written beside the confirmation instead. */\n"
           "     var saySend14740=I.textContent;") % NUM
A_MSG = "I.textContent=ok?T('Link copied.'):T('Could not copy - open it instead.');"
N_MSG = "I.textContent=saySend14740+' \u00b7 '+T(ok?'Link copied.':'Could not copy - open it instead.');"


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def bump_version():
    raw = read('package.json')
    data = json.loads(raw)
    parts = data['version'].split('.')
    parts[0] = str(int(parts[0]) + 1)
    data['version'] = '.'.join(parts)
    write('package.json', json.dumps(data, indent=2) + '\n')
    return data['version']


def patch_bundle():
    html_now = read('index.html')
    named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html_now)
    if not named:
        raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
    s = read(old)
    if 'saySend14740' in s and A_MSG not in s:
        print('round %s: already applied in %s' % (NUM, old))
        return old, old
    if s.count(A_COUNT) != 1:
        raise SystemExit('round %s: the count line appears %d times' % (NUM, s.count(A_COUNT)))
    if s.count(A_MSG) != 1:
        raise SystemExit('round %s: the copy confirmation appears %d times' % (NUM, s.count(A_MSG)))
    s = s.replace(A_COUNT, N_COUNT, 1).replace(A_MSG, N_MSG, 1)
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
    ver = "landing writes it"
    old, new = patch_bundle()
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
    print('round %s: %s -> %s, guard %s, version %s' % (NUM, old, new, GUARD, ver))
