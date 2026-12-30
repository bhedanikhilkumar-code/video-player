#!/usr/bin/env python3
"""Round 16157 (w12): round13053 says how much time it needs and stops waiting on a clock where a signal will do."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
p = root / 'tests/round13053-a-slow-repair-is-not-a-broken-one.browser.cjs'
s = p.read_text(encoding='utf8')
if 'GUARD-BUDGET' not in s:
    lines = s.splitlines(True)
    lines.insert(0, '// GUARD-BUDGET: 180 s\n')
    s = ''.join(lines)
    OLD = "    await page.waitForTimeout(2500);"
    NEW = ("    // The shell is registered by the worker, not by this line: wait for it to take the page over instead of\n"
           "    // paying a flat two and a half seconds for it. Measured alone the guard needs about 105 s, most of it the\n"
           "    // slow repair it is here to watch, so the budget above is the number the harness should hold it to.\n"
           "    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });\n"
           "    await page.waitForTimeout(600);")
    assert OLD in s
    s = s.replace(OLD, NEW, 1)
    p.write_text(s, encoding='utf8')
    print('prep: 13053 carries its budget and waits for the controller')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['tests/round13053-a-slow-repair-is-not-a-broken-one.browser.cjs', 'scripts/prep-16157.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))
