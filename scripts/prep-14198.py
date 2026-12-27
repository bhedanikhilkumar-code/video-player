#!/usr/bin/env python3
"""Round 14198 (w12): the card says the pad is for a linked video.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. A line a person reads on the card,
so it carries a bundle edit, two guards and a lane-note section; the version and the ledger row are the landing's.
"""
import glob as _g, io, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


r0 = sh('git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not fetch origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
r0 = sh('git', 'reset', '--hard', '--quiet', 'origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not reset to origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)

GUARD = 'tests/round14198-the-card-says-the-pad-is-for-a-linked-video.test.cjs'
BGUARD = 'tests/round14198-the-card-says-the-pad-is-for-a-linked-video.browser.cjs'

_keep = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split() if re.match(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
for _f in sorted(_g.glob(os.path.join(root, 'app-*.js'))):
    if os.path.basename(_f) in _keep:
        continue
    if sh('git', 'ls-files', '--error-unmatch', os.path.basename(_f)).returncode == 0:
        continue
    os.remove(_f)
    print('prep: removed an untracked bundle an earlier run left behind: %s' % os.path.basename(_f))
for _g_ in (GUARD, BGUARD):
    if os.path.exists(os.path.join(root, _g_)) and sh('git', 'ls-files', '--error-unmatch', _g_).returncode != 0:
        os.remove(os.path.join(root, _g_))
        print('prep: removed the untracked copy of %s so the patch can create it' % _g_)

ANCHOR = """    var pad = $("gesturePad"), flash = $("gpFlash"), msg = $("gpMsg");
    if (!pad) return;
"""

INSERT = ANCHOR + """    /* Round 14198 (w12): the pad drives a linked video only. With one of the person's own files loaded it says so when it is
       tapped, and that was the first time the person heard it - the card's own promises ("Double-tap -10s", "swipe up or down:
       volume") read as unconditional. The card carries that same sentence now, asked for through T() exactly as the refusal
       does, so the card and the pad cannot say different things. */
    (function () {
      var gpCard = $("ctl-gestures"); if (!gpCard || $("gpOwnFileHint")) return;
      var hint = document.createElement("p"); hint.className = "hint"; hint.id = "gpOwnFileHint";
      hint.textContent = T("The pad works with a linked video. Your own file uses the player's own controls.");
      var wheelHint = $("gpWheelHint");
      if (wheelHint && wheelHint.parentNode === gpCard) gpCard.insertBefore(hint, wheelHint.nextSibling); else gpCard.appendChild(hint);
      (window.__relang = window.__relang || []).push(function () {
        hint.textContent = T("The pad works with a linked video. Your own file uses the player's own controls.");
      });
    })();
"""

SECTION = '''## Round 14198 (w12) - the card says the pad is for a linked video

The gesture pad drives a linked video only: with one of the person's own files loaded, a tap on the pad answers "The pad works
with a linked video. Your own file uses the player's own controls." Measured on the base with one of the tree's own clips
loaded, that is exactly what it says, and it is the first time the person hears it. The card said nothing about it, while its
own promises ("Double-tap -10s", "swipe up or down: volume", "swipe left or right: 30s") read as unconditional.

The card now carries that same sentence as a hint, built from the same string the refusal uses, asked for through `T()`, so
the card and the pad cannot drift apart in a later edit and the line exists in Hindi and Gujarati in the same row of the
translation table. The hint is added by the pad's own module rather than in the page's markup, which keeps this a bundle
round, and it repaints when the language changes.

The rest of the pad's promises were measured in the round before this one and were true: the double-tap step, the horizontal
swipe distance and the rush speed all follow their settings, and the volume and brightness feedback matched the value stored
and the command the player received.

Guard: `tests/round14198-the-card-says-the-pad-is-for-a-linked-video.browser.cjs` loads a local file, taps the pad, and
asserts the refusal and the card's line are the same words; then loads a linked video and asserts the pad acts instead of
refusing; and checks the line is the Hindi sentence after a language switch. The node guard holds the single shared sentence
and its two translations.
'''

TEST_SRC = '/* Round 14198 (w12): the card\'s line and the pad\'s refusal are one sentence.\n *\n * The browser guard drives both surfaces. This one holds the source: the card\'s hint is built from the same string literal the\n * refusal uses (so the two cannot drift apart in a later edit), that sentence has its Hindi and Gujarati in the translation\n * table, and the hint is added to the Gesture pad card itself. */\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'fs\');\nconst path = require(\'path\');\n\nconst root = path.resolve(__dirname, \'..\');\nconst html = fs.readFileSync(path.join(root, \'index.html\'), \'utf8\');\nconst named = (html.match(/app-1\\.[0-9a-f]+\\.js/) || [])[0];\nassert.ok(named, \'the page names an app-1 bundle\');\nconst app = fs.readFileSync(path.join(root, named), \'utf8\');\n\nconst SENTENCE = \'The pad works with a linked video. Your own file uses the player\\\'s own controls.\';\nassert.ok(app.includes(\'T("\' + SENTENCE + \'")\'), \'the sentence is asked for through T(), so it is translated where it is shown\');\nconst literal = app.split(\'"\' + SENTENCE + \'"\').length - 1;\nassert.ok(literal >= 3, \'the refusal, the card line and its repaint all carry the one sentence (\' + literal + \' copies)\');\nassert.ok(app.includes(\'T(own ? "\' + SENTENCE + \'"\'), \'the pad\\\'s refusal still asks for it through T()\');\nassert.ok((app.split(\'T("\' + SENTENCE + \'")\').length - 1) >= 2, \'and the card line and its repaint do too\');\n\n// the row exists, in two languages\nconst esc = SENTENCE.replace(/[.*+?^${}()|[\\]\\\\]/g, \'\\\\$&\');\nconst row = app.match(new RegExp(\'"\' + esc + \'":\\\\s*\\\\[([^\\\\]]*)\\\\]\'));\nassert.ok(row, \'the sentence has a translation row\');\nconst parts = (row[1].match(/"[^"]*"/g) || []).map((x) => x.slice(1, -1));\nassert.equal(parts.length, 2, \'the row carries Hindi and Gujarati: \' + row[1].slice(0, 60));\nparts.forEach((x, i) => assert.ok(x.replace(/\\s/g, \'\').length > 4, \'column \' + i + \' is not empty\'));\n\n// the hint lands on the gesture card, and is repainted with the language\nassert.ok(app.includes(\'id = "gpOwnFileHint"\') || app.includes(\'p.id = "gpOwnFileHint"\'), \'the card line has its own element\');\nassert.ok(app.includes(\'$("ctl-gestures")\'), \'and it is added to the Gesture pad card\');\nconst block = app.slice(app.indexOf(\'gpOwnFileHint\') - 400, app.indexOf(\'gpOwnFileHint\') + 900);\nassert.ok(/__relang/.test(block), \'and it repaints when the language changes\');\nconsole.log(\'PASS the card line and the pad refusal are the same translated sentence, with Hindi and Gujarati, added to the Gesture pad card\');\n'
BGUARD_SRC = '/* Round 14198 (w12): the card says the pad is for a linked video.\n *\n * The pad drives a linked video only: with one of the person\'s own files loaded, a tap on it answers "The pad works with a\n * linked video. Your own file uses the player\'s own controls." Measured on the base, with one of the tree\'s own clips loaded:\n * that is exactly what it says, and it is the first time the person hears it. Nothing on the card said it before the tap,\n * while the card\'s own promises ("Double-tap -10s", "swipe up or down: volume") read as unconditional.\n *\n * The card now carries that same sentence as a hint, built from the same string the refusal uses, so the two cannot drift.\n * This guard drives both: the card\'s line, the refusal on a local file, and that the two read the same. */\nconst assert = require(\'node:assert/strict\');\nconst path = require(\'node:path\');\nconst harness = require(\'./round538-harness.cjs\');\nconst fake = require(\'./fake-player-iframe.cjs\');\nconst fx = require(\'./vp-fixtures.cjs\');\nprocess.chdir(path.join(__dirname, \'..\'));\n\n(async () => {\n  await harness(async ({ p }) => {\n    await fake.install(p);\n    await p.evaluate(() => localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\' })));\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    await p.waitForTimeout(400);\n    const reveal = () => p.evaluate(() => {\n      document.querySelectorAll(\'details\').forEach((d) => { d.open = true; });\n      const c = document.getElementById(\'controls\');\n      if (c) { c.hidden = false; c.removeAttribute(\'hidden\'); c.style.display = \'flex\'; }\n    });\n    const pointer = (type, x, y) => p.evaluate(([type, x, y]) => {\n      document.getElementById(\'gesturePad\').dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: \'touch\', isPrimary: true }));\n    }, [type, x, y]);\n    const cardLine = () => p.evaluate(() => {\n      const p = document.getElementById(\'gpOwnFileHint\');\n      return p ? (p.textContent || \'\').replace(/\\s+/g, \' \').trim() : null;\n    });\n    const padMsg = () => p.evaluate(() => ((document.getElementById(\'gpMsg\') || {}).textContent || \'\').replace(/\\s+/g, \' \').trim());\n    const tapPad = async () => {\n      const b = await p.locator(\'#gesturePad\').boundingBox();\n      const x = b.x + b.width * 0.2, y = b.y + b.height / 2;\n      await pointer(\'pointerdown\', x, y); await pointer(\'pointerup\', x, y);\n      await p.waitForTimeout(120);\n      await pointer(\'pointerdown\', x, y); await pointer(\'pointerup\', x, y);\n      await p.waitForTimeout(450);\n    };\n\n    // 1: the card carries the line before anything is loaded\n    await reveal();\n    const early = await cardLine();\n    assert.ok(early, \'the gesture card carries a line about the pad and a linked video\');\n    assert.match(early, /linked video/i, \'and the line names a linked video: \' + JSON.stringify(early));\n\n    // 2: one of the person\'s own files loaded - the pad refuses, and says the same words as the card\n    await p.setInputFiles(\'#lpFile\', fx.clip(\'pad.mp4\', 6));\n    await p.waitForTimeout(1200);\n    const own = await p.evaluate(() => { const v = document.getElementById(\'lpVideo\'); return !!(v && v.src && !v.hidden && v.readyState > 0); });\n    assert.equal(own, true, \'the local file is loaded in the player\');\n    await reveal();\n    await p.locator(\'#ctl-gestures\').scrollIntoViewIfNeeded();\n    await p.waitForTimeout(300);\n    await tapPad();\n    const refused = await padMsg();\n    assert.match(refused, /linked video/i, \'the pad refuses on a local file and says why: \' + JSON.stringify(refused));\n    const line = await cardLine();\n    assert.equal(refused, line, \'and the card says the same words, so the two cannot disagree: pad \' + JSON.stringify(refused) + \' card \' + JSON.stringify(line));\n\n    // 3: a linked video, and the pad works - no refusal\n    await p.evaluate(() => {\n      const inp = document.querySelector(\'#url, #linkInput, input[type="url"]\');\n      inp.value = \'https://www.youtube.com/watch?v=dQw4w9WgXcQ\';\n      inp.dispatchEvent(new Event(\'input\', { bubbles: true }));\n    });\n    await p.locator(\'#loadBtn, #load, button:has-text("Load video")\').first().click();\n    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });\n    await reveal();\n    await p.locator(\'#ctl-gestures\').scrollIntoViewIfNeeded();\n    await p.waitForTimeout(300);\n    await p.evaluate(() => { const m = document.getElementById(\'gpMsg\'); if (m) m.textContent = \'\'; });\n    await tapPad();\n    const withLinked = await padMsg();\n    assert.equal(/linked video/i.test(withLinked), false, \'with a linked video the pad acts instead of refusing: \' + JSON.stringify(withLinked));\n    assert.match(withLinked, /Back 10 seconds|Forward 10 seconds/, \'and it reports the skip it made: \' + JSON.stringify(withLinked));\n\n    // 4: the line is the same sentence in another language, not an English-only hint\n    await p.evaluate(() => { const k = JSON.parse(localStorage.getItem(\'vp-prefs.v1\') || \'{}\'); k.lang = \'hi\'; localStorage.setItem(\'vp-prefs.v1\', JSON.stringify(k)); });\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    await p.waitForTimeout(400);\n    const hindi = await cardLine();\n    assert.ok(hindi, \'the line survives a reload\');\n    assert.notEqual(hindi, line, \'and it is the Hindi sentence, not the English one: \' + JSON.stringify(hindi));\n    assert.equal(/linked video/i.test(hindi), false, \'the English words are gone in Hindi\');\n\n    console.log(\'PASS the gesture card says the pad is for a linked video, the pad refuses on a local file in the same words, it acts on a linked video, and the line is translated\');\n  });\n})();\n'

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('$("gesturePad")', 'ctl-gestures', "The pad works with a linked video. Your own file uses the player's own controls."):
    if _need not in s:
        raise SystemExit('prep: %s does not carry the code this round edits (%r)' % (os.path.basename(_bundle), _need))
if 'gpOwnFileHint' in s:
    print('prep: the card line is already in this tree')
else:
    if s.count(ANCHOR) != 1:
        raise SystemExit('prep: expected 1 copy of the pad module opening, found %d' % s.count(ANCHOR))
    s = s.replace(ANCHOR, INSERT, 1)
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: the gesture card says the pad is for a linked video, in the pad\'s own words')

for _path, _body in ((GUARD, TEST_SRC), (BGUARD, BGUARD_SRC)):
    _full = os.path.join(root, _path)
    if not (os.path.exists(_full) and io.open(_full, encoding='utf-8').read() == _body):
        os.makedirs(os.path.dirname(_full), exist_ok=True)
        io.open(_full, 'w', encoding='utf-8', newline='\n').write(_body)
        print('prep: wrote %s' % _path)

note = os.path.join(root, 'docs/lane-notes/timers.md')
if not os.path.exists(note):
    raise SystemExit('prep: docs/lane-notes/timers.md is not in this tree')
body = io.open(note, encoding='utf-8').read()
head_line = SECTION.strip().splitlines()[0]
if head_line in body:
    print('prep: timers.md already carries this section')
else:
    io.open(note, 'w', encoding='utf-8', newline='\n').write(body.rstrip('\n') + '\n\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/timers.md')

sections = len(re.findall(r'^## ', io.open(note, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[timers\.md\]\(lane-notes/timers\.md\) \| (\d+) \|', body, re.M)
if row and int(row.group(1)) != sections:
    body = body[:row.start(1)] + str(sections) + body[row.end(1):]
    print('prep: the timers.md row now states %d sections (was %s)' % (sections, row.group(1)))
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if tot and int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

_bundles = [x for x in sh('git', 'status', '--porcelain').stdout.splitlines() if re.search(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
files = ['index.html']
files += [l[3:].strip() for l in _bundles if l.startswith('??')]
files += ['scripts/bundles.manifest', 'docs/lane-notes/timers.md', 'docs/lane-notes.md', GUARD, BGUARD,
          'scripts/prep-14198.py', 'scripts/land-14198.sh', 'scripts/patch-14198.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14198.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14198.py')
