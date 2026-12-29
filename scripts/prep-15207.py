#!/usr/bin/env python3
"""Round 15207 (w15): the "B = end" chip sets the end of a device file whose length is known."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round15207-ab-end-chip-device-file.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-15207.py', 'scripts/patch-15207.py', 'scripts/land-15207.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

ANCHOR = '''    if (!curId || !(duration > 0)) { abLabel.textContent = T("Load a video and wait for its length first."); return; }'''
ADD = '''    /* Round 15207 (w15): this gated on curId, which a device file never has - measured with a 60 s file loaded and A at 5 s,
       the chip answered "Load a video and wait for its length first." and no loop started. A file whose element reports a
       length is a file whose end is known; the YouTube path still needs its video. */
    var lpvBE15207 = $("lpVideo");
    var beLocal15207 = !!(lpvBE15207 && !lpvBE15207.hidden && isFinite(lpvBE15207.duration) && lpvBE15207.duration > 0);
    if ((!curId && !beLocal15207) || !(duration > 0)) { abLabel.textContent = T("Load a video and wait for its length first."); return; }'''

base_ref = os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
page = run(['git', 'show', 'HEAD:index.html'])
base_b1 = B1_RE.search(page).group(0)
named = set(re.findall(r'app-\d+\.[0-9a-f]{10}\.js', page))
for f in sorted(os.listdir(cwd)):
    if re.fullmatch(r'app-\d+\.[0-9a-f]{10}\.js', f) and f not in named:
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
print('prep: the B = end chip reaches a device file in ' + base_b1)
subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 15207' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-15207.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 15207')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, PATCH, LAND, base_b1]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
