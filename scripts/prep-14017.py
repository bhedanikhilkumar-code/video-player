#!/usr/bin/env python3
"""Round 14017 (downloader): a download can be stopped, and a stopped download says why.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there. Bundle names are derived from the tree (index.html and
HEAD:index.html), never carried in from an older base.

    python3 scripts/prep-14017.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, and the module path.
"""
import glob
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14017'

SERVER_CANCEL = '''
# Round 14017 (downloader): a download nobody wants any more. Measured before this round: DELETE /tasks/<id> answered 405 for a
# queued task and for a running one, the task stayed in TASKS with its status on "running" for ever, and its work directory kept
# its half-written part file - so a stuck download was a job slot gone until its thread ended by itself. The id stays here for the
# same fifteen minutes the finished tasks do, so a poll after a cancel is told why it stopped instead of being told the task never
# existed.
CANCELLED = {}
'''

CANCEL_ROUTE = '''
# Round 14017 (downloader): the way out of a download that will not finish. The slot goes back as soon as the download's own hook
# sees the flag, the work directory goes at once, and the id answers "cancelled" for the next fifteen minutes instead of 404 - a
# person who stopped a download should not be told the free server restarted.
@app.delete("/tasks/<tid>")
@app.post("/tasks/<tid>/cancel")
def cancel(tid):
    with LOCK:
        t = TASKS.pop(tid, None)
        if t is None:
            # A second cancel of the same id answers the same thing: the person asked twice and got the same outcome, and a beacon
            # that arrives after the fetch it was a fallback for must not read as an error.
            if tid in CANCELLED: return {"cancelled": True}
            abort(404)
        t["cancel"] = True
        CANCELLED[tid] = time.time()
        d = t.get("dir")
    if d: shutil.rmtree(d, ignore_errors=True)
    return {"cancelled": True}
'''


CARD = '''  // Round 14017 (downloader): the way out of a download that will not finish. Measured before this round: there was none -
  // the card could start a download and watch it, and a download the server had lost or a site had stalled left the person with
  // a bar that never moved and no button that stopped it. The chip appears while a download is running, and the beacon carries
  // only a cancel the person asked for: a plain reload must leave the download running, because that is what round 13990 exists
  // for, and a pagehide that cancelled every time would undo it.
  var dlCancelAsked14017 = null;
  function dlCancel14017() {
    var rec = dlTaskRead13970();
    if (!rec || !rec.id) return;
    var id = rec.id;
    dlCancelAsked14017 = id;
    dlTaskClear13970();
    try { fetch(API + "/tasks/" + id, { method: "DELETE" }).catch(function () {}); } catch (e) {}
    bar.hidden = true; fill.style.width = "0%";
    // "Start it again" is where the Retry chip lives, the same as for a download the server no longer holds.
    retryFn = function () { if (rec.url) { urlIn.value = rec.url; } infoBtn.click(); };
    fail({ code: "cancelled" });
  }
  function dlCancelChip14017() {
    if ($("dlCancel14017")) return;
    var b = document.createElement("button");
    b.id = "dlCancel14017"; b.className = "chip"; b.type = "button"; b.hidden = true;
    b.textContent = T("Cancel"); b.setAttribute("aria-label", T("Cancel the download"));
    b.addEventListener("click", dlCancel14017);
    var host = bar.parentNode || box;
    host.insertBefore(b, bar.nextSibling);
  }
  window.addEventListener("pagehide", function () {
    if (!dlCancelAsked14017) return;
    try { navigator.sendBeacon(API + "/tasks/" + dlCancelAsked14017 + "/cancel", ""); } catch (e) {}
  });
'''

ROWS = [
    ("Cancel", "रद्द करें", "રદ કરો"),
    ("Cancel the download", "डाउनलोड रद्द करें", "ડાઉનલોડ રદ કરો"),
    ("You cancelled this download.", "आपने यह डाउनलोड रद्द कर दिया.", "તમે આ ડાઉનલોડ રદ કર્યું."),
]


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


