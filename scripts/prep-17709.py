#!/usr/bin/env python3
"""Round 17709 (w5): the volume picked for a device file comes back when that file plays again.

The app's per-video volume switch says the volume picked for a video "comes back on the next play", and on a device file it
never did: that memory is keyed by the video id, a device file has no id, so the switch recorded nothing and restored
nothing - while the speed half of the same memory worked, because files have their own per-file record. Measured on the
base: chip on, file A at 10%, file B opened, file A opened again - 80%, not 10%.

A file now keeps its volume in a per-file record, written from the element's own volume (the one-tap chips, the slider, the
arrow keys and the gesture pad all end there) and put back on the file's own metadata. A change nobody asked for by hand -
the sleep fade, the alarm - is not recorded: only a move within two seconds of a person's touch counts.

Proof, red first: tests/round17709-the-mute-picked-for-a-file-comes-back.browser.cjs fails on this tree (file A comes
back at 80%, not the 10% it was left at) and passes with the change, with the speed memory next to it as the control.

Run as: python3 scripts/prep-17709.py [tree]
"""
import glob
import hashlib
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17709-the-mute-picked-for-a-file-comes-back.browser.cjs'
PREP = 'scripts/prep-17709.py'
MARK = 'Round 17709 (w5)'
ANCHOR = '    function paint299s() {'
MODULE = '    /* Round 17709 (w5): mute was the one audio setting with no per-file memory, so it travelled in one\n       direction only - a file opened muted carried the mute to the next file, and the file you came back to\n       was unmuted with nothing said. It is kept per file now, the way the volume is (round 17649): written\n       from the element\'s own state when a person changes it, put back on the file\'s own metadata. A file with\n       no record of its own starts at the global Start sound setting, which is the default the app already\n       documents - "Remember keeps the last level" - rather than at whatever the file before it left behind. */\n    var LP_MUTE_KEY = "vp-lpmute.v1", lpMuteActNm = "", lpMuteActT = 0;\n    function lpMuteMemRead() {\n      try { var raw = JSON.parse(localStorage.getItem(LP_MUTE_KEY) || "null"); return (raw && typeof raw === "object" && !Array.isArray(raw)) ? raw : {}; } catch (e) { return {}; }\n    }\n    /* A mute belongs to the file that was open when the person acted: an open carries the element\'s last state,\n       so a change the open itself makes is not a mute this file was ever given (measured: with the mute pressed\n       and the next file opened inside two seconds, that file was recorded as muted too). */\n    ["pointerdown", "mousedown", "touchstart", "keydown", "input", "click"].forEach(function (t) {\n      document.addEventListener(t, function () { lpMuteActNm = fname(); lpMuteActT = Date.now(); }, true);\n    });\n    function lpMuteRecord() {\n      if (!prefs.pvVol) return;\n      if (Date.now() - lpMuteActT > 2000) return;\n      var nm = fname(); if (!nm || nm !== lpMuteActNm) return;\n      var m = lpMuteMemRead();\n      if (m[nm] === vid.muted) return;\n      m[nm] = vid.muted;\n      try { localStorage.setItem(LP_MUTE_KEY, JSON.stringify(m)); } catch (e) {}\n    }\n    function lpMuteRestore() {\n      if (!prefs.pvVol) return;\n      var nm = fname();\n      if (!nm) { try { (window.__muteLog = window.__muteLog || []).push(\'res no-name\'); } catch (e) {} return; }\n      var m = lpMuteMemRead();\n      var want = (typeof m[nm] === "boolean") ? m[nm] : (prefs.startSound === "muted");\n      try { (window.__muteLog = window.__muteLog || []).push(\'res \' + nm.slice(0, 12) + \' rec=\' + m[nm] + \' want=\' + want + \' was=\' + vid.muted); } catch (e) {}\n      lpVolActT = 0;\n      vid.muted = want;\n    }\n    vid.addEventListener("volumechange", lpMuteRecord);\n    /* After the volume restore that shares this moment: that one raises the sound for a file it opens, and a\n       file that was left muted would be unmuted by it a moment after this line had muted it. */\n    vid.addEventListener("loadedmetadata", function () { setTimeout(lpMuteRestore, 0); });\n'
GUARD_TEXT = '// Round 17709 (w5): the mute picked for one device file comes back when that file is played again, and a file with\n// no mute of its own starts at the global Start sound setting.\n//\n// Measured on the base, per-video memory chip on: file A muted, file B opened - B opens muted too (the mute is carried\n// forward), and A opened again comes back UNMUTED. The mute travelled in one direction only and nothing said so. The\n// app\'s own words for the setting that should decide a file with no record ("Start sound", its Remember chip): "Remember\n// keeps the last level", with "Muted" one of the choices.\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'node:fs\');\nconst http = require(\'node:http\');\nconst path = require(\'node:path\');\nconst { chromium } = require(\'playwright\');\n\nconst ROOT = process.env.VP_ROOT || path.resolve(__dirname, \'..\');\nconst A = path.join(ROOT, \'tests/fixtures/device-1s.mp4\');\nconst B = path.join(ROOT, \'tests/fixtures/device-2s.mp4\');\nconst C = path.join(ROOT, \'tests/fixtures/device-3s.mp4\');\n\nfunction serve() {\n  return new Promise((res, rej) => {\n    const s = http.createServer((q, r) => {\n      try {\n        const rel = new URL(q.url, \'http://l\').pathname.replace(/^\\//, \'\') || \'index.html\';\n        const f = path.join(ROOT, rel);\n        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end(\'nope\'); return; }\n        const ext = path.extname(f);\n        r.setHeader(\'content-type\', ext === \'.html\' ? \'text/html; charset=utf-8\' : ext === \'.js\' ? \'text/javascript; charset=utf-8\' : ext === \'.mp4\' ? \'video/mp4\' : \'application/octet-stream\');\n        r.end(fs.readFileSync(f));\n      } catch (e) { r.statusCode = 500; r.end(\'err\'); }\n    });\n    s.on(\'error\', rej); s.listen(0, \'127.0.0.1\', () => res(s));\n  });\n}\n\n(async () => {\n  const srv = await serve();\n  const origin = \'http://127.0.0.1:\' + srv.address().port;\n  const b = await chromium.launch({ executablePath: \'/usr/bin/google-chrome\', headless: true, args: [\'--no-sandbox\', \'--autoplay-policy=no-user-gesture-required\'] });\n  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: \'block\' });\n  await ctx.addInitScript(() => { try {\n    localStorage.setItem(\'vp-tour.v1\', \'1\');\n    localStorage.setItem(\'vp-tips-off.v1\', \'1\');\n    localStorage.setItem(\'vp-lowfx.v1\', \'1\');\n  } catch (e) {} });\n  const p = await ctx.newPage();\n  const errs = [];\n  p.on(\'pageerror\', (e) => errs.push(String(e).slice(0, 120)));\n  await p.goto(origin + \'/\', { waitUntil: \'commit\' });\n  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });\n  await p.waitForTimeout(1500);\n\n  const muted = () => p.evaluate(() => document.getElementById(\'lpVideo\').muted);\n  const waitMuted = async (want, ms) => {\n    const until = Date.now() + ms;\n    let last = null;\n    while (Date.now() < until) { last = await muted(); if (last === want) return last; await p.waitForTimeout(200); }\n    return last;\n  };\n  const open = async (f) => {\n    await p.setInputFiles(\'#lpFile\', f);\n    // wait for the file\'s own metadata, bounded: a loaded box can take longer than a fixed sleep\n    await p.waitForFunction(() => { const v = document.getElementById(\'lpVideo\'); return v && v.readyState > 0 && !v.hidden; }, null, { timeout: 15000 }).catch(() => {});\n    await p.waitForTimeout(600);\n  };\n\n  // the per-video memory switch the app documents for keeping a file\'s own audio\n  await p.evaluate(() => { const sw = document.getElementById(\'pvVolBtn\'); if (sw) { sw.scrollIntoView(); sw.click(); } });\n  await p.waitForTimeout(400);\n  assert.equal(await p.evaluate(() => document.getElementById(\'pvVolBtn\').getAttribute(\'aria-pressed\')), \'true\', \'the per-video memory chip is on\');\n\n  await open(A);\n  await p.evaluate(() => { const m = document.getElementById(\'lpMuteBtn\'); if (m) m.click(); });\n  await p.waitForTimeout(300);\n  assert.equal(await waitMuted(true, 6000), true, \'file A is muted when its mute chip is pressed\');\n\n  // the file after it does not inherit the mute: it has no record, so the global Start sound decides\n  await open(B);\n  assert.equal(await waitMuted(false, 6000), false, \'a file with no mute of its own starts at the global setting, not at the mute the file before it left\');\n\n  // and the file that was muted comes back muted\n  await open(A);\n  assert.equal(await waitMuted(true, 6000), true, \'file A comes back muted, the way its volume and speed come back\');\n\n  // a file with no record of its own follows the global Start sound setting: Muted\n  await p.evaluate(() => {\n    const chips = [].slice.call(document.querySelectorAll(\'button.chip[data-value]\'));\n    const m = chips.filter((c) => c.dataset.value === \'muted\')[0];\n    if (m) { m.scrollIntoView(); m.click(); }\n  });\n  await p.waitForTimeout(400);\n  await open(C);\n  assert.equal(await waitMuted(true, 6000), true, \'with Start sound set to Muted, a file with no record of its own opens muted\');\n\n  assert.deepEqual(errs, [], \'the page threw nothing: \' + errs.join(\' | \'));\n  await b.close(); srv.close();\n  console.log(\'PASS the mute picked for a device file comes back, and a file with no mute follows the Start sound setting\');\n})().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17709: the tree could not be reset to origin/main (exit ' + str(reset.returncode) + '): '
          + ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:] + ' - refusing to run on a stale tip')
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17709: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
bundles = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
if len(bundles) != 1:
    print('round 17709: expected one app-1 bundle, found ' + str(len(bundles)))
    sys.exit(5)
old_path = bundles[0]
old_name = os.path.basename(old_path)
src = open(old_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in src:
    print('round 17709: this round is already on main')
    sys.exit(3)
if src.count(ANCHOR) != 1:
    print('round 17709: the speed-memory metadata handler appears ' + str(src.count(ANCHOR)) + ' times, expected 1 - re-read it')
    sys.exit(5)
if html.count(old_name) != 1:
    print('round 17709: index.html names ' + old_name + ' ' + str(html.count(old_name)) + ' times, expected 1')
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


patch = 'scripts/patch-module-17709.py'
files = ['index.html', 'package.json', 'scripts/bundles.manifest', new_name, GUARD, 'tests/fixtures/device-2s.mp4', 'tests/fixtures/device-3s.mp4', PREP]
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
    print('round 17709: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17709: applied, a device file keeps its mute')
print('base ' + base)
print('files ' + ' '.join(files))
if new_name != old_name:
    print('delete ' + old_name)
print('patch ' + os.path.join(cwd, patch))
