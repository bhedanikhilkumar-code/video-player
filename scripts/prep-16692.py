#!/usr/bin/env python3
"""Round 16692 (w15): cancelling the download a reloaded page is finishing stops the poll."""
import hashlib, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round16692-cancelling-a-resumed-download-stops-its-poll.browser.cjs'
S = '.w15-guard-16692.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16692.py', 'patch-module-16692.py', 'scripts/land-16692.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
old = re.search(r'app-2\.[0-9a-f]{10}\.js', html).group(0)
src = os.path.join(cwd, old)
s = open(src, encoding='utf-8', errors='replace').read()

decl_old = '  var dlCancelAsked14017 = null;'
decl_new = ('  var dlCancelAsked14017 = null;\n'
            '  /* Round 16692 (w15): the id whose resumed poll the person ended with Cancel. Measured: the DELETE went out and the\n'
            '     error line said the download was cancelled, while the boot poll kept asking for the task and repainted "Finishing\n'
            '     the download you started before the page reloaded... 40%" over it every tick. */\n'
            '  var dlResumeOver13970 = null;')
if s.count(decl_old) != 1:
    print('prep: REFUSED - the cancel mark is not where this round expects it'); sys.exit(3)
s = s.replace(decl_old, decl_new)

mark_old = '    dlCancelAsked14017 = id;'
mark_new = '    dlCancelAsked14017 = id; dlResumeOver13970 = id;'
if s.count(mark_old) != 1:
    print('prep: REFUSED - the cancel is not where this round expects it'); sys.exit(4)
s = s.replace(mark_old, mark_new)

poll_old = '''    (function poll() {
      api("/tasks/" + rec.id).then(function (s) {
        misses = 0;'''
poll_new = '''    (function poll() {
      if (dlResumeOver13970 === rec.id) return;
      api("/tasks/" + rec.id).then(function (s) {
        if (dlResumeOver13970 === rec.id) return;
        misses = 0;'''
if s.count(poll_old) != 1:
    print('prep: REFUSED - the resumed poll is not where this round expects it'); sys.exit(5)
s = s.replace(poll_old, poll_new)

catch_old = '''      }).catch(function (e) {
        // no_task is the server saying it does not hold this id'''
catch_new = '''      }).catch(function (e) {
        if (dlResumeOver13970 === rec.id) return;
        // no_task is the server saying it does not hold this id'''
if s.count(catch_old) != 1:
    print('prep: REFUSED - the resumed poll catch is not where this round expects it'); sys.exit(6)
s = s.replace(catch_old, catch_new)

data = s.encode('utf-8')
new = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
open(os.path.join(cwd, new), 'wb').write(data)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html.replace(old, new))
os.remove(src)
print('prep: the cancel ends the resumed poll (' + old + ' -> ' + new + ')')
shutil.copyfile(os.path.join(cwd, S), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16692' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16692.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16692')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
mani = os.path.join(cwd, 'scripts/bundles.manifest')
if os.path.exists(mani):
    m = open(mani, encoding='utf-8').read()
    m2 = re.sub(r'(?m)^' + re.escape(old) + r'[ \t]+\S+$', new + ' ' + new.split('.')[1], m)
    if m2 == m:
        m2 = m.replace(old, new)
    if m2 != m:
        open(mani, 'w', encoding='utf-8', newline='\n').write(m2); print('prep: the bundle manifest names the new bundle')
files = [new, 'index.html', G, NOTE, INDEX, PREP, LAND, 'scripts/bundles.manifest']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [old], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old); print('patch ' + PATCH)