# 1. the server: a cancel that stops the work and says so
srv = read('server/app.py')
if 'def cancel(tid):' not in srv:
    srv = once(srv, 'TASKS = {}', 'TASKS = {}' + SERVER_CANCEL, 'server: the cancelled list')
    srv = once(srv, '''            if typ == "download":
                t["key"] = request_key(b)''',
               '''            if typ == "download":
                t["key"] = request_key(b)
                t["cancel"] = False''', 'server: the cancel flag')
    srv = once(srv, '''    JOBS.acquire()
    try:
        t["status"] = "running"''',
               '''    JOBS.acquire()
    try:
        # Round 14017 (downloader): a task cancelled while it waited for a slot never starts its work at all.
        if t.get("cancel"): return
        t["status"] = "running"''', 'server: a cancelled task does not start')
    srv = once(srv, '''    def hook(h):
        if time.monotonic() > deadline''',
               '''    def hook(h):
        # Round 14017 (downloader): the download's own progress hook is where a cancel lands - it is the one place every running
        # download passes through, so the slot comes back as soon as the next report arrives rather than when the file ends.
        if t.get("cancel"): raise Bad('cancelled', 'You cancelled this download.')
        if time.monotonic() > deadline''', 'server: the hook sees the cancel')
    srv = once(srv, '@app.get("/tasks/<tid>")\ndef status(tid):', CANCEL_ROUTE + '\n@app.get("/tasks/<tid>")\ndef status(tid):',
               'server: the cancel route')
    srv = once(srv, '''def status(tid):
    t = TASKS.get(tid) or abort(404)''',
               '''def status(tid):
    # Round 14017 (downloader): a cancelled id says cancelled rather than 404, so a poll that arrives after the cancel does not
    # read as "the free server restarted" - the two are different reasons and the card says different things.
    if tid in CANCELLED and tid not in TASKS:
        return {"id": tid, "type": "download", "status": "error",
                "error": {"code": "cancelled", "message": "You cancelled this download."}}
    t = TASKS.get(tid) or abort(404)''', 'server: the cancelled answer')
    srv = once(srv, '''            for k in [k for k, v in TASKS.items() if finished(v) and created_at(v) is not None and now - created_at(v) > TTL]:
                d = TASKS.pop(k).get("dir")
                if d: shutil.rmtree(d, ignore_errors=True)''',
               '''            for k in [k for k, v in TASKS.items() if finished(v) and created_at(v) is not None and now - created_at(v) > TTL]:
                d = TASKS.pop(k).get("dir")
                if d: shutil.rmtree(d, ignore_errors=True)
            # Round 14017 (downloader): the cancelled ids go on the same fifteen-minute clock, so the list cannot grow for ever.
            for k in [k for k, at in CANCELLED.items() if now - at > TTL]:
                CANCELLED.pop(k, None)''', 'server: the cancelled ids expire')
    write('server/app.py', srv)
    print('prep: server/app.py can stop a download')
else:
    print('prep: server/app.py can already stop a download')

# 2. the guard that reads runTask's signature
g = 'tests/round13494-the-downloader-guard-models-the-service.test.cjs'
t = read(g)
if "match(/  function runTask\\(([^)]*)\\) \\{/)" not in t:
    t = once(t, '''function slice(from, to) {''',
             '''// Round 14017 (downloader): the signature is read from the module instead of being written out here. A guard that names
// "function runTask(body, onProg, onWake, onPost) {" goes red the moment a round adds an argument - which is what happened to
// this one when the download record needed a start hook - and a red that means "the code changed shape on purpose" hides the red
// that means "the function is gone". The shape is what is checked: runTask exists, and the slices below still find their end
// markers inside it.
const RUN_TASK = (src.match(/  function runTask\\(([^)]*)\\) \\{/) || [])[0];
assert.ok(RUN_TASK, 'the module no longer carries a runTask(...) signature');

function slice(from, to) {''', 'the guard: the signature is derived')
    if t.count("slice('  function runTask(body, onProg, onWake, onPost) {'") != 2:
        raise SystemExit('prep: the guard does not carry the two runTask slices this round rewrites')
    t = t.replace("slice('  function runTask(body, onProg, onWake, onPost) {'", "slice(RUN_TASK")
    write(g, t)
    print('prep: %s reads runTask\'s own signature' % g)
else:
    print('prep: %s already reads runTask\'s own signature' % g)


# 2b. the card: the Cancel chip, and a beacon that carries only an asked-for cancel
b2, _ = named('2')
card = read(b2)
touched = False
if 'function dlCancel14017' not in card:
    card = once(card, '  // Round 13990 (downloader): a download the page lost.', CARD + '  // Round 13990 (downloader): a download the page lost.',
                'the card: the cancel chip')
    touched = True
if 'cancelled: "You cancelled this download."' not in card:
    card = once(card, '    bad_answer: "The free server answered with something that was not a task. Try again in a minute."',
                '    bad_answer: "The free server answered with something that was not a task. Try again in a minute.",\n'
                '    // Round 14017 (downloader): the sentence for a download the person stopped themselves - the server answers this code\n'
                '    // for a cancelled id, so a poll that arrives after the cancel says why it stopped rather than blaming the server.\n'
                '    cancelled: "You cancelled this download."', 'the card: the cancelled sentence')
    touched = True
