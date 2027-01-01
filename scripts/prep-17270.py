#!/usr/bin/env python3
"""Round 17270 (w29): two guards read the page through tests/page-source.cjs instead of index.html."""
import subprocess, sys, shutil, os, hashlib
REPO = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
GUARDS = ['tests/round17004-the-whole-library-speaks-one-refusal.test.cjs',
          'tests/round17022-the-whole-app-speaks-one-refusal.test.cjs']
KIT = '/workspace/w29/kits17270/'
MARKER = 'Round 17270 (w29)'

def run(cmd, **kw):
    return subprocess.run(cmd, cwd=REPO, shell=isinstance(cmd, str), check=True,
                          capture_output=True, text=True, **kw)

subprocess.run('chmod -R u+w tests/fixtures 2>/dev/null || true', cwd=REPO, shell=True)
run(['git', 'fetch', '-q', 'origin', 'main'])
base = run(['git', 'rev-parse', 'origin/main']).stdout.strip()
run(['git', 'reset', '--hard', '-q', 'origin/main'])
# already landed? the marker has to be on the BASE, not in the working tree.
chk = subprocess.run(['git', 'show', base + ':' + GUARDS[0]], cwd=REPO, capture_output=True, text=True)
if chk.returncode == 0 and MARKER in chk.stdout:
    print('prep: this round is already on main, stopping')
    sys.exit(3)
# a killed landing leaves an untracked bundle behind, and git reset --hard does not remove untracked files.
html = open(os.path.join(REPO, 'index.html'), encoding='utf-8').read()
for name in sorted(os.listdir(REPO)):
    if name.startswith('app-') and name.endswith('.js') and name not in html:
        os.remove(os.path.join(REPO, name))
        print('prep: swept stray bundle ' + name)
for g in GUARDS:
    shutil.copyfile(KIT + os.path.basename(g), os.path.join(REPO, g))
files = GUARDS + ['scripts/prep-17270.py']
out = 'patch-module-17270.py'
subprocess.run(['python3', 'scripts/mkpatch.py', out, base] + files, cwd=REPO, check=True)
nsha = hashlib.sha256(subprocess.run(['git', 'show', base + ':rounds/NUMBERS.md'], cwd=REPO,
                                    capture_output=True).stdout).hexdigest()
with open(out, 'a', encoding='utf-8') as fh:
    fh.write('\nBASEFILE_%d = "rounds/NUMBERS.md %s"\n' % (len(files) + 1, nsha))
print('base ' + base)
print('patch ' + out)
print('files ' + ' '.join(files))
