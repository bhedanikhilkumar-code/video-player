#!/usr/bin/env python3
"""Round 17771 (w13): every control in the floating window is named in the page's language.

The floating window's markup named four of its five buttons with English words typed straight into the HTML - "Previous",
"Back 10 seconds", "Forward 10 seconds", "Next" - and only the play button asked T(). Measured on the base: the Hindi page
read Previous / Back 10 seconds / चलाएं या रोकें / Forward 10 seconds / Next, and the Gujarati page kept the same four
English ones. The names are typed once when the window opens, so a language switch with the window open left them in the
old language too.

The words are the ones the app already carries: "Back 10 seconds", "Forward 10 seconds", "Next" and "Play or pause" are
existing TR_MSG keys, "पिछला" is the previous-queue chip's own word and "પાછલું" is from "Previous page" - one key,
"Previous", is added with those two.

Proof, red first: tests/round17771-the-floating-controls-speak-the-page-language.browser.cjs opens the window on en, hi and
gu and holds all five names - English on the English page, the page's own words on the two translated pages.

Run as: python3 scripts/prep-17771.py [tree]
"""
import glob
import hashlib
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17771-the-floating-controls-speak-the-page-language.browser.cjs'
PREP = 'scripts/prep-17771.py'
MARK = 'Round 17771 (w13)'
PAIRS = [('class="prev" aria-label="Previous">', 'class="prev" aria-label="\' + T("Previous") + \'">'), ('class="back" aria-label="Back 10 seconds">', 'class="back" aria-label="\' + T("Back 10 seconds") + \'">'), ('class="fwd" aria-label="Forward 10 seconds">', 'class="fwd" aria-label="\' + T("Forward 10 seconds") + \'">'), ('class="next" aria-label="Next">', 'class="next" aria-label="\' + T("Next") + \'">')]
ANCHOR = '  (function () {\n    var btn = $("pipFloatBtn286");'
INSERT = '  /* Round 17771 (w13): the floating window named four of its five buttons with English words typed into the\n     markup, so a Hindi or Gujarati page still read "Previous", "Back 10 seconds", "Forward 10 seconds" and "Next"\n     beside a translated play button. The words below are the ones the app already carries: "पिछला" from the\n     previous-queue chip\'s own row, "પાછલું" from "Previous page"; the other three keys existed already. */\n  Object.assign(TR_MSG, { "Previous": ["पिछला", "પાછલું"] });\n'
RELANG_OLD = '(window.__relang = window.__relang || []).push(function () { paintBtn(); if (pipWin) paintState(); });'
RELANG_NEW = '/* Round 17771 (w13): the window\'s names were typed once when it opened, so switching the language with the\n       window open left the five controls in the old one. The same hook that repaints the button names them\n       again in the language the page is in now. */\n    (window.__relang = window.__relang || []).push(function () {\n      paintBtn();\n      if (pipWin) {\n        var said17771 = { prev: T("Previous"), back: T("Back 10 seconds"), play: T("Play or pause"), fwd: T("Forward 10 seconds"), next: T("Next") };\n        Object.keys(said17771).forEach(function (k17771) { var b17771 = pipWin.document.querySelector(".r button." + k17771); if (b17771) b17771.setAttribute("aria-label", said17771[k17771]); });\n      }\n      if (pipWin) paintState();\n    });'
GUARD_TEXT = '// Round 17771 (w13): every control in the floating window is named in the page\'s language.\n//\n// The floating window\'s markup named four of its five buttons in English words typed straight into the HTML - "Previous",\n// "Back 10 seconds", "Forward 10 seconds", "Next" - and only the play button asked T(). Measured on the base: on the Hindi\n// page the five names read Previous / Back 10 seconds / चलाएं या रोकें / Forward 10 seconds / Next, and the Gujarati page\n// read the same four English ones.\n//\n// This guard opens the window on en, hi and gu and holds all five names: English on the English page, the page\'s own\n// words on the two translated pages.\nconst http = require(\'node:http\'), fs = require(\'node:fs\'), path = require(\'node:path\');\nconst { chromium } = require(\'playwright\');\nconst root = path.resolve(__dirname, \'..\');\n\n(async () => {\n  const fails = [];\n  const ok = (cond, msg) => { if (!cond) fails.push(msg); else console.log(\'  ok  \' + msg); };\n  const srv = http.createServer((q, r) => {\n    try {\n      const f = path.join(root, new URL(q.url, \'http://local\').pathname.replace(/^\\//, \'\') || \'index.html\');\n      r.setHeader(\'Content-Type\', f.endsWith(\'.html\') ? \'text/html\' : f.endsWith(\'.js\') ? \'application/javascript\' : \'application/octet-stream\');\n      r.end(fs.readFileSync(f));\n    } catch (e) { r.writeHead(404); r.end(); }\n  });\n  const origin = await new Promise((res) => srv.listen(0, \'127.0.0.1\', () => res(\'http://127.0.0.1:\' + srv.address().port)));\n  const br = await chromium.launch({ executablePath: \'/usr/bin/google-chrome\', headless: true, args: [\'--no-sandbox\', \'--disable-gpu\', \'--disable-dev-shm-usage\', \'--autoplay-policy=no-user-gesture-required\'] });\n\n  const labels = async (lang) => {\n    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: \'block\' });\n    await ctx.route(\'**/*\', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());\n    await ctx.addInitScript((L) => {\n      localStorage.setItem(\'vp-tour.v1\', \'1\');\n      localStorage.setItem(\'vp-lang-offer.v1\', \'1\');\n      localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: L, langPick360: true, lowFxHinted: true }));\n      window.__pipWin = null;\n      if (\'documentPictureInPicture\' in window) {\n        const orig = documentPictureInPicture.requestWindow.bind(documentPictureInPicture);\n        documentPictureInPicture.requestWindow = function (o) { return orig(o).then((w) => { window.__pipWin = w; return w; }); };\n      }\n    }, lang);\n    const p = await ctx.newPage();\n    p.setDefaultTimeout(60000);\n    await p.goto(origin + \'/\', { waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });\n    await p.waitForTimeout(900);\n    await p.setInputFiles(\'#lpFile\', [path.join(root, \'tests/round9218-thirty-seconds.mp4\')]);\n    await p.waitForTimeout(600);\n    await p.evaluate(() => { const b = document.getElementById(\'playBtn\'); if (b) b.click(); });\n    await p.evaluate(async () => { const v = document.getElementById(\'lpVideo\'); v.muted = true; try { await v.play(); } catch (e) {} });\n    await p.waitForTimeout(1000);\n    await p.evaluate(() => { const b = document.getElementById(\'pipFloatBtn286\'); if (b) b.click(); });\n    await p.waitForTimeout(1300);\n    const got = await p.evaluate(() => {\n      const w = window.__pipWin; if (!w) return null;\n      return {\n        pageLang: document.documentElement.lang,\n        names: Array.from(w.document.querySelectorAll(\'.r button\')).map((b) => b.getAttribute(\'aria-label\'))\n      };\n    });\n    await ctx.close();\n    return got;\n  };\n\n  const en = await labels(\'en\');\n  const hi = await labels(\'hi\');\n  const gu = await labels(\'gu\');\n  console.log(\'  en: \' + JSON.stringify(en && en.names));\n  console.log(\'  hi: \' + JSON.stringify(hi && hi.names));\n  console.log(\'  gu: \' + JSON.stringify(gu && gu.names));\n  const english = [\'Previous\', \'Back 10 seconds\', \'Play or pause\', \'Forward 10 seconds\', \'Next\'];\n  ok(!!en && JSON.stringify(en.names) === JSON.stringify(english), \'en: the five names stay English (\' + JSON.stringify(en && en.names) + \')\');\n  for (const [lang, got] of [[\'hi\', hi], [\'gu\', gu]]) {\n    ok(!!got && Array.isArray(got.names) && got.names.length === 5, lang + \': the window still has five controls\');\n    const translated = (got && got.names || []).filter((n) => /[\\u0900-\\u097F\\u0A80-\\u0AFF]/.test(String(n)));\n    ok(translated.length === 5, lang + \': all five names are in the page\\\'s language (\' + translated.length + \'/5: \' + JSON.stringify(got && got.names) + \')\');\n    const left = (got && got.names || []).filter((n) => english.indexOf(String(n)) >= 0);\n    ok(left.length === 0, lang + \': no control keeps its English name (\' + JSON.stringify(left) + \')\');\n  }\n  await br.close(); srv.close();\n  if (fails.length) { console.log(\'HARNESS-FAIL \' + fails.join(\' | \')); process.exit(1); }\n  console.log(\'PASS \' + path.basename(__filename) + \' - every assertion passed\');\n})().catch((e) => { console.log(\'HARNESS-FAIL \' + (e && e.message)); process.exit(1); });\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17771: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17771: HEAD is not origin/main after the reset - refusing to run on a stale tip')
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
found = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
if len(found) != 1:
    print('round 17771: expected one app-1 bundle, found %d - re-read the tree' % len(found))
    sys.exit(5)
