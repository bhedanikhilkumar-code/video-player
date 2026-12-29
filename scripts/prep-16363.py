#!/usr/bin/env python3
"""Round 16363 (w15): the queue press says it is looking while it looks."""
import os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round16349-the-queue-press-says-it-is-looking.browser.cjs'
STAGED = '.w15-guard-16349.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16363.py', 'patch-module-16363.py', 'scripts/land-16363.sh'
B2_RE = re.compile(r'app-2\.[0-9a-f]{10}\.js')

MARK1 = '    if (Q.length >= DL_CAP) return showErr(qFullMsg());'
ADD1 = MARK1 + '''
    /* Round 16363 (w15): the press looks each link up before it queues a row, and a lookup that cannot leave the phone takes
       until the batch's own thirty-second deadline to give up - measured: sixteen to thirty-six seconds in which the card did
       not change at all, so the button read as dead. The card says it is looking, in the sentence the single-link flow already
       uses, and puts the line back when the batch ends. */
    var looking16349 = T("Looking up formats..."), statusBefore16349 = statusEl.textContent;
    statusEl.textContent = looking16349;'''
MARK2 = '    function bulkDone13968() {'
ADD2 = MARK2 + '''
      /* Round 16363 (w15): the batch is over - if nothing else has written the line since the press, the card goes back to
         what it said before it, so "Looking up formats..." never stays over a finished batch. */
      if (statusEl.textContent === looking16349) statusEl.textContent = statusBefore16349;'''

base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
page = run(['git', 'show', 'HEAD:index.html'])
base_b2 = B2_RE.search(page).group(0)
named = set(re.findall(r'app-\d+\.[0-9a-f]{10}\.js', page))
for f in sorted(os.listdir(cwd)):
    if re.fullmatch(r'app-\d+\.[0-9a-f]{10}\.js', f) and f not in named:
        os.remove(os.path.join(cwd, f)); print('prep: removed the bundle index.html does not name: ' + f)

p = os.path.join(cwd, base_b2)
s = open(p, encoding='utf-8').read()
if 'looking16349' in s:
    print('prep: the press already says it is looking')
else:
    for mark, add, name in ((MARK1, ADD1, 'press'), (MARK2, ADD2, 'batch end')):
        n = s.count(mark)
        if n != 1:
            raise SystemExit('prep: the %s anchor appears %d times, expected 1' % (name, n))
        s = s.replace(mark, add, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: the press says it is looking in ' + base_b2)
subprocess.run(['node', '--check', p], cwd=cwd, check=True)

shutil.copyfile(os.path.join(cwd, STAGED), os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)
print('prep: the guard is in place')

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b2], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b2 = B2_RE.search(page).group(0)
print('prep: index.html names ' + new_b2)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16363' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16363.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16363')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b2, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, LAND, base_b2]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b2 if base_b2 != new_b2 else '')); print('patch ' + PATCH)
