#!/usr/bin/env python3
"""Round 17507 (w29, w25's pin): the update check answers honestly on a page with no saved copy."""
import subprocess, sys, shutil, os, hashlib
REPO = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
GUARD = 'tests/round17507-the-update-check-answers-honestly.browser.cjs'
KIT = '/workspace/w29/kits17507/round17507-the-update-check-answers-honestly.browser.cjs'
MARKER = 'the-update-check-answers-honestly'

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
subprocess.run('chmod -R u+w tests/fixtures 2>/dev/null || true', cwd=REPO, shell=True)
run(['git', 'reset', '--hard', '-q', 'origin/main'])
now = run(['git', 'rev-parse', 'HEAD']).stdout.strip()
if now != base:
    raise SystemExit('prep: REFUSED - the reset left the tree on %s, not on %s' % (now, base))
subprocess.run('git clean -fdq "app-*.js" 2>/dev/null || true', cwd=REPO, shell=True)
chk = subprocess.run(['git', 'show', base + ':' + GUARD], cwd=REPO, capture_output=True, text=True)
if chk.returncode == 0 and MARKER in chk.stdout:
    print('prep: this round is already on main, stopping')
    sys.exit(3)
html = open(os.path.join(REPO, 'index.html'), encoding='utf-8').read()
for name in sorted(os.listdir(REPO)):
    if name.startswith('app-') and name.endswith('.js') and name not in html:
        os.remove(os.path.join(REPO, name))
        print('prep: swept stray bundle ' + name)
if not os.path.exists(KIT):
    raise SystemExit('prep: REFUSED - the kit does not carry ' + KIT)
shutil.copyfile(KIT, os.path.join(REPO, GUARD))
files = [GUARD, 'scripts/prep-17507.py']
out = 'patch-module-17507.py'
subprocess.run(['python3', 'scripts/mkpatch.py', out, base] + files, cwd=REPO, check=True)
nsha = hashlib.sha256(subprocess.run(['git', 'show', base + ':rounds/NUMBERS.md'], cwd=REPO,
                                    capture_output=True).stdout).hexdigest()
with open(out, 'a', encoding='utf-8') as fh:
    fh.write('\nBASEFILE_%d = "rounds/NUMBERS.md %s"\n' % (len(files) + 1, nsha))
print('base ' + base)
print('patch ' + out)
print('files ' + ' '.join(files))
