#!/usr/bin/env python3
"""Round 16599 (w29): the add-to-queue note is read back from the store, so two tabs cannot both claim the add."""
import glob, hashlib, os, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round16599-cross-tab-add-one-note.browser.cjs'
TEMPLATE = '.w29-guard-16599.cjs'
FIX = '.w29-apply-fix-16599.py'
PREP, PATCH, LAND = 'scripts/prep-16599.py', 'patch-module-16599.py', 'scripts/land-16599.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)

# the guard, from the template this lane keeps beside the prep
shutil.copyfile(os.path.join(cwd, TEMPLATE), os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)

# an earlier apply leaves its renamed bundle behind; only the base's own app-1 bundle may be here
tracked = set(run(['git', 'ls-tree', '--name-only', 'HEAD']).split())
for f in sorted(glob.glob(os.path.join(cwd, 'app-1.*.js'))):
    if os.path.basename(f) not in tracked:
        os.remove(f); print('prep: removed a stray bundle ' + os.path.basename(f))
# the fix, applied to whichever app-1 bundle the base carries, then renamed to its own sha1
out = run(['python3', os.path.join(cwd, FIX), cwd])
print('prep: ' + out)
old = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
assert len(old) == 1, old
old_name = os.path.basename(old[0])
new_hash = hashlib.sha1(open(old[0], 'rb').read()).hexdigest()[:10]
new_name = 'app-1.%s.js' % new_hash
if old_name != new_name:
    os.rename(old[0], os.path.join(cwd, new_name))
    print('prep: bundle ' + old_name + ' -> ' + new_name)
idx = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
idx2 = idx.replace(old_name, new_name)
if idx2 != idx:
    open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(idx2)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man2 = man.replace(old_name + ' ' + old_name.split('.')[1], new_name + ' ' + new_hash)
if man2 != man:
    open(man_path, 'w', encoding='utf-8', newline='\n').write(man2)
print('prep: index.html and the manifest name ' + new_name)

files = [new_name, 'index.html', 'scripts/bundles.manifest', 'package.json', GUARD, TEMPLATE, FIX, PREP, LAND]
files += [f for f in sorted(glob.glob(os.path.join(cwd, 'app-1.*.js'))) if os.path.basename(f) != new_name]
# sweep any app-1 bundle index.html does not name
for f in sorted(glob.glob(os.path.join(cwd, 'app-*.js'))):
    if os.path.basename(f) not in open(os.path.join(cwd, 'index.html'), encoding='utf-8').read():
        os.remove(f); print('prep: swept unnamed bundle ' + os.path.basename(f))
files = [f for f in files if os.path.exists(os.path.join(cwd, f))]
mk_files = list(files)
if old_name != new_name:
    mk_files = mk_files + [old_name]   # mkpatch writes the WHOLEFILE 'absent' line that authorises the removal
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json', PATCH, base] + mk_files, cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + (old_name if old_name != new_name else ''))
print('patch ' + PATCH)
