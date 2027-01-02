#!/usr/bin/env python3
"""Round 17673: the two hint rows name the peak softener in the page's own words."""
import io, os, re, subprocess, sys

KEYS = [
    "Session only. Source changes, closing and Sound reset turn it off. Before Peak softener; original-sound comparison bypasses it. No file edits, microphone, upload or YouTube effect.",
    "Session only. Resets to Off when the source changes or closes. Before Peak softener; the original-sound comparison bypasses it. No file edits, microphone, upload or YouTube effect.",
]
HI = 'तेज़ ध्वनि नरम करें'
GU = 'તીવ્ર અવાજ નરમ કરો'

def main():
    old = None
    for name in sorted(os.listdir('.')):
        if re.match(r'app-1\.[a-z0-9]+\.js$', name):
            old = name; break
    s = io.open(old, encoding='utf-8').read()
    n = 0
    for key in KEYS:
        i = s.find(key)
        assert i > 0, 'key not found'
        j = s.find(']', i + len(key))
        row = s[i + len(key):j]
        assert row.count('Peak softener') == 2, 'row has %d names' % row.count('Peak softener')
        row = row.replace('Peak softener', HI, 1).replace('Peak softener', GU, 1)
        s = s[:i + len(key)] + row + s[j:]
        n += 1
    io.open(old, 'w', encoding='utf-8', newline='').write(s)
    out = subprocess.run(['node', 'scripts/vp-relink.cjs', old], capture_output=True, text=True)
    sys.stderr.write((out.stdout or '')[-200:] + (out.stderr or '')[-300:])
    if out.returncode != 0:
        sys.exit('relink failed rc=%d' % out.returncode)
    new = None
    for name in sorted(os.listdir('.')):
        if re.match(r'app-1\.[a-z0-9]+\.js$', name) and name != old:
            new = name
    print('bundle %s -> %s, rows %d' % (old, new or old, n))

main()
