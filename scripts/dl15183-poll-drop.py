#!/usr/bin/env python3
"""Round 15183 (downloader): a poll that stops answering is not a sleeping server."""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '15183'
G = 'tests/round%s-a-dropped-poll-does-not-blame-the-sleeping-server.browser.cjs' % N
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
A2 = re.compile(r'app-2\.[0-9a-f]{10}\.js')
SENT = 'The connection dropped while the server was working. Trying again...'


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as fh:
        return fh.read()


def write(p, t):
    with open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


def readbase(rev, path):
    try:
        return read(path)
    except FileNotFoundError:
        return run(['git', 'show', rev + ':' + path])


def relink(old):
    named = set(re.findall(r'app-[1-5]\.[0-9a-f]{10}\.js', read('index.html')))
    for f in sorted(os.listdir(ROOT)):
        if re.fullmatch(r'app-[1-5]\.[0-9a-f]{10}\.js', f) and f not in named and f != old:
            os.remove(os.path.join(ROOT, f))
    subprocess.run(['node', 'scripts/vp-relink.cjs', old], cwd=ROOT, check=True, capture_output=True)
    return (A1 if A1.fullmatch(old) else A2).search(read('index.html')).group(0)


base = os.environ.get('VP_BASE') or (ARG if re.fullmatch(r'[0-9a-f]{40}', ARG) else '') or run(['git', 'rev-parse', 'HEAD']).strip()
base1 = A1.search(run(['git', 'show', base + ':index.html'])).group(0)
base2 = A2.search(run(['git', 'show', base + ':index.html'])).group(0)

cur2_name = A2.search(read('index.html')).group(0)
if 'Round %s (downloader)' % N in read(cur2_name):
    print('prep: the tree already carries the change')
    cur1 = A1.search(read('index.html')).group(0)
    cur2 = cur2_name
else:
    s2 = readbase(base, base2)
    old_a = '    var tries = 0;'
    if s2.count(old_a) != 1:
        sys.exit('prep: the retry counter anchor appears %d times' % s2.count(old_a))
    s2 = s2.replace(old_a, '    var tries = 0, answered = false;', 1)

    old_b = '      if (onStart) onStart(r.id);'
    if s2.count(old_b) != 1:
        sys.exit('prep: the task-created anchor appears %d times' % s2.count(old_b))
    s2 = s2.replace(old_b, '      if (onStart) onStart(r.id);\n      answered = true;', 1)

    old_c = '            if (onWake && misses > 3) onWake(0); setTimeout(poll, cfg8728.poll || 2500);'
    if s2.count(old_c) != 1:
        sys.exit('prep: the poll miss anchor appears %d times' % s2.count(old_c))
    s2 = s2.replace(old_c, '            /* Round %s (downloader): whether the server ever answered, so a miss can say what it is - a dropped\n               connection after the server made the task, or a first contact that has not been answered at all. */\n            if (onWake && misses > 3) onWake(answered ? "lost" : 0); setTimeout(poll, cfg8728.poll || 2500);' % N, 1)

    old_d = '}, function () { dlWakeMsg(statusEl); }, null, function (ahead) {'
    if s2.count(old_d) != 1:
        sys.exit('prep: the card wake anchor appears %d times' % s2.count(old_d))
    new_d = ('}, function (w) {\n'
             '      /* Round %s (downloader): the server had already answered this download - it made the task -\n'
             '         so a poll that stops answering is a dropped connection, not a sleeping server, and the card may not tell the person\n'
             '         the free server is waking up about a server that has been talking to them. It says the one thing it knows and\n'
             '         offers Retry, which is a way out that needs no guess. A first contact that never answered keeps the waking\n'
             '         sentence, because that is what a free server waking from sleep looks like (12801). */\n'
             '      if (w === "lost") {\n'
             '        clearWake();\n'
             '        statusEl.textContent = T("%s");\n'
             '        if (retryFn) retryBtn.hidden = false;\n'
             '        return;\n'
             '      }\n'
             '      dlWakeMsg(statusEl);\n'
             '    }, null, function (ahead) {') % (N, SENT)
    s2 = s2.replace(old_d, new_d, 1)
    write(base2, s2)
    subprocess.run(['node', '--check', os.path.join(ROOT, base2)], cwd=ROOT, check=True)
    cur2 = relink(base2)
    print('prep: a dropped poll says what is known (%s -> %s)' % (base2, cur2))

cur1_now = A1.search(read('index.html')).group(0)
if ('"%s": [' % SENT) in read(cur1_now):
    cur1 = cur1_now
    print('prep: the sentence is already there')
else:
    s1 = readbase(base, base1)
    old_row = '"Could not reach the server. Check your connection or try again in a minute (the free server may be asleep).": ['
    if s1.count(old_row) != 1:
        sys.exit('prep: the dictionary anchor appears %d times' % s1.count(old_row))
    i = s1.index(old_row)
    j = s1.index('\n', i) + 1
    row = ('   "%s": ["सर्वर काम कर रहा था तभी कनेक्शन टूट गया. फिर कोशिश कर रहे हैं...", '
           '"સર્વર કામ કરી રહ્યું હતું ત્યારે કનેક્શન તૂટી ગયું. ફરી પ્રયાસ કરી રહ્યા છીએ..."],\n') % SENT
    s1 = s1[:j] + row + s1[j:]
    write(base1, s1)
    subprocess.run(['node', '--check', os.path.join(ROOT, base1)], cwd=ROOT, check=True)
    cur1 = relink(base1)
    print('prep: the sentence has its two languages (%s -> %s)' % (base1, cur1))

note = read(NOTE)
if '## Round %s (downloader lane)' % N not in note:
    section = '''
## Round %s (downloader lane): a poll that stops answering is not a sleeping server

The card arms a waking line at six seconds for a server that has not answered yet, and 12801 gave it a minute of retries on that
promise. But the same line is what the poll's miss path painted, so a download the server had just made, whose
polls then stopped, said "Waking up the free server. This can take up to a minute, please wait." about a server that had been talking
to the person for the last three seconds - and offered nothing to press.

`runTask` remembers whether the task ever answered. A miss after an answer is reported as what it is: the connection dropped. The card
says the one thing it knows ("The connection dropped while the server was working. Trying again...") and offers Retry, which is a way
out that needs no guess. A first contact that never answered keeps the waking sentence, because that is what a free server waking from
sleep really looks like.

Guard: `%s` - two boots against a stubbed server: one that answers twice and then drops every poll, one that never answers the start
request at all.
''' % (N, G)
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = [INDEX, NOTE, 'index.html', cur1, cur2, 'scripts/bundles.manifest', G,
         'scripts/dl15183-poll-drop.py', 'scripts/dl15183-poll-drop-prep.sh']
module = 'scripts/patch-%s.py' % N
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
