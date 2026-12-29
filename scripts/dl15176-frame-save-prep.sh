#!/bin/sh
# Round 15176 (downloader): one bundle in the tree before the prep runs (land.py runs this prep again on a moved base, and a
# leftover bundle makes vp-relink refuse the whole tree), then the patch itself.
set -e
cd "$(dirname "$0")/.."
python3 - <<'PYC'
import os, re
named = set(re.findall(r'app-[1-5]\.[0-9a-f]{10}\.js', open('index.html', encoding='utf-8').read()))
for f in os.listdir('.'):
    if re.fullmatch(r'app-[1-5]\.[0-9a-f]{10}\.js', f) and f not in named:
        os.remove(f); print('prep: removed a leftover bundle ' + f)
PYC
python3 scripts/dl15176-frame-save.py "$(git rev-parse HEAD)"
