#!/usr/bin/env python3
"""Round 17502 (worker 8): the mini dock's Next and Previous chips need a queue to step into, not a queue to stand in.

miniQueueBtns (Round 325) shows the two chips only when lib.queue.length > 1 AND the playing video is already in the
queue. So a person playing a link with two or three videos queued gets no step chips at all, although the dock's own
up-next chip is on screen beside them and a press on the hidden chip really moves the player to the queued video.
Measured on a phone at 390x844 with a link playing and two videos queued: #miniNext and #miniPrev rect 0x0,
checkVisibility false, and the same press moved the video.

The chips are shown whenever there is a queue to step into: more than one video, or one video that is not the one
playing. An empty queue still hides them, and so does a queue of one that is already playing.

Run as: python3 scripts/prep-17502.py [tree]
"""
import glob
import hashlib
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17502-dock-step-chips-need-a-queue-to-step-into.browser.cjs'
PREP = 'scripts/prep-17502.py'
MARK = 'Round 17502 (worker 8)'
OLD = '    var show = lib.queue.length > 1 && (qPos >= 0 || !!(curId && findIn(lib.queue, curId) >= 0));\n    miniPrevB.hidden = !show; miniNextB.hidden = !show;'
NEW = '    /* Round 17502 (worker 8): the chips asked the queue for a place before it had one. Measured on a phone at\n       390x844 with a link playing and two videos queued: #miniNext and #miniPrev were hidden - rect 0x0,\n       checkVisibility false - while a press on the hidden next chip moved the player to the queued video, and the dock\n       showed its own up-next chip beside them. Next is shown whenever there is a queue to step into: more than one\n       video, or one video that is not the one playing. Previous is shown only when the playing item is itself in the\n       queue, because that is the state it steps in: measured aaaa -> Next -> bbbb -> Next -> cccc -> Previous -> bbbb,\n       and with a link playing the same press moved nothing while the dock still said "Playing: <title>". An empty\n       queue hides both. */\n    var inQ = qPos >= 0 || !!(curId && findIn(lib.queue, curId) >= 0);\n    var show = lib.queue.length > 1 || (lib.queue.length >= 1 && !inQ);\n    miniNextB.hidden = !show; miniPrevB.hidden = !(show && inQ);'
GUARD_TEXT = '// Round 17502 (worker 8): the mini dock\'s step chips need a queue to step into, and each chip is shown only where it\n// does something. Measured on a phone at 390x844: with a link playing and two videos queued, #miniNext and #miniPrev\n// were hidden (rect 0x0, checkVisibility false) while a press on the hidden next chip moved the player to the queued\n// video, and the dock showed its own up-next chip beside them. Previous is a different case: with a link playing the\n// same press moved nothing and the dock still said "Playing: <title>", while with a queue item playing it steps.\n//\n// Four cases, so a fix cannot turn into "always show": an empty queue hides both; a link over a queue shows Next alone;\n// a playing queue item shows both, and Previous really steps; and Next\'s own rule is the one that made it visible in the\n// second case. Presses are mouse presses on each chip\'s own box, not el.click() from inside an evaluate.\nconst assert = require(\'node:assert/strict\');\nrequire(\'./round538-harness.cjs\')(async ({ p, origin }) => {\n  const fake = require(\'./fake-player-iframe.cjs\');\n  await fake.install(p);\n  await p.setViewportSize({ width: 390, height: 844 });\n\n  const open = async (cb) => {\n    await p.goto(origin + \'/?cb=\' + cb, { timeout: 30000, waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325);\n    await p.fill(\'#linkInput\', \'https://www.youtube.com/watch?v=aaaaaaaaaaa\');\n    await p.click(\'#loadBtn\', { noWaitAfter: true });\n    await p.waitForFunction(() => !!window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });\n    await p.waitForTimeout(500);\n  };\n  const dockUp = async () => {\n    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: \'instant\' }); window.dispatchEvent(new Event(\'scroll\')); });\n    await p.waitForFunction(() => document.getElementById(\'playerDock\').classList.contains(\'is-mini\'), null, { timeout: 30000 }).catch(() => {});\n    // The mini dock is the premise of every case below, so it is polled, not read once: a single read after the wait\n    // can land while the dock is still settling and turn a setup problem into a round failure.\n    const isMini = () => p.evaluate(() => document.getElementById(\'playerDock\').classList.contains(\'is-mini\'));\n    let up = await isMini();\n    for (let i = 0; !up && i < 15; i++) { await p.waitForTimeout(200); up = await isMini(); }\n    if (!up) { console.error(\'PREMISE-FAIL the mini dock did not engage within 3 s of the scroll - nothing measured\'); process.exit(2); }\n    await p.waitForTimeout(600);\n  };\n  const queueUp = async (id, want) => {\n    await p.fill(\'#linkInput\', \'https://www.youtube.com/watch?v=\' + id);\n    await p.click(\'#queueBtn\', { noWaitAfter: true });\n    await p.waitForFunction((n) => { try { return (JSON.parse(localStorage.getItem(\'vp-library.v1\') || \'{}\').queue || []).length >= n; } catch (e) { return false; } }, want, { polling: 100, timeout: 8000 }).catch(() => {});\n    await p.waitForTimeout(400);\n  };\n  const read = () => p.evaluate(() => {\n    const one = (id) => {\n      const b = document.getElementById(id);\n      if (!b) return { id, missing: true };\n      const r = b.getBoundingClientRect();\n      return { id, hidden: !!b.hidden, w: Math.round(r.width), h: Math.round(r.height),\n        vis: b.checkVisibility ? b.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : !b.hidden };\n    };\n    const f = [...document.querySelectorAll(\'iframe\')].map((x) => x.src).filter((s) => /youtube/.test(s));\n    let q = null;\n    try { q = (JSON.parse(localStorage.getItem(\'vp-library.v1\') || \'{}\').queue || []).length; } catch (e) {}\n    return { mini: document.getElementById(\'playerDock\').classList.contains(\'is-mini\'),\n      next: one(\'miniNext\'), prev: one(\'miniPrev\'), queue: q, src: f[f.length - 1] || \'\' };\n  });\n  const vid = (s) => { const m = /embed\\/([a-z]+)/.exec(s || \'\'); return m ? m[1] : \'\'; };\n  const press = async (id) => {\n    const t = await p.evaluate((id) => {\n      const b = document.getElementById(id);\n      if (!b) return null;\n      const r = b.getBoundingClientRect();\n      const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);\n      const at = document.elementFromPoint(cx, cy);\n      return { cx, cy, hits: !!at && (at === b || b.contains(at)) };\n    }, id);\n    assert.ok(t && t.hits, \'a thumb at #\' + id + "\'s centre lands on it (" + JSON.stringify(t) + \')\');\n    await p.mouse.click(t.cx, t.cy);\n    await p.waitForTimeout(1500);\n  };\n\n  // (a) nothing queued: there is nowhere to step, so both chips stay hidden\n  await open(\'stepchips-empty\');\n  await dockUp();\n  const empty = await read();\n  assert.equal(empty.next.vis, false, \'with an empty queue the next chip stays hidden (\' + JSON.stringify(empty.next) + \')\');\n  assert.equal(empty.prev.vis, false, \'with an empty queue the previous chip stays hidden (\' + JSON.stringify(empty.prev) + \')\');\n\n  // (b) a link playing with two videos behind it: Next is shown, Previous is not - the press on Previous would do nothing\n  await open(\'stepchips-queued\');\n  await queueUp(\'bbbbbbbbbbb\', 1);\n  await queueUp(\'ccccccccccc\', 2);\n  // The queue is in storage, so the state measured is a page that already holds it, not a dock rebuilt under the cursor.\n  await open(\'stepchips-queued2\');\n  await dockUp();\n  let linkPlaying = await read();\n  if (linkPlaying.mini !== true) { console.error(\'PREMISE-FAIL the dock lost is-mini before the chips were read - nothing measured (\' + JSON.stringify(linkPlaying.next) + \')\'); process.exit(2); }\n  assert.ok(linkPlaying.queue >= 2, \'two videos are queued (\' + linkPlaying.queue + \')\');\n  // The chips are redrawn after the dock settles, so the shown/not-shown read is polled rather than taken once: a slow\n  // box then shows up as a slow box, and a chip that never appears still fails the assertion below.\n  for (let i = 0; i < 15 && linkPlaying.next.vis !== true; i++) { await p.waitForTimeout(200); linkPlaying = await read(); }\n  assert.equal(linkPlaying.next.vis, true, \'with two videos queued and a link playing the next chip is shown (\' + JSON.stringify(linkPlaying.next) + \')\');\n  assert.ok(linkPlaying.next.h >= 44, \'the next chip is a thumb target (\' + linkPlaying.next.h + \'px tall)\');\n  assert.equal(linkPlaying.prev.vis, false, \'and the previous chip is not shown, because with a link playing it does nothing (\' + JSON.stringify(linkPlaying.prev) + \')\');\n\n  // (c) and Next is the control it says it is: a real press moves the player to the queued video\n  const before = linkPlaying.src;\n  await press(\'miniNext\');\n  const oneNext = await read();\n  assert.notEqual(oneNext.src, before, \'the shown next chip moves the video (\' + before + \' -> \' + oneNext.src + \')\');\n  assert.equal(vid(oneNext.src), \'bbbbbbbbbbb\', \'and it lands on the first queued video (\' + vid(oneNext.src) + \')\');\n\n  // (d) now a queue item is playing, so Previous has somewhere to step: it is shown, and it steps back\n  const twoNext = await read();\n  await press(\'miniNext\');\n  const onQueueItem = await read();\n  assert.equal(vid(onQueueItem.src), \'ccccccccccc\', \'the second press reaches the second queued video (\' + vid(onQueueItem.src) + \')\');\n  assert.equal(onQueueItem.prev.vis, true, \'with a queue item playing the previous chip is shown (\' + JSON.stringify(onQueueItem.prev) + \')\');\n  assert.ok(onQueueItem.prev.h >= 44, \'the previous chip is a thumb target (\' + onQueueItem.prev.h + \'px tall)\');\n  await press(\'miniPrev\');\n  const afterPrev = await read();\n  assert.equal(vid(afterPrev.src), \'bbbbbbbbbbb\', \'and it steps back to the video before it (\' + vid(onQueueItem.src) + \' -> \' + vid(afterPrev.src) + \')\');\n\n  console.log(\'PASS an empty queue hid both chips; a link over two queued videos showed Next \' + linkPlaying.next.w + \'x\' + linkPlaying.next.h +\n    \' and hid Previous; the press moved \' + vid(before) + \' -> \' + vid(oneNext.src) + \' -> \' + vid(onQueueItem.src) + \'; with a queue item playing Previous \' +\n    onQueueItem.prev.w + \'x\' + onQueueItem.prev.h + \' stepped back to \' + vid(afterPrev.src));\n});\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
for f in glob.glob(os.path.join(cwd, 'app-*.js')):
    if '"%s"' % os.path.basename(f) not in html:
        os.remove(f)
old_bundle = os.path.basename(sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))[0])
btext = open(os.path.join(cwd, old_bundle), encoding='utf-8', errors='surrogateescape').read()
if MARK in btext:
    print('round 17502: this round is already on main, stopping')
    sys.exit(3)
if btext.count(OLD) != 1:
    print('round 17502: the show rule is not where this round left it (%d matches, expected 1) - re-read it' % btext.count(OLD))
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

shutil.copy(os.path.abspath(__file__), os.path.join(cwd, PREP))
open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n').write(GUARD_TEXT)
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)

BASE = run(['git', 'rev-parse', 'origin/main'])
run(['python3', 'scripts/mkpatch.py', '/tmp/patch_17502.py', BASE, '--declarations-only', 'package.json',
     PREP, GUARD, 'index.html', 'scripts/bundles.manifest', new_bundle, old_bundle])
open('/tmp/bundle_17502.txt', 'w').write(new_bundle + '\n')
print('files ' + ' '.join([PREP, GUARD, 'index.html', 'scripts/bundles.manifest', new_bundle]))
print('base ' + BASE)
print('round 17502: applied, ' + old_bundle + ' -> ' + new_bundle)
