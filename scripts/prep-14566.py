#!/usr/bin/env python3
"""Round 14566 (w15): re-apply the device-file Mute fix onto the tree it is given and print the plan land.py's --prep reads."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
N = '14566'
GUARD = 'tests/round%s-device-file-mute.browser.cjs' % N
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-%s.py' % N, 'scripts/patch-%s.py' % N, 'scripts/land-%s.sh' % N
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')
ANCHOR = '''  muteBtn.addEventListener("click", function () { send(muted ? "unMute" : "mute"); });
'''
ADD = '''  /* Round 14566 (w15): the Mute chip sent mute/unMute to the YouTube iframe and nothing else, so with a file from the device it
     did nothing at all - measured: volume 1 and muted false before and after a click, and the label still said "Mute". The
     keyboard m already mutes a local video, so the chip asks the same element now and paints its own label from it. */
  muteBtn.addEventListener("click", function () {
    var lpvMute = $("lpVideo");
    if (lpvMute && !lpvMute.hidden && lpvMute.readyState > 0) {
      lpvMute.muted = !lpvMute.muted;
      muteBtn.textContent = lpvMute.muted ? T("\\ud83d\\udd07 Unmute") : T("\\ud83d\\udd0a Mute");
      muteBtn.setAttribute("aria-pressed", String(lpvMute.muted));
      if (window.__ccMuteOn) window.__ccMuteOn(lpvMute.muted);
      return;
    }
    send(muted ? "unMute" : "mute");
  });
'''
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
p = os.path.join(cwd, base_bundle)
s = open(p, encoding='utf-8').read()
if s.count(ANCHOR) != 1:
    raise SystemExit('prep: the mute-button anchor is in %s %d times, expected 1' % (base_bundle, s.count(ANCHOR)))
open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(ANCHOR, ADD, 1))
subprocess.run(['node', '--check', p], cwd=cwd, check=True)
print('prep: the Mute chip reaches the device file in ' + base_bundle)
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
if '## Round %s' % N not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-%s.md' % N), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round ' + N)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)
files = ['index.html', new_bundle, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, PATCH, LAND, 'package.json']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [base_bundle], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + base_bundle); print('patch ' + PATCH)
