#!/usr/bin/env python3
"""Round 14493 (downloader): a cancelled download cannot paint progress over its own cancel.

App round, two bundles: the unconfirmed sentence in app-1's TR_MSG, the poll and the cancel in app-2.
"""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
G = 'tests/round14493-a-cancelled-download-cannot-paint-over-its-cancel.browser.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
A2 = re.compile(r'app-2\.[0-9a-f]{10}\.js')


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as fh:
        return fh.read()


def write(p, t):
    with open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


def relink(old, keep):
    for f in sorted(os.listdir(ROOT)):
        if (A1.fullmatch(f) or A2.fullmatch(f)) and f not in keep and f != old:
            os.remove(os.path.join(ROOT, f))
    subprocess.run(['node', 'scripts/vp-relink.cjs', old], cwd=ROOT, check=True, capture_output=True)
    return (A1 if A1.fullmatch(old) else A2).search(read('index.html')).group(0)


base = run(['git', 'rev-parse', 'HEAD']).strip()
base1 = A1.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
base2 = A2.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
cur1 = A1.search(read('index.html')).group(0)
cur2 = A2.search(read('index.html')).group(0)
if cur1 != base1 and cur2 != base2 and 'Round 14493' in read(cur1) and 'Round 14493' in read(cur2):
    print('prep: the tree already carries both halves (%s / %s)' % (cur1, cur2))
else:
    s1 = read(base1)
    anchor = '  TR_MSG["Trimming the clip..."]'
    if s1.count(anchor) != 1:
        sys.exit('prep: the trimming sentence anchor appears %d times' % s1.count(anchor))
    s1 = s1.replace(anchor,
                    '  /* Round 14493 (downloader): a cancel the server never heard is not a cancel - the download is still running there,\n'
                    '     and the card says so instead of leaving a stopped-looking screen. */\n'
                    '  TR_MSG["The cancel did not reach the server, so the download may still finish. Tap Retry to start it again."] = ["कैंसिल सर्वर तक नहीं पहुँचा, तो डाउनलोड अब भी पूरा हो सकता है. फिर से शुरू करने के लिए Retry दबाएं.", "કૅન્સલ સર્વર સુધી પહોંચ્યું નથી, તેથી ડાઉનલોડ હજી પૂરું થઈ શકે છે. ફરીથી શરૂ કરવા Retry દબાવો."];\n' + anchor, 1)
    write(base1, s1)
    subprocess.run(['node', '--check', os.path.join(ROOT, base1)], cwd=ROOT, check=True)
    cur1 = relink(base1, [base2])

    s2 = read(base2)
    old_poll = '          api("/tasks/" + r.id).then(function (s) {\n            misses = 0;\n'
    new_poll = ('          api("/tasks/" + r.id).then(function (s) {\n            misses = 0;\n'
                '            /* Round 14493 (downloader): the person stopped this download, so nothing it says may paint over that - the card\n'
                '               said "You cancelled this download." and one tick later wrote "Downloading... 90%" under it again. The poll\n'
                '               stops here for a task the person cancelled, whatever the server goes on to answer. */\n'
                '            if (r.id && window.__vpCancelAsked14017 === r.id) return;\n')
    old_cancel = '    try { fetch(API + "/tasks/" + id, { method: "DELETE" }).catch(function () {}); } catch (e) {}\n'
    new_cancel = ('    // Round 14493 (downloader): a DELETE that never arrives leaves the download running on the server, and the card used to\n'
                  '    // say nothing about it - so it said the download was cancelled while it was still going. A refused or dropped request\n'
                  '    // says that out loud, with the Retry chip, which is the only way to start it again from here.\n'
                  '    window.__vpCancelAsked14017 = id;\n'
                  '    try {\n'
                  '      fetch(API + "/tasks/" + id, { method: "DELETE" }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); })\n'
                  '        .catch(function () {\n'
                  '          showErr(T("The cancel did not reach the server, so the download may still finish. Tap Retry to start it again."));\n'
                  '          retryBtn.hidden = false;\n'
                  '        });\n'
                  '    } catch (e) {}\n')
    for old, new in [(old_poll, new_poll), (old_cancel, new_cancel)]:
        if s2.count(old) != 1:
            sys.exit('prep: card anchor %r appears %d times' % (old[:60], s2.count(old)))
        s2 = s2.replace(old, new, 1)
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur2 = relink(base2, [cur1])
    print('prep: a cancelled download stops painting (%s -> %s, %s -> %s)' % (base1, cur1, base2, cur2))

note = read(NOTE)
if '## Round 14493 (downloader lane)' not in note:
    section = '''
## Round 14493 (downloader lane): a cancelled download cannot paint progress over its own cancel

Cancel clears the card, hides the bar and says "You cancelled this download." - and the poll kept running. Measured on this tree with a
task answering `running`, `progress: 90`, `phase: "trim"` and a DELETE that succeeds: within a second the status line read "Trimming the
clip..." again, under the red line that says the download stopped. A DELETE that never arrives (the offline case the beacon exists for)
left the card exactly like that for good, with nothing saying the stop was not confirmed.

The poll now stops for a task the person cancelled - `window.__vpCancelAsked14017` carries the id, and nothing that task answers paints
again. A DELETE that is refused or dropped says so in the error line, "The cancel did not reach the server, so the download may still
finish. Tap Retry to start it again.", and shows the Retry chip, because on the server that download really is still running.

Guard: `tests/round14493-a-cancelled-download-cannot-paint-over-its-cancel.browser.cjs` - red on the base with "and no tick writes a
progress line back over it: \\"Trimming the clip...\\"", and it holds both cases: a cancel that lands, and one the server never hears.

Not changed, measured: a queue row's cancel has the same shape, but there the row settles from the server's own `cancelled` answer, and a
lost DELETE leaves the row running because the download really is running - so the row tells the truth and the card did not.
'''
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = ['scripts/prep-14493.py', INDEX, NOTE, 'index.html', cur1, cur2, 'scripts/bundles.manifest', G]
module = 'scripts/patch-14493.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1, base2], cwd=ROOT, check=True)

mod = open(os.path.join(ROOT, module)).read()
for old in (base1, base2):
    try:
        theirs = subprocess.run(['git', 'show', 'origin/main:' + old], cwd=ROOT, capture_output=True, check=True).stdout
    except subprocess.CalledProcessError:
        continue
    h = hashlib.sha256(theirs).hexdigest()
    pat = re.compile(r'^WHOLEFILE_(\d+) = "%s [0-9a-f]+ absent"$' % re.escape(old), re.M)
    if pat.search(mod):
        mod = pat.sub(lambda m: 'WHOLEFILE_%s = "%s %s absent"' % (m.group(1), old, h), mod, count=1)
open(os.path.join(ROOT, module), 'w').write(mod)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1 + ' ' + base2)
print('patch ' + module)
