#!/usr/bin/env python3
"""Round 17778 (w13), second commit: the lock screen's Stop control answers.

The local file registers seven media-session actions and not the eighth. Measured on the base with a file playing,
setActionHandler was called for play, pause, previoustrack, nexttrack, seekbackward, seekforward and seekto, and never for
"stop" - so the operating system's Stop control, where it draws one, did nothing.

Stop is not pause: it leaves the file where it began and takes the card down. The action is added where the other seven
are registered, and to the list that releases them when the local source goes.

Proof, red first: tests/round17756-stop-answer.browser.cjs plays a file, holds that "stop" is registered, then calls it and
holds that the file is paused at 0 with the card cleared.

Run as: python3 scripts/prep-17756-b.py [tree]
"""
import glob
import hashlib
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17756-stop-answer.browser.cjs'
PREP = 'scripts/prep-17756-b.py'
MARK = 'Round 17778 (w13) second commit'
OLD_REG = 'mediaAction("play",localPlay); mediaAction("pause",function(){vid.pause();});'
NEW_REG = 'mediaAction("play",localPlay); mediaAction("pause",function(){vid.pause();});\n    /* Round 17778 (w13) second commit: the session offered play, pause, the two track actions and the three seeks and\n       not stop, so the operating system\'s Stop control, where it draws one, answered nothing. Stop is not pause: it\n       stops the file where it began and takes the card down, which is what the control means. */\n    mediaAction("stop",function(){try{vid.pause();vid.currentTime=0;}catch(eStop17756){} if(session){session.metadata=null;session.playbackState="none";}});'
OLD_REL = '["play", "pause", "previoustrack", "nexttrack", "seekbackward", "seekforward", "seekto"].forEach(function(name) { mediaAction(name, null); });'
NEW_REL = '["play", "pause", "stop", "previoustrack", "nexttrack", "seekbackward", "seekforward", "seekto"].forEach(function(name) { mediaAction(name, null); });'
GUARD_TEXT = '// Round 17778 (w13): the lock screen\'s Stop control answers.\n//\n// The local file registers seven media-session actions and not the eighth: measured on the base with a file playing,\n// setActionHandler was called for play, pause, previoustrack, nexttrack, seekbackward, seekforward and seekto, and never\n// for "stop" - so the operating system\'s Stop button, where it draws one, did nothing.\n//\n// This guard holds both halves: "stop" is registered while a file plays, and calling it stops the file at 0 and clears the\n// card, rather than pausing where it was.\nconst http = require(\'node:http\'), fs = require(\'node:fs\'), path = require(\'node:path\');\nconst { chromium } = require(\'playwright\');\nconst root = path.resolve(__dirname, \'..\');\n\n(async () => {\n  const fails = [];\n  const ok = (cond, msg) => { if (!cond) fails.push(msg); else console.log(\'  ok  \' + msg); };\n  const srv = http.createServer((q, r) => {\n    try {\n      const f = path.join(root, new URL(q.url, \'http://local\').pathname.replace(/^\\//, \'\') || \'index.html\');\n      r.setHeader(\'Content-Type\', f.endsWith(\'.html\') ? \'text/html\' : f.endsWith(\'.js\') ? \'application/javascript\' : \'application/octet-stream\');\n      r.end(fs.readFileSync(f));\n    } catch (e) { r.writeHead(404); r.end(); }\n  });\n  const origin = await new Promise((res) => srv.listen(0, \'127.0.0.1\', () => res(\'http://127.0.0.1:\' + srv.address().port)));\n  const br = await chromium.launch({ executablePath: \'/usr/bin/google-chrome\', headless: true, args: [\'--no-sandbox\', \'--disable-gpu\', \'--disable-dev-shm-usage\', \'--autoplay-policy=no-user-gesture-required\'] });\n  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: \'block\' });\n  await ctx.route(\'**/*\', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());\n  await ctx.addInitScript(() => {\n    localStorage.setItem(\'vp-tour.v1\', \'1\');\n    localStorage.setItem(\'vp-lang-offer.v1\', \'1\');\n    localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\', langPick360: true, lowFxHinted: true }));\n    window.__msSeen = {}; window.__msFns = {};\n    try {\n      const ms = navigator.mediaSession, orig = ms.setActionHandler.bind(ms);\n      ms.setActionHandler = function (a, h) { window.__msSeen[a] = !!h; window.__msFns[a] = h; return orig(a, h); };\n    } catch (e) {}\n  });\n  const p = await ctx.newPage();\n  p.setDefaultTimeout(60000);\n  await p.goto(origin + \'/\', { waitUntil: \'domcontentloaded\' });\n  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });\n  await p.waitForTimeout(800);\n  await p.setInputFiles(\'#lpFile\', [path.join(root, \'tests/round9218-thirty-seconds.mp4\'), path.join(root, \'tests/round9377-one-second-silence.mp4\')]);\n  await p.waitForTimeout(700);\n  await p.evaluate(() => { const b = document.getElementById(\'playBtn\'); if (b) b.click(); });\n  await p.evaluate(async () => { const v = document.getElementById(\'lpVideo\'); v.muted = true; try { await v.play(); } catch (e) {} });\n  await p.waitForTimeout(1500);\n  const playing = await p.evaluate(() => { const v = document.getElementById(\'lpVideo\'); return { ct: +v.currentTime.toFixed(2), paused: v.paused }; });\n  console.log(\'  playing: \' + JSON.stringify(playing));\n  const seen = await p.evaluate(() => window.__msSeen);\n  console.log(\'  actions: \' + JSON.stringify(seen));\n  ok(seen.stop === true, \'the session registers a stop handler while a file plays\');\n  const after = await p.evaluate(async () => {\n    const v = document.getElementById(\'lpVideo\'), fn = (window.__msFns || {}).stop;\n    if (!fn) return { ran: false };\n    try { fn({ action: \'stop\' }); } catch (e) { return { ran: \'threw \' + e.message }; }\n    await new Promise((r) => setTimeout(r, 600));\n    const m = navigator.mediaSession.metadata;\n    return { ran: true, paused: v.paused, ct: +v.currentTime.toFixed(2), meta: m ? m.title : null, state: navigator.mediaSession.playbackState };\n  });\n  console.log(\'  after stop: \' + JSON.stringify(after));\n  ok(after.ran === true, \'the stop handler runs\');\n  ok(after.paused === true, \'stop leaves the file paused\');\n  ok(after.ct === 0, \'stop leaves the file at 0, not where it was (\' + JSON.stringify(after.ct) + \')\');\n  ok(after.meta === null, \'stop clears the card (\' + JSON.stringify(after.meta) + \')\');\n  await br.close(); srv.close();\n  if (fails.length) { console.log(\'HARNESS-FAIL \' + fails.join(\' | \')); process.exit(1); }\n  console.log(\'PASS \' + path.basename(__filename) + \' - every assertion passed\');\n})().catch((e) => { console.log(\'HARNESS-FAIL \' + (e && e.message)); process.exit(1); });\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17756-b: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17756-b: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

