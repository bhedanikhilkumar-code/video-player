#!/usr/bin/env python3
"""Round NUM (w31): the file picker says how many copies it left out.

Picking files replaces the local list, and a copy that repeats inside one pick is dropped by dedupePicked8627 before the
list is built. The count line then reads the deduped number and nothing says what went: measured on the base at 390x844,
offering six files of which two are exact copies (same name, size and lastModified) leaves the card reading "4 files
chosen" with no notice at all - and at the 500-file size the seam is about, the same shape drops hundreds in silence.

Round 8867 counted repeats for the folder door ("count every picked file, including repeated keys inside this folder");
this round counts them for the picker door and says them in the app's own words, "1 was already here" / "{n} were already
here", which the playlist cards already carry rows for.
"""
import glob
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-picker-says-how-many-copies-it-left-out.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-pick-repeats-guard.tpl.cjs'

A_OLD = ('    var picked445 = dedupePicked8627(Array.prototype.slice.call(file.files || []));\n'
         '    if (!picked445.length) return;\n'
         '    replaceQueue8862(picked445);\n')
A_NEW = ('    var offered445 = Array.prototype.slice.call(file.files || []);\n'
         '    var picked445 = dedupePicked8627(offered445);\n'
         '    if (!picked445.length) return;\n'
         '    /* Round ' + NUM + ' (w31): this door dropped copies that repeat inside one pick and said nothing, so a person\n'
         '       who picked six files and had two copies was told "4 files chosen" with no word about the two. Round 8867\n'
         '       counted repeats for the folder door; this door counts them now and the notice names them. */\n'
         '    replaceQueue8862(picked445, 0, offered445.length - picked445.length);\n')

B_OLD = 'function replaceQueue8862(list, skipped) {'
B_NEW = 'function replaceQueue8862(list, skipped, repeated) {'

C_OLD = ('    var skipNote = skipped ? T("Skipped files that cannot be played here: {n}.").replace("{n}", skipped) : "";\n'
         '    if (!oldList.length) { if (skipNote) toast(skipNote); return; }')
C_NEW = ('    var skipNote = skipped ? T("Skipped files that cannot be played here: {n}.").replace("{n}", skipped) : "";\n'
         '    var repeatedNote = repeated ? (repeated === 1 ? T("1 was already here") : T("{n} were already here").replace("{n}", repeated)) : "";\n'
         '    if (!oldList.length) { var firstNote = [repeatedNote, skipNote].filter(Boolean).join(" \\u00b7 "); if (firstNote) toast(firstNote); return; }')

D_OLD = '    if (skipNote) said.push(skipNote);'
D_NEW = '    if (repeatedNote) said.push(repeatedNote);\n    if (skipNote) said.push(skipNote);'


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    olds = sorted(glob.glob('app-3.*.js'))
    if len(olds) != 1:
        raise SystemExit('round %s: expected one app-3 bundle, found %r' % (NUM, olds))
    old = olds[0]
    s = read(old)
    for a, b, what in ((A_OLD, A_NEW, 'the picker handler'), (B_OLD, B_NEW, 'the replace signature'),
                       (C_OLD, C_NEW, 'the notice builder'), (D_OLD, D_NEW, 'the spoken segments')):
        if s.count(a) != 1:
            raise SystemExit('round %s: %s appears %d times' % (NUM, what, s.count(a)))
        s = s.replace(a, b)
    data = s.encode('utf-8')
    name = 'app-3.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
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
