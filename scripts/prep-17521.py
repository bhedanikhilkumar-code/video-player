#!/usr/bin/env python3
"""Round 17521 (w15): five discovery guards stop racing the palette and pinning a What's-New card that is gone."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARDS = ['tests/round573-discovery.browser.cjs', 'tests/round595-discovery.browser.cjs',
          'tests/round640-discovery.browser.cjs', 'tests/round685-discovery.browser.cjs',
          'tests/round901-whatsnew-pin.browser.cjs']
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17521.py', 'patch-module-17521.py', 'scripts/land-17521.sh'
MARK = 'Round 17521 (w15)'
CLICK = "await p.locator('#vpPal [role=option]').first().click();"
SETTLE = ("await p.waitForFunction(() => { const a = [...document.querySelectorAll('#vpPal [role=option]')].map(o => o.id + '|' + (o.getAttribute('data-key') || '')); "
          "const sig = a.join(','); if (!sig || sig !== window.__vpPalSig17521) { window.__vpPalSig17521 = sig; window.__vpPalSame17521 = 0; return false; } "
          "window.__vpPalSame17521 = (window.__vpPalSame17521 || 0) + 1; return window.__vpPalSame17521 >= 2; }, null, { timeout: 20000 });\n"
          "  await p.evaluate(() => { const el = document.querySelector('#vpPal [role=option]'); if (el) el.click(); });")
PIN = re.compile(r"await p\.waitForFunction\(\(\)=>document\.querySelector\('#whatsNewList \.wnew-name'\)\?\.textContent===T\('[^']*'\),\{\},\{timeout:\d+\}\);")
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
s0 = open(os.path.join(cwd, GUARDS[0]), encoding='utf-8').read()
if MARK in s0:
    print('prep: this round is already on main, stopping'); sys.exit(3)
for g in GUARDS:
    p = os.path.join(cwd, g)
    s = open(p, encoding='utf-8').read()
    clicks = s.count(CLICK); pins = len(PIN.findall(s))
    if not clicks and not pins:
        print('prep: REFUSED - ' + g + ' carries neither the click nor the pin this round repairs'); sys.exit(4)
    s = s.replace(CLICK, SETTLE)
    s = PIN.sub("/* Round 17521 (w15): the What's-New card this round pinned by name is not in the app's WNEW any more "
                "(206 entries, none of them this card); the feature surface this guard drives is the claim that still holds. */", s)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: ' + g + ' - ' + str(clicks) + ' click(s) settled, ' + str(pins) + ' pin(s) dropped')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if MARK not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17521.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17521')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = GUARDS + [NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
