#!/usr/bin/env python3
"""Round 17756 (w13): the position on the media card is written in the page's language.

Two places build "N of M" for the card's album - app-1 for a link in the queue (and for the picture-in-picture label),
app-3 for a local file - and both glued the English word "of" between the two numbers. Measured on the base with two local
files playing, the album read "1 of 2" in Hindi and in Gujarati, while the artist beside it read the translated
"\u0932\u094b\u0915\u0932 \u092b\u093c\u093e\u0907\u0932" / "\u0ab2\u0acb\u0a95\u0ab2 \u0aab\u0abe\u0a87\u0ab2". The words come from the TR_MSG entry the app
already carries for "{n} of {m} videos", so no new wording is invented.

Proof, red first: tests/round17756-the-position-album-speaks-the-page-language.browser.cjs plays the same two files in
en, hi and gu and holds the album to the language's own words - English "1 of 2", Hindi "2 \u092e\u0947\u0902 \u0938\u0947 1", Gujarati
"2 \u0aae\u0abe\u0a82\u0aa5\u0ac0 1" - and refuses the English "of" on the two translated pages.

Run as: python3 scripts/prep-17756.py [tree]
"""
import glob
import hashlib
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17756-the-position-album-speaks-the-page-language.browser.cjs'
PREP = 'scripts/prep-17756.py'
MARK = 'Round 17756 (w13)'
ANCHOR = 'function msPaint273() {'
INSERT = '/* Round 17756 (w13): the position on the card read "1 of 2" with an English "of" glued between the two\n   numbers, on a page whose every other word follows the language - measured on the base with two local files\n   playing, the album read "1 of 2" in Hindi and in Gujarati while its artist read the translated "Local file".\n   The words are the ones TR_MSG already carries for "{n} of {m} videos", so nothing new is invented here. The\n   picture-in-picture label builds the same position, and app-3 builds it for a local file, so all three ask\n   this one function. */\nObject.assign(TR_MSG, { "{n} of {m}": ["{m} में से {n}", "{m} માંથી {n}"] });\nwindow.__vpOfPair17756 = function (n, m) {\n  var said = T("{n} of {m}");\n  if (said === "{n} of {m}") return n + " of " + m;\n  return said.replace("{n}", String(n)).replace("{m}", String(m));\n};\n'
OLD_ALBUM = '((qPos + 1) + " of " + lib.queue.length)'
NEW_ALBUM = 'window.__vpOfPair17756(qPos + 1, lib.queue.length)'
OLD_LOCAL = '((localIndex + 1) + " of " + localFiles.length)'
NEW_LOCAL = '(window.__vpOfPair17756 ? window.__vpOfPair17756(localIndex + 1, localFiles.length) : ((localIndex + 1) + " of " + localFiles.length))'
GUARD_TEXT = '// Round 17756 (w13): the position the lock screen shows is written in the page\'s language.\n//\n// Two places build "N of M" for the media card\'s album - app-1 for a link in the queue, app-3 for a local file - and both\n// glued the English word "of" between the two numbers. Measured on the base with two local files playing, the album read\n// "1 of 2" in Hindi and in Gujarati too, while every other word on the card (the artist, "Local file") followed the page.\n//\n// This guard plays the same two files in each language and holds the album to the language\'s own words: English keeps\n// "1 of 2", Hindi reads "2 में से 1", Gujarati reads "2 માંથી 1", and no language\'s album carries the English "of".\nconst http = require(\'node:http\'), fs = require(\'node:fs\'), path = require(\'node:path\');\nconst { chromium } = require(\'playwright\');\nconst root = path.resolve(__dirname, \'..\');\n\n(async () => {\n  const fails = [];\n  const ok = (cond, msg) => { if (!cond) fails.push(msg); else console.log(\'  ok  \' + msg); };\n  const srv = http.createServer((q, r) => {\n    try {\n      const f = path.join(root, new URL(q.url, \'http://local\').pathname.replace(/^\\//, \'\') || \'index.html\');\n      r.setHeader(\'Content-Type\', f.endsWith(\'.html\') ? \'text/html\' : f.endsWith(\'.js\') ? \'application/javascript\' : \'application/octet-stream\');\n      r.end(fs.readFileSync(f));\n    } catch (e) { r.writeHead(404); r.end(); }\n  });\n  const origin = await new Promise((res) => srv.listen(0, \'127.0.0.1\', () => res(\'http://127.0.0.1:\' + srv.address().port)));\n  const br = await chromium.launch({ executablePath: \'/usr/bin/google-chrome\', headless: true, args: [\'--no-sandbox\', \'--disable-gpu\', \'--disable-dev-shm-usage\', \'--autoplay-policy=no-user-gesture-required\'] });\n\n  const album = async (lang) => {\n    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: \'block\' });\n    await ctx.route(\'**/*\', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());\n    await ctx.addInitScript((L) => {\n      localStorage.setItem(\'vp-tour.v1\', \'1\');\n      localStorage.setItem(\'vp-lang-offer.v1\', \'1\');\n      localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: L, langPick360: true, lowFxHinted: true }));\n    }, lang);\n    const p = await ctx.newPage();\n    p.setDefaultTimeout(60000);\n    await p.goto(origin + \'/\', { waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });\n    await p.waitForTimeout(800);\n    await p.setInputFiles(\'#lpFile\', [path.join(root, \'tests/round9218-thirty-seconds.mp4\'), path.join(root, \'tests/round9377-one-second-silence.mp4\')]);\n    await p.waitForTimeout(700);\n    await p.evaluate(() => { const b = document.getElementById(\'playBtn\'); if (b) b.click(); });\n    await p.evaluate(async () => { const v = document.getElementById(\'lpVideo\'); v.muted = true; try { await v.play(); } catch (e) {} });\n    await p.waitForTimeout(1200);\n    const got = await p.evaluate(() => {\n      const m = navigator.mediaSession && navigator.mediaSession.metadata;\n      return { album: m ? m.album : null, title: m ? m.title : null, artist: m ? m.artist : null };\n    });\n    await ctx.close();\n    return got;\n  };\n\n  const en = await album(\'en\');\n  const hi = await album(\'hi\');\n  const gu = await album(\'gu\');\n  console.log(\'  albums: en=\' + JSON.stringify(en.album) + \' hi=\' + JSON.stringify(hi.album) + \' gu=\' + JSON.stringify(gu.album));\n  ok(en.album === \'1 of 2\', \'en: the album says "1 of 2" (got \' + JSON.stringify(en.album) + \')\');\n  ok(hi.album === \'2 में से 1\', \'hi: the album says "2 में से 1" (got \' + JSON.stringify(hi.album) + \')\');\n  ok(gu.album === \'2 માંથી 1\', \'gu: the album says "2 માંથી 1" (got \' + JSON.stringify(gu.album) + \')\');\n  ok(!/ of /.test(String(hi.album)) && !/ of /.test(String(gu.album)), \'hi and gu: the album carries no English "of"\');\n  await br.close(); srv.close();\n  if (fails.length) { console.log(\'HARNESS-FAIL \' + fails.join(\' | \')); process.exit(1); }\n  console.log(\'PASS \' + path.basename(__filename) + \' - every assertion passed\');\n})().catch((e) => { console.log(\'HARNESS-FAIL \' + e.message); process.exit(1); });\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17756: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17756: HEAD is not origin/main after the reset - refusing to run on a stale tip')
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

