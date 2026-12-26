#!/usr/bin/env python3
"""Round 14574 (w15): re-apply the local volume-slider fix onto the tree it is given and print the plan land.py's --prep reads."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round14574-volume-slider-local.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-14574.py', 'scripts/patch-14574.py', 'scripts/land-14574.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')
ANCHOR = '''    if (fadeActive) fadeStop(false);
    send("setVolume", [effVol()]);
    if (v > 0 && muted) send("unMute");
'''
ADD = '''    if (fadeActive) fadeStop(false);
    /* Round 14574 (w15): this handler saved the preference and sent setVolume to the YouTube iframe, so with a file from the
       device the slider moved, the store recorded the new level, and the element stayed at volume 1 - measured at 40, 0 and
       25 with the element at 1 every time, while the one-tap volume chips do reach it. The slider asks the element now. */
    var lpvVol = $("lpVideo");
    if (lpvVol && !lpvVol.hidden && lpvVol.readyState > 0) {
      lpvVol.volume = Math.max(0, Math.min(1, v / 100));
      if (v > 0 && lpvVol.muted) lpvVol.muted = false;
    }
    send("setVolume", [effVol()]);
    if (v > 0 && muted) send("unMute");
'''
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
p = os.path.join(cwd, base_bundle)
s = open(p, encoding='utf-8').read()
if s.count(ANCHOR) != 1:
    raise SystemExit('prep: the volume anchor is in %s %d times, expected 1' % (base_bundle, s.count(ANCHOR)))
open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(ANCHOR, ADD, 1))
subprocess.run(['node', '--check', p], cwd=cwd, check=True)
print('prep: the volume slider reaches the device file in ' + base_bundle)
for f in sorted(os.listdir(cwd)):
    if BUNDLE_RE.fullmatch(f) and f != base_bundle:
        os.remove(os.path.join(cwd, f)); print('prep: removed the bundle index.html does not name: ' + f)
subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=cwd, check=True, capture_output=True)
new_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)
print('prep: index.html names ' + new_bundle)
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
if '## Round 14574' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-14574.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 14574')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)
files = ['index.html', new_bundle, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, PATCH, LAND, 'package.json']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [base_bundle], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + base_bundle); print('patch ' + PATCH)
