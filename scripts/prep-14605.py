#!/usr/bin/env python3
"""Round 14605 (w15): re-apply the A-B repeat's device-file loop onto the tree it is given and print the plan land.py's --prep reads."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round14605-ab-loop-local.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-14605.py', 'scripts/patch-14605.py', 'scripts/land-14605.sh'
B1_RE, B3_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js'), re.compile(r'app-3\.[0-9a-f]{10}\.js')

ANCHOR_VAR = '  var curTime = 0, curId = null, abA = null, abB = null, abEnabled = true;'
ADD_VAR = ANCHOR_VAR + '''
  // Round 14605 (w15): the last A-B pair handed to the device-file loop engine, so a repaint does not seek back to A
  // every time updateAB() runs for some other reason.
  var abLocalSent14605 = null;'''

ANCHOR_TOGGLE = '    aBtn.classList.toggle("active", abA != null);'
ADD_TOGGLE = ANCHOR_TOGGLE + '''
    /* Round 14605 (w15): A-B spoke only to the YouTube iframe. With a file from the device the readout said
       "Repeating 0:05 to 0:08" and playback ignored it - measured: A at 5 s and B at 8 s through #aBtn and #bBtn, then
       played from 8 s, and the element reached 12.21 s in four seconds and never came back to 5. The page already
       carries a device-file loop engine for the practice loops (round 8857), so this hands it the same pair instead of
       writing a second one, and stops it again when the pair is cleared or the repeat is switched off. */
    var lpvAB14605 = document.getElementById("lpVideo");
    var onDevice14605 = !curId && lpvAB14605 && !lpvAB14605.hidden;
    var want14605 = (onDevice14605 && abEnabled && abA != null && abB != null) ? abA + "|" + abB : null;
    if (want14605 !== abLocalSent14605) {
      if (want14605 && typeof window.__vpSetLocalLoop8857 === "function") {
        window.__vpSetLocalLoop8857(abA, abB);
        abLocalSent14605 = want14605;
      } else if (want14605 === null && abLocalSent14605 !== null && typeof window.__vpClearLocalLoop8857 === "function") {
        window.__vpClearLocalLoop8857();
        abLocalSent14605 = null;
      }
    }'''

ANCHOR_CLEAR = '  function clearAB() { abA = null; abB = null; abEnabled = true;'
ADD_CLEAR = '''  /* Round 14605 (w15): a loop set on one device file is not a loop on the next one. The A-B pair lives in this closure
     and the file is loaded in another bundle, so the panel keeps the pair across a file change unless it clears it here. */
  (function () {
    var lpvNew14605 = document.getElementById("lpVideo");
    if (!lpvNew14605) return;
    ["loadstart", "emptied"].forEach(function (ev) {
      lpvNew14605.addEventListener(ev, function () { if (abA != null || abB != null) clearAB(); });
    });
  })();
''' + ANCHOR_CLEAR

ANCHOR_A3 = '  window.__vpSetLocalLoop8857 = function (a, b) { loopA = a; loopB = b; lpLoopCount = 0; loopText(); try { vid.currentTime = a; } catch (e) {} localPlay(); };'
ADD_A3 = ANCHOR_A3 + '''
  // Round 14605 (w15): the A-B panel can start a device-file loop now, so it needs the way to stop one - the practice
  // loop's own reset, not a second engine.
  window.__vpClearLocalLoop8857 = function () { resetLocalLoop(); };'''

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
page = run(['git', 'show', 'HEAD:index.html'])
base_b1 = B1_RE.search(page).group(0)
base_b3 = B3_RE.search(page).group(0)
# A prep re-run finds the previous run's renamed bundles in the tree: index.html was reset to main and no longer names
# them, so vp-relink refuses the tree. They are the previous run's leftovers, not another lane's work.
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

edit(base_b1, [(ANCHOR_VAR, ADD_VAR), (ANCHOR_TOGGLE, ADD_TOGGLE), (ANCHOR_CLEAR, ADD_CLEAR)])
print('prep: the A-B panel reaches the device-file loop engine in ' + base_b1)
edit(base_b3, [(ANCHOR_A3, ADD_A3)])
print('prep: the device-file loop engine can be stopped from the A-B panel in ' + base_b3)

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True)
subprocess.run(['node', 'scripts/vp-relink.cjs', base_b3], cwd=cwd, check=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0); new_b3 = B3_RE.search(page).group(0)
print('prep: index.html names ' + new_b1 + ' and ' + new_b3)

PKG = 'package.json'
pkg = open(os.path.join(cwd, PKG), encoding='utf-8').read()
mv = re.search(r'"version":\s*"(\d+)\.(\d+)\.(\d+)"', pkg)
if not mv:
    raise SystemExit('prep: package.json carries no version to bump')
maj, mi = int(mv.group(1)), int(mv.group(2)) + 1
if mi > 9:
    maj, mi = maj + 1, 0
version = '%d.%d.0' % (maj, mi)
pkg2 = re.sub(r'("version":\s*")\d+\.\d+\.\d+(")', lambda m: m.group(1) + version + m.group(2), pkg, count=1)
if pkg2 != pkg:
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg2)
print('prep: package.json carries ' + version)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 14605' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-14605.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 14605')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, new_b3, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, PATCH, LAND, 'package.json', base_b1, base_b3]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + base_b1 + ' ' + base_b3); print('patch ' + PATCH)
