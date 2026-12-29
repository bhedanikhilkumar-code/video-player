#!/usr/bin/env python3
"""Round 14794 (w15): the A-B rest must not undo a pause it did not make. Staged for the next landing window."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round14794-rest-keeps-a-foreign-pause.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-14794.py', 'scripts/patch-14794.py', 'scripts/land-14794.sh'
B1_RE, B3_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js'), re.compile(r'app-3\.[0-9a-f]{10}\.js')

ANCHOR = '''        if (vid.currentTime < rB14681 - 1.5) return;
        vid.currentTime = rA14681; localPlay(); loopText();'''
ADD = '''        if (vid.currentTime < rB14681 - 1.5) return;
        /* Round 14794 (w15): this resume could not tell the rest's own pause from a pause somebody else made, so a sleep
           timer that fired during a rest had the file started again three seconds later - measured at 5.97 s and playing
           after the timer had said paused. The timer sets __vpSleepStopped300 for exactly this question, and a pause that
           stopped playback is not a pause to undo. */
        if (window.__vpSleepStopped300) return;
        vid.currentTime = rA14681; localPlay(); loopText();'''

want_version = None
base_ref = os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)

page = run(['git', 'show', 'HEAD:index.html'])
base_b3 = B3_RE.search(page).group(0)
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

edit(base_b3, [(ANCHOR, ADD)])
print('prep: the rest keeps a pause it did not make in ' + base_b3)
subprocess.run(['node', 'scripts/vp-relink.cjs', base_b3], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b3 = B3_RE.search(page).group(0)
print('prep: index.html names ' + new_b3)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 14794' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-14794.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 14794')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b3, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, PATCH, LAND, base_b3]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b3 if base_b3 != new_b3 else '')); print('patch ' + PATCH)
