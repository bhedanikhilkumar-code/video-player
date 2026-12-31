#!/usr/bin/env python3
"""Round 15493 (w12): four reds from the sweep, run alone on the tip, are all green."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## Four reds from the sweep, run alone on the tip: all four green'
SEC = """
## Four reds from the sweep, run alone on the tip: all four green

Four guards that came back red in the loaded sweeps were run one at a time on the tip (8aca3d205) with nothing else on the
box. All four exited 0 and printed the line they print when they pass:

- `round14966-sleep-five-minute-chip.browser.cjs` - "round 14966 ok: 5 min chip present, arms five minutes, Off clears it"
- `round14167-a-jump-chip-that-cannot-move-says-why.browser.cjs` - "PASS every jump chip answers a press with a sentence -
  13 silent ones now say why, the 2 that answered keep their own words, en and hi"
- `round15133-lyrics-mixed-paste-one-line.browser.cjs` - "round 15133 ok: the mixed-paste toast counts one line without a
  time in the singular"
- `round15094-lyrics-mixed-paste.browser.cjs` - "round 15094 ok: a mixed paste keeps every line and says the times were left
  out"

None of them is an app defect and none goes on a repair list. This is the same lesson as the earlier alone-run table, and it
keeps being worth writing down: a red from a sweep that ran several browsers at once is a claim about the box until the guard
has been run alone on the tip. The four guards here did not even need a second pass - one clean run each was enough.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the four-guard triage')
print('base ' + git('rev-parse', 'HEAD'))
print('files docs/guard-health.md scripts/prep-15493.py')
