#!/usr/bin/env python3
"""Round 17649 (w5): the volume picked for a device file comes back when that file plays again.

The app's per-video volume switch says the volume picked for a video "comes back on the next play", and on a device file it
never did: that memory is keyed by the video id, a device file has no id, so the switch recorded nothing and restored
nothing - while the speed half of the same memory worked, because files have their own per-file record. Measured on the
base: chip on, file A at 10%, file B opened, file A opened again - 80%, not 10%.

A file now keeps its volume in a per-file record, written from the element's own volume (the one-tap chips, the slider, the
arrow keys and the gesture pad all end there) and put back on the file's own metadata. A change nobody asked for by hand -
the sleep fade, the alarm - is not recorded: only a move within two seconds of a person's touch counts.

Proof, red first: tests/round17649-the-volume-picked-for-a-file-comes-back.browser.cjs fails on this tree (file A comes
back at 80%, not the 10% it was left at) and passes with the change, with the speed memory next to it as the control.

Run as: python3 scripts/prep-17649.py [tree]
"""
import glob
import hashlib
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17649-the-volume-picked-for-a-file-comes-back.browser.cjs'
PREP = 'scripts/prep-17649.py'
MARK = 'Round 17649 (w5)'
ANCHOR = '    vid.addEventListener("loadedmetadata", function () {\n      if (!prefs.lpSpdMem299) return;\n      var nm = fname(); if (!nm) return;\n      if (typeof mem[nm] !== "number" && window.__vpAdoptLegacy7548) {'
MODULE = '    /* Round 17649 (w5): the per-video volume switch says the volume picked for a video comes back the next\n       time it plays, and on a device file it never did. That memory is keyed by the video id, and a device\n       file has no id, so the switch recorded nothing and restored nothing, while the speed half of the same\n       memory worked because files have their own record. A file keeps its volume in a per-file record now,\n       written from the element\'s own volume - the one-tap chips, the slider, the arrow keys and the gesture\n       pad all end there - and put back on the file\'s own metadata. A change nobody asked for by hand (the\n       sleep fade, the alarm) is not recorded: only a move within two seconds of a person\'s touch counts. */\n    var LP_VOL_KEY = "vp-lpvolmem.v1", lpVolActT = 0;\n    function lpVolMemRead() {\n      try { var raw = JSON.parse(localStorage.getItem(LP_VOL_KEY) || "null"); return (raw && typeof raw === "object" && !Array.isArray(raw)) ? raw : {}; } catch (e) { return {}; }\n    }\n    function lpVolMemPut(nm, pct) {\n      var m = lpVolMemRead(); m[nm] = pct;\n      try { localStorage.setItem(LP_VOL_KEY, JSON.stringify(m)); return true; } catch (e) { if (typeof storageWarn === "function") storageWarn(); return false; }\n    }\n    function lpVolRecord() {\n      if (!prefs.pvVol) return;\n      if (Date.now() - lpVolActT > 2000) return;\n      var nm = fname(); if (!nm) return;\n      var pct = Math.round((Number(vid.volume) || 0) * 100);\n      var m = lpVolMemRead();\n      if (m[nm] === pct) return;\n      lpVolMemPut(nm, pct);\n    }\n    function lpVolRestore() {\n      if (!prefs.pvVol) return;\n      var nm = fname(); if (!nm) return;\n      var v = lpVolMemRead()[nm];\n      if (typeof v !== "number" || !isFinite(v) || v < 0 || v > 100) return;\n      lpVolActT = 0;\n      prefs.volume = Math.round(v); if (typeof savePrefs === "function") savePrefs();\n      var sl = document.getElementById("vol"); if (sl) sl.value = String(Math.round(v));\n      vid.volume = Math.max(0, Math.min(1, v / 100));\n      if (v > 0 && vid.muted) vid.muted = false;\n      try { if (typeof paintVolLabel === "function") paintVolLabel(); } catch (e) {}\n    }\n    ["pointerdown", "mousedown", "touchstart", "keydown", "input", "click"].forEach(function (t) {\n      document.addEventListener(t, function () { lpVolActT = Date.now(); }, true);\n    });\n    vid.addEventListener("volumechange", lpVolRecord);\n    vid.addEventListener("loadedmetadata", lpVolRestore);\n'
GUARD_TEXT = '// Round 17649 (w5): the volume picked for one device file comes back when that file is played again.\n//\n// The app\'s own words for the chip (Per-video volume, round 78): "with the chip on, the volume you pick is kept in the\n// per-video memory next to speed, CC and the skip marks, and comes back on the next play." Measured on the base: with the\n// chip on, file A set to 10%, file B opened (80%), file A opened again - the volume comes back 80%, not 10%. Speed memory\n// in the same place does survive that trip, so the volume half is the odd one out.\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'node:fs\');\nconst http = require(\'node:http\');\nconst path = require(\'node:path\');\nconst { chromium } = require(\'playwright\');\n\nconst ROOT = process.env.VP_ROOT || path.resolve(__dirname, \'..\');\nconst A = path.join(ROOT, \'tests/fixtures/device-1s.mp4\');\nconst B = path.join(ROOT, \'tests/fixtures/device-2s.mp4\');\n\nfunction serve() {\n  return new Promise((res, rej) => {\n    const s = http.createServer((q, r) => {\n      try {\n        const rel = new URL(q.url, \'http://l\').pathname.replace(/^\\//, \'\') || \'index.html\';\n        const f = path.join(ROOT, rel);\n        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end(\'nope\'); return; }\n        const ext = path.extname(f);\n        r.setHeader(\'content-type\', ext === \'.html\' ? \'text/html; charset=utf-8\' : ext === \'.js\' ? \'text/javascript; charset=utf-8\' : ext === \'.mp4\' ? \'video/mp4\' : \'application/octet-stream\');\n        r.end(fs.readFileSync(f));\n      } catch (e) { r.statusCode = 500; r.end(\'err\'); }\n    });\n    s.on(\'error\', rej); s.listen(0, \'127.0.0.1\', () => res(s));\n  });\n}\n\n(async () => {\n  const srv = await serve();\n  const origin = \'http://127.0.0.1:\' + srv.address().port;\n  const b = await chromium.launch({ executablePath: \'/usr/bin/google-chrome\', headless: true, args: [\'--no-sandbox\', \'--autoplay-policy=no-user-gesture-required\'] });\n  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: \'block\' });\n  await ctx.addInitScript(() => { try {\n    localStorage.setItem(\'vp-tour.v1\', \'1\');\n    localStorage.setItem(\'vp-tips-off.v1\', \'1\');\n    localStorage.setItem(\'vp-lowfx.v1\', \'1\');\n  } catch (e) {} });\n  const p = await ctx.newPage();\n  const errs = [];\n  p.on(\'pageerror\', (e) => errs.push(String(e).slice(0, 120)));\n  await p.goto(origin + \'/\', { waitUntil: \'commit\' });\n  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });\n  await p.waitForTimeout(1500);\n\n  const vol = () => p.evaluate(() => +document.getElementById(\'lpVideo\').volume.toFixed(2));\n  const rate = () => p.evaluate(() => +document.getElementById(\'lpVideo\').playbackRate.toFixed(2));\n\n  // the chip the app documents for this\n  await p.evaluate(() => { const sw = document.getElementById(\'pvVolBtn\'); if (sw) { sw.scrollIntoView(); sw.click(); } });\n  await p.waitForTimeout(400);\n  const chip = await p.evaluate(() => { const sw = document.getElementById(\'pvVolBtn\'); return sw ? sw.getAttribute(\'aria-pressed\') : null; });\n  assert.equal(chip, \'true\', \'the per-video volume chip is on\');\n  // the speed memory next to it, on, for the control at the end\n  await p.evaluate(() => { const sm = document.getElementById(\'lpSpdMemBtn299\'); if (sm) { sm.scrollIntoView(); sm.click(); } });\n  await p.waitForTimeout(300);\n\n  await p.setInputFiles(\'#lpFile\', A);\n  await p.waitForTimeout(1600);\n  await p.evaluate(() => { const v = document.getElementById(\'lpVol10Btn\'); if (v) v.click(); });\n  await p.waitForTimeout(600);\n  assert.equal(await vol(), 0.1, \'file A plays at the 10% picked for it\');\n\n  // a second file, then back to the first: the volume picked for A must come back\n  await p.setInputFiles(\'#lpFile\', B);\n  await p.waitForTimeout(1700);\n  await p.setInputFiles(\'#lpFile\', A);\n  await p.waitForTimeout(1900);\n  const back = await vol();\n  assert.equal(back, 0.1, \'file A comes back at the 10% it was left at, not the default 80%: got \' + back);\n\n  // speed in the same per-video memory does survive that trip - the control for this round\n  await p.evaluate(() => { const s = document.getElementById(\'lpSpeed2Btn\'); if (s) s.click(); });\n  await p.waitForTimeout(500);\n  assert.equal(await rate(), 2, \'file A runs at the 2x picked for it\');\n  await p.setInputFiles(\'#lpFile\', B);\n  await p.waitForTimeout(1700);\n  await p.setInputFiles(\'#lpFile\', A);\n  await p.waitForTimeout(1900);\n  assert.equal(await rate(), 2, \'and the speed picked for A comes back after another file, the way its volume should\');\n\n  assert.deepEqual(errs, [], \'the page threw nothing: \' + errs.join(\' | \'));\n  await b.close(); srv.close();\n  console.log(\'PASS the volume and the speed picked for a device file both come back after another file is played\');\n})().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17649: the tree could not be reset to origin/main (exit ' + str(reset.returncode) + '): '
          + ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:] + ' - refusing to run on a stale tip')
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17649: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
bundles = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
if len(bundles) != 1:
    print('round 17649: expected one app-1 bundle, found ' + str(len(bundles)))
    sys.exit(5)
