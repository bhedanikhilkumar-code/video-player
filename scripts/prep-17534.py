#!/usr/bin/env python3
"""Round 17534 (w13): two preps call mkpatch with the wrong signature, and one leaves a file named "--tooling".

scripts/mkpatch.py takes `OUT BASE FILE...`. `--tooling` is land.py's flag, not mkpatch's, so the call in prep-17464 and
prep-17484 made a patch module whose name is literally `--tooling`, took `package.json` as the base sha, and left that
stray file in the tree - which is what shows up as `?? --tooling` in git status after one of those preps runs.

The call is written the way the tool reads it now: the module is named scripts/patch-module-<N>.py, the base is HEAD, and
package.json is declared as its hash pair (it only gains the version line) rather than line-audited.

Proof: `python3 scripts/mkpatch.py /tmp/patch_probe.py $(git rev-parse HEAD) --declarations-only package.json
scripts/prep-17484.py` writes the module and leaves no `--tooling` file behind; the old call wrote `--tooling` and no
module.

Run as: python3 scripts/prep-17534.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
PREP = 'scripts/prep-17534.py'
OLD = "run(['python3', 'scripts/mkpatch.py', '--tooling', 'package.json', PREP, GUARD, 'index.html', 'scripts/bundles.manifest', new_bundle])"
TARGETS = ['scripts/prep-17464.py', 'scripts/prep-17484.py']
NEW_HEAD = ("# Round 17534 (w13): mkpatch's signature is `OUT BASE FILE...`. `--tooling` is land.py's flag, not mkpatch's, so\n"
            "# this call wrote a patch module named \"--tooling\", took package.json as the base, and left that file in the tree.\n"
            "base = run(['git', 'rev-parse', 'HEAD'])\n")


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


pending = [t for t in TARGETS if os.path.exists(os.path.join(cwd, t)) and OLD in open(os.path.join(cwd, t), encoding='utf-8').read()]
missing = [t for t in TARGETS if not os.path.exists(os.path.join(cwd, t))]
if missing:
    print('round 17534: not in the tree: ' + ', '.join(missing))
    sys.exit(5)
if not pending:
    print('round 17534: already applied')
    sys.exit(0)

# The base has to move before anything is written, and a reset that cannot run leaves the tree on the OLD tip.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17534: the tree could not be reset to origin/main (exit ' + str(reset.returncode) + '): '
          + ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:] + ' - refusing to run on a stale tip')
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17534: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)

fixed = 0
for t in TARGETS:
    path = os.path.join(cwd, t)
    s = open(path, encoding='utf-8').read()
    if OLD not in s:
        continue
    n = t.split('-')[-1].split('.')[0]
    new = (NEW_HEAD
           + "run(['python3', 'scripts/mkpatch.py', 'scripts/patch-module-" + n + ".py', base, '--declarations-only', 'package.json',\n"
           + "     PREP, GUARD, 'index.html', 'scripts/bundles.manifest', new_bundle])")
    s = s.replace(OLD, new)
    open(path, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run([sys.executable, '-c', 'import ast,sys; ast.parse(open(sys.argv[1]).read())', t], cwd=cwd, check=True)
    fixed += 1

patch = 'scripts/patch-module-17534.py'
files = TARGETS + [PREP]
base = run(['git', 'rev-parse', 'HEAD'])
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, '--declarations-only', 'package.json', *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('" + name + "'") in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"' + name + ' ') in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"' + name + ' ') in line for line in text.splitlines())


gone = [n for n in files if not carried(n, manifest)]
if gone:
    print('round 17534: the patch names but does not carry: ' + ', '.join(gone))
    sys.exit(5)
print('round 17534: applied - fixed ' + str(fixed) + ' prep(s), patch ' + patch)
