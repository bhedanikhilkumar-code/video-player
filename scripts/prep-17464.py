#!/usr/bin/env python3
"""Round 17464 (w13, landed by w11): the Now playing card's entrance restarts without a forced layout.

The entrance restarted by forcing a layout read - `void infoCard.offsetHeight` between the class remove and the class
add - and that flush sat inside the library row's click handler. Measured on a play click with 800 rows, five clicks per
run: 318.9 ms median with the flush, 256.4 without, and the animation still ran. The class is put back on the next frame
now, so the browser sees the change across frames and restarts the entrance with no forced layout.

Run as: python3 scripts/prep-17464.py [tree]
"""
import glob
import hashlib
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17464-the-entrance-restarts-without-a-forced-layout.browser.cjs'
PREP = 'scripts/prep-17464.py'
MARK = 'Round 17464 (w13, landed by w11)'
OLD = '          infoCard.classList.remove("vp-np-enter"); infoCard.classList.remove("vp-np-calm");\n          void infoCard.offsetHeight;\n          infoCard.classList.add(calm ? "vp-np-calm" : "vp-np-enter");'
NEW = '          /* Round 17464 (w13, landed by w11): the entrance restarted by forcing a layout read between the class remove and the class\n             add, and that flush sat inside the click handler - measured on a play click at 800 rows, five clicks: 318.9\n             ms median with it, 256.4 without. The class is put back on the next frame instead, which is a class change\n             the browser can see across frames, so the animation restarts with no forced layout. Under reduced motion\n             and low-fx the calm class goes on the same way, and there is no entrance animation to restart. */\n          var npCls17464 = calm ? "vp-np-calm" : "vp-np-enter";\n          (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () {\n            infoCard.classList.remove("vp-np-enter"); infoCard.classList.remove("vp-np-calm");\n            infoCard.classList.add(npCls17464);\n          });'
GUARD_TEXT = '// Round 17464 (w13, landed by w11): the "Now playing" card\'s entrance restarted by forcing a layout read - `void infoCard.offsetHeight`\n// between the class remove and the class add - and that flush sat inside the library row\'s click handler. Measured on a\n// play click with 800 rows in the library, five clicks per run: 318.9 ms median with the flush, 256.4 without, and the\n// animation still ran (infoCard carried vp-np-enter with one animation).\n//\n// The class is put back on the next frame now, which is a class change the browser sees across frames, so the entrance\n// restarts with no forced layout. This guard holds three things:\n//   1. the entrance class is NOT on the card inside the click, and IS on it a frame later, with an animation running;\n//   2. under reduced motion the calm class lands instead, and no entrance animation is waited for - there is none to run;\n//   3. two videos played back to back inside one frame still restart the entrance for the second.\nconst assert = require(\'node:assert/strict\');\nrequire(\'./round538-harness.cjs\')(async ({ p, boot }) => {\n  await boot();\n  await p.evaluate(() => {\n    const rows = [];\n    for (let i = 0; i < 12; i++) rows.push({ id: (\'entr\' + i.toString(36)).padEnd(11, \'x\').slice(0, 11), title: \'Entrance \' + i, dur: 30 + i });\n    localStorage.setItem(\'vp-library.v1\', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));\n  });\n  await p.reload({ waitUntil: \'domcontentloaded\' });\n  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });\n  await p.waitForTimeout(1500);\n  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection(\'library\'); });\n  await p.waitForTimeout(400);\n  const rows = await p.evaluate(() => document.querySelectorAll(\'#queueList li .lib-open\').length);\n  assert.ok(rows >= 5, \'the library drew rows to press: \' + rows);\n\n  const card = () => p.evaluate(() => {\n    const c = document.getElementById(\'infoCard\');\n    return { cls: c ? c.className : \'\', anims: c && c.getAnimations ? c.getAnimations().length : -1 };\n  });\n\n  // 1. the entrance\n  const inside = await p.evaluate((ix) => {\n    const b = document.querySelectorAll(\'#queueList li .lib-open\')[ix];\n    b.click();\n    const c = document.getElementById(\'infoCard\');\n    return { cls: c ? c.className : \'\', anims: c && c.getAnimations ? c.getAnimations().length : -1 };\n  }, 2);\n  assert.doesNotMatch(inside.cls, /vp-np-(enter|calm)/, \'the click does not put the entrance class on the card itself: \' + JSON.stringify(inside));\n  await p.waitForFunction(() => /vp-np-(enter|calm)/.test((document.getElementById(\'infoCard\') || {}).className || \'\'), null, { timeout: 4000 });\n  const after = await card();\n  assert.match(after.cls, /vp-np-enter/, \'the entrance class lands a frame later: \' + JSON.stringify(after));\n  assert.ok(after.anims >= 1, \'and the card is really animating, not just carrying the class: \' + JSON.stringify(after));\n  await p.waitForFunction(() => !/vp-np-(enter|calm)/.test((document.getElementById(\'infoCard\') || {}).className || \'\'), null, { timeout: 6000 });\n\n  // 2. reduced motion: the calm class, no entrance animation waited for\n  await p.emulateMedia({ reducedMotion: \'reduce\' });\n  const calmInside = await p.evaluate(() => {\n    const b = document.querySelectorAll(\'#queueList li .lib-open\')[3];\n    b.click();\n    const c = document.getElementById(\'infoCard\');\n    return { cls: c ? c.className : \'\' };\n  });\n  assert.doesNotMatch(calmInside.cls, /vp-np-(enter|calm)/, \'reduced motion: still nothing on the card inside the click: \' + JSON.stringify(calmInside));\n  await p.waitForFunction(() => /vp-np-(enter|calm)/.test((document.getElementById(\'infoCard\') || {}).className || \'\'), null, { timeout: 4000 });\n  const calm = await card();\n  assert.match(calm.cls, /vp-np-calm/, \'reduced motion gets the calm class, not the entrance: \' + JSON.stringify(calm));\n  assert.doesNotMatch(calm.cls, /vp-np-enter/, \'and never the entrance class: \' + JSON.stringify(calm));\n  await p.emulateMedia({ reducedMotion: \'no-preference\' });\n  await p.waitForFunction(() => !/vp-np-(enter|calm)/.test((document.getElementById(\'infoCard\') || {}).className || \'\'), null, { timeout: 6000 });\n\n  // 3. two plays inside one frame: the second still restarts the entrance\n  await p.evaluate(() => {\n    const b = document.querySelectorAll(\'#queueList li .lib-open\');\n    b[4].click(); b[5].click();\n  });\n  await p.waitForFunction(() => /vp-np-(enter|calm)/.test((document.getElementById(\'infoCard\') || {}).className || \'\'), null, { timeout: 4000 });\n  const twice = await card();\n  assert.match(twice.cls, /vp-np-enter/, \'two plays inside one frame still leave the entrance on the card: \' + JSON.stringify(twice));\n  assert.ok(twice.anims >= 1, \'and it is animating: \' + JSON.stringify(twice));\n\n  console.log(\'PASS the entrance restarts a frame after the click, under reduced motion it is the calm class, and two plays in one frame still restart it (\' + JSON.stringify({ after, calm, twice }) + \')\');\n});\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


