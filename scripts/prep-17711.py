#!/usr/bin/env python3
"""Round 17711 (w16, test-only): round 17627's marker joins the list a rebuild must keep.

Round 17615's guard reads tests/round17615-bundle-markers.json and fails when a listed comment is gone from the served
bundles. Round 17627 landed on main at 06:58 (merge e49a585bf, v807.0.0) with its comment `round-17627` in the app-1
bundle, and its own guard is green on today's main, so it is one line here - and a bundle rebuilt from a stale base that
drops the two-span note row now fails at that guard instead of in a person's hands.
"""
import json
import sys

cwd = sys.argv[1] if len(sys.argv) > 1 else '.'
p = cwd.rstrip('/') + '/tests/round17615-bundle-markers.json'
d = json.load(open(p, encoding='utf-8'))
m = d['markers']
if 'round-17627' in m:
    print('prep: the list already names round-17627')
else:
    m.append('round-17627')
    with open(p, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(d, fh, indent=2, ensure_ascii=False)
        fh.write('\n')
    print('prep: the marker list names round-17627 (%d markers)' % len(m))
