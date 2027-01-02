#!/usr/bin/env python3
"""Round NUM (w29): the import summary says why a row did not come in before it says what to do about it.

Measured on the base with a 45-row queue file imported into a device holding 49 queued rows:

  "Imported 1 queued, 0 favourites and 0 playlists. Remove a row from that list and import the file again to bring the
   rest in. Watch later restored: 1. Not added because the queue is full at 50: 44. Not added because Watch later is
   full at 50: 44."

The advice is appended where the cap clauses are collected, but the queue and Watch later clauses are appended later in
the same summary, so the person is told to remove a row before being told which list is full or how many rows did not
fit. One change: the advice is held back and appended after every "Not added because ..." clause, so the reason comes
first and the route second. No number changes.
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-import-advice-follows-its-reason.browser.cjs' % NUM
TEMPLATE = 'scripts/w29-import-advice-guard.tpl.cjs'

A_ADVICE = ('if (capAll8228 || hcapN3319 || dcapN3321 || pcapN3320 || ncapN3323 || binDrop7332 || ccapN3324 || '
            'lcapN3325 || mcapN3325 || pnLoopsDrop3327 || hotDrop13090) libBackupMsg.textContent += " " + '
            'T("Remove a row from that list and import the file again to bring the rest in.");')
N_ADVICE = ('/* Round %s (w29): this advice was appended here, where the cap clauses are collected, and the queue and\n'
            '   Watch later clauses are appended further down the same summary - so the person read "Remove a row from\n'
            '   that list" before the line that names the list and counts what did not fit. Held back now, and appended\n'
            '   after every "Not added because ..." clause, so the reason comes before the route. */\n'
            '        var adviceCap14735 = (capAll8228 || hcapN3319 || dcapN3321 || pcapN3320 || ncapN3323 || binDrop7332 || '
            'ccapN3324 || lcapN3325 || mcapN3325 || pnLoopsDrop3327 || hotDrop13090) ? " " + '
            'T("Remove a row from that list and import the file again to bring the rest in.") : "";') % NUM
A_FINAL = ('var line7548 = (libBackupMsg && typeof libBackupMsg.textContent === "string") ? libBackupMsg.textContent : "";')
N_FINAL = ('if (adviceCap14735) libBackupMsg.textContent += adviceCap14735;\n        ' + A_FINAL)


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
    if 'adviceCap14735' in s and A_ADVICE not in s:
        print('round %s: already applied in %s' % (NUM, old))
        return old, old
    if s.count(A_ADVICE) != 1:
        raise SystemExit('round %s: the advice line appears %d times' % (NUM, s.count(A_ADVICE)))
    if s.count(A_FINAL) != 1:
        raise SystemExit('round %s: the summary final line appears %d times' % (NUM, s.count(A_FINAL)))
    s = s.replace(A_ADVICE, N_ADVICE, 1).replace(A_FINAL, N_FINAL, 1)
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
