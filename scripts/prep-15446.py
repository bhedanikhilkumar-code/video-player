#!/usr/bin/env python3
"""Round 15446 (w12): the corrected scanner keeps one of the two candidates, and both verdicts stand."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
MARK = 'Re-run with the corrected scanner'
PARA = """
Re-run with the corrected scanner (w4's `guard-hygiene-scan-d511bf5f.py`, which no longer reads a guard's own
`const lib = JSON.parse(localStorage...)` as the app's global): this lane now reports one candidate, the `.test.cjs` above, and
`round10769` is no longer flagged. Neither verdict changes - both were tried by mutation before this section was written, and
both went red.
"""
if MARK not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + PARA, encoding='utf-8')
    print('prep: the register carries the corrected scanner line')
print('base ' + git('rev-parse', 'HEAD'))
print('files docs/guard-health.md scripts/prep-15446.py')
