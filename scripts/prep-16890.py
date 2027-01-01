#!/usr/bin/env python3
"""Round 16890 (w29): a refusal that is a list item inside a card is persistent content, not a transient status."""
import os, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round16890-a-card-list-item-is-content-not-a-status.browser.cjs'
TEMPLATE = '.w29-guard-live10012.cjs'
PREP, PATCH, LAND = 'scripts/prep-16890.py', 'patch-module-16890.py', 'scripts/land-16890.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
shutil.copyfile(os.path.join(cwd, TEMPLATE), os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)
files = [GUARD, TEMPLATE, PREP, LAND]
files = [f for f in files if os.path.exists(os.path.join(cwd, f))]
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json', PATCH, base] + files, cwd=cwd, check=True)
subprocess.run(['rm', '-rf', 'tests/fixtures/__pycache__'], cwd=cwd)
subprocess.run(['chmod', 'a-w', 'tests/fixtures'], cwd=cwd)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