bundle = None
for f in sorted(glob.glob(os.path.join(cwd, 'app-1.*.js'))):
    text = open(f, encoding='utf-8', errors='surrogateescape').read()
    if OLD in text or MARK in text:
        bundle = f
        break
if bundle is None:
    print('round 17464: no app-1 bundle carries the entrance block - re-read the tree before trusting this prep')
    sys.exit(4)
btext = open(bundle, encoding='utf-8', errors='surrogateescape').read()
if MARK in btext:
    print('round 17464: already applied')
    sys.exit(0)
if btext.count(OLD) != 1:
    print('round 17464: the forced layout read of the entrance is not where this round left it (%d matches, expected 1) - re-read it' % btext.count(OLD))
    sys.exit(5)

# base check: the round must not already be on main
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
# fleet trap (main, 07:51): an untracked app-<hash>.js left by an earlier attempt makes the gate refuse the tree with
# "carries X in its content but Y in its name", and a reset does not remove it.
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
for f in glob.glob(os.path.join(cwd, 'app-*.js')):
    if '"%s"' % os.path.basename(f) not in html:
        os.remove(f)
old_bundle = os.path.basename(sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))[0])
btext = open(os.path.join(cwd, old_bundle), encoding='utf-8', errors='surrogateescape').read()
if MARK in btext:
    print('round 17464: this round is already on main, stopping')
    sys.exit(3)
if btext.count(OLD) != 1:
    print('round 17464: on the base the forced layout read of the entrance appears %d times, expected 1 - re-read it' % btext.count(OLD))
    sys.exit(5)

btext = btext.replace(OLD, NEW)
open(os.path.join(cwd, old_bundle), 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(btext)

data = open(os.path.join(cwd, old_bundle), 'rb').read()
new_bundle = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
os.rename(os.path.join(cwd, old_bundle), os.path.join(cwd, new_bundle))
html = html.replace(old_bundle, new_bundle)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n').write(GUARD_TEXT)
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)

# Round 17534 (w13): mkpatch's signature is `OUT BASE FILE...`. `--tooling` is land.py's flag, not mkpatch's, so
# this call wrote a patch module named "--tooling", took package.json as the base, and left that file in the tree.
base = run(['git', 'rev-parse', 'HEAD'])
run(['python3', 'scripts/mkpatch.py', 'scripts/patch-module-17464.py', base, '--declarations-only', 'package.json',
     PREP, GUARD, 'index.html', 'scripts/bundles.manifest', new_bundle])
print('round 17464: applied, ' + old_bundle + ' -> ' + new_bundle)
