#!/usr/bin/env python3
"""Round 16976 (w29): a task is adopted only for the identical request, and a queue row clears the record it owned."""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
src = '/workspace/w29/kits10300/app-2-fixed.js'
dst = glob.glob(os.path.join(cwd, 'app-2.*.js'))
assert len(dst) == 1, dst
s = open(src, encoding='utf-8').read().replace('Round <N> (w29)', 'Round 16976 (w29)')
open(dst[0], 'w', encoding='utf-8', newline='\n').write(s)
print('wrote ' + os.path.basename(dst[0]))
