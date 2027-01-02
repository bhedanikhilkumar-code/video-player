#!/usr/bin/env python3
"""Round 17474 (w19): a playlist remembers the rows its import skipped.

Measured on the base: a .m3u holding two real links among eight non-blank lines imports as a playlist with 2 videos and
says "6 rows were not videos or were repeats - skipped." - and a reload loses that. The row then shows only its count, so
a person who reloads before reading the toast has a playlist that silently dropped six rows.

Three edits: the count rides on the playlist when the import writes it; the loader keeps it (a saved playlist is rebuilt
from a known field list, so a new field disappears unless it is added there - that is the trap this round is about); and
the row that already shows the playlist's count says the skipped rows in the same words the toast used. A playlist saved
before the field existed has no number, which reads as nothing skipped and shows no line at all.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '17474'
GUARD = 'tests/pin-a-partial-import-remembers-what-it-skipped.browser.cjs'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
MARK = 'Round %s (w19)' % N


def read(p):
    return open(os.path.join(ROOT, p), encoding='utf-8').read()


def write(p, s):
    open(os.path.join(ROOT, p), 'w', encoding='utf-8').write(s)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


base = os.environ.get('VP_BASE') or (ARG if re.fullmatch(r'[0-9a-f]{40}', ARG) else '') or run(['git', 'rev-parse', 'HEAD']).strip()
base1 = A1.search(run(['git', 'show', base + ':index.html'])).group(0)

cur_name = A1.search(read('index.html')).group(0)
try:
    cur_body = read(cur_name)
except FileNotFoundError:
    cur_body = ''

if MARK in cur_body:
    print('prep: the tree already carries the change')
else:
    s = run(['git', 'show', base + ':' + base1])

    old_a = '            playlists.push({ name: mName, items: mItems }); var mSaveOk7425 = savePlaylists(); renderPlaylists();'
    new_a = ('            /* Round %s (w19): the count rides on the playlist, so the row can still say what the toast said once\n'
             '               the page is reloaded. */\n'
             '            playlists.push({ name: mName, items: mItems, skipped: (mSkip + mDup9821) || 0 }); var mSaveOk7425 = savePlaylists(); renderPlaylists();') % N

    old_b = 'speed: typeof p.speed === "number" && p.speed >= 0.25 && p.speed <= 3 ? p.speed : undefined, items: p.items.filter('
    new_b = ('speed: typeof p.speed === "number" && p.speed >= 0.25 && p.speed <= 3 ? p.speed : undefined, '
             '/* Round %s (w19): a saved playlist is rebuilt from this field list, so the skipped count the import recorded is\n'
             '               dropped here unless it is named. A playlist saved before the field existed has no number, which reads as\n'
             '               nothing skipped and shows no line. */ '
             'skipped: typeof p.skipped === "number" && p.skipped > 0 ? Math.floor(p.skipped) : undefined, items: p.items.filter(') % N

    old_c = '      li.appendChild(top); if (typeof pl.note === "string" && pl.note) {'
    new_c = ('      li.appendChild(top);\n'
             '      /* Round %s (w19): the import said how many rows it skipped and a reload used to lose that. The same words sit\n'
             '         under the row that already shows the playlist\'s count, so a playlist that dropped rows never looks complete. */\n'
             '      if (typeof pl.skipped === "number" && pl.skipped > 0) {\n'
             '        var sk = document.createElement("div"); sk.className = "pl-count pl-skipped";\n'
             '        sk.textContent = plSkipped9821(pl.skipped);\n'
             '        li.appendChild(sk);\n'
             '      }\n'
             '      if (typeof pl.note === "string" && pl.note) {') % N

    for old, new in ((old_a, new_a), (old_b, new_b), (old_c, new_c)):
        if s.count(old) != 1:
            sys.exit('prep: an anchor appears %d times: %r' % (s.count(old), old[:70]))
        s = s.replace(old, new, 1)

    write(base1, s)
    run(['node', '--check', os.path.join(ROOT, base1)])

    for f in sorted(os.listdir(ROOT)):
        if A1.fullmatch(f) and f != base1:
            os.remove(os.path.join(ROOT, f))
    run(['node', 'scripts/vp-relink.cjs', base1])
    cur_name = A1.search(read('index.html')).group(0)
    print('prep: the skipped count is stored with the playlist and shown on its row (%s -> %s)' % (base1, cur_name))

src_guard = os.path.join('/tmp/keep-q4/red', os.path.basename(GUARD))
if not os.path.exists(os.path.join(ROOT, GUARD)):
    if not os.path.exists(src_guard):
        sys.exit('prep: the guard text is missing at ' + src_guard)
    write(GUARD, open(src_guard, encoding='utf-8').read())
    print('prep: wrote ' + GUARD)

print('files %s %s' % (cur_name, GUARD))
