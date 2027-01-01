#!/usr/bin/env python3
"""Measure a guard alone and write the GUARD-BUDGET line one step above what it measured.

Round 13384 (downloader). 18 of the 422 browser guards declare a budget and 404 run on land.py's 30 s default - and a guard cut at
that default is not a broken guard: the census measured two that "timed out" at 30 s passing in 36.6 s and 36.8 s given room. The
repair is a tool, not 404 hand edits: measure the guard, then declare one step above the measurement, with the measurement written
beside the number so the next person reads what it was measured against instead of trusting it.

    scripts/guard-budget.py tests/a.browser.cjs tests/b.browser.cjs      # measure and print, write nothing
    scripts/guard-budget.py --write tests/a.browser.cjs                  # measure and write the declaration

Two rules the tool will not break, both because the alternative is a guard that fails for a reason nobody chose:
  - it never writes a declaration below the measurement, and
  - it refuses a guard that failed or that could not finish inside the cap, because neither answer is a budget question.
"""
import argparse
import os
import re
import signal
import subprocess
import sys
import time

# The steps a declaration is written in. A number nobody chose - 37 s for a 36.8 s measurement - reads as measured-to-the-second
# and invites a re-run that lands on 38; a step reads as a decision and leaves room for a loaded box.
STEPS = [20, 30, 40, 45, 60, 75, 90, 110, 120, 150, 180, 240]
LINE = re.compile(r'GUARD-BUDGET:\s*(\d+)\s*s')


def declared(text):
    head = '\n'.join(text.split('\n')[:12])
    m = LINE.search(head)
    return int(m.group(1)) if m else None


def step_for(seconds):
    """The smallest step at or above the measurement, so a declaration can never sit under the time it measured."""
    for s in STEPS:
        if s >= seconds:
            return s
    return None


def measure(path, cap):
    """(seconds, exit, last_line). Killed at the cap, the exit is None and the caller refuses."""
    started = time.time()
    proc = subprocess.Popen(['node', path], cwd=tree_root(path),  # Round 13938 (w19): the tree, not the guard's own folder - the round538 harness refuses a
                            # directory with no index.html, so every harness guard was refused in 0.1 s as 'failed'
                            # by the one tool built to give it a budget (measured: round11246 refused in 0.1 s from
                            # tests/, 24.4 s from the tree).
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, start_new_session=True)
    try:
        out, _ = proc.communicate(timeout=cap)
        code = proc.returncode
    except subprocess.TimeoutExpired:
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
        except Exception:
            pass
        out, _ = proc.communicate()
        code = None
    lines = [l.strip() for l in (out or '').strip().split('\n') if l.strip()]
    return time.time() - started, code, (lines[-1][:200] if lines else '')


def write_declaration(path, text, step, seconds, today):
    if LINE.search('\n'.join(text.split('\n')[:12])):
        # replace the existing line rather than adding a second one
        lines = text.split('\n')
        for i, line in enumerate(lines[:12]):
            if LINE.search(line):
                lines[i] = ('// GUARD-BUDGET: %d s - measured %.1f s alone on %s by scripts/guard-budget.py'
                            % (step, seconds, today))
                break
        open(path, 'w', encoding='utf-8').write('\n'.join(lines))
        return
    lines = text.split('\n')
    at = 1 if lines and lines[0].startswith('//') else 0
    lines.insert(at, '// GUARD-BUDGET: %d s - measured %.1f s alone on %s by scripts/guard-budget.py'
                     % (step, seconds, today))
    open(path, 'w', encoding='utf-8').write('\n'.join(lines))


def tree_root(path):
    """The nearest directory at or above the guard that holds index.html - the tree the harness will accept."""
    here = os.path.dirname(os.path.abspath(path))
    while True:
        if os.path.exists(os.path.join(here, "index.html")):
            return here
        parent = os.path.dirname(here)
        if parent == here:
            return os.path.dirname(os.path.abspath(path))
        here = parent


def main():
    ap = argparse.ArgumentParser(description='measure a guard and declare its budget one step above the measurement')
    ap.add_argument('guards', nargs='+')
    ap.add_argument('--write', action='store_true', help='write the declaration; without it the tool only measures and prints')
    ap.add_argument('--rewrite', action='store_true', help='measure a guard that already declares and rewrite its line')
    ap.add_argument('--cap', type=float, default=180.0, help='kill a guard after this many seconds and refuse it (default 180)')
    ap.add_argument('--today', default=time.strftime('%Y-%m-%d'))
    a = ap.parse_args()
    refused = 0
    for path in a.guards:
        if not os.path.exists(path):
            print('MISSING %s' % path)
            refused += 1
            continue
        text = open(path, encoding='utf-8').read()
        was = declared(text)
        if was is not None and not a.rewrite:
            print('SKIP    %s - already declares %d s' % (path, was))
            continue
        seconds, code, last = measure(path, a.cap)
        if code is None:
            print('REFUSED %s - did not finish inside %g s, so its budget is not a declaration this tool can write: %s'
                  % (path, a.cap, last))
            refused += 1
            continue
        if code != 0:
            print('REFUSED %s - failed in %.1f s, and a failing guard is not a budget question: %s' % (path, seconds, last))
            refused += 1
            continue
        step = step_for(seconds)
        if step is None:
            print('REFUSED %s - measured %.1f s, past the largest step this tool writes (%d s)' % (path, seconds, STEPS[-1]))
            refused += 1
            continue
        print('OK      %s - %.1f s measured, declares %d s%s' % (path, seconds, step, '' if a.write else ' (not written)'))
        if a.write:
            write_declaration(path, text, step, seconds, a.today)
    return 1 if refused else 0


if __name__ == '__main__':
    sys.exit(main())