old_bundle = os.path.basename(found[0])
text = open(found[0], encoding='utf-8', errors='surrogateescape').read()
if MARK in text:
    print('round 17771: this round is already in ' + old_bundle + ' - re-read the tree')
    sys.exit(5)
for old, new in PAIRS:
    if text.count(old) != 1:
        print('round 17771: %r appears %d time(s), expected 1 - re-read it' % (old[:60], text.count(old)))
        sys.exit(5)
    text = text.replace(old, new)
if text.count(ANCHOR) != 1:
    print('round 17771: the floating window block appears %d times, expected 1' % text.count(ANCHOR))
    sys.exit(5)
text = text.replace(ANCHOR, INSERT + ANCHOR)
if text.count(RELANG_OLD) != 1:
    print('round 17771: the relang hook appears %d times, expected 1' % text.count(RELANG_OLD))
    sys.exit(5)
text = text.replace(RELANG_OLD, RELANG_NEW)
data = text.encode('utf-8', 'surrogateescape')
new_bundle = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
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
patch = 'scripts/patch-module-17771.py'
base = run(['git', 'rev-parse', 'origin/main'])
if os.path.exists(os.path.join(cwd, patch)):
    os.remove(os.path.join(cwd, patch))
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, '--declarations-only', 'package.json', *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17771: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17771: applied, ' + old_bundle + ' -> ' + new_bundle)
print('base ' + base)
print('files ' + ' '.join(files))
