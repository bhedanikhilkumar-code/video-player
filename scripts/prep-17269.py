#!/usr/bin/env python3
"""Round 17269 (w29): the guard-spread selection guard stops reading the clone's skip list."""
import subprocess, sys, shutil, os, hashlib
REPO = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
GUARD = 'tests/round12919-the-version-rides-on-the-round-claim.test.cjs'
KIT = '/workspace/w29/kits17269/round12919-the-version-rides-on-the-round-claim.test.cjs'
MARKER = 'Round 17269 (w29)'

def run(cmd, **kw):
    return subprocess.run(cmd, cwd=REPO, shell=isinstance(cmd, str), check=True,
                          capture_output=True, text=True, **kw)

subprocess.run('chmod -R u+w tests/fixtures 2>/dev/null || true', cwd=REPO, shell=True)
run(['git', 'fetch', '-q', 'origin', 'main'])
base = run(['git', 'rev-parse', 'origin/main']).stdout.strip()
run(['git', 'reset', '--hard', '-q', 'origin/main'])
# already landed? the marker has to be on the BASE, not in the working tree: the in-lock re-apply runs on a tree
# that already carries this round.
chk = subprocess.run(['git', 'show', base + ':' + GUARD], cwd=REPO, capture_output=True, text=True)
if chk.returncode == 0 and MARKER in chk.stdout:
    print('prep: this round is already on main, stopping')
    sys.exit(3)
# a killed landing leaves an untracked bundle behind, and git reset --hard does not remove untracked files: two
# app-N bundles in one tree is a tree nobody can read, and the gate aborts before it looks at this round.
html = open(os.path.join(REPO, 'index.html'), encoding='utf-8').read()
for name in sorted(os.listdir(REPO)):
    if name.startswith('app-') and name.endswith('.js') and name not in html:
        os.remove(os.path.join(REPO, name))
        print('prep: swept stray bundle ' + name)
shutil.copyfile(KIT, os.path.join(REPO, GUARD))
files = [GUARD, 'scripts/prep-17269.py']
out = 'patch-module-17269.py'
subprocess.run(['python3', 'scripts/mkpatch.py', out, base] + files, cwd=REPO, check=True)
nsha = hashlib.sha256(subprocess.run(['git', 'show', base + ':rounds/NUMBERS.md'], cwd=REPO,
                                    capture_output=True).stdout).hexdigest()
with open(out, 'a', encoding='utf-8') as fh:
    fh.write('\nBASEFILE_%d = "rounds/NUMBERS.md %s"\n' % (len(files) + 1, nsha))
print('base ' + base)
print('patch ' + out)
print('files ' + ' '.join(files))
