#!/usr/bin/env python3
"""Round 14692 (w15): make the A-B panel's loop limit and rest reach a device file, and its count read the engine's own."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round14692-loop-box-finish.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-14692.py', 'scripts/patch-14692.py', 'scripts/land-14692.sh'
B1_RE, B3_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js'), re.compile(r'app-3\.[0-9a-f]{10}\.js')

A3_FLAG = '  var lpRest14681 = 0;'
ADD_A3_FLAG = A3_FLAG + '''
  // Round 14692 (w15): the passes a finished count ended with. lpDrillFinish7579 reset the count to 0 and the box then
  // painted "Loop active · Pass 1 of 3" over a repeat that had already finished.
  var lpDone14692 = 0;'''

A3_CNT = '    var cnt=(lpLoopLimit>0&&loopB!==null)?" · "+T("Pass {a} of {b}").replace("{a}",Math.min(lpLoopCount+1,lpLoopLimit)).replace("{b}",lpLoopLimit):"";'
ADD_A3_CNT = '    var cnt=(lpLoopLimit>0&&loopB!==null&&!lpDone14692)?" · "+T("Pass {a} of {b}").replace("{a}",Math.min(lpLoopCount+1,lpLoopLimit)).replace("{b}",lpLoopLimit):"";'

A3_MSG = '" · "+T("Loop active")+cnt'
ADD_A3_MSG = '" · "+(lpDone14692?T("Practice loop finished: {n} passes.").replace("{n}",lpDone14692):T("Loop active")+cnt)'

A3_SET = '  window.__vpSetLocalLoop8857 = function (a, b) { loopA = a; loopB = b; lpLoopCount = 0; loopText(); try { vid.currentTime = a; } catch (e) {} localPlay(); };'
ADD_A3_SET = '  window.__vpSetLocalLoop8857 = function (a, b) { loopA = a; loopB = b; lpLoopCount = 0; lpDone14692 = 0; loopText(); try { vid.currentTime = a; } catch (e) {} localPlay(); };'

A3_LIM = '  window.__vpSetLocalLoopLimit8857 = function (n) { lpLoopLimit = n | 0; lpLoopCount = 0; loopText(); if (typeof lpLoopPaint === "function") lpLoopPaint(); };'
ADD_A3_LIM = '  window.__vpSetLocalLoopLimit8857 = function (n) { lpLoopLimit = n | 0; lpLoopCount = 0; lpDone14692 = 0; loopText(); if (typeof lpLoopPaint === "function") lpLoopPaint(); };'

A3_RESET = '  function resetLocalLoop(){clearChLoopNote411();loopA=null;loopB=null;lpLoopCount=0;'
ADD_A3_RESET = '  function resetLocalLoop(){clearChLoopNote411();loopA=null;loopB=null;lpLoopCount=0;lpDone14692=0;'

A3_DONE_HOOK = '    if (typeof window.__vpLocalLoopDone8857 === "function") { try { window.__vpLocalLoopDone8857(lpRerun7579.limit); } catch (e) {} }'
ADD_A3_DONE_HOOK = A3_DONE_HOOK + '''
    lpDone14692 = lpRerun7579.limit || 0;'''

want = os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', want], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + want + ' at ' + base)
page = run(['git', 'show', 'HEAD:index.html'])
base_b1 = B1_RE.search(page).group(0); base_b3 = B3_RE.search(page).group(0)
named_bundles = set(re.findall(r'app-\d+\.[0-9a-f]{10}\.js', page))
for f in sorted(os.listdir(cwd)):
    if re.fullmatch(r'app-\d+\.[0-9a-f]{10}\.js', f) and f not in named_bundles:
        os.remove(os.path.join(cwd, f)); print('prep: removed the bundle index.html does not name: ' + f)

def edit(name, pairs):
    p = os.path.join(cwd, name)
    s = open(p, encoding='utf-8').read()
    for anchor, add in pairs:
        if s.count(anchor) != 1:
            raise SystemExit('prep: an anchor is in %s %d times, expected 1: %r' % (name, s.count(anchor), anchor[:70]))
        s = s.replace(anchor, add, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)

edit(base_b3, [(A3_FLAG, ADD_A3_FLAG), (A3_CNT, ADD_A3_CNT), (A3_MSG, ADD_A3_MSG), (A3_SET, ADD_A3_SET), (A3_LIM, ADD_A3_LIM), (A3_RESET, ADD_A3_RESET), (A3_DONE_HOOK, ADD_A3_DONE_HOOK)])
print('prep: the practice loop box says it finished instead of Loop active in ' + base_b3)

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b3], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b3 = B3_RE.search(page).group(0)
print('prep: index.html names ' + new_b3)

PKG = 'package.json'
pkg = open(os.path.join(cwd, PKG), encoding='utf-8').read()
mv = re.search(r'"version":\s*"(\d+)\.(\d+)\.(\d+)"', pkg)
if not mv: raise SystemExit('prep: package.json carries no version to bump')
maj, mi = int(mv.group(1)), int(mv.group(2)) + 1
if mi > 9: maj, mi = maj + 1, 0
version = '%d.%d.0' % (maj, mi)
pkg2 = re.sub(r'("version":\s*")\d+\.\d+\.\d+(")', lambda m: m.group(1) + version + m.group(2), pkg, count=1)
if pkg2 != pkg:
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg2)
print('prep: package.json carries ' + version)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 14692' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-14692.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 14692')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b3, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, PATCH, LAND, 'package.json', base_b3]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + base_b3); print('patch ' + PATCH)
