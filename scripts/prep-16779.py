#!/usr/bin/env python3
"""Round 16779 (w29): the import preview names a list it cannot read instead of dropping it from the dialog."""
import glob, hashlib, os, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round16779-the-import-preview-names-what-it-cannot-read.browser.cjs'
TEMPLATE = '.w29-guard-impview.cjs'
FIX = '.w29-apply-impview.py'
PREP, PATCH, LAND = 'scripts/prep-16779.py', 'patch-module-16779.py', 'scripts/land-16779.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
shutil.copyfile(os.path.join(cwd, TEMPLATE), os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)
tracked = set(run(['git', 'ls-tree', '--name-only', 'HEAD']).split())
for f in sorted(glob.glob(os.path.join(cwd, 'app-1.*.js'))):
    if os.path.basename(f) not in tracked:
        os.remove(f); print('prep: removed a stray bundle ' + os.path.basename(f))
print('prep: ' + run(['python3', os.path.join(cwd, FIX), cwd]))
old = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
assert len(old) == 1, old
old_name = os.path.basename(old[0])
new_hash = hashlib.sha1(open(old[0], 'rb').read()).hexdigest()[:10]
new_name = 'app-1.%s.js' % new_hash
if old_name != new_name:
    os.rename(old[0], os.path.join(cwd, new_name)); print('prep: bundle ' + old_name + ' -> ' + new_name)
idx = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
idx2 = idx.replace(old_name, new_name)
if idx2 != idx: open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(idx2)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man2 = man.replace(old_name + ' ' + old_name.split('.')[1], new_name + ' ' + new_hash)
if man2 != man: open(man_path, 'w', encoding='utf-8', newline='\n').write(man2)
files = [new_name, 'index.html', 'scripts/bundles.manifest', 'package.json', GUARD, TEMPLATE, FIX, PREP, LAND]
for f in sorted(glob.glob(os.path.join(cwd, 'app-*.js'))):
    if os.path.basename(f) not in open(os.path.join(cwd, 'index.html'), encoding='utf-8').read():
        os.remove(f); print('prep: swept unnamed bundle ' + os.path.basename(f))
files = [f for f in files if os.path.exists(os.path.join(cwd, f))]
mk = list(files) + ([old_name] if old_name != new_name else [])
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json', PATCH, base] + mk, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + (old_name if old_name != new_name else '')); print('patch ' + PATCH)
