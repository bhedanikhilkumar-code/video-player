#!/usr/bin/env python3
"""Round 15526 (w12): a second page in the same run gets the same room reload got."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
src = Path('/downloads/t15517')
for rel, name in [('tests/round538-harness.cjs', 'round538-harness.cjs'),
                  ('tests/round15517-a-second-page-gets-the-same-room.browser.cjs', 'round15517-a-second-page-gets-the-same-room.browser.cjs')]:
    want = (src / name).read_text(encoding='utf-8')
    dst = root / rel
    if not dst.exists() or dst.read_text(encoding='utf-8') != want:
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(want, encoding='utf-8')
        print('prep: wrote ' + rel)
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## A second page in the same run was still on eight seconds'
SEC = """
## A second page in the same run was still on eight seconds

`round8920-a-pack-link-says-which-failure-it-was.browser.cjs` came back red while a landing ran, with "page.goto: Timeout 8000ms
exceeded". That timeout is playwright's default, and it is the one reload stopped using in round9625, when a reload was given 60
seconds because a page boot on this box takes about eight. `page.goto` was left behind: a guard that opens one page per case it
tries - round8920 opens one per pack link - dies on its second page whenever the box is busy, and the red names the app.

The harness gives goto the same 60 seconds reload has, and a guard that passes its own timeout keeps it. The guard
`round15517-a-second-page-gets-the-same-room.browser.cjs` measures both halves with a page the harness itself holds for twelve
seconds: the goto returns after 13.6 s instead of throwing at eight, and a goto that asks for 1500 ms still fails at 1500 ms.
Measured red-first: on the tree without the fix the same guard dies with the same "page.goto: Timeout 8000ms exceeded".

What this does not cover: round8920's own red is not only this. Run alone with the fix in place, its pack link still never
raises a toast - the app's import block returns before saying anything, for a pack that would not decode and for one that
decodes to nothing alike. That is a real red on the app, not a false one, and it is not this round's subject.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the goto room')
print('base ' + git('rev-parse', 'HEAD'))
print('files tests/round538-harness.cjs tests/round15517-a-second-page-gets-the-same-room.browser.cjs docs/guard-health.md scripts/prep-15526.py')
