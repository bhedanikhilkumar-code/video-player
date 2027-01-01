#!/usr/bin/env python3
"""Round 16452 (w15): the queue reuses the task a reloaded page is already finishing."""
import hashlib, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round16452-the-queue-reuses-the-task-a-reload-is-finishing.browser.cjs'
S = '.w15-guard-adopt.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16452.py', 'patch-module-16452.py', 'scripts/land-16452.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
for stray in os.listdir(cwd):
    if re.match(r'app-[0-9]\.[0-9a-f]{10}\.js$', stray) and stray not in open(os.path.join(cwd, 'index.html'), encoding='utf-8').read():
        os.remove(os.path.join(cwd, stray)); print('prep: removed stray ' + stray)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
old = re.search(r'app-2\.[0-9a-f]{10}\.js', html).group(0)
src = os.path.join(cwd, old)
s = open(src, encoding='utf-8', errors='replace').read()

def swap(a, b, why):
    global s
    if s.count(a) != 1:
        print('prep: REFUSED - ' + why + ' is not where this round expects it'); sys.exit(3)
    s = s.replace(a, b)

swap('    function post() {\n      if (onPost) onPost();\n      return api("/tasks", { method: "POST"',
     ('    /* Round 16452 (w15): the queue started its row without asking whether the page already held that task. After a reload the card\n'
      '       resumes the download the record names and the same link sits in the queue as Waiting - pressing Start posted a second start\n'
      '       for one link, so the server ran two downloads of it. The row takes the task the record names instead. */\n'
      '    function dlTaskAdopt13970(b) {\n'
      '      var rec = dlTaskRead13970();\n'
      '      if (!rec || !rec.id || !b || !b.url || rec.url !== b.url) return null;\n'
      '      if (!rec.started || Date.now() - rec.started > 20 * 60 * 1000) return null;\n'
      '      return { id: rec.id, resumed: true };\n'
      '    }\n'
      '    function post() {\n      if (onPost) onPost();\n'
      '      var adopted13970 = dlTaskAdopt13970(body); if (adopted13970) return Promise.resolve(adopted13970);\n'
      '      return api("/tasks", { method: "POST"'), 'the start request')
swap('if (ans && ans.reused) { it.shared = true; qRender(); }',
     'if (ans && ans.resumed) it.resumed13970 = true;\n      if (ans && ans.reused) { it.shared = true; qRender(); }', 'the start callback')
swap('if (it._st && it._st.isConnected && it.status === "running") it._st.textContent = dlPct11950(p, it);',
     'if (it._st && it._st.isConnected && it.status === "running") it._st.textContent = it.resumed13970 ? (T("Finishing the download you started before the page reloaded...") + " " + p + "%") : dlPct11950(p, it);', 'the row text')
swap('dlTaskSave13970({ body: it.body, kind: (it.body && it.body.kind) || "video", url: (it.body && it.body.url) || "", title: it.title || "", started: Date.now() });',
     ('var held13970 = dlTaskRead13970();\n    /* Round 16452 (w15): a record the page already holds for this same link is the task the card is finishing\n'
      '       after a reload - overwriting it here dropped its id before the start could see it. */\n'
      '    dlTaskSave13970(held13970 && held13970.url === ((it.body && it.body.url) || "") ? held13970 : { body: it.body, kind: (it.body && it.body.kind) || "video", url: (it.body && it.body.url) || "", title: it.title || "", started: Date.now() });'), 'the queue record save')

data = s.encode('utf-8')
new = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
open(os.path.join(cwd, new), 'wb').write(data)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html.replace(old, new))
os.remove(src)
print('prep: the queue reuses the resumed task (' + old + ' -> ' + new + ')')
mani = os.path.join(cwd, 'scripts/bundles.manifest')
m = open(mani, encoding='utf-8').read()
m2 = m.replace(old, new)
if m2 != m:
    open(mani, 'w', encoding='utf-8', newline='\n').write(m2); print('prep: the bundle manifest names the new bundle')
shutil.copyfile(os.path.join(cwd, S), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16452' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16452.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16452')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = [new, 'index.html', G, NOTE, INDEX, PREP, LAND, 'scripts/bundles.manifest']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [old], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old); print('patch ' + PATCH)
