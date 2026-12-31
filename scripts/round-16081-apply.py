#!/usr/bin/env python3
# 16081 (w11): the three row guards wait for the controls panel instead of a fixed 2400 ms.
import io, os, sys

NUM = sys.argv[1] if len(sys.argv) > 1 else '16081'
FILES = [
    'tests/round12955-the-own-subtitle-row-says-the-previous-file-is-kept.browser.cjs',
    'tests/round12963-the-own-subtitle-row-counts-a-timing-it-cannot-read.browser.cjs',
]
COMMENT_LINES = [
    '// Round %s (w11): the controls panel opens on its own 2.1-3.7 s after a link loads, measured on the',
    '// base with the fake player and no player events at all, so a fixed 2.4 s wait sometimes read a panel',
    '// that had not opened yet and reported it as "waiting for locator". Wait for the panel itself.',
]
WAIT_LINE = "await p.waitForSelector('#controls:not([hidden])', { timeout: 30000 });"
OLD = 'await p.waitForTimeout(2400);'

for path in FILES:
    text = io.open(path, encoding='utf-8').read()
    if "'#controls:not([hidden])'" in text:
        print('apply: %s already waits for the panel' % path)
        continue
    i = text.index(OLD)
    line_start = text.rindex('\n', 0, i) + 1
    indent = text[line_start:i]
    block = ''.join(indent + c.replace('%s', NUM) + '\n' for c in COMMENT_LINES)
    wait_line = indent + WAIT_LINE + '\n'
    text = text[:line_start] + block + wait_line + text[line_start:]
    io.open(path, 'w', encoding='utf-8', newline='\n').write(text)
    check = io.open(path, encoding='utf-8').read()
    if "'#controls:not([hidden])'" not in check or OLD not in check:
        raise SystemExit('apply: %s did not come out with both the wait and the old timeout' % path)
    print('apply: %s now waits for the panel before it picks' % path)
