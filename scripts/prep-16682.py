#!/usr/bin/env python3
"""Round 16682 (w15): a download the reloaded page finishes credits its queue row."""
import hashlib, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round16682-a-finished-resumed-download-credits-its-row.browser.cjs'
S = '.w15-guard-16682.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16682.py', 'patch-module-16682.py', 'scripts/land-16682.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
old = re.search(r'app-2\.[0-9a-f]{10}\.js', html).group(0)
src = os.path.join(cwd, old)
s = open(src, encoding='utf-8', errors='replace').read()
OLD = '''  function dlTaskFinish13970(rec, s) {
    var fileOne13970 = dlFile8878(s.file);
    dlTaskClear13970();
    if (!fileOne13970) { setBusy(false); fail({ code: "extract_failed" }); return; }
    fill.style.width = "100%"; setBusy(false, T("Done! Your download will start: ") + (s.name || "file") + sizeSuffix15085(s.bytes));
    lastFile = fileOne13970; $("dlPlayBtn").hidden = false; nameKept13204(s.name);
    histAdd({ url: rec.url || "", title: rec.title || "", kind: rec.kind || "video", codec: (rec.body && rec.body.codec) || "", t: Date.now() });
    toast(T("The download finished after the page reloaded, so it was saved now."));
    saveFrame15176(fileOne13970); saveAgain15176();
  }
'''
if s.count(OLD) != 1:
    print('prep: REFUSED - the resumed finish is not where this round expects it'); sys.exit(3)
NEW = '''  function dlTaskFinish13970(rec, s) {
    var fileOne13970 = dlFile8878(s.file);
    dlTaskClear13970();
    if (!fileOne13970) { setBusy(false); fail({ code: "extract_failed" }); return; }
    /* Round 16682 (w15): the download the reloaded page was finishing is a row of the batch it came from. Measured: the card
       said "Done! Your download will start: ...", every row stayed Waiting, the batch never moved on, and the next Start
       posted the finished link a second time. The row is credited here the way the queue credits its own finish, and the
       batch hands over. A row that is already running (the press adopted this task) keeps its own chain and is left alone. */
    var rowOne16682 = null;
    for (var qi16682 = 0; qi16682 < Q.length; qi16682++) {
      var q16682 = Q[qi16682];
      if (q16682.status === "waiting" && q16682.body && (q16682.body.url || "") === (rec.url || "")) { rowOne16682 = q16682; break; }
    }
    lastFile = fileOne13970; $("dlPlayBtn").hidden = false; nameKept13204(s.name);
    saveFrame15176(fileOne13970); saveAgain15176();
    if (rowOne16682) {
      rowOne16682.status = "done"; rowOne16682.file = fileOne13970; rowOne16682.name = s.name;
      batchResults8873.set(rowOne16682.id, "done");
      if (!dlDoneSave8878(rowOne16682)) qRender();
      saveQueued8878(rowOne16682, true);
      qSrWith(T("Done"), rowOne16682.name || rowOne16682.title || hostOf(rowOne16682.body.url));
      histAdd({ url: rowOne16682.body.url, title: rowOne16682.title || hostOf(rowOne16682.body.url), kind: rowOne16682.body.kind, t: Date.now() });
      toast(T("The download finished after the page reloaded, so it was saved now."));
      qNext(); if (!qRun) queueResult9061();
      return;
    }
    fill.style.width = "100%"; setBusy(false, T("Done! Your download will start: ") + (s.name || "file") + sizeSuffix15085(s.bytes));
    histAdd({ url: rec.url || "", title: rec.title || "", kind: rec.kind || "video", codec: (rec.body && rec.body.codec) || "", t: Date.now() });
    toast(T("The download finished after the page reloaded, so it was saved now."));
  }
'''
s = s.replace(OLD, NEW)
data = s.encode('utf-8')
new = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
open(os.path.join(cwd, new), 'wb').write(data)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html.replace(old, new))
os.remove(src)
print('prep: the finished resumed download credits its queue row (' + old + ' -> ' + new + ')')
shutil.copyfile(os.path.join(cwd, S), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16682' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16682.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16682')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
mani = os.path.join(cwd, 'scripts/bundles.manifest')
if os.path.exists(mani):
    m = open(mani, encoding='utf-8').read()
    # the row is the file name and the hash it carries - both columns move with the bundle
    m2 = re.sub(r'(?m)^' + re.escape(old) + r'[ \t]+\S+$', new + ' ' + new.split('.')[1], m)
    if m2 == m:
        m2 = m.replace(old, new)
    if m2 == m and new not in m:
        m2 = m.rstrip('\n') + '\n' + new + ' ' + new.split('.')[1] + '\n'
    if m2 != m:
        open(mani, 'w', encoding='utf-8', newline='\n').write(m2); print('prep: the bundle manifest names the new bundle')
files = [new, 'index.html', G, NOTE, INDEX, PREP, LAND, 'scripts/bundles.manifest']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [old], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old); print('patch ' + PATCH)