if 'dlCancelChip14017();' not in card:
    card = once(card, '  function setBusy(b, msg) { busy = b; infoBtn.disabled = vBtn.disabled = mBtn.disabled = b;',
                '  function setBusy(b, msg) { busy = b; infoBtn.disabled = vBtn.disabled = mBtn.disabled = b;\n'
                '    // Round 14017 (downloader): the Cancel chip is there exactly while there is a download to stop.\n'
                '    var cc14017 = $("dlCancel14017"); if (cc14017) cc14017.hidden = !b;',
                'the card: the chip follows busy')
    card = once(card, '  setTimeout(dlTaskResume13970, 0);', '  setTimeout(dlTaskResume13970, 0);\n  dlCancelChip14017();',
                'the card: the chip is built on load')
    touched = True
if touched:
    write(b2, card)
    print('prep: %s can stop a download' % b2)
else:
    print('prep: the card can already stop a download')

# 3. the translations
b1, _ = named('1')
t1 = read(b1)
missing = [r for r in ROWS if 'TR_MSG["%s"]' % r[0] not in t1]
if missing:
    anchor = '  TR_MSG["Container:"]'
    if anchor not in t1:
        raise SystemExit('prep: no TR_MSG row to anchor the new translations on')
    end = t1.index('\n', t1.index(anchor))
    block = ('\n  /* Round 14017 (downloader): the cancel chip, in the three languages the app speaks. */\n'
             + '\n'.join('  TR_MSG["%s"] = ["%s", "%s"];' % r for r in missing))
    t1 = t1[:end] + block + t1[end:]
    write(b1, t1)
    print('prep: %d translation row(s) added' % len(missing))
else:
    print('prep: the translations are already there')

# 4. the lane note, the index row, the version
note = read('docs/lane-notes/downloader.md')
if '## Round 14017 (downloader lane)' not in note:
    section = '''
## Round 14017 (downloader lane): a download can be stopped, and a stopped download says why

Measured before the change, with the server module driven through its own test client and the download threads stubbed so a task
stayed where it was put: `DELETE /tasks/<id>` answered 405 for a queued task and for a running one. The task stayed in TASKS with
its status on "running" for ever and its work directory kept the half-written part file, and with MAX_TASKS 3 the only way out of a
stuck download was to wait for the thread to end by itself.

`CANCELLED` keeps a cancelled id for the same fifteen minutes a finished task lives, `create()` gives a download a `cancel` flag,
`run()` returns before any work when the flag is set (a task cancelled while it waited for a slot never starts), and the download's
own progress hook raises on it - the one place every running download passes through, so the slot comes back at the next progress
report. `DELETE /tasks/<id>` and `POST /tasks/<id>/cancel` share one handler: pop the task, set the flag, remember the id, remove
the work directory, answer `{"cancelled": true}`. The POST is there because a beacon can only POST. A second cancel of the same id
answers the same thing rather than 404. `status()` answers a cancelled id with `cancelled` rather than 404, so a poll that arrives
after a cancel is not told the free server restarted.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

pkg = json.loads(read('package.json'))
base_pkg = json.loads(subprocess.run(['git', 'show', 'HEAD:package.json'], cwd=ROOT, capture_output=True, text=True).stdout)


def step(v):
    major, minor = int(v.split('.')[0]), int(v.split('.')[1]) + 1
    if minor > 9:
        major, minor = major + 1, 0
    return '%d.%d.0' % (major, minor)


want = step(base_pkg['version'])
if pkg['version'] != want:
    write('package.json', read('package.json').replace('"version": "%s"' % pkg['version'], '"version": "%s"' % want, 1))
    print('prep: package.json %s -> %s' % (pkg['version'], want))
else:
    print('prep: package.json is already %s' % want)


# 5. relink and check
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
subprocess.run(['node', 'tests/round9203-every-store-is-cleared-or-kept-on-purpose.test.cjs'], cwd=ROOT, check=True)

# 6. the plan
new1, head1 = named('1')
new2, head2 = named('2')
FILES = ['index.html', new1, new2, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
         'scripts/prep-14017.py', 'server/app.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round13494-the-downloader-guard-models-the-service.test.cjs',
         'tests/round14017-a-cancelled-download-stops-and-says-so_test.py',
         'tests/round14017-a-cancelled-download-stops-and-says-so.test.cjs',
         'tests/round14017-the-cancel-chip-stops-the-download.browser.cjs']
GONE = [n for n in (head1, head2) if n and n not in (new1, new2)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14017.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
