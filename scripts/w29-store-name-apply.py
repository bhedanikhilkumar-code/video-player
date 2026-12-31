#!/usr/bin/env python3
"""Round NUM (w29): the Storage check names an unknown store, and keeps its raw key out of the label.

Measured on the base with an invented store (vp-zzz.v1, 30,000 characters) and a damaged copy:

  "Other data (vp-zzz.v1) 29 KB"   <- a raw key as the row's name, at the top of the card
  "Damaged copy: Search history 5.1 KB"

The same card already has the right shape two cards away (round 9462: friendly label, raw key in a code element in small
print), so this is one function and one attribute: an unknown store reads "Other saved data", a damaged copy of an unknown
store reads "Damaged copy: Other saved data", and the raw key moves to the row's title so it is still there to match a
support answer. No number changes.
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-storage-check-keeps-raw-keys-out-of-labels.browser.cjs' % NUM
TEMPLATE = 'scripts/w29-store-name-guard.tpl.cjs'

A_NAMEOF = ('function nameOf(k) {\n'
            '      if (NAMES[k]) return T(NAMES[k]);\n'
            '      if (k && k.indexOf("vp-corrupt-") === 0) {\n'
            '        var inner = k.slice("vp-corrupt-".length);\n'
            '        return T("Damaged copy:") + " " + T(NAMES[inner] || inner);\n'
            '      }\n'
            '      return T("Other data") + " (" + k + ")";\n'
            '    }')
N_NAMEOF = ('function nameOf(k) {\n'
            '      /* Round %s (w29): an unknown store read "Other data (vp-zzz.v1)" - a raw key as the name of the row, at\n'
            '         the top of the card, at the moment a person opens it to find out what is using the space. The label is\n'
            '         words now, and the key moves to the row\'s title (set below) so it is still there for a support answer. */\n'
            '      if (NAMES[k]) return T(NAMES[k]);\n'
            '      if (k && k.indexOf("vp-corrupt-") === 0) {\n'
            '        var inner = k.slice("vp-corrupt-".length);\n'
            '        return T("Damaged copy:") + " " + T(NAMES[inner] || "Other saved data");\n'
            '      }\n'
            '      return T("Other saved data");\n'
            '    }') % NUM

A_ROW = 'var a = document.createElement("span"); a.className = "hint bin-t"; a.textContent = nameOf(it.k);'
N_ROW = ('var a = document.createElement("span"); a.className = "hint bin-t"; a.textContent = nameOf(it.k);\n'
         '        /* Round %s (w29): the raw key is the detail, not the name - kept as the row\'s title. */\n'
         '        a.title = String(it.k || ""); a.setAttribute("data-store", String(it.k || ""));') % NUM

A_TR = '    "Other data": ["अन्य डेटा", "અન્ય ડેટા"],'
N_TR = ('    "Other data": ["अन्य डेटा", "અન્ય ડેટા"],\n'
        '    "Other saved data": ["अन्य सेव डेटा", "અન્ય સેવ ડેટા"],')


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
    if 'Other saved data' in s and A_NAMEOF not in s:
        print('round %s: already applied in %s' % (NUM, old))
        return old, old
    for anchor, label in ((A_NAMEOF, 'nameOf'), (A_ROW, 'row label'), (A_TR, 'translation row')):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s anchor appears %d times' % (NUM, label, s.count(anchor)))
    s = s.replace(A_NAMEOF, N_NAMEOF, 1).replace(A_ROW, N_ROW, 1).replace(A_TR, N_TR, 1)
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
