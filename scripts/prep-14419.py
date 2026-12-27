#!/usr/bin/env python3
"""Round 14419 (downloader): the card says when the server is converting, not that it is still downloading.

App round, two bundles: the strings live in app-1's TR_MSG, the status line in app-2. Re-runnable; land.py runs this inside the lock.
"""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
G = 'tests/round14419-the-card-says-when-the-server-is-converting.browser.cjs'
PT = 'tests/round14419-the-server-says-which-step-it-is-in_test.py'
PW = 'tests/round14419-the-server-says-which-step-it-is-in.test.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
A2 = re.compile(r'app-2\.[0-9a-f]{10}\.js')
APP = 'server/app.py'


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


app = read(APP)
if 'Round 14419 (downloader)' not in app:
    edits = [
        ('        t["status"] = "running"\n',
         '        t["status"] = "running"\n'
         '        # Round 14419 (downloader): which step the work is in. Progress alone could not say it - it is capped at 90 through\n'
         '        # the download and stays there through the trim and the convert - so the card had nothing to say but "Downloading 90%"\n'
         '        # while the download had finished and ffmpeg was converting.\n'
         '        t["phase"] = "download"\n'),
        ('def do_download(t, p):\n',
         'def do_download(t, p):\n'
         '    # Round 14419 (downloader): the step is named on the task from the first moment of the work, so a caller reading the task\n'
         '    # rather than the queue row the run() loop keeps sees the same three steps.\n'
         '    t["phase"] = "download"\n'),
        ('    if start is not None or end is not None:\n',
         '    if start is not None or end is not None:\n'
         '        t["phase"] = "trim"\n'),
        ('    if vformat:\n',
         '    if vformat:\n'
         '        t["phase"] = "convert"\n'),
        ('    out = {k: t.get(k) for k in ("id", "type", "status", "progress", "result", "error", "name", "used", "captions", "container", "vformat")}',
         '    out = {k: t.get(k) for k in ("id", "type", "status", "progress", "phase", "result", "error", "name", "used", "captions", "container", "vformat")}'),
    ]
    for old, new in edits:
        if app.count(old) != 1:
            sys.exit('prep: anchor %r appears %d times' % (old[:50], app.count(old)))
        app = app.replace(old, new, 1)
    write(APP, app)
    print('prep: the server says which step it is in')

base = run(['git', 'rev-parse', 'HEAD']).strip()
base1 = A1.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
base2 = A2.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
cur1 = A1.search(read('index.html')).group(0)
cur2 = A2.search(read('index.html')).group(0)
if cur1 != base1 and cur2 != base2 and 'Round 14419' in read(cur1) and 'Round 14419' in read(cur2):
    print('prep: the tree already carries both halves (%s / %s)' % (cur1, cur2))
else:
    s1 = read(base1)
    anchor = '  TR_MSG["Video format set to {f}."]'
    if s1.count(anchor) != 1:
        sys.exit('prep: the format sentence anchor appears %d times' % s1.count(anchor))
    s1 = s1.replace(anchor,
                    '  /* Round 14419 (downloader): the step the work is in, said out loud - a conversion is not a download. */\n'
                    '  TR_MSG["Converting to {f}..."] = ["{f} में बदला जा रहा है...", "{f} માં બદલાઈ રહ્યું છે..."];\n'
                    '  TR_MSG["Converting the file..."] = ["फ़ाइल बदली जा रही है...", "ફાઇલ બદલાઈ રહી છે..."];\n' + anchor, 1)
    write(base1, s1)
    subprocess.run(['node', '--check', os.path.join(ROOT, base1)], cwd=ROOT, check=True)
    cur1 = relink(base1, [base2])

    s2 = read(base2)
    old_poll = '            else if (onProg) onProg(s.progress || 0);'
    new_poll = ('            // Round 14419 (downloader): the whole status rides along, so a caller can say which step the work is in\n'
                '            // instead of reading it out of a number that is capped at 90.\n'
                '            else if (onProg) onProg(s.progress || 0, s);')
    old_prog = 'runTask(body, function (p) { clearWake(); fill.style.width = Math.max(5, p) + "%"; statusEl.textContent = '
    new_prog = ('runTask(body, function (p, st) { clearWake(); fill.style.width = Math.max(5, p) + "%";\n'
                '      /* Round 14419 (downloader): a conversion is not a download. The server caps progress at 90 while it downloads and\n'
                '         keeps it there through the trim and the convert, so the card said "Downloading... 90%" for minutes while the file\n'
                '         was already here and ffmpeg was working. The server now names the step; a server with no phase keeps the old line. */\n'
                '      if (st && st.phase === "convert") {\n'
                '        var want = String(body.vformat || "").toUpperCase();\n'
                '        statusEl.textContent = want ? T("Converting to {f}...").replace("{f}", want) : T("Converting the file...");\n'
                '        return;\n'
                '      }\n'
                '      statusEl.textContent = ')
    for old, new in [(old_poll, new_poll), (old_prog, new_prog)]:
        if s2.count(old) != 1:
            sys.exit('prep: card anchor %r appears %d times' % (old[:60], s2.count(old)))
        s2 = s2.replace(old, new, 1)
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur2 = relink(base2, [cur1])
    print('prep: the card says when the server is converting (%s -> %s, %s -> %s)' % (base1, cur1, base2, cur2))

note = read(NOTE)
if '## Round 14419 (downloader lane)' not in note:
    section = '''
## Round 14419 (downloader lane): the card says when the server is converting

The server reports progress as `min(90, downloaded/total*90)` while it downloads and 100 only when everything is finished, and the trim and
the convert run after the download with the number sitting at 90. Measured on 2026-12-26 on the live free instance: a webm conversion sat
at `running 90` for about five minutes while a plain mp4 started afterwards finished in ten seconds - and through all of it the card said
"Downloading... 90%", true of neither the download nor the work.

The server now says which step it is in (`phase`: `download`, `trim`, `convert`) and reports it with the task; the card turns `convert`
into "Converting to WEBM..." for the format asked for, and a card talking to a server with no phase keeps the sentence it had. Two strings
are new, both with hi and gu rows beside the format sentences they belong to.

Guards: `tests/round14419-the-card-says-when-the-server-is-converting.browser.cjs` (a task in `convert` says "Converting" and never
"Downloading 90%", and a task with no phase keeps the download line) and `tests/round14419-the-server-says-which-step-it-is-in_test.py`
through its `.test.cjs` entry point (a real conversion reports `download` then `convert`, and the status answer carries the phase).
'''
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = ['scripts/prep-14419.py', INDEX, NOTE, APP, 'index.html', cur1, cur2, 'scripts/bundles.manifest', G, PT, PW]
module = 'scripts/patch-14419.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1, base2], cwd=ROOT, check=True)

# the deletions carry the hash origin/main has for each bundle, which is the tree the gate compares against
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
