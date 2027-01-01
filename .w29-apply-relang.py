#!/usr/bin/env python3
"""Round 17007 (w29): the download card's Container row repaints on a language switch."""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
dst = glob.glob(os.path.join(cwd, 'app-2.*.js'))
assert len(dst) == 1, dst
s = open('/tmp/app2-fixed.js', encoding='utf-8').read().replace('Round <N> (w29)', 'Round 17007 (w29)')
open(dst[0], 'w', encoding='utf-8', newline='\n').write(s)
print('wrote ' + os.path.basename(dst[0]))
