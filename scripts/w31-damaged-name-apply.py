#!/usr/bin/env python3
"""Round NUM (w31): the storage card names a damaged store's kept-aside copy, instead of showing a raw key.

Measured on origin/main `db8bddfb` at 390x844: seed a damaged library (17,526 characters of broken JSON in
vp-library.v1), boot the app. Round 9388 copies a store it cannot read to vp-corrupt-<store> before resetting it, so the
person's library is kept aside - and the Storage check card's biggest row then read

    Other data (vp-corrupt-vp-library.v1)      17 KB

above Settings 3.8 KB. A raw key as the top item, at the exact moment the card is opened to find out what is using the
space and why the library is gone. Rounds 7654-7657 named the other stores for this same reason; the kept-aside copies
were never named, and they are the ones that can be the biggest thing on the card (the copy is capped at 100 KB, and the
stores it copies are the big ones: the library, the chapter lists, the media shelf).

One change, three parts:
1. The card names a store through one function: its own name, or - for vp-corrupt-<store> - "Damaged copy: <the store's
   own name>", falling back to the key when the inner store has no name.
2. Two stores that were unnamed and can grow get names: vp-ytcues.v1 "YouTube cue sheets", vp-offline-sessions435.v1
   "Offline sessions".
3. The new words carry Hindi and Gujarati strings.
"""
import hashlib
import io
import os
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-card-names-a-damaged-store.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-damaged-name-guard.tpl.cjs'

OLD_ROW = '''        var a = document.createElement("span"); a.className = "hint bin-t"; a.textContent = T(NAMES[it.k] || "Other data") + (NAMES[it.k] ? "" : " (" + it.k + ")");'''
NEW_ROW = '''        var a = document.createElement("span"); a.className = "hint bin-t"; a.textContent = nameOf(it.k);'''

OLD_SHOWALL = '''    var showAll7668 = false;'''
NEW_SHOWALL = '''    /* Round NUM (w31): a store the app cannot read is copied to vp-corrupt-<store> before it is reset (round 9388), and
       that copy had no name here, so a damaged library was the card's biggest row reading
       "Other data (vp-corrupt-vp-library.v1)" - a raw key at the moment the person opens this card to find out what is
       using the space and why their library is gone (measured: 17,526 characters of a damaged library, the top row at
       17 KB above Settings 3.8 KB). The copies are the rows that can be biggest, because the stores they copy are the
       big ones and the copy is capped at 100 KB. Rounds 7654-7657 named the stores beside it for the same reason. */
    function nameOf(k) {
      if (NAMES[k]) return T(NAMES[k]);
      if (k && k.indexOf("vp-corrupt-") === 0) {
        var inner = k.slice("vp-corrupt-".length);
        return T("Damaged copy:") + " " + T(NAMES[inner] || inner);
      }
      return T("Other data") + " (" + k + ")";
    }
    var showAll7668 = false;'''

OLD_NAMES = '''      "vp-lastrestore.v1": "Last restore",'''
NEW_NAMES = '''      "vp-lastrestore.v1": "Last restore",
      // Round NUM (w31): two stores that were still unnamed here and can grow - the YouTube cue sheets (up to 50 files of
      // them) and the offline sessions - showed as "Other data (vp-...)" beside the named stores.
      "vp-ytcues.v1": "YouTube cue sheets", "vp-offline-sessions435.v1": "Offline sessions",'''

TR_OLD = '"Other data": ["अन्य डेटा", "અન્ય ડેટા"],'
TR_NEW = ('"Other data": ["अन्य डेटा", "અન્ય ડેટા"],\n'
          '    "Damaged copy:": ["खराब कॉपी:", "બગડેલી કોપી:"],\n'
          '    "YouTube cue sheets": ["YouTube क्यू शीट", "YouTube ક્યૂ શીટ"],\n'
          '    "Offline sessions": ["ऑफ़लाइन सेशन", "ઓફલાઇન સેશન"],')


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
    for name, anchor in (('row label', OLD_ROW), ('nameOf insertion point', OLD_SHOWALL),
                         ('name map', OLD_NAMES), ('translation line', TR_OLD)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    s = s.replace(OLD_ROW, NEW_ROW, 1)
    s = s.replace(OLD_SHOWALL, NEW_SHOWALL.replace('NUM', NUM), 1)
    s = s.replace(OLD_NAMES, NEW_NAMES.replace('NUM', NUM), 1)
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
    old, new = patch_bundle()
    tpl = read(TEMPLATE)
    write(GUARD, tpl.replace('%NUM%', NUM))
    print('round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
