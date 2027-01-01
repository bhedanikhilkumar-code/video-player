"""Round <N> (w31): the Undo under "Removed from history" puts the row back in the store.

Measured on the tip at 390x844, the history size at 20, 25 rows in the store:

  remove a row from Recently watched and press the note's Undo. The note says "History restored", the list holds the row
  again - and the store still holds 24, so the next open loses it.

The undo put the row back in memory and saved without it: the row's removal mark rode with the save.

One change: the undo clears the row's removal mark and revives it before the save, the way the held-row undo already does.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'undoReviveTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-removal-undo-puts-the-row-back-in-the-store.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-undo-store-guard.tpl.cjs'

A_ONE = '      lib.hist = vpRowUndo9912(snapH, "hist", item, function () { return lib.hist; }); saveLib(); renderLib();'
N_ONE = '      lib.hist = vpRowUndo9912(snapH, "hist", item, function () { return lib.hist; });\n      /* Round {N} (w31): the Undo put the row back in memory and said "History restored", and the save wrote the store\n         without it - measured at 390x844, 25 rows: remove one, Undo, the list holds 25 again while the store holds 24,\n         and a reload loses the row. The row\'s removal mark is cleared and it is revived before the save, the way the\n         held-row undo does it. */\n      if (typeof libDropClear7472 === "function") libDropClear7472([item.id]);\n      if (typeof libRevive7472 === "function") libRevive7472([item.id]);\n      saveLib(); renderLib(); /* undoReviveTODAY */'.replace("{N}", NUM)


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
    if s.count(A_ONE) != 1:
        raise SystemExit('round %s: the removal undo anchor appears %d times' % (NUM, s.count(A_ONE)))
    s = s.replace(A_ONE, N_ONE, 1)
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
