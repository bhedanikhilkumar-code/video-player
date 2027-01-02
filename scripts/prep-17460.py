#!/usr/bin/env python3
"""Round 17460 (w29): one budget declaration per guard, and the library guard answers the question Clear asks."""
import subprocess, sys, shutil, os, hashlib
REPO = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
GUARDS = ['tests/round13838-library-survives-reload.browser.cjs',
          'tests/round13475-a-guard-over-its-budget-declares-it.test.cjs']
KIT = '/workspace/w29/kits13838/'
MARKER = 'Round 17460 (w29)'

def run(cmd, **kw):
    return subprocess.run(cmd, cwd=REPO, shell=isinstance(cmd, str), check=True,
                          capture_output=True, text=True, **kw)

subprocess.run('chmod -R u+w tests/fixtures 2>/dev/null || true', cwd=REPO, shell=True)
lock = os.path.join(REPO, '.git', 'index.lock')
if os.path.exists(lock):
    os.remove(lock)
    print('prep: removed a stale .git/index.lock left by a killed lander')
run(['git', 'fetch', '-q', 'origin', 'main'])
base = run(['git', 'rev-parse', 'origin/main']).stdout.strip()
run(['git', 'reset', '--hard', '-q', 'origin/main'])
# an untracked app-<hash>.js left by an earlier attempt survives the reset and fails the gate with
# "carries X in its content but Y in its name"
subprocess.run('git clean -fdq "app-*.js" 2>/dev/null || true', cwd=REPO, shell=True)
chk = subprocess.run(['git', 'show', base + ':' + GUARDS[0]], cwd=REPO, capture_output=True, text=True)
if chk.returncode == 0 and MARKER in chk.stdout:
    print('prep: this round is already on main, stopping')
    sys.exit(3)
html = open(os.path.join(REPO, 'index.html'), encoding='utf-8').read()
for name in sorted(os.listdir(REPO)):
    if name.startswith('app-') and name.endswith('.js') and name not in html:
        os.remove(os.path.join(REPO, name))
        print('prep: swept stray bundle ' + name)
for g in GUARDS:
    src = KIT + os.path.basename(g)
    if os.path.basename(g) != os.path.basename(src) or not os.path.exists(src):
        raise SystemExit('prep: REFUSED - the kit does not carry %s' % g)
    shutil.copyfile(src, os.path.join(REPO, g))
files = GUARDS + ['scripts/prep-17460.py']
out = 'patch-module-17460.py'
subprocess.run(['python3', 'scripts/mkpatch.py', out, base] + files, cwd=REPO, check=True)
nsha = hashlib.sha256(subprocess.run(['git', 'show', base + ':rounds/NUMBERS.md'], cwd=REPO,
                                    capture_output=True).stdout).hexdigest()
with open(out, 'a', encoding='utf-8') as fh:
    fh.write('\nBASEFILE_%d = "rounds/NUMBERS.md %s"\n' % (len(files) + 1, nsha))
print('base ' + base)
print('patch ' + out)
print('files ' + ' '.join(files))
