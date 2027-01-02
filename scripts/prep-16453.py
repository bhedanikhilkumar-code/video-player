#!/usr/bin/env python3
"""Round 16453 (w12): round13440 stops paying two fixed waits, and the register reads the ceiling table against each guard's
own declared budget instead of the 60 s default."""
import io
import os
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
GUARD = os.path.join(ROOT, 'tests', 'round13440-the-selection-says-how-big-each-file-is.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')

src = io.open(GUARD, encoding='utf-8').read()

A = "  await p.waitForTimeout(800);\n"
A_NEW = (
    "  // Round 16453 (w12): the rows are painted a frame after the file is loaded, so this waits for the two rows to be there\n"
    "  // instead of paying a flat 800 ms for them. The wait asks only that the rows exist and carry text, so a row that loses\n"
    "  // its size still fails on the assertion below with the sentence that says what is missing.\n"
    "  await p.waitForFunction(() => {\n"
    "    const rows = [...document.querySelectorAll('#lpQueue li')];\n"
    "    return rows.length === 2 && rows.every((li) => (li.innerText || '').trim() !== '');\n"
    "  }, null, { timeout: 15000 });\n"
)
B = "  await p.setViewportSize({ width: 320, height: 800 });\n  await p.waitForTimeout(500);\n"
B_NEW = (
    "  await p.setViewportSize({ width: 320, height: 800 });\n"
    "  // Two frames after the resize is the browser's own \"the layout has settled\" signal; the flat 500 ms was a guess at it.\n"
    "  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));\n"
)
# The lander re-preps on the base it lands on, so this has to be safe to run twice over the same tree: the second run
# finds its own work and leaves it alone.
if A in src and B in src:
    out = src.replace(A, A_NEW, 1).replace(B, B_NEW, 1)
elif 'requestAnimationFrame(() => requestAnimationFrame(r))' in src and A not in src:
    out = src
else:
    sys.exit('the guard is neither the tree this prep was written for nor the tree it writes: 800 ms x%d, 500 ms x%d'
             % (src.count(A), src.count(B)))
assert 'waitForTimeout' not in out, 'a fixed wait survived the rewrite'
io.open(GUARD, 'w', encoding='utf-8').write(out)

ROW = """
## The ceiling table, read against the budget each guard declares

The table above ranks measured seconds against 60 s, the default a browser guard gets when it declares nothing. Five of the
six guards in it do declare a budget, and two of those declarations are far above the default, so the ranking it gives is not
the ranking the sweep sees. Read against the number each guard writes in its own first line:

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round13440-the-selection-says-how-big-each-file-is` | 28.4 s | 40 s | 0.71 |
| `round13448-the-selection-survives-200-percent-zoom` | 31.0 s | 45 s | 0.69 |
| `round12602-a-corpse-lock-is-broken-from-the-wait` (node) | 18.2 s | 40 s | 0.46 |
| `round13429-library-speed-streaks` | 33.0 s | 105 s | 0.31 |
| `round13435-car-seek-labels-stay-inside-their-buttons` | 56.9 s | 205 s | 0.28 |

`round13435` was named in that table as the guard at 0.95, and it is not: it declares 205 s and spends a quarter of it. The
0.95 came from dividing 56.9 s by the 60 s default, which is the one number a guard with a budget line is not measured
against. A ratio computed from a default that the guard overrides is a ratio about the default.

`docs/guard-costs.json` cannot answer this either, which is how the mistake got made. Its `budget_seconds` field is the kind
default (60 s for a `.browser.cjs`, 30 s otherwise) written by `scripts/record-guard-costs.py`, not the budget the guard
declares - so every share read straight out of the record is read against the wrong number for the guards that declare one.
The record needs the declared number beside the measured one before it can rank anything; until it has it, read the guard's
first line.

## round13440: the two fixed waits were not the cost

`round13440` was the guard the corrected table puts first, so it was measured alone on this box, one guard at a time, and
its two `waitForTimeout` calls were replaced with signals: the 800 ms after the file loads became a wait for the two queue
rows to exist and carry text, and the 500 ms after the resize to 320 px became two animation frames.

| tree | measured alone | declared | verdict |
| --- | --- | --- | --- |
| before, fixed waits | 61.0 s | 40 s | green |
| after, signal waits | 63.1 s | 40 s | green |

The change is right and it saves nothing measurable: the two waits were 1.3 s of a 61 s run. A probe of the guard, printing
the clock at each step, says where the time is:

- 13.6 s before the first pass starts - the harness's own startup, browser launch and static server;
- 13.8 s for pass one: `boot()` 6.3 s, `setInputFiles` 2.0 s, the ready wait and the rows 2.5 s, the 320 px rows 2.5 s;
- 15.0 s between the passes - the harness relaunches the browser with a coarse pointer because the guard measured at 320 px;
- 20.7 s for pass two: `boot()` 8.1 s, `setInputFiles` 2.5 s, the rows 7.1 s, the 320 px rows 2.4 s.

So 28 of the 63 s are the harness's two launches, and the guard's own work is 35 s across the two passes it is made to run.
The 40 s declaration was written for one pass of that work ("two files loaded, one row read, and the same row measured at
320 px") and the harness makes it two. On this box, with 64 zombie processes and one CPU, the same guard reads 61 s against
that 40 s declaration, and it read 28.4 s when the record was taken.

That is not this guard's defect, and it is not only this guard: 1,421 of the 7,172 `.browser.cjs` files set a viewport, and a
guard that sets one is run twice by the harness. For those guards a measured cost carries two boots and two launches, so the
budget they declare has to cover both, and a ratio against a one-pass declaration overstates the guard's own weight. The
honest next step for this family is a budget that counts the passes, or a harness that reports the passes it runs as part of
the cost - not a hunt for fixed waits inside guards whose time is mostly not theirs.

The red-first check for the new waits: with `app-3.d8e0cbfe90.js` painting no size in the row, the guard fails on its own
sentence - `the first row does not say how big its file is: 01 Quiet-map demo.mp4 Remove` - so the wait does not swallow the
diagnosis the guard exists to give.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## round13440: the two fixed waits were not the cost' not in reg:
    reg = reg.rstrip('\n') + '\n' + ROW
io.open(REG, 'w', encoding='utf-8').write(reg)

import subprocess
dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16453.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
# The lander re-applies this round through a patch module, and this prep builds it in the tree the lander works in.
mod = 'scripts/patch-module-16453.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL)
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)

# carry check: the tree this prep wrote is the tree that will be committed
back = io.open(GUARD, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('waitForTimeout' not in back, 'the fixed waits are gone from the guard'),
    ('requestAnimationFrame(() => requestAnimationFrame(r))' in back, 'the resize waits for two frames'),
    ("rows.every((li) => (li.innerText || '').trim() !== '')" in back, 'the load waits for the two rows to carry text'),
    ('round13440: the two fixed waits were not the cost' in backreg, 'the measurement is in the register'),
    ('`round13435` was named in that table as the guard at 0.95' in backreg, 'the correction is in the register'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('carry check: %d/%d' % (len(checks), len(checks)))
