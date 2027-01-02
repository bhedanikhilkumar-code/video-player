#!/usr/bin/env python3
"""Round 17484 (w13): a library row answers before the page scrolls to the player.

The library row's click handler ran the smooth scroll to the player itself, so the row's own answer - the current
marker and the equalizer bars - waited for the browser to finish scrolling. Measured with 800 rows in the library, five
consecutive row clicks: the handler took 252.6-449.3 ms, median 273.2, and scrollIntoView was 170-270 ms of self time
inside it. The scroll is scheduled for the next frame now: the click returns and paints first, and the scroll follows.

Run as: python3 scripts/prep-17484.py [tree]
"""
import glob
import hashlib
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17484-the-row-answers-before-the-page-scrolls.browser.cjs'
PREP = 'scripts/prep-17484.py'
MARK = 'Round 17484 (w13)'
OLD = '      if (frameBox.scrollIntoView) frameBox.scrollIntoView({ behavior: window.vpReducedMotion() ? "auto" : "smooth", block: "center" });'
NEW = '      /* Round 17484 (w13): the scroll ran inside the click handler, so the row\'s own answer - the current marker, the\n         equalizer bars - waited for the browser to finish it. Measured on a play click at 800 rows, five clicks: handler\n         252.6-449.3 ms, median 273.2, with scrollIntoView 170-270 ms of self time inside it. It runs on the next frame\n         now: the click returns and paints first, and the scroll follows by one frame. */\n      if (frameBox.scrollIntoView) {\n        var fb17484 = frameBox, beh17484 = window.vpReducedMotion() ? "auto" : "smooth";\n        (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () {\n          try { fb17484.scrollIntoView({ behavior: beh17484, block: "center" }); } catch (e) {}\n        });\n      }'
GUARD_TEXT = "// Round 17484 (w13): a library row's click answered after the page had finished scrolling to the player. The handler ran\n// the smooth scroll itself, so the row's own response - the current marker and the equalizer bars - waited for the\n// browser to finish it. Measured on a play click with 800 rows in the library, five clicks: the handler took 252.6 to\n// 449.3 ms, median 273.2, and scrollIntoView was 170-270 ms of self time inside it. The scroll is scheduled for the next\n// frame now, so the click returns and paints first.\n//\n// This guard holds the order, not a stopwatch: the scroll must not happen inside the click handler, and it must still\n// happen - a scroll that was simply dropped would pass an order check on its own.\nconst assert = require('node:assert/strict');\nrequire('./round538-harness.cjs')(async ({ p, boot, files }) => {\n  await boot();\n  // A library to click in: the rows are what a person presses.\n  await p.evaluate(() => {\n    const rows = [];\n    for (let i = 0; i < 12; i++) rows.push({ id: ('guard' + i.toString(36)).padEnd(11, 'x').slice(0, 11), title: 'Row ' + i, dur: 30 + i });\n    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));\n  });\n  await p.reload({ waitUntil: 'domcontentloaded' });\n  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });\n  await p.waitForTimeout(1200);\n  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });\n  await p.waitForTimeout(400);\n\n  // Every scroll the page asks for, and whether it was asked for inside the click.\n  await p.evaluate(() => {\n    window.__scrolls = [];\n    window.__inClick = false;\n    const orig = Element.prototype.scrollIntoView;\n    Element.prototype.scrollIntoView = function () {\n      window.__scrolls.push({ inClick: window.__inClick === true, at: Math.round(performance.now()), id: this.id || this.className || this.nodeName });\n      return orig.apply(this, arguments);\n    };\n  });\n\n  const rows = await p.evaluate(() => document.querySelectorAll('#queueList li .lib-open').length);\n  assert.ok(rows >= 5, 'the library drew rows to press: ' + rows);\n\n  const clicked = await p.evaluate(() => {\n    const btn = document.querySelectorAll('#queueList li .lib-open')[2];\n    const li = btn.closest('li');\n    window.__inClick = true;\n    const t = performance.now();\n    btn.click();\n    const handlerMs = Math.round((performance.now() - t) * 10) / 10;\n    window.__inClick = false;\n    return { handlerMs, current: li.classList.contains('is-current') || !!li.querySelector('.row-eq') };\n  });\n\n  // The click is over. Nothing may have scrolled inside it.\n  const inside = await p.evaluate(() => window.__scrolls.filter((s) => s.inClick).length);\n  assert.equal(inside, 0, 'the click handler does not scroll the page itself: ' + JSON.stringify(await p.evaluate(() => window.__scrolls)));\n  assert.ok(clicked.handlerMs < 200, 'the row answers without waiting for the page to scroll (handler ' + clicked.handlerMs + ' ms, base 252.6-449.3)');\n\n  // And the scroll still happens, a frame later, to the player.\n  await p.waitForFunction(() => window.__scrolls.length > 0, null, { timeout: 5000 });\n  // A smooth scroll is animated: the target is the element the page asked to scroll, and it has to land on screen.\n  const target = await p.evaluate(() => window.__scrolls[0].id);\n  try {\n    await p.waitForFunction((id) => {\n      const v = document.getElementById(id) || document.getElementsByClassName(id)[0];\n      if (!v) return false;\n      const r = v.getBoundingClientRect();\n      return r.top < window.innerHeight && r.bottom > 0;\n    }, target, { timeout: 6000 });\n  } catch (e) {}\n  const after = await p.evaluate((id) => {\n    const v = document.getElementById(id) || document.getElementsByClassName(id)[0];\n    const r = v ? v.getBoundingClientRect() : null;\n    return { scrolls: window.__scrolls.length, target: id, top: r ? Math.round(r.top) : null, inView: !!(r && r.top < window.innerHeight && r.bottom > 0) };\n  }, target);\n  assert.ok(after.scrolls > 0, 'the page still scrolls to the player, one frame later: ' + JSON.stringify(after));\n  assert.equal(after.inView, true, 'and the player is on screen afterwards: ' + JSON.stringify(after));\n  console.log('PASS a row answers before the page scrolls, and the scroll still lands on the player (' + JSON.stringify({ handlerMs: clicked.handlerMs, after }) + ')');\n});\n"


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


bundle = None
for f in sorted(glob.glob(os.path.join(cwd, 'app-1.*.js'))):
    text = open(f, encoding='utf-8', errors='surrogateescape').read()
    if OLD in text or MARK in text:
        bundle = f
        break
if bundle is None:
    print('round 17484: no app-1 bundle carries the row handler - re-read the tree before trusting this prep')
    sys.exit(4)
btext = open(bundle, encoding='utf-8', errors='surrogateescape').read()
if MARK in btext:
    print('round 17484: already applied')
    sys.exit(0)
if btext.count(OLD) != 5:
    print('round 17484: the row handler is not where this round left it (%d matches, expected 5) - re-read it' % btext.count(OLD))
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
    print('round 17484: this round is already on main, stopping')
    sys.exit(3)
if btext.count(OLD) != 5:
    print('round 17484: on the base the row handler appears %d times, expected 5 - re-read it' % btext.count(OLD))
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
run(['python3', 'scripts/mkpatch.py', 'scripts/patch-module-17484.py', base, '--declarations-only', 'package.json',
     PREP, GUARD, 'index.html', 'scripts/bundles.manifest', new_bundle])
print('round 17484: applied, ' + old_bundle + ' -> ' + new_bundle)