old_path = bundles[0]
old_name = os.path.basename(old_path)
src = open(old_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in src:
    print('round 17649: this round is already on main')
    sys.exit(3)
if src.count(ANCHOR) != 1:
    print('round 17649: the speed-memory metadata handler appears ' + str(src.count(ANCHOR)) + ' times, expected 1 - re-read it')
    sys.exit(5)
if html.count(old_name) != 1:
    print('round 17649: index.html names ' + old_name + ' ' + str(html.count(old_name)) + ' times, expected 1')
    sys.exit(5)
new_src = src.replace(ANCHOR, MODULE + ANCHOR, 1)
new_name = 'app-1.' + hashlib.sha1(new_src.encode('utf-8', 'surrogateescape')).hexdigest()[:10] + '.js'
if new_name != old_name:
    with open(os.path.join(cwd, new_name), 'w', encoding='utf-8', errors='surrogateescape', newline='\n') as fh:
        fh.write(new_src)
    os.remove(old_path)
    html = html.replace(old_name, new_name)
    open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)
run(['node', '--check', new_name])

man_path = os.path.join(cwd, 'scripts/bundles.manifest')
if new_name != old_name and os.path.exists(man_path):
    man = open(man_path, encoding='utf-8', errors='surrogateescape').read()
    if old_name in man:
        open(man_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(man.replace(old_name, new_name))
with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])
subprocess.run(['cp', 'tests/fixtures/device-1s.mp4', 'tests/fixtures/device-2s.mp4'], cwd=cwd, check=True)

patch = 'scripts/patch-module-17649.py'
files = ['index.html', 'package.json', 'scripts/bundles.manifest', new_name, GUARD, 'tests/fixtures/device-2s.mp4', PREP]
base = run(['git', 'rev-parse', 'origin/main'])
if os.path.exists(os.path.join(cwd, patch)):
    os.remove(os.path.join(cwd, patch))
# the retired bundle goes in as well, and it is gone from the tree - that is what writes its "base sha absent" pair,
# the declaration the gate needs before it will let a 12 MB bundle be removed
mk_files = list(files) + ([old_name] if new_name != old_name else [])
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, '--declarations-only', 'package.json', *mk_files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('" + name + "'") in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and (('"' + name + ' ') in line) for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and (('"' + name + ' ') in line) for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17649: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17649: applied, a device file keeps the volume picked for it')
print('base ' + base)
print('files ' + ' '.join(files))
if new_name != old_name:
    print('delete ' + old_name)
print('patch ' + os.path.join(cwd, patch))
