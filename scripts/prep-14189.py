#!/usr/bin/env python3
"""Round 14189 (downloader): a download in the queue can be stopped from its own row.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there.

    python3 scripts/prep-14189.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, the module path, and the commit plan.
"""
import glob
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14189'

A1 = '''        ? T("Waiting for a free slot: {n} ahead.").replace("{n}", String(ahead)) : T("Waiting for a free slot.");
    }).then(function (s) {'''
A1_NEW = '''        ? T("Waiting for a free slot: {n} ahead.").replace("{n}", String(ahead)) : T("Waiting for a free slot.");
    }, function (id) { it.taskId14189 = id; }).then(function (s) {'''

A2 = '''      if (it.status !== "running") { var xb = document.createElement("button"); xb.className = "chip"; xb.type = "button"; xb.textContent = "x";'''
A2_NEW = '''      // Round 14189 (downloader): a row that is running is the one row a person can be stuck with. The single card got its Cancel
      // in 14017; the queue - the path that runs several downloads and is where a person actually waits - had no control at all on
      // a running row, only an "x" on the rows that had not started. Measured: with two links queued and started, the running row
      // carried no buttons and pressing nothing was the only way to stop it. This sends the same DELETE the card sends, and the
      // row answers with the server's own cancelled code, so it says "You cancelled this download." and offers Retry like any
      // other failed row.
      if (it.status === "running" && it.taskId14189) {
        var cb14189 = document.createElement("button"); cb14189.className = "chip"; cb14189.type = "button";
        cb14189.setAttribute("data-qkind", "cancel"); cb14189.textContent = T("Cancel");
        cb14189.setAttribute("aria-label", T("Cancel the download"));
        cb14189.addEventListener("click", function () {
          var id = it.taskId14189;
          dlQCancel14189[id] = true;
          api("/tasks/" + encodeURIComponent(id), { method: "DELETE" }).catch(function () {});
        });
        right.appendChild(cb14189);
      }
      if (it.status !== "running") { var xb = document.createElement("button"); xb.className = "chip"; xb.type = "button"; xb.textContent = "x";'''

A3 = '''  var dlCancelAsked14017 = null;'''
A3_NEW = '''  var dlCancelAsked14017 = null;
  // Round 14189 (downloader): the queue rows a person stopped, so a page that closes mid-cancel still tells the server - the same
  // beacon the single card has carried since 14017.
  var dlQCancel14189 = {};'''

A4 = '''  window.addEventListener("pagehide", function () {
    if (!dlCancelAsked14017) return;
    try { navigator.sendBeacon(API + "/tasks/" + dlCancelAsked14017 + "/cancel", ""); } catch (e) {}
  });'''
A4_NEW = '''  window.addEventListener("pagehide", function () {
    if (dlCancelAsked14017) {
      try { navigator.sendBeacon(API + "/tasks/" + dlCancelAsked14017 + "/cancel", ""); } catch (e) {}
    }
    // Round 14189 (downloader): and every queue row the person stopped, not only the card's own download.
    Object.keys(dlQCancel14189).forEach(function (id) {
      try { navigator.sendBeacon(API + "/tasks/" + encodeURIComponent(id) + "/cancel", ""); } catch (e) {}
    });
  });'''


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


def once(text, old, new, label):
    if text.count(old) != 1:
        raise SystemExit('prep: %s: expected one anchor, found %d' % (label, text.count(old)))
    return text.replace(old, new)


def named(prefix):
    tree = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, read('index.html'))
    head_html = subprocess.run(['git', 'show', 'HEAD:index.html'], cwd=ROOT, capture_output=True, text=True).stdout
    head = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, head_html)
    if not tree:
        raise SystemExit('prep: index.html names no app-%s bundle' % prefix)
    return tree.group(0), (head.group(0) if head else None)


