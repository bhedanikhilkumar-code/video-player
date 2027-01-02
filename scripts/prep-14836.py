#!/usr/bin/env python3
"""Round 14836 (w12): the lie is the sweep - the edit is in this file."""
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14836'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

OLD = "and every one of those five would have been wrong."
NEW = "and every one of those five would have been wrong. The lie in this part of the suite is the sweep, not the guards."
if OLD in text and "The lie in this part of the suite is the sweep" not in text:
    text = text.replace(OLD, NEW, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the sentence main asked for is in the section')

OLD2 = "alive, so a sweep with a timeout records a timeout instead of a pass. That list goes to whoever owns the harness."
NEW2 = ("alive, so a sweep with a timeout records a timeout instead of a pass. Those two are round14609 and\n"
        "round13270-the-tail-starts-on-a-whole-character-remembered, and the list is with the harness owner - the teardown verdict\n"
        "is fixed (14776), the exit is not.")
if OLD2 in text:
    text = NOTE.read_text(encoding='utf-8')
    text = text.replace(OLD2, NEW2, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the two hanging guards are named')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = ['docs/guard-health.md', 'scripts/prep-%s.py' % N, patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
