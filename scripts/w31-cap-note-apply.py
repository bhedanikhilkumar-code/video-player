#!/usr/bin/env python3
"""Round NUM (w31): the favourites cap note names the step it sits beside, not only typing.

Measured on origin/main `5c54abd8` at 390x844 with 400 favourites matching the word "match": the list draws the first
150 and puts this line under it -

    Showing the first 150 of 400 matches - type more of the title to narrow it.   [Show more matches]

Round 11342 put a "Show more matches" chip in that very line so the matches past the cap can be reached without changing
the question, and the step works (measured: 150 -> 300 -> 400 drawn, the counts in the line and in the summary following
exactly). The sentence beside it never changed, so it still says the only way forward is to type more, while the chip next
to it does the same job without typing.

One change: the last part of the sentence becomes "matches - type more of the title to narrow them, or show more.", in
Hindi and Gujarati too. The counts, the chip and the step are untouched.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-cap-note-names-the-step-beside-it.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-cap-note-guard.tpl.cjs'

OLD_USE = 'T("matches - type more of the title to narrow it.")'
NEW_USE = 'T("matches - type more of the title to narrow them, or show more.")'

TR_OLD = '"matches - type more of the title to narrow it.": ["मिलान - सीमित करने के लिए शीर्षक और लिखें।", "મેળ - મર્યાદિત કરવા માટે શીર્ષક વધુ લખો."],'
TR_NEW = ('"matches - type more of the title to narrow them, or show more.": ["मिलान - सीमित करने के लिए शीर्षक और लिखें, या और दिखाएं।", '
          '"મેળ - મર્યાદિત કરવા માટે શીર્ષક વધુ લખો, અથવા વધુ બતાવો."],')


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
    for name, anchor in (('note sentence', OLD_USE), ('translation entry', TR_OLD)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    s = s.replace(OLD_USE, NEW_USE, 1)
    s = s.replace(TR_OLD, TR_NEW, 1)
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
