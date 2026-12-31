#!/usr/bin/env python3
"""Round 16766 (w29): a test-only round - the queue row's swipe keeps its 100 px threshold."""
import os, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round16766-the-queue-swipe-keeps-its-threshold.browser.cjs'
TEMPLATE = '.w29-guard-swipe274.cjs'
PREP, PATCH, LAND = 'scripts/prep-16766.py', 'patch-module-16766.py', 'scripts/land-16766.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
shutil.copyfile(os.path.join(cwd, TEMPLATE), os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)
files = [GUARD, TEMPLATE, PREP, LAND]
files = [f for f in files if os.path.exists(os.path.join(cwd, f))]
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
