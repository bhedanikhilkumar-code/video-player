#!/usr/bin/env python3
"""Round NUM (w31): a backup says what it can know, and names the route that always works.

Measured on origin/main at 390x844: after Export backup the card reads "Backup saved (20 queued, 200 favourites, 1
playlist)." whether or not a file left the browser. The sentence is written as soon as the anchor click does not throw.
Round 13616 made the throwing case honest (URL.createObjectURL refusing), but a browser that swallows the click - no
throw, no download - leaves the same confident sentence over an empty downloads folder. Chrome blocks repeated automatic
downloads exactly this way, silently.

Two changes, both about the claim and the way out:
1. The sentence says the download started, not that the file was saved, and it names Copy backup as the route when no file
   appears. The chip it names is the one already in the same row (#libCopyBackup), so the route is on screen, not implied.
2. The two new sentences carry Hindi and Gujarati strings, so the fallback is named in the user's language too.

Measured after: the card reads "Backup download started (20 queued, 200 favourites, 1 playlist). If no file appears, use
Copy backup - it copies the same backup to your clipboard." and the file that lands matches the counts in it.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-a-backup-names-the-route-that-always-works.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-backup-fallback-guard.tpl.cjs'

OLD = 'libBackupMsg.textContent = T("Backup saved") + " (" + data.queue.length + T(" queued, ") + data.favourites.length + " " + (data.favourites.length === 1 ? T("favourite") : T("favourites")) + ", " + data.playlists.length + " " + (data.playlists.length === 1 ? T("playlist") : T("playlists")) + ").";'
NEW = 'libBackupMsg.textContent = T("Backup download started") + " (" + data.queue.length + T(" queued, ") + data.favourites.length + " " + (data.favourites.length === 1 ? T("favourite") : T("favourites")) + ", " + data.playlists.length + " " + (data.playlists.length === 1 ? T("playlist") : T("playlists")) + "). " + T("If no file appears, use Copy backup - it copies the same backup to your clipboard.");'
TR_OLD = '    "Copy this backup": ["यह बैकअप कॉपी करें", "આ બેકઅપ કોપી કરો"],'
TR_NEW = '    "Copy this backup": ["यह बैकअप कॉपी करें", "આ બેકઅપ કોપી કરો"],\n    /* Round NUM (w31): the sentence that follows a backup names the fallback, and the chip it names sits in the same row.\n       A browser that swallows the download click (no throw, no file) used to leave a confident "Backup saved" over an\n       empty downloads folder. */\n    "Backup download started": ["बैकअप डाउनलोड शुरू हुआ", "બેકઅપ ડાઉનલોડ શરૂ થયું"],\n    "If no file appears, use Copy backup - it copies the same backup to your clipboard.": ["अगर फ़ाइल न दिखे तो बैकअप क्लिपबोर्ड पर कॉपी करें दबाएँ - वही बैकअप क्लिपबोर्ड पर कॉपी हो जाएगा.", "જો ફાઇલ ન દેખાય તો બેકઅપ ક્લિપબોર્ડ પર કોપી કરો દબાવો - એ જ બેકઅપ ક્લિપબોર્ડ પર કોપી થશે."],'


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
    if s.count(OLD) != 1:
        raise SystemExit('round %s: the backup sentence appears %d times' % (NUM, s.count(OLD)))
    if s.count(TR_OLD) != 1:
        raise SystemExit('round %s: the copy-backup translation line appears %d times' % (NUM, s.count(TR_OLD)))
    s = s.replace(OLD, NEW, 1).replace(TR_OLD, TR_NEW.replace('NUM', NUM), 1)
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


def install_updated_guards():
    """The sentence this round changes is read by five older guards. They land with the round, updated to the new
    sentence, and each one carries a line saying why it changed and which facts it now pins instead of the wording."""
    src = 'scripts/guards'
    if not os.path.isdir(src):
        return []
    done = []
    for name in sorted(os.listdir(src)):
        if not name.endswith('.browser.cjs'):
            continue
        write(os.path.join('tests', name), read(os.path.join(src, name)))
        done.append(os.path.join('tests', name))
    return done


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    old, new = patch_bundle()
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
    updated = install_updated_guards()
    if updated:
        print('updated older guards: %s' % ' '.join(updated))
    print('applied round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
