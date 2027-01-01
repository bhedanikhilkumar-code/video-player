#!/usr/bin/env python3
"""Round 16934 (w29): one download-card route helper answers the /health probe, and six guards use it."""
import os, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
FILES = [
    'tests/fixtures/dl-route.cjs',
    'tests/round10190-the-card-count-shrinks-with-the-list.browser.cjs',
    'tests/round10200-a-batch-of-one-says-one-finished.browser.cjs',
    'tests/round10210-the-finished-batch-speaks-hindi-and-gujarati.browser.cjs',
    'tests/round10400-the-format-default-speaks-the-language.browser.cjs',
    'tests/round13956-the-download-queue-takes-every-item-and-says-it-is-waiting.browser.cjs',
    'tests/round9998-the-download-line-says-it-is-waking.browser.cjs',
]
PREP, PATCH, LAND = 'scripts/prep-16934.py', 'patch-module-16934.py', 'scripts/land-16934.sh'
SNAP = '/tmp/w29-16934-src'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
assert os.path.isdir(SNAP), 'stage the converted files in ' + SNAP + ' before the prep runs'
for f in FILES:
    dst = os.path.join(SNAP, os.path.basename(f))
    os.makedirs(os.path.dirname(os.path.join(cwd, f)), exist_ok=True)
    subprocess.run(['cp', dst, f], cwd=cwd, check=True)
    if f.endswith('.cjs'):
        subprocess.run(['node', '--check', f], cwd=cwd, check=True)
files = [f for f in FILES if os.path.exists(os.path.join(cwd, f))]
files += [PREP, LAND]
files = [f for f in files if os.path.exists(os.path.join(cwd, f))]
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json', PATCH, base] + files, cwd=cwd, check=True)
subprocess.run(['rm', '-rf', 'tests/fixtures/__pycache__'], cwd=cwd)
subprocess.run(['chmod', 'a-w', 'tests/fixtures'], cwd=cwd)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
