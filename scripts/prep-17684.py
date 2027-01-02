#!/usr/bin/env python3
"""Round 17684 (w15): four stale guards repaired, one retired - and the /tmp clip two guards assumed."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
STAGE = '.w15-17684'
COPIES = ['round3216-clip-batch-during-single.browser.cjs', 'local-fixture.cjs',
          'round17056-the-lyrics-hint-answers-in-the-chosen-language.browser.cjs',
          'round17090-the-now-playing-line-answers-in-the-chosen-language.browser.cjs',
          'round3464-channel-entries-unbreakable.browser.cjs',
          'round3343-bottom-cards-stack.browser.cjs']
DEAD = 'tests/round16902-the-second-boot-scan-waits-for-first-paint.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17684.py', 'patch-module-17684.py', 'scripts/land-17684.sh'
MARK = 'Round 17684 (w15)'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if MARK in note:
    print('prep: this round is already on main, stopping'); sys.exit(3)
for name in COPIES:
    src = os.path.join(cwd, STAGE, name)
    if not os.path.exists(src):
        print('prep: REFUSED - staged copy missing: ' + name); sys.exit(4)
    dst = os.path.join(cwd, 'tests', name)
    open(dst, 'w', encoding='utf-8', newline='\n').write(open(src, encoding='utf-8').read())
    print('prep: wrote tests/' + name)
if not os.path.exists(os.path.join(cwd, DEAD)):
    print('prep: REFUSED - the guard this round retires is not on main: ' + DEAD); sys.exit(5)
os.remove(os.path.join(cwd, DEAD)); print('prep: retired ' + DEAD)
note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17684.md'), encoding='utf-8').read()
open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17684')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = ['tests/' + n for n in COPIES] + [NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [DEAD], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + DEAD); print('patch ' + PATCH)

# Fleet rule: if this prep ever leaves tests/fixtures read-only, land.py's re-apply reset inside the lock
# would fail with "unable to create file tests/fixtures/...: Permission denied". Make them writable again.
_fx = os.path.join(cwd, 'tests', 'fixtures')
if os.path.isdir(_fx):
    subprocess.run(['chmod', '-R', 'u+w', _fx], cwd=cwd)
