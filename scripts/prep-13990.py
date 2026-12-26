#!/usr/bin/env python3
"""Round 13990 (downloader): a download the page lost is found again, and the same request is one task.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there. Bundle names are derived from the tree (index.html and
HEAD:index.html), never carried in from an older base - a copied bundle silently drops the rows another lane added to the same
file.

    python3 scripts/prep-13990.py [ROOT]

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
N = '13990'

SERVER_HELPERS = '''# Round 13990 (downloader): what makes two download requests the same request. A refresh, a double tap or a retry after a blip
# used to create a second task that downloaded the whole file again, so the same work ran twice and held two of the three job
# slots. The identity is the set of fields that decide the file that comes back - what to fetch, which format, which trim, which
# captions, which conversion - and nothing about the device (the names already saved on it are not part of the request). Written
# out in full rather than hashed, so a reader can see exactly what counts as the same.
IDENTITY = ("type", "kind", "url", "format", "mux", "item", "from", "to", "subs", "codec", "quality", "merge", "vformat", "tags",
            "namepattern")


def request_key(b):
    out = []
    for k in IDENTITY:
        v = b.get(k)
        if k == "subs" and isinstance(v, list):
            v = sorted(str(x) for x in v)
        out.append((k, v))
    return tuple(out)


def running_same(key):
    """The task already doing this exact request, if one is queued or running."""
    for t in TASKS.values():
        if t.get("status") in ("queued", "running") and t.get("key") == key:
            return t
    return None


'''

CARD_BLOCK = '''  // Round 13990 (downloader): a download the page lost. Measured before this round: a refresh during a download threw the
  // card's whole state away - the poll loop stopped, nothing on the device named the task, and the file the server was still
  // making finished into nothing. One record names the download that is running, so a reloaded page polls that id instead of
  // starting a second one, and says the download expired when the server no longer has it. There is one key, so there is one
  // row: a new download overwrites the old record rather than standing beside it.
  var DL_TASK_KEY = "vp-dl-task.v1";
  function dlTaskSave13970(rec) { try { localStorage.setItem(DL_TASK_KEY, JSON.stringify(rec)); } catch (e) {} }
  function dlTaskRead13970() {
    try { var r = JSON.parse(localStorage.getItem(DL_TASK_KEY) || "null"); return r && r.id ? r : null; } catch (e) { return null; }
  }
  function dlTaskClear13970() { try { localStorage.removeItem(DL_TASK_KEY); } catch (e) {} }
  function dlTaskLost13970(rec, code) {
    dlTaskClear13970();
    // The sentence for both of these already lives on the card's error line, and "start it again" is where the Retry chip is.
    // A resumed download the server no longer holds says so there rather than in the status line, which the card's own opening
    // sentence repaints over on load - measured: the expired line was written and the card's opening line replaced it.
    retryFn = function () { if (rec && rec.url) { urlIn.value = rec.url; } infoBtn.click(); };
    fail({ code: code });
  }
  function dlTaskFinish13970(rec, s) {
    var fileOne13970 = dlFile8878(s.file);
    dlTaskClear13970();
    if (!fileOne13970) { setBusy(false); fail({ code: "extract_failed" }); return; }
    fill.style.width = "100%"; setBusy(false, T("Done! Your download will start: ") + (s.name || "file"));
    lastFile = fileOne13970; $("dlPlayBtn").hidden = false; nameKept13204(s.name);
    histAdd({ url: rec.url || "", title: rec.title || "", kind: rec.kind || "video", codec: (rec.body && rec.body.codec) || "", t: Date.now() });
    toast(T("The download finished after the page reloaded, so it was saved now."));
    var a13970 = document.createElement("a");
    a13970.href = fileOne13970; a13970.download = s.name || "";
    document.body.appendChild(a13970); a13970.click(); a13970.remove();
  }
  function dlTaskResume13970() {
    var rec = dlTaskRead13970();
    if (!rec) { dlTaskClear13970(); return; }
    // The server keeps a finished task's file for fifteen minutes and forgets the task itself, so a record older than twenty
    // minutes is a row standing for something that cannot come back: it goes rather than sitting there saying a download runs.
    if (!rec.started || Date.now() - rec.started > 20 * 60 * 1000) { dlTaskClear13970(); return; }
    box.hidden = false; bar.hidden = false; fill.style.width = "3%";
    setBusy(true, "Finishing the download you started before the page reloaded...");
    var misses = 0;
    (function poll() {
      api("/tasks/" + rec.id).then(function (s) {
        misses = 0;
        if (s.status === "done") return dlTaskFinish13970(rec, s);
        if (s.status === "error") return dlTaskLost13970(rec, "stalled");
        var p = s.progress || 0;
        fill.style.width = Math.max(5, p) + "%";
        statusEl.textContent = T("Finishing the download you started before the page reloaded...") + " " + p + "%";
        setTimeout(poll, 1500);
      }).catch(function (e) {
        // no_task is the server saying it does not hold this id; asking again cannot change that, so the line says what the
        // person can do instead of polling a task that is gone.
        if (e && e.code === "no_task") return dlTaskLost13970(rec, "no_task");
        if (++misses > 24) return dlTaskLost13970(rec, "stalled");
        setTimeout(poll, 2500);
      });
    })();
  }
'''

ROWS = [
    ("Finishing the download you started before the page reloaded...",
     "पेज रीलोड होने से पहले शुरू किया डाउनलोड पूरा हो रहा है...",
     "પેજ રીલોડ થયા પહેલાં શરૂ કરેલું ડાઉનલોડ પૂરું થઈ રહ્યું છે..."),
    ("The download finished after the page reloaded, so it was saved now.",
     "पेज रीलोड होने के बाद डाउनलोड पूरा हुआ, इसलिए अब सहेजा गया.",
     "પેજ રીલોડ થયા પછી ડાઉનલોડ પૂરું થયું, એટલે હવે સાચવ્યું."),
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


# 1. the server: the same request is the same task
srv = read('server/app.py')
if 'def request_key(' not in srv:
    srv = once(srv, 'def finished(t):', SERVER_HELPERS + 'def finished(t):', 'server: the helpers')
    srv = once(srv, '''        with LOCK:
            if shutil.disk_usage(WORK).free''',
               '''        with LOCK:
            # Round 13990 (downloader): the same request that is still running is answered with the task already doing it, before a
            # slot is taken or the concurrency check can refuse it as "busy". A retry therefore resumes rather than duplicating.
            if typ == "download":
                same = running_same(request_key(b))
                if same:
                    return {"id": same["id"], "reused": True}
            if shutil.disk_usage(WORK).free''', 'server: the reuse answer')
    srv = once(srv, '''            t = {"id": uuid.uuid4().hex, "type": typ, "status": "queued", "progress": 0, "created": time.time()}
''',
               '''            t = {"id": uuid.uuid4().hex, "type": typ, "status": "queued", "progress": 0, "created": time.time()}
            if typ == "download":
                t["key"] = request_key(b)
''', 'server: the task keeps its key')
    write('server/app.py', srv)
    print('prep: server/app.py answers the same request with the same task')
else:
    print('prep: server/app.py already answers the same request with the same task')

# 2. the card: the record, and the resume it feeds
b2, _ = named('2')
card = read(b2)
touched = False
if 'function dlTaskResume13970' not in card:
    card = once(card, '  setTimeout(qRestore922, 0);', CARD_BLOCK + '''  setTimeout(qRestore922, 0);
  // Round 13990 (downloader): a download the page lost resumes here, before the person has to notice it is gone.
  setTimeout(dlTaskResume13970, 0);''', 'the card: the record and the resume')
    touched = True
if 'dlTaskSave13970({ body: body' not in card:
    card = once(card, '    bar.hidden = false; fill.style.width = "3%";',
                '''    // Round 13990 (downloader): the record that lets a reloaded page find this download again, written before the request
    // goes - the task id joins it the moment the server answers with one.
    dlTaskSave13970({ body: body, kind: kind, url: body.url || "", title: (info && info.title) || "", started: Date.now() });
    bar.hidden = false; fill.style.width = "3%";''', 'the card: the record is written before the request')
    touched = True
if 'function (id) {\n      var rec = dlTaskRead13970()' not in card:
    # the hook that writes the task id into the record: runTask gains a sixth argument, called the moment the server
    # answers with an id and before the first poll, so a page that reloads inside that window still knows what is running.
    card = once(card, '  function runTask(body, onProg, onWake, onPost, onWait) {',
                '  function runTask(body, onProg, onWake, onPost, onWait, onStart) {', 'the card: runTask takes the start hook')
    card = once(card, '    return post().then(function (r) {\n      if (r.error) throw r.error;\n',
                '    return post().then(function (r) {\n      if (r.error) throw r.error;\n      if (onStart) onStart(r.id);\n',
                'the card: runTask calls the start hook')
    m = re.search(r'(    runTask\(body, function \(p\) \{.*?\}, function \(\) \{ dlWakeMsg\(statusEl\); \}\))\n(\s+\.then\(function \(s\) \{ clearWake\(\);)', card, re.S)
    if not m:
        raise SystemExit('prep: the download call did not look the way it did when this round was written')
    card = card[:m.start(1)] + m.group(1)[:-1] + ''' , null, null, function (id) {
      var rec = dlTaskRead13970() || { body: body, kind: kind, url: body.url || "", title: (info && info.title) || "", started: Date.now() };
      rec.id = id; dlTaskSave13970(rec);
    })''' + card[m.end(1):]
    touched = True
if 'dlTaskClear13970();\n      }).catch(function (e) { clearWake();' not in card:
    card = once(card, '      }).catch(function (e) { clearWake(); fail(e); });',
                '        dlTaskClear13970();\n      }).catch(function (e) { clearWake(); dlTaskClear13970(); fail(e); });',
                'the card: the record goes when the download ends')
    touched = True
if touched:
    write(b2, card)
    print('prep: %s remembers a running download and resumes it' % b2)
else:
    print('prep: the card already remembers a running download')

# 3. the translations
b1, _ = named('1')
t1 = read(b1)
missing = [r for r in ROWS if 'TR_MSG["%s"]' % r[0] not in t1]
if missing:
    anchor = '  TR_MSG["Container:"]'
    if anchor not in t1:
        raise SystemExit('prep: no TR_MSG row to anchor the new translations on')
    end = t1.index('\n', t1.index(anchor))
    block = ('\n  /* Round 13990 (downloader): what a reloaded page says about the download it found, in the three languages the app speaks. */\n'
             + '\n'.join('  TR_MSG["%s"] = ["%s", "%s"];' % r for r in missing))
    t1 = t1[:end] + block + t1[end:]
    write(b1, t1)
    print('prep: %d translation row(s) added' % len(missing))
else:
    print('prep: the translations are already there')

# 4. the store registry
html = read('index.html')
i, j = html.index('var KEYS = ['), html.index(']', html.index('var KEYS = ['))
seg = html[i:j]
if 'vp-dl-task.v1' not in seg:
    seg2 = seg.replace('"vp-dl-vformat"', '"vp-dl-vformat", "vp-dl-task.v1"', 1) if '"vp-dl-vformat"' in seg else seg + ', "vp-dl-task.v1"'
    write('index.html', html[:i] + seg2 + html[j:])
    print('prep: vp-dl-task.v1 joins the Reset-to-default list')
else:
    print('prep: vp-dl-task.v1 is already in the Reset-to-default list')

# 5. the lane note, the index row, the version
note = read('docs/lane-notes/downloader.md')
if '## Round 13990 (downloader lane)' not in note:
    section = '''
## Round 13990 (downloader lane): a download the page lost is found again, and the same request is one task

Measured before the change, against a stubbed API and a real reload: a refresh during a download closed the card, put the status
line back to its default, re-enabled the button, stopped the poll loop (three polls, then none) and left only `vp-dl-url` on the
device. Two identical POSTs created two task ids, both of which ran to done with nothing polling them, and `DELETE /tasks/<id>`
answered 405, so the only way out of a stuck download was to wait for the server to forget it.

Two halves, and both are about the same file. On the server, `IDENTITY` names the fields that decide the file that comes back -
type, kind, url, format, mux, item, from, to, subs, codec, quality, merge, vformat, tags, namepattern - and `request_key` reads
them out of a request in full rather than hashing them, so a reader can see exactly what counts as the same. A download whose key
matches a task that is still queued or running is answered with that task's id and `reused: true`, before the disk check and the
concurrency check, so a retry resumes instead of duplicating and never meets "Server is busy". Nothing about the device is in the
key: the names already saved on it are not part of the request.

On the card, one record (`vp-dl-task.v1`, in index.html's Reset-to-default list) names the download that is running: its id, the
request body, the kind, the url and the title. It is written before the start request goes and gains the id the moment the server
answers with one. On load, `dlTaskResume13970` reads it and polls that id: while the server says the task is running the line says
it is finishing the download started before the reload, and the record is cleared on done (the file is saved, once), on `no_task`,
on a task that stops answering, and after twenty minutes, which is past the fifteen the server keeps a file. A download the server
no longer holds ends on the card's error line with the sentence it already had for that answer ("The free server restarted and no
longer has this task. Start the download again.") and the Retry chip, because that is where "start it again" lives: the first
draft wrote the expired sentence into the status line, and the card's own opening sentence repainted over it on load. There is one
key, so there is one row: a new download overwrites the old record instead of standing beside it.

The guards are `tests/round13990-the-same-request-is-the-same-task_test.py` (seven cases: the same request reuses, a different
format, trim or caption set does not, a finished task is not reused, an info lookup is never reused, and a download with no key
still runs) and `tests/round13990-a-reloaded-page-finds-its-download.browser.cjs`, which drives the card against a stubbed API and
holds four things: after a reload the card polls the task it started and posts no second download; the running line appears only
while the server still answers that id; when it finishes the file is saved and the record is cleared; and `no_task` says the server
no longer has it, offers Retry, and clears the record rather than pretending.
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


# land.py allows exactly one step above the base, and --fix-version writes it if this is wrong. The version is derived here so a
# re-apply inside the lock moves with the new base instead of carrying the old number.
want = step(base_pkg['version'])
if pkg['version'] != want:
    write('package.json', read('package.json').replace('"version": "%s"' % pkg['version'], '"version": "%s"' % want, 1))
    print('prep: package.json %s -> %s' % (pkg['version'], want))
else:
    print('prep: package.json is already %s' % want)


# 6. relink and check
def drop_orphan_bundles():
    # A bundle an earlier application relinked is an orphan once the tree is moved back to a base that names the old one: it is
    # untracked, index.html does not name it, and check-bundles refuses to relink until it is gone. Remove those, never a tracked
    # bundle.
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

# 7. the plan
new1, head1 = named('1')
new2, head2 = named('2')
FILES = ['index.html', new1, new2, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
         'scripts/prep-13990.py', 'server/app.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round13990-the-same-request-is-the-same-task_test.py',
         'tests/round13990-the-same-request-is-the-same-task.test.cjs',
         'tests/round13990-a-reloaded-page-finds-its-download.browser.cjs']
GONE = [n for n in (head1, head2) if n and n not in (new1, new2)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-13990.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