files = ['index.html', 'package.json']
made = []


def one(pattern, edits):
    found = sorted(glob.glob(os.path.join(cwd, pattern)))
    if len(found) != 1:
        print('round 17756: expected one %s bundle, found %d - re-read the tree' % (pattern, len(found)))
        sys.exit(5)
    old_bundle = os.path.basename(found[0])
    text = open(found[0], encoding='utf-8', errors='surrogateescape').read()
    if MARK in text:
        print('round 17756: this round is already in ' + old_bundle + ' - re-read the tree')
        sys.exit(5)
    for old, new, times in edits:
        got = text.count(old)
        if got != times:
            print('round 17756: in %s the text %r appears %d time(s), expected %d - re-read it'
                  % (old_bundle, old[:60], got, times))
            sys.exit(5)
        text = text.replace(old, new)
    data = text.encode('utf-8', 'surrogateescape')
    new_bundle = pattern.split('*')[0] + hashlib.sha1(data).hexdigest()[:10] + '.js'
    with open(os.path.join(cwd, new_bundle), 'wb') as fh:
        fh.write(data)
    os.remove(found[0])
    made.append((old_bundle, new_bundle))
    return old_bundle, new_bundle


one('app-1.*.js', [(ANCHOR, INSERT + ANCHOR, 1), (OLD_ALBUM, NEW_ALBUM, 2)])
one('app-3.*.js', [(OLD_LOCAL, NEW_LOCAL, 1)])

for old_bundle, new_bundle in made:
    html = html.replace(old_bundle, new_bundle)
    man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
    files.append(new_bundle)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)
open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])
files.append(GUARD)
files.append('scripts/bundles.manifest')
files.append(PREP)

patch = 'scripts/patch-module-17756.py'
base = run(['git', 'rev-parse', 'origin/main'])
if os.path.exists(os.path.join(cwd, patch)):
    os.remove(os.path.join(cwd, patch))
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, *files, *[o for o, n in made]], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17756: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17756: applied, ' + ' and '.join('%s -> %s' % p for p in made))
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + ' '.join(o for o, n in made))
print('patch ' + patch)
