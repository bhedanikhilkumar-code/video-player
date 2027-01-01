#!/usr/bin/env python3
"""Round 17241 (w15): a blocked link is asked about again, not downloaded again."""
import hashlib, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round17241-a-blocked-link-is-asked-about-again.browser.cjs'
S = '.w15-guard-17241.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17241.py', 'patch-module-17241.py', 'scripts/land-17241.sh'
MARK = 'Round 17241 (w15): a blocked link'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
old = re.search(r'app-2\.[0-9a-f]{10}\.js', html).group(0)
src = os.path.join(cwd, old)
s = open(src, encoding='utf-8', errors='replace').read()
# the marker lives in the base already -> this round landed; nothing to do but stop before an empty commit
if MARK in s:
    print('prep: this round is already on main, stopping'); sys.exit(3)

DECL_OLD = '  var urlIn = $("dlUrl"), infoBtn = $("dlInfoBtn"),'
DECL_NEW = '''  /* Round 17241 (w15): the codes that mean the LINK itself - the set round 14391 uses inside the single download, at the
     scope the queue can read too. */
  var linkCodes17241 = { extract_failed: 1, site_blocked: 1, unsupported: 1 };
  var urlIn = $("dlUrl"), infoBtn = $("dlInfoBtn"),'''
if s.count(DECL_OLD) != 1:
    print('prep: REFUSED - the card declarations are not where this round expects them'); sys.exit(8)
s = s.replace(DECL_OLD, DECL_NEW)

E1_OLD = '''      it.err = ERR[c] || (c === "net" || e instanceof TypeError ? "Could not reach the server." : "The download failed, and the free server did not say why. Try again, or try another link.");'''
E1_NEW = E1_OLD + '''
      /* Round 17241 (w15): the code the server gave is kept on the row, so the row can tell a link that will not be fetched
         from a download that can simply be tried again. */
      it.code = c || "";'''
if s.count(E1_OLD) != 1:
    print('prep: REFUSED - the row failure is not where this round expects it'); sys.exit(4)
s = s.replace(E1_OLD, E1_NEW)

E2_OLD = '''rb.addEventListener("click", function () { it.status = "waiting"; it.err = ""; qRender(); qNext(); });'''
E2_NEW = '''rb.addEventListener("click", function () {
        /* Round 17241 (w15): a row that says the site blocked the free server is not a download to try again - the app's own
           rule (linkCodes1391) says these codes mean the link itself, so Retry asks about the link, the way the single
           download's Retry does. Measured: the old chip posted the same blocked link again. */
        if (linkCodes17241[it.code]) { urlIn.value = it.body.url; infoBtn.click(); return; }
        it.status = "waiting"; it.err = ""; qRender(); qNext(); });'''
if s.count(E2_OLD) != 1:
    print('prep: REFUSED - the row retry is not where this round expects it'); sys.exit(5)
s = s.replace(E2_OLD, E2_NEW)

E3_OLD = '''    Q.forEach(function (q) {
      if (q.status !== "error") return;
      if (batchOnly8873.length && batchOnly8873.indexOf(q.id) < 0) return;
      q.status = "waiting"; q.err = ""; q.progress = 0; n++;
    });'''
E3_NEW = '''    var linkOne17241 = null;
    Q.forEach(function (q) {
      if (q.status !== "error") return;
      if (batchOnly8873.length && batchOnly8873.indexOf(q.id) < 0) return;
      /* Round 17241 (w15): a row that failed for its link is not a download to start again - it goes back through the lookup
         instead, the same rule the row's own Retry follows. */
      if (linkCodes17241[q.code]) { if (!linkOne17241) linkOne17241 = q; return; }
      q.status = "waiting"; q.err = ""; q.progress = 0; n++;
    });'''
if s.count(E3_OLD) != 1:
    print('prep: REFUSED - the bulk retry is not where this round expects it'); sys.exit(6)
s = s.replace(E3_OLD, E3_NEW)
E3_TAIL_OLD = '''    if (n) { toast(T(n === 1 ? "Retrying 1 failed download." : "Retrying {n} failed downloads.").replace("{n}", n)); qNext(); }'''
E3_TAIL_NEW = '''    if (linkOne17241) { urlIn.value = linkOne17241.body.url; infoBtn.click(); }
    if (n) { toast(T(n === 1 ? "Retrying 1 failed download." : "Retrying {n} failed downloads.").replace("{n}", n)); qNext(); }'''
if s.count(E3_TAIL_OLD) != 1:
    print('prep: REFUSED - the bulk retry tail is not where this round expects it'); sys.exit(7)
s = s.replace(E3_TAIL_OLD, E3_TAIL_NEW)

data = s.encode('utf-8')
new = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
open(os.path.join(cwd, new), 'wb').write(data)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html.replace(old, new))
os.remove(src)
print('prep: a blocked link is asked about again (' + old + ' -> ' + new + ')')
shutil.copyfile(os.path.join(cwd, S), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 17241' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17241.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17241')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
mani = os.path.join(cwd, 'scripts/bundles.manifest')
if os.path.exists(mani):
    m = open(mani, encoding='utf-8').read()
    m2 = re.sub(r'(?m)^' + re.escape(old) + r'[ \t]+\S+$', new + ' ' + new.split('.')[1], m)
    if m2 == m: m2 = m.replace(old, new)
    if m2 != m:
        open(mani, 'w', encoding='utf-8', newline='\n').write(m2); print('prep: the bundle manifest names the new bundle')
files = [new, 'index.html', 'package.json', G, NOTE, INDEX, PREP, LAND, 'scripts/bundles.manifest']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [old], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old); print('patch ' + PATCH)
