#!/usr/bin/env python3
"""Round 14904 (w15): the Clear map chip keeps the map when the store refuses the write."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round14904-watch-map-clear-refused.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-14904.py', 'scripts/patch-14904.py', 'scripts/land-14904.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

ANCHOR = '''    clr.addEventListener("click", function () {
      if (!curId) return;
      wmapSeen = new Array(101).join("0");
      vmemRec({ seen: null });
      wmapPaint();
      toast(T("Watch map cleared - it starts fresh from now."));
      paint316();
    });'''
ADD = '''    clr.addEventListener("click", function () {
      if (!curId) return;
      /* Round 14904 (w15): this chip emptied the map, threw away the store write's verdict, and said "Watch map cleared" -
         measured with the write refused: the store still held the seen parts and the chip left as if the map had been
         cleared, so the map came back on the next load after the app said it was gone. vmemRec returns vmemSave's verdict
         (round 14753); a refused write keeps the map on screen and says so. */
      var before14904 = wmapSeen;
      wmapSeen = new Array(101).join("0");
      if (vmemRec({ seen: null }) === false) {
        wmapSeen = before14904;
        wmapPaint(); paint316();
        if (typeof window.toastFail9064 === "function") window.toastFail9064(T("Could not save - the browser would not store it. Free some space or allow storage for this site, then try again."));
        return;
      }
      wmapPaint();
      toast(T("Watch map cleared - it starts fresh from now."));
      paint316();
    });'''

base_ref = os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
page = run(['git', 'show', 'HEAD:index.html'])
base_b1 = B1_RE.search(page).group(0)
named_bundles = set(re.findall(r'app-\d+\.[0-9a-f]{10}\.js', page))
for f in sorted(os.listdir(cwd)):
    if re.fullmatch(r'app-\d+\.[0-9a-f]{10}\.js', f) and f not in named_bundles:
        os.remove(os.path.join(cwd, f)); print('prep: removed the bundle index.html does not name: ' + f)

def edit(name, pairs):
    p = os.path.join(cwd, name)
    s = open(p, encoding='utf-8').read()
    for anchor, add in pairs:
        if add in s:
            continue
        if s.count(anchor) != 1:
            if any(l.strip() and l.strip() in s for l in add.split('\n')):
                continue
            raise SystemExit('prep: an anchor is in %s %d times, expected 1: %r' % (name, s.count(anchor), anchor[:70]))
        s = s.replace(anchor, add, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)

edit(base_b1, [(ANCHOR, ADD)])
print('prep: Clear map keeps the map when the write is refused in ' + base_b1)
subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 14904' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-14904.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 14904')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, PATCH, LAND, base_b1]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
