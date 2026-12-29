#!/usr/bin/env python3
"""Round 13776 (w12): off means the flag is not set, and not-contended means it was not offered.

Re-applies onto the tree it is given and prints the plan land.py's --prep reads. Tooling: no package.json, no tag.
"""
import io, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


r0 = sh('git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not fetch origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
r0 = sh('git', 'reset', '--hard', '--quiet', 'origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not reset to origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)

_guard = 'tests/round13776-a-retried-landing-prints-its-verdict-and-carries-its-row.test.cjs'
if os.path.exists(os.path.join(root, _guard)) and sh('git', 'ls-files', '--error-unmatch', _guard).returncode != 0:
    os.remove(os.path.join(root, _guard))
    print('prep: removed the untracked copy of the round\'s own guard so the patch can create it')

MARK = 'def print_fast_merge_line('
have = io.open(os.path.join(root, 'scripts/land.py'), encoding='utf-8').read()
if MARK in have:
    print('prep: the verdict line is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13776/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved land.py, so this needs a '
                         're-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the retry path prints the verdict, records its merge and writes its row')

print('prep: this round is tooling (land.py and its guard), so it declares no version and cuts no tag')

files = ['scripts/land.py', _guard, 'scripts/prep-13776.py', 'scripts/land-13776.sh', 'scripts/patch-13776.py']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13776.py', base, *[f for f in files if f != 'scripts/patch-13776.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13776.py')