# 1. the app change
b2, _ = named('2')
app = read(b2)
if 'dlQCancel14189' not in app:
    app = once(app, A3, A3_NEW, 'the app: the queue cancel record')
    app = once(app, A1, A1_NEW, 'the app: the running row keeps its task id')
    app = once(app, A2, A2_NEW, 'the app: the running row gets a Cancel chip')
    app = once(app, A4, A4_NEW, 'the app: the pagehide beacon covers the queue')
    write(b2, app)
    print('prep: a running queue row can be cancelled')
else:
    print('prep: the queue row already cancels')

# 2. the lane note, the index row
note = read('docs/lane-notes/downloader.md')
if '## Round 14189 (downloader lane)' not in note:
    section = '''
## Round 14189 (downloader lane): a download running in the queue had no way to be stopped

Round 14017 gave the single card its own Cancel chip: while a download runs it appears, pressing it sends DELETE /tasks/<id>, the card
says "You cancelled this download." and offers Retry, and a page that closes mid-cancel sends the beacon instead. Measured on
2026-12-25 with a stubbed server, all of that holds.

The queue - the path that runs several downloads, and the one where a person actually waits - had nothing. Measured with two links
queued and started: the running row ("Downloading 20%") carried **no buttons at all**, and the waiting row carried only "x", the remove
control. So once a batch had started a download, there was no way to stop that one download; the only way out was to abandon the page,
and the server kept working.

Every running row now carries its own Cancel chip, with the same shape as the card's: the id the queue's own start request answered
with, a DELETE to the server, and the row answering with the server's cancelled code - "You cancelled this download." and its Retry
chip. A page that closes while a queue row is being cancelled sends the same beacon the card sends, so the server still hears about it.
The waiting row's "x" is unchanged.

Guard: `tests/round14189-a-running-queue-row-can-be-stopped.test.cjs` - two rows queued and started, the running row's Cancel pressed,
the DELETE observed, the row's sentence read, and the Retry chip found. Red on the base, where the row has no buttons at all.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

# 3. relink and check
def drop_orphan_bundles():
    named_now = {named('1')[0], named('2')[0]}
    tracked = set(subprocess.run(['git', 'ls-tree', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.split())
    for f in sorted(glob.glob(os.path.join(ROOT, 'app-*.js'))):
        base = os.path.basename(f)
        if base not in named_now and base not in tracked:
            os.remove(f)
            print('prep: removed the orphan bundle %s' % base)


def carries_its_content(name):
    with open(os.path.join(ROOT, name), 'rb') as fh:
        return hashlib.sha1(fh.read()).hexdigest()[:10] == name.split('.')[-2]


drop_orphan_bundles()
for prefix in ('1', '2'):
    tree_name, _head = named(prefix)
    if carries_its_content(tree_name):
        continue
    subprocess.run(['node', 'scripts/vp-relink.cjs', tree_name], cwd=ROOT, check=True)
subprocess.run(['sh', 'scripts/check-bundles.sh'], cwd=ROOT, check=True)
subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# 4. the plan, as commits: the app and its version, then the guard, then the note
new1, head1 = named('1')
new2, head2 = named('2')
APP = ['index.html', new1, new2, 'package.json', 'scripts/bundles.manifest', 'scripts/prep-14189.py']
GUARD = ['tests/round14189-a-running-queue-row-can-be-stopped.test.cjs']
DOCS = ['docs/lane-notes.md', 'docs/lane-notes/downloader.md']
FILES = APP + GUARD + DOCS
GONE = [n for n in (head1, head2) if n and n not in (new1, new2)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14189.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
plan = [{'message_file': '/tmp/c14189-app.txt', 'files': APP},
        {'message_file': '/tmp/c14189-guard.txt', 'files': GUARD},
        {'message_file': '/tmp/c14189-note.txt', 'files': DOCS}]
write_plan = os.environ.get('PREP_PLAN_OUT')
if write_plan:
    with open(write_plan, 'w', encoding='utf-8') as fh:
        json.dump(plan, fh, indent=1)
    print('plan ' + write_plan)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
