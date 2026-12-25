#!/usr/bin/env python3
"""Round NUM (w31): the save chip names the reasons that can actually stop it.

The local playlist exchange refuses a save with one sentence naming three rules: at most 500 files, names up to 500
characters, and the recipe at 1 MB or less. On the save path the third rule cannot be the one that fired: measured on the
base at 390x844 with the largest playlist the app allows - 500 files, every name 499 characters, the longest the recipe
accepts - the JSON the chip would write is 292,563 bytes, 756 KB below the 1,048,576-byte check. So a person whose 501-file
playlist is refused is told to keep the file under a limit that was never in question, and may shorten 500 names for
nothing.

The byte limit still belongs where it can fire: the open path accepts a file from anywhere and refuses one over
1,048,576 bytes before parsing it, so that sentence keeps its three rules. This round changes only the save chip's sentence
and its two rows.
"""
import glob
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
OLD = ("This playlist cannot be saved as a recipe. Use at most 500 files, with names up to 500 characters, "
       "and keep the recipe at 1 MB or less.")
NEW = "This playlist cannot be saved as a recipe. Use at most 500 files, with names up to 500 characters."
OLD_ROWS = ('"' + OLD + '":["यह प्लेलिस्ट रेसिपी के रूप में सहेजी नहीं जा सकती। अधिकतम 500 फ़ाइलें रखें, नाम 500 अक्षरों तक हों और रेसिपी 1 MB या उससे कम हो।",'
            '"આ પ્લેલિસ્ટ રેસિપી તરીકે સાચવી શકાતી નથી. વધુમાં વધુ 500 ફાઇલો રાખો, નામ 500 અક્ષર સુધીનાં રાખો અને રેસિપી 1 MB કે તેનાથી નાની રાખો."]')
NEW_ROWS = ('"' + NEW + '":["यह प्लेलिस्ट रेसिपी के रूप में सहेजी नहीं जा सकती। अधिकतम 500 फ़ाइलें रखें और नाम 500 अक्षरों तक हों।",'
            '"આ પ્લેલિસ્ટ રેસિપી તરીકે સાચવી શકાતી નથી. વધુમાં વધુ 500 ફાઇલો રાખો અને નામ 500 અક્ષરો સુધીનાં રાખો."]')
STATE_OLD = "state='" + OLD + "'"
STATE_NEW = "state='" + NEW + "'"
GUARD = 'tests/round%s-the-save-chip-names-a-limit-that-can-fire.test.cjs' % NUM
TEMPLATE = 'scripts/w31-recipe-save-reason-guard.tpl.cjs'


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    olds = [p for p in sorted(glob.glob('app-1.*.js'))]
    if len(olds) != 1:
        raise SystemExit('round %s: expected one app-1 bundle, found %r' % (NUM, olds))
    old = olds[0]
    s = read(old)
    for a, b, what in ((STATE_OLD, STATE_NEW, 'the save chip state'), (OLD_ROWS, NEW_ROWS, 'the sentence rows')):
        if s.count(a) != 1:
            raise SystemExit('round %s: %s appears %d times' % (NUM, what, s.count(a)))
        s = s.replace(a, b)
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
    print('applied round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
