#!/usr/bin/env python3
"""Round 17007 (w29): the Container row repaints on a language switch."""
import glob, hashlib, os, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round17007-the-container-row-repaints-on-a-language-switch.browser.cjs'
GSRC = '/workspace/w29/kits10300/guard-16996.cjs'
FIX = '.w29-apply-relang.py'
PREP, PATCH, LAND = 'scripts/prep-17007.py', 'patch-module-17007.py', 'scripts/land-17007.sh'
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)
for f in sorted(glob.glob(os.path.join(cwd, 'app-*.js'))):
    if '"%s"' % os.path.basename(f) not in open(os.path.join(cwd, 'index.html'), encoding='utf-8').read():
        os.remove(f); print('prep: swept unnamed bundle ' + os.path.basename(f))
base = run(['git', 'rev-parse', 'HEAD'])
subprocess.run(['python3', os.path.join(cwd, FIX), cwd], cwd=cwd, check=True)
shutil.copyfile(GSRC, os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)
old = sorted(glob.glob(os.path.join(cwd, 'app-2.*.js')))
assert len(old) == 1, old
old_name = os.path.basename(old[0])
new_hash = hashlib.sha1(open(old[0], 'rb').read()).hexdigest()[:10]
new_name = 'app-2.%s.js' % new_hash
os.rename(old[0], os.path.join(cwd, new_name)); print('prep: bundle ' + old_name + ' -> ' + new_name)
idx = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
idx2 = idx.replace(old_name, new_name)
assert idx2 != idx, 'index.html did not name the bundle'
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(idx2)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man2 = man.replace(old_name + ' ' + old_name.split('.')[1], new_name + ' ' + new_hash)
if man2 != man: open(man_path, 'w', encoding='utf-8', newline='\n').write(man2)
files = [new_name, 'index.html', 'scripts/bundles.manifest', 'package.json', GUARD, FIX, PREP]
files = [f for f in files if os.path.exists(os.path.join(cwd, f))]
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json', PATCH, base] + files + [old_name], cwd=cwd, check=True)
subprocess.run(['rm', '-rf', 'tests/fixtures/__pycache__'], cwd=cwd)
subprocess.run(['chmod', 'a-w', 'tests/fixtures'], cwd=cwd)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old_name); print('patch ' + PATCH)
