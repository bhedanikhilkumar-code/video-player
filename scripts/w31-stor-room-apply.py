#!/usr/bin/env python3
"""Round NUM (w31): the storage card says when the browser is refusing new saves, instead of "Plenty of room".

Measured on origin/main at 390x844: with the app's own stores at 4.2 KB and the rest of this site's 5 MB taken by other
keys (70 keys, 5,241,827 characters), the storage card read "Used by this app: 4.2 KB (0%) of about 5 MB" and then
"Plenty of room." - while every write the app tried threw QuotaExceededError (a probe setItem was refused the same way).
The number was true (it counts the app's own keys), but the verdict under it was the one thing the card exists to answer,
and it answered wrong.

navigator.storage.estimate() cannot answer it either: in that same full store it reported 221,184 bytes used of 10.7 GB
(IndexedDB only, localStorage not counted). The only thing that answers "will the browser take another save" is a write,
so the card now makes one: a few-byte key that is removed straight away. When that write is refused the verdict line says
so, with the advice to export a backup first; when it is accepted the card behaves exactly as before.

One change, three parts:
1. measure() probes one tiny write (vp-room-probe-...) and reports refused: true when it throws.
2. The verdict line prefers the refusal sentence over both "Getting full" and "Plenty of room".
3. The new sentence carries Hindi and Gujarati strings.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-storage-card-says-when-the-browser-refuses-saves.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-stor-room-guard.tpl.cjs'

OLD_MEASURE = '''      items.sort(function (a, b) { return b.n - a.n; });
      return { tot: tot, items: items, blocked: blockedNEXT };'''
NEW_MEASURE = '''      items.sort(function (a, b) { return b.n - a.n; });
      /* Round NUM (w31): the card's verdict was the app's own share of a 5 MB budget, and that share says nothing about
         whether the browser will take another save. Measured with the app's stores at 4.2 KB and the rest of the site's
         5 MB taken by other keys: the card read "4.2 KB (0%)" over "Plenty of room." while every setItem threw
         QuotaExceededError. navigator.storage.estimate() does not answer it either - in that same store it reported
         221,184 bytes used of 10.7 GB, because it counts IndexedDB and not localStorage. A few-byte probe write is the
         only thing that answers the question the sentence claims to answer; it is removed straight away, and it runs
         only while the panel is open. */
      var refusedNEXT = false;
      if (!blockedNEXT) {
        var pkNEXT = "vp-room-probe-" + (Date.now() % 1000000);
        /* The probe writes what the smallest real save costs - about a hundred characters, the size of one favourite row
           (measured: 98) - because a full store still takes a single character. Measured at 5,242,154 characters, a
           one-character write went through while every favourite-sized one was refused, so a one-byte probe would have
           called that store roomy. */
        try { localStorage.setItem(pkNEXT, Array(121).join("x")); } catch (eRoom) { refusedNEXT = true; }
        if (!refusedNEXT) { try { localStorage.removeItem(pkNEXT); } catch (eRoom2) {} }
      }
      return { tot: tot, items: items, blocked: blockedNEXT, refused: refusedNEXT };'''

OLD_VERDICT = '''      if (!m.blocked) { var s = document.createElement("p"); s.className = "hint"; s.textContent = pct >= 70 ? T("Getting full - export a backup and trim notes, history or downloads.") : T("Plenty of room."); panel.appendChild(s); }'''
NEW_VERDICT = '''      if (!m.blocked) { var s = document.createElement("p"); s.className = "hint"; s.textContent = m.refused ? T("No room left - the browser is refusing new saves. Export a backup, then free some space.") : pct >= 70 ? T("Getting full - export a backup and trim notes, history or downloads.") : T("Plenty of room."); panel.appendChild(s); }'''

TR_OLD = '"Plenty of room.": ["काफ़ी जगह है.", "પૂરતી જગ્યા છે."],'
TR_NEW = '"Plenty of room.": ["काफ़ी जगह है.", "પૂરતી જગ્યા છે."],\n    "No room left - the browser is refusing new saves. Export a backup, then free some space.": ["जगह नहीं बची - ब्राउज़र नई सेव नहीं कर पा रहा. बैकअप निकालें, फिर थोड़ी जगह खाली करें.", "જગ્યા બાકી નથી - બ્રાઉઝર નવી સેવ કરી શકતું નથી. બેકઅપ કાઢો, પછી થોડી જગ્યા ખાલી કરો."],'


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
    for name, anchor in (('measure return', OLD_MEASURE), ('verdict line', OLD_VERDICT), ('translation line', TR_OLD)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    s = s.replace(OLD_MEASURE, NEW_MEASURE.replace('NUM', NUM), 1)
    s = s.replace(OLD_VERDICT, NEW_VERDICT, 1)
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
