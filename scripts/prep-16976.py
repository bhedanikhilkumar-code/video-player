#!/usr/bin/env python3
"""Round 16976 (w29): a task is adopted only for the identical request, and a queue row clears the record it owned."""
import glob, hashlib, os, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round10300-a-mixed-batch-of-one-agrees-in-number.browser.cjs'
FIX = '.w29-apply-adopt.py'
PREP, PATCH, LAND = 'scripts/prep-16976.py', 'patch-module-16976.py', 'scripts/land-16976.sh'
base_ref = 'origin/main'
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', base_ref], cwd=cwd, check=True)
for f in sorted(glob.glob(os.path.join(cwd, 'app-*.js'))):
    if '"%s"' % os.path.basename(f) not in open(os.path.join(cwd, 'index.html'), encoding='utf-8').read():
        os.remove(f); print('prep: swept unnamed bundle ' + os.path.basename(f))
base = run(['git', 'rev-parse', 'HEAD'])
GSRC = '/workspace/w29/kits10300/guard-10300-converted.cjs'
assert os.path.exists(GSRC), 'the converted guard must be staged at ' + GSRC
import shutil as _sh
_sh.copyfile(GSRC, os.path.join(cwd, GUARD))
subprocess.run(['python3', os.path.join(cwd, FIX), cwd], cwd=cwd, check=True)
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
files = [new_name, 'index.html', 'scripts/bundles.manifest', 'package.json', GUARD, FIX, PREP, LAND]
files = [f for f in files if os.path.exists(os.path.join(cwd, f))]
mk = list(files) + [old_name]
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json', PATCH, base] + mk, cwd=cwd, check=True)
subprocess.run(['rm', '-rf', 'tests/fixtures/__pycache__'], cwd=cwd)
subprocess.run(['chmod', 'a-w', 'tests/fixtures'], cwd=cwd)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old_name); print('patch ' + PATCH)
