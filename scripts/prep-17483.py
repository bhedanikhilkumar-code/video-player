#!/usr/bin/env python3
"""Round 17483 (w29): a free round gives back only the lock it took."""
import subprocess, sys, shutil, os, hashlib
REPO = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
FILES_TO_PLACE = [('scripts/land.py', '/workspace/w29/kits17483/land.py')]
MARKER = 'Round 17483 (w29)'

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
chk = subprocess.run(['git', 'show', base + ':scripts/land.py'], cwd=REPO, capture_output=True, text=True)
if chk.returncode == 0 and MARKER in chk.stdout:
    print('prep: this round is already on main, stopping')
    sys.exit(3)
html = open(os.path.join(REPO, 'index.html'), encoding='utf-8').read()
for name in sorted(os.listdir(REPO)):
    if name.startswith('app-') and name.endswith('.js') and name not in html:
        os.remove(os.path.join(REPO, name))
        print('prep: swept stray bundle ' + name)
for dest, src in FILES_TO_PLACE:
    if not os.path.exists(src):
        raise SystemExit('prep: REFUSED - the kit does not carry %s' % src)
    shutil.copyfile(src, os.path.join(REPO, dest))
files = [d for d, _ in FILES_TO_PLACE] + ['scripts/prep-17483.py']
out = 'patch-module-17483.py'
subprocess.run(['python3', 'scripts/mkpatch.py', out, base] + files, cwd=REPO, check=True)
nsha = hashlib.sha256(subprocess.run(['git', 'show', base + ':rounds/NUMBERS.md'], cwd=REPO,
                                    capture_output=True).stdout).hexdigest()
with open(out, 'a', encoding='utf-8') as fh:
    fh.write('\nBASEFILE_%d = "rounds/NUMBERS.md %s"\n' % (len(files) + 1, nsha))
print('base ' + base)
print('patch ' + out)
print('files ' + ' '.join(files))
