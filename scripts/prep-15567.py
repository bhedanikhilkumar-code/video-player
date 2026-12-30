#!/usr/bin/env python3
"""Round 15567 (w12): the offline-shell guard takes the port the operating system gives it."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
src = Path('/downloads/t9156/round9156-the-offline-shell-carries-the-app-script.browser.cjs')
want = src.read_text(encoding='utf-8')
G = root / 'tests/round9156-the-offline-shell-carries-the-app-script.browser.cjs'
if G.read_text(encoding='utf-8') != want:
    G.write_text(want, encoding='utf-8')
    print('prep: the offline-shell guard asks the OS for its port')
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The offline-shell guard was holding a fixed port'
SEC = """
## The offline-shell guard was holding a fixed port

`round9156-the-offline-shell-carries-the-app-script.browser.cjs` served the repo on port 8461 and died in setup with
`EADDRINUSE` whenever anything else held that port - a sweep and the gate, two lanes, or one earlier run that had not let go.
The red said nothing about the app, and it was the guard's own server: measured on this box, with 8461 held by another
process, the guard failed before it ever opened a browser.

The port is the operating system's to pick now (`listen(0)`), and the route and both page loads read the port it actually got.
Measured the same way: with 8461 still held by another process, the guard passes in 14 s and the worker installs, saves every
script the page names and serves them offline.

This is the port half of the same family as the fixed paths and the eight-second goto: a guard that hard-codes something the box
owns is measuring the box.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the port')
print('base ' + git('rev-parse', 'HEAD'))
print('files tests/round9156-the-offline-shell-carries-the-app-script.browser.cjs docs/guard-health.md scripts/prep-15567.py')
