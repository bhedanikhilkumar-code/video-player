#!/usr/bin/env python3
"""Round 14815 (w12): the stale-title correction line - the edit is in this file."""
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14815'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
LINE = ("_Correction, round %s: round 14811 landed this section under a stale title copied from 14808; the diff is the section\n"
        "above and the message is wrong._" % N)
if "round 14811 landed this section under a stale title" not in text:
    marker = "## The lander's own net is red, and its changes land through it"
    if marker not in text:
        raise SystemExit('prep: no red-net section to anchor on')
    text = text.replace(marker, LINE + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the correction line is under the wrong-cause section')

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
