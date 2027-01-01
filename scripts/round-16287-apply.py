#!/usr/bin/env python3
# 16287 (w11): the untagged rating merge gets its row in rounds/needs-tag.md.
import io, sys

NUM = sys.argv[1] if len(sys.argv) > 1 else '16287'
ROW = ('| v207.7 | 207.7.0 | 86e468fc | the tag v207.7 already points at cc78a9af, so this merge carries a version '
       'whose tag belongs to another merge | 2026-12-29 | w11 | 16233 |')
path = 'rounds/needs-tag.md'
text = io.open(path, encoding='utf8').read()
if '| 16233 |' in text:
    print('apply: the rating merge already has a row')
else:
    if not text.endswith('\n'):
        text += '\n'
    io.open(path, 'w', encoding='utf8', newline='\n').write(text + ROW + '\n')
    print('apply: added the row for the untagged rating merge')
sys.exit(0)
