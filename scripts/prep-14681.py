#!/usr/bin/env python3
"""Round 14681 (w15): make the A-B panel's loop limit and rest reach a device file, and its count read the engine's own."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round14681-ab-limit-rest-local.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-14681.py', 'scripts/patch-14681.py', 'scripts/land-14681.sh'
B1_RE, B3_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js'), re.compile(r'app-3\.[0-9a-f]{10}\.js')

A1_VAR = '  var abLocalSent14605 = null;'
ADD_A1_VAR = A1_VAR + '''
  // Round 14681 (w15): the last limit|rest pair handed to the device-file loop engine, so a repaint does not reset a
  // running count.
  var abLocalOpts14681 = null;'''

A1_HOOK = '''        window.__vpClearLocalLoop8857();
        abLocalSent14605 = null;
      }
    }'''
ADD_A1_HOOK = '''        window.__vpClearLocalLoop8857();
        abLocalSent14605 = null;
        abLocalOpts14681 = null;
      }
    }
    /* Round 14681 (w15): the loop-limit chips and the rest breather spoke only to abLoopBack, which sends seekTo to the
       YouTube iframe. With a file from the device the "3x" chip lit up, the readout said "loop 0/3", and the file wrapped
       six times in sixteen seconds. The engine the panel already hands the pair to keeps its own count and limit
       (lpLoopCount, lpLoopLimit) and has a rest path now, so the panel passes its numbers down and reads the count back
       from the engine: the readout says 0/3 only while the engine is at 0 of 3. */
    if (onDevice14605 && abA != null && abB != null && typeof window.__vpLocalLoop8857 === "function") {
      var st14681 = window.__vpLocalLoop8857();
      if (st14681 && typeof st14681.count === "number" && st14681.count !== abLoopCount) abLoopCount = st14681.count;
      var wantOpts14681 = (abLoopLimit || 0) + "|" + (prefs.abRest299 || 0);
      if (wantOpts14681 !== abLocalOpts14681) {
        if (typeof window.__vpSetLocalLoopLimit8857 === "function") window.__vpSetLocalLoopLimit8857(abLoopLimit || 0);
        if (typeof window.__vpSetLocalLoopRest8857 === "function") window.__vpSetLocalLoopRest8857(prefs.abRest299 || 0);
        abLocalOpts14681 = wantOpts14681;
      }
    }
    if (!window.__vpLocalLoopDone8857) window.__vpLocalLoopDone8857 = function (n) {
      // The engine finished the count it was given: the repeat is over, and the panel says so instead of claiming a loop.
      abLoopCount = n || abLoopLimit || 0; abEnabled = false; abLocalSent14605 = null; abLocalOpts14681 = null; updateAB();
    };'''

A1_REST = '      prefs.abRest299 = n; savePrefs(); renderAbRest299();'
ADD_A1_REST = A1_REST + '''
      /* Round 14681 (w15): the rest chip saved the preference and repainted its own chips, and nothing told the
         repeat - measured: the 3s chip pressed, aria-pressed true, and the device file paused 0 ms at B. It
         repaints the repeat the way the loop-limit chip beside it does. */
      updateAB();'''

A1_TICK = '''      if (!onScreen13680()) return;
      wire13680();'''
ADD_A1_TICK = '''      if (!onScreen13680()) return;
      wire13680();
      /* Round 14681 (w15): the pass count in the readout is the engine's, read here while the file plays - the panel's
         own count was only ever bumped by the iframe path, which a device file never reaches. */
      if (typeof window.__vpLocalLoop8857 === "function" && abEnabled && abA != null && abB != null) {
        var stTick14681 = window.__vpLocalLoop8857();
        if (stTick14681 && typeof stTick14681.count === "number" && stTick14681.count !== abLoopCount) { abLoopCount = stTick14681.count; updateAB(); }
      }'''

A3_GET = '  window.__vpLocalLoop8857 = function () { return { a: loopA, b: loopB }; };'
ADD_A3_GET = '  // Round 14681 (w15): the A-B panel reads the engine\'s own count, so its readout cannot claim 0/3 while the file loops.\n  window.__vpLocalLoop8857 = function () { return { a: loopA, b: loopB, count: lpLoopCount, limit: lpLoopLimit }; };'

A3_CLEAR = '  window.__vpClearLocalLoop8857 = function () { resetLocalLoop(); };'
ADD_A3_CLEAR = A3_CLEAR + '''
  // Round 14681 (w15): the A-B panel's limit chips and rest breather, handed to the engine that does the looping.
  var lpRest14681 = 0;
  window.__vpSetLocalLoopLimit8857 = function (n) { lpLoopLimit = n | 0; lpLoopCount = 0; loopText(); if (typeof lpLoopPaint === "function") lpLoopPaint(); };
  window.__vpSetLocalLoopRest8857 = function (n) { lpRest14681 = n | 0; };'''

A3_WRAP = '''    if (window.__vpCircuitBoundary421 && window.__vpCircuitBoundary421(false)) return; vid.currentTime=loopA;loopText();'''
ADD_A3_WRAP = '''    if (window.__vpCircuitBoundary421 && window.__vpCircuitBoundary421(false)) return;
    /* Round 14681 (w15): the rest breather holds the file at B before the next pass, the way the YouTube path does. */
    if (lpRest14681 > 0) {
      try{vid.pause();}catch(e){}
      var rA14681=loopA, rB14681=loopB;
      setTimeout(function(){
        if (loopA !== rA14681 || loopB !== rB14681) return;
        if (vid.currentTime < rB14681 - 1.5) return;
        vid.currentTime = rA14681; localPlay(); loopText();
      }, lpRest14681 * 1000);
      return;
    }
    vid.currentTime=loopA;loopText();'''

A3_DONE = '''  function lpDrillFinish7579(){
    lpRerun7579={a:loopA,b:loopB,limit:lpLoopLimit,ladder:lpLadder,cap:lpLadderCap,hold:lpLadderHold};'''
ADD_A3_DONE = '''  function lpDrillFinish7579(){
    lpRerun7579={a:loopA,b:loopB,limit:lpLoopLimit,ladder:lpLadder,cap:lpLadderCap,hold:lpLadderHold};
    if (typeof window.__vpLocalLoopDone8857 === "function") { try { window.__vpLocalLoopDone8857(lpRerun7579.limit); } catch (e) {} }'''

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

edit(base_b1, [(A1_VAR, ADD_A1_VAR), (A1_HOOK, ADD_A1_HOOK), (A1_TICK, ADD_A1_TICK), (A1_REST, ADD_A1_REST)])
print('prep: the panel passes its limit and rest down and reads the count back in ' + base_b1)
edit(base_b3, [(A3_GET, ADD_A3_GET), (A3_CLEAR, ADD_A3_CLEAR), (A3_WRAP, ADD_A3_WRAP), (A3_DONE, ADD_A3_DONE)])
print('prep: the device-file engine carries a limit, a rest and a finish notice in ' + base_b3)

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
subprocess.run(['node', 'scripts/vp-relink.cjs', base_b3], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0); new_b3 = B3_RE.search(page).group(0)
print('prep: index.html names ' + new_b1 + ' and ' + new_b3)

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
if '## Round 14681' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-14681.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 14681')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, new_b3, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, PATCH, LAND, 'package.json', base_b1, base_b3]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + base_b1 + ' ' + base_b3); print('patch ' + PATCH)
