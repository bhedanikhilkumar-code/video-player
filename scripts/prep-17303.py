#!/usr/bin/env python3
"""Round 17303 (w15): a guard that passes says so."""
import os, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
H = 'tests/round538-harness.cjs'
G = 'tests/round17303-a-guard-that-passes-says-so.test.cjs'
FX = 'tests/fixtures/silent-guard-17303.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17303.py', 'patch-module-17303.py', 'scripts/land-17303.sh'
MARK = 'Round 17303 (w15, guard triage)'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
s = open(os.path.join(cwd, H), encoding='utf-8').read()
if MARK in s:
    print('prep: this round is already on main, stopping'); sys.exit(3)
A_OLD = " const coarseOnly=process.env.VP_TEST_POINTER==='coarse';\n"
if s.count(A_OLD) != 1:
    print('prep: REFUSED - the pointer mode is not where this round expects it'); sys.exit(4)
s = s.replace(A_OLD, A_OLD + " let saidPass=false;\n", 1)
B_OLD = "  console.log('PASS (coarse-pointer only) :: '+path.basename(process.argv[1]||'?')+' - every assertion passed in the coarse-pointer pass');}"
if s.count(B_OLD) != 1:
    print('prep: REFUSED - the coarse-only verdict is not where this round expects it'); sys.exit(5)
s = s.replace(B_OLD, "  saidPass=true;\n" + B_OLD, 1)
C_OLD = " else if(process.env.VP_TEST_POINTER==='both'){await runPass('coarse');}\n"
if s.count(C_OLD) != 1:
    print('prep: REFUSED - the pass chain is not where this round expects it'); sys.exit(6)
s = s.replace(C_OLD, C_OLD + """ // Round 17303 (w15, guard triage): the fine path printed no verdict at all, so every guard that does not write its own
 // sentence went green in silence - measured on round17225, whose whole green log was the box line and the teardown line. A
 // sweep reading that cannot tell a guard that ran and passed from one that never ran. The line below is that verdict: the
 // guard's own name, printed once, after every assertion of this run passed and before the browser is torn down.
 if(!saidPass&&passesFinished>0){saidPass=true;console.log('PASS '+path.basename(process.argv[1]||'?')+' - every assertion passed');}
""", 1)
open(os.path.join(cwd, H), 'w', encoding='utf-8', newline='\n').write(s); print('prep: the harness says a clean run passed')
for src, dst in (('.w15-17303-test.cjs', G), ('.w15-17303-fixture.cjs', FX)):
    p = os.path.join(cwd, dst); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8', newline='\n').write(open(os.path.join(cwd, src), encoding='utf-8').read())
    print('prep: wrote ' + dst)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if MARK not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17303.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17303')
import re
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = [H, G, FX, NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