here = os.path.abspath(sys.argv[0])
there = os.path.join(cwd, PREP)
if here != os.path.abspath(there):
    shutil.copyfile(here, there)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
found = sorted(glob.glob(os.path.join(cwd, 'app-3.*.js')))
if len(found) != 1:
    print('round 17756-b: expected one app-3 bundle, found %d - re-read the tree' % len(found))
    sys.exit(5)
old_bundle = os.path.basename(found[0])
text = open(found[0], encoding='utf-8', errors='surrogateescape').read()
if MARK in text:
    print('round 17756-b: this round is already in ' + old_bundle + ' - re-read the tree')
    sys.exit(5)
for old, new, what in [(OLD_REG, NEW_REG, 'the local action registrations'), (OLD_REL, NEW_REL, 'the release list')]:
    if text.count(old) != 1:
        print('round 17756-b: %s appear %d time(s), expected 1 - re-read them' % (what, text.count(old)))
        sys.exit(5)
    text = text.replace(old, new)
data = text.encode('utf-8', 'surrogateescape')
new_bundle = 'app-3.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
with open(os.path.join(cwd, new_bundle), 'wb') as fh:
    fh.write(data)
os.remove(found[0])
html = html.replace(old_bundle, new_bundle)
man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)
open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

files = ['index.html', 'package.json', new_bundle, GUARD, 'scripts/bundles.manifest', PREP]
patch = 'scripts/patch-module-17756-b.py'
base = run(['git', 'rev-parse', 'origin/main'])
if os.path.exists(os.path.join(cwd, patch)):
    os.remove(os.path.join(cwd, patch))
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, *files, old_bundle], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17756-b: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17756-b: applied, ' + old_bundle + ' -> ' + new_bundle)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + old_bundle)
print('patch ' + patch)
