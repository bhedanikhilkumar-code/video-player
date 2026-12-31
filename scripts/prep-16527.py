#!/usr/bin/env python3
"""Round 16527 (w15): a running queue row offers Cancel the moment the server names the task."""
import hashlib, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round16527-a-running-queue-row-offers-cancel-at-once.browser.cjs'
S = '.w15-guard-cancel.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16527.py', 'patch-module-16527.py', 'scripts/land-16527.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
old = re.search(r'app-2\.[0-9a-f]{10}\.js', html).group(0)
for stray in os.listdir(cwd):
    if re.match(r'app-[0-9]\.[0-9a-f]{10}\.js$', stray) and stray != old and stray not in html:
        os.remove(os.path.join(cwd, stray)); print('prep: removed stray ' + stray)
src = os.path.join(cwd, old)
s = open(src, encoding='utf-8', errors='replace').read()
anchor = 'function (id, ans) {\n      it.taskId14189 = id;'
if s.count(anchor) != 1:
    print('prep: REFUSED - the queue start callback is not where this round expects it'); sys.exit(3)
add = ('function (id, ans) {\n      it.taskId14189 = id;\n'
       '      /* Round 16527 (w15): the Cancel chip is drawn only when the list is rendered, and a running row is updated one progress\n'
       '         tick at a time - so a download that started after the last render offered no way to stop it until something else\n'
       '         repainted the list. The row gets its Cancel chip the moment the server names the task. */\n'
       '      if (it._st && it._st.isConnected && it._st.parentNode && it.status === "running" && !it._st.parentNode.querySelector(\'[data-qkind="cancel"]\')) {\n'
       '        var cbq15 = document.createElement("button"); cbq15.className = "chip"; cbq15.type = "button";\n'
       '        cbq15.setAttribute("data-qkind", "cancel"); cbq15.textContent = T("Cancel"); cbq15.setAttribute("aria-label", T("Cancel the download"));\n'
       '        cbq15.addEventListener("click", function () {\n'
       '          var qid = it.taskId14189; dlQCancel14189[qid] = true;\n'
       '          api("/tasks/" + encodeURIComponent(qid), { method: "DELETE" }).then(function (r) {\n'
       '            if (r && r.ok === false) throw new Error("http");\n'
       '          }).catch(function () { it.cancelFailed15570 = true; qRender(); });\n'
       '        });\n'
       '        it._st.parentNode.appendChild(cbq15);\n'
       '      }')
s = s.replace(anchor, add)
data = s.encode('utf-8')
new = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
open(os.path.join(cwd, new), 'wb').write(data)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html.replace(old, new))
os.remove(src)
print('prep: the running row gets its Cancel chip at once (' + old + ' -> ' + new + ')')
mani = os.path.join(cwd, 'scripts/bundles.manifest')
m = open(mani, encoding='utf-8').read()
m2 = m.replace(old, new)
if m2 != m:
    open(mani, 'w', encoding='utf-8', newline='\n').write(m2); print('prep: the bundle manifest names the new bundle')
shutil.copyfile(os.path.join(cwd, S), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16527' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16527.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16527')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = [new, 'index.html', G, NOTE, INDEX, PREP, LAND, 'scripts/bundles.manifest']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [old], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old); print('patch ' + PATCH)
