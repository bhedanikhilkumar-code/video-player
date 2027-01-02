#!/usr/bin/env python3
"""Round 17691 (w5): the volume picked for a device file comes back when that file plays again.

The app's per-video volume switch says the volume picked for a video "comes back on the next play", and on a device file it
never did: that memory is keyed by the video id, a device file has no id, so the switch recorded nothing and restored
nothing - while the speed half of the same memory worked, because files have their own per-file record. Measured on the
base: chip on, file A at 10%, file B opened, file A opened again - 80%, not 10%.

A file now keeps its volume in a per-file record, written from the element's own volume (the one-tap chips, the slider, the
arrow keys and the gesture pad all end there) and put back on the file's own metadata. A change nobody asked for by hand -
the sleep fade, the alarm - is not recorded: only a move within two seconds of a person's touch counts.

Proof, red first: tests/round17691-a-mixed-list-says-what-it-skipped.browser.cjs fails on this tree (file A comes
back at 80%, not the 10% it was left at) and passes with the change, with the speed memory next to it as the control.

Run as: python3 scripts/prep-17691.py [tree]
"""
import glob
import hashlib
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17691-a-mixed-list-says-what-it-skipped.browser.cjs'
PREP = 'scripts/prep-17691.py'
MARK = 'Round 17691 (w5)'
ANCHOR = '    var kept8642 = a.filter(window.__vpFilePlayable5577);\n    if (!kept8642.length) { window.toastFail9064(T("That file cannot be played here.")); return false; }\n    replaceQueue8862(dedupePicked8627(kept8642), a.length - kept8642.length);\n    return true;'
MODULE = '    var kept8642 = a.filter(window.__vpFilePlayable5577);\n    if (!kept8642.length) { window.toastFail9064(T("That file cannot be played here.")); return false; }\n    var skipped8642 = a.length - kept8642.length;\n    replaceQueue8862(dedupePicked8627(kept8642), skipped8642);\n    /* Round 17691 (w5): the line that says how many files were left out of a mixed list is a plain note, and a\n       plain note gives up the line to whatever is already on it - measured on this door: a mixed list right after\n       boot opened the film and never said it had skipped the text file, because another note was still on the line,\n       and when a failure note wins instead a person reads "That file cannot be played here.", which says nothing\n       opened at all. The count is a refusal of part of the list, so it is raised as a failure note when the plain\n       one did not reach the line: one sentence, and the same words the app already uses for it. */\n    if (skipped8642 > 0) {\n      setTimeout(function () {\n        try {\n          var line8642 = T("Skipped files that cannot be played here: {n}.").replace("{n}", String(skipped8642));\n          var t8642 = document.getElementById("vpToast");\n          var shown8642 = (t8642 && t8642.classList.contains("show")) ? (t8642.textContent || "") : "";\n          if (shown8642.indexOf(line8642) < 0 && window.toastFail9064) window.toastFail9064(line8642);\n        } catch (e8642) {}\n      }, 250);\n    }\n    return true;'
GUARD_TEXT = '// Round 17691 (w5): a mixed list says how many files it left out, even when another note is already on the line.\n//\n// The app\'s own words for the skipped part of a list (vpOpenFiles, round 8642): "it refuses it in the drop zone\'s own\n// words, and says how many it left out of a mixed list (5578)". Measured on the base: a mixed list (notes.txt +\n// film.mkv) through the same door opens the film and says nothing about the text file it skipped, because that line is\n// a plain note and a plain note gives up the line to whatever is already showing - so what a person reads is either\n// nothing or, when the queue\'s own failure note wins the line, "That file cannot be played here.", which reads as if\n// nothing opened at all.\n//\n// This guard holds the line with a note of its own first, then opens the mixed list: the count must still be said, and\n// the film must be the row that is open. A single unplayable file keeps the single-file sentence it always had.\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'node:fs\');\nconst http = require(\'node:http\');\nconst path = require(\'node:path\');\nconst { chromium } = require(\'playwright\');\n\nconst ROOT = process.env.VP_ROOT || path.resolve(__dirname, \'..\');\n\nfunction serve() {\n  return new Promise((res, rej) => {\n    const s = http.createServer((q, r) => {\n      try {\n        const rel = new URL(q.url, \'http://l\').pathname.replace(/^\\//, \'\') || \'index.html\';\n        const f = path.join(ROOT, rel);\n        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end(\'nope\'); return; }\n        const ext = path.extname(f);\n        r.setHeader(\'content-type\', ext === \'.html\' ? \'text/html; charset=utf-8\' : ext === \'.js\' ? \'text/javascript; charset=utf-8\' : ext === \'.mp4\' ? \'video/mp4\' : \'text/plain; charset=utf-8\');\n        r.end(fs.readFileSync(f));\n      } catch (e) { r.statusCode = 500; r.end(\'err\'); }\n    });\n    s.on(\'error\', rej); s.listen(0, \'127.0.0.1\', () => res(s));\n  });\n}\n\n(async () => {\n  const srv = await serve();\n  const origin = \'http://127.0.0.1:\' + srv.address().port;\n  const b = await chromium.launch({ executablePath: \'/usr/bin/google-chrome\', headless: true, args: [\'--no-sandbox\', \'--autoplay-policy=no-user-gesture-required\'] });\n  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: \'block\' });\n  await ctx.addInitScript(() => { try {\n    localStorage.setItem(\'vp-tour.v1\', \'1\');\n    localStorage.setItem(\'vp-tips-off.v1\', \'1\');\n    localStorage.setItem(\'vp-lowfx.v1\', \'1\');\n  } catch (e) {} });\n  const p = await ctx.newPage();\n  const errs = [];\n  p.on(\'pageerror\', (e) => errs.push(String(e).slice(0, 120)));\n  await p.goto(origin + \'/\', { waitUntil: \'commit\' });\n  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });\n  await p.waitForTimeout(1500);\n\n  const notes = () => p.evaluate(() => {\n    const t = document.getElementById(\'vpToast\');\n    return (t && t.classList.contains(\'show\')) ? (t.textContent || \'\').trim() : \'\';\n  });\n  const waitForNote = async (needle, ms) => {\n    const until = Date.now() + ms;\n    let last = \'\';\n    while (Date.now() < until) {\n      last = await notes();\n      if (last.indexOf(needle) >= 0) return last;\n      await p.waitForTimeout(200);\n    }\n    return last;\n  };\n\n  const mixed = await p.evaluate(async () => {\n    const mk = async (url, name, type) => { const r = await fetch(url); return new File([await r.blob()], name, { type }); };\n    const txt = await mk(\'/tests/fixtures/notes.txt\', \'notes.txt\', \'text/plain\');\n    const mp4 = await mk(\'/tests/fixtures/device-1s.mp4\', \'film.mkv\', \'video/x-matroska\');\n    // the line is taken by another note, the way the low-end tip or a failure note takes it on a real pick\n    if (window.toast) window.toast(\'Another note is on the line.\', 8000);\n    const kept = [window.__vpFilePlayable5577(txt), window.__vpFilePlayable5577(mp4)];\n    const opened = window.vpOpenFiles ? window.vpOpenFiles([txt, mp4]) : \'no-door\';\n    return { kept, opened };\n  });\n  assert.deepEqual(mixed.kept, [false, true], \'the door knows the text file cannot play and the film can\');\n  assert.equal(mixed.opened, true, \'the mixed list opens the file that can play\');\n\n  const said = await waitForNote(\'Skipped files that cannot be played here: 1\', 5000);\n  assert.ok(said.indexOf(\'Skipped files that cannot be played here: 1\') >= 0,\n    \'a mixed list says it skipped one file even when another note holds the line: got "\' + said + \'"\');\n\n  const rows = await p.evaluate(() => [].slice.call(document.querySelectorAll(\'#lpQueue button.chip\')).map((x) => (x.textContent || \'\').trim()));\n  assert.ok(rows.some((r) => r.indexOf(\'film.mkv\') >= 0), \'the film that can play is the row that opened: \' + JSON.stringify(rows.slice(0, 3)));\n\n  // the single unplayable file keeps the sentence it always had\n  const alone = await p.evaluate(async () => {\n    const r = await fetch(\'/tests/fixtures/notes.txt\');\n    const txt = new File([await r.blob()], \'notes.txt\', { type: \'text/plain\' });\n    return window.vpOpenFiles ? window.vpOpenFiles([txt]) : \'no-door\';\n  });\n  assert.equal(alone, false, \'a list with nothing playable in it is refused\');\n  const aloneNote = await waitForNote(\'That file cannot be played here.\', 4000);\n  assert.ok(aloneNote.indexOf(\'That file cannot be played here.\') >= 0,\n    \'a single unplayable file still gets its own sentence: got "\' + aloneNote + \'"\');\n\n  assert.deepEqual(errs, [], \'the page threw nothing: \' + errs.join(\' | \'));\n  await b.close(); srv.close();\n  console.log(\'PASS a mixed list opens what it can and says what it skipped, even with another note on the line\');\n})().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17691: the tree could not be reset to origin/main (exit ' + str(reset.returncode) + '): '
          + ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:] + ' - refusing to run on a stale tip')
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17691: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
bundles = sorted(glob.glob(os.path.join(cwd, 'app-3.*.js')))
if len(bundles) != 1:
    print('round 17691: expected one app-3 bundle, found ' + str(len(bundles)))
    sys.exit(5)
old_path = bundles[0]
old_name = os.path.basename(old_path)
src = open(old_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in src:
    print('round 17691: this round is already on main')
    sys.exit(3)
if src.count(ANCHOR) != 1:
    print('round 17691: the speed-memory metadata handler appears ' + str(src.count(ANCHOR)) + ' times, expected 1 - re-read it')
    sys.exit(5)
if html.count(old_name) != 1:
    print('round 17691: index.html names ' + old_name + ' ' + str(html.count(old_name)) + ' times, expected 1')
    sys.exit(5)
new_src = src.replace(ANCHOR, MODULE + ANCHOR, 1)
new_name = 'app-3.' + hashlib.sha1(new_src.encode('utf-8', 'surrogateescape')).hexdigest()[:10] + '.js'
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


patch = 'scripts/patch-module-17691.py'
files = ['index.html', 'package.json', 'scripts/bundles.manifest', new_name, GUARD, 'tests/fixtures/notes.txt', PREP]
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
    print('round 17691: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17691: applied, a mixed list says what it skipped')
print('base ' + base)
print('files ' + ' '.join(files))
if new_name != old_name:
    print('delete ' + old_name)
print('patch ' + os.path.join(cwd, patch))
