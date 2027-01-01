#!/usr/bin/env python3
"""Round 17441 (w15): the WAV discovery guard stops pinning a What's-New card that no longer exists."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round699-discovery.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17441.py', 'patch-module-17441.py', 'scripts/land-17441.sh'
MARK = 'w15 repair (guard triage): this waited 60 s for a What'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
s = open(os.path.join(cwd, G), encoding='utf-8').read()
if MARK in s:
    print('prep: this round is already on main, stopping'); sys.exit(3)
OLD = "await p.waitForFunction(()=>document.querySelector('#whatsNewList .wnew-name')?.textContent===T('WAV paired stereo atom-coatom blocks'),{},{timeout:60000});"
if s.count(OLD) != 1:
    print('prep: REFUSED - the dead What is new pin is not where this round expects it'); sys.exit(4)
NEW = """/* w15 repair (guard triage): this waited 60 s for a What's-New card named T('WAV paired stereo atom-coatom blocks'), and no entry in the app's WNEW data carries that name any more - the list is wnewOrder3285().slice(0,10), so a card that does exist can also rotate out of the ten rendered rows. Measured on main: 210 entries, the only WAV names are \"Waveform seek bar\" and \"Shift-drag a loop on the waveform\", the first sorting to 187 of 210. The round's claim is the WAV discovery itself, which the line above already checks; the ten-row cap is checked below. */"""
s = s.replace(OLD, NEW, 1)
C_OLD = "assert.equal(await p.locator('#whatsNewList > li').count(),10);"
if s.count(C_OLD) != 1:
    print('prep: REFUSED - the ten-row count is not where this round expects it'); sys.exit(5)
s = s.replace(C_OLD, "assert.equal(await p.locator('#whatsNewList > li').count(),10,'the What is new card lists its ten rows');", 1)
CL_OLD = "await p.locator('#vpPal [role=option]').first().click();"
CL_NEW = """await p.waitForFunction(() => { const a = [...document.querySelectorAll('#vpPal [role=option]')].map(o => o.id + '|' + (o.getAttribute('data-key') || '')); const sig = a.join(','); if (!sig || sig !== window.__vpPalSig699) { window.__vpPalSig699 = sig; window.__vpPalSame699 = 0; return false; } window.__vpPalSame699 = (window.__vpPalSame699 || 0) + 1; return window.__vpPalSame699 >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const el = document.querySelector('#vpPal [role=option]'); if (el) el.click(); });"""
if CL_OLD in s:
    n = s.count(CL_OLD)
    s = s.replace(CL_OLD, CL_NEW); print('prep: the palette option is clicked by its key, after the list settles (' + str(n) + ' places)')
elif '#vpPal [role=option]' not in s and 'querySelectorAll(\'#vpPal' not in s:
    print('prep: REFUSED - the palette click is not where this round expects it'); sys.exit(6)

P_OLD = "console.log('PASS WAV paired stereo atom-coatom blocks finder translated no-file guidance, interval grading finder opens real card, translated latest What is new/cap10');"
if s.count(P_OLD) == 1:
    s = s.replace(P_OLD, "console.log('PASS WAV paired stereo atom-coatom blocks finder translated no-file guidance, interval grading finder opens real card, the What is new card lists its ten rows');", 1)
open(os.path.join(cwd, G), 'w', encoding='utf-8', newline='\n').write(s); print('prep: the dead What is new pin is gone')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if MARK not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17441.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17441')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = [G, NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
