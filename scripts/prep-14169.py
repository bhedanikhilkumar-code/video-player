#!/usr/bin/env python3
"""Round 14169 (w12): the gesture pad's line and its spoken label name the left third as brightness.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. A change a person using the player
can read and a screen reader can hear, so it carries a bundle edit, two guards and a lane-note section; the version and the
ledger row are the landing's.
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

GUARD = 'tests/round14169-the-pad-says-where-brightness-is.test.cjs'
BGUARD = 'tests/round14169-the-pad-says-where-brightness-is.browser.cjs'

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

ARIA_OLD = 'gpSides304 + " " + T("Swipe left or right to jump {n} seconds.")'
ARIA_NEW = ('gpSides304 + " " + (prefs.padBright ? T("Swipe up or down on the left third of the gesture pad to change picture '
            'brightness. The rest of the pad still changes volume.") + " " : "") + T("Swipe left or right to jump {n} seconds.")')
ARIA_NOTE = """    /* Round 14169 (w12): with "Brightness swipe" on, the left third of the pad changes the picture brightness - and this label
       went on telling a screen reader that swiping up or down changes the volume, over the third where it does not. Measured
       on the base with the switch on: a swipe on the left third took the picture from 100% to 115% while the label said
       volume. The sentence it adds is the card's own brightness row, so the two can never drift apart. */
"""

LINE_OLD = 'document.createTextNode(T("Swipe up or down: volume"))'
LINE_NEW = 'document.createTextNode(prefs.padBright ? T("Swipe up or down: volume (left third: brightness)") : T("Swipe up or down: volume"))'

ROW_OLD = '"Swipe up or down: volume":["\u090a\u092a\u0930 \u092f\u093e \u0928\u0940\u091a\u0947 \u0938\u094d\u0935\u093e\u0907\u092a: \u0906\u0935\u093e\u091c\u093c","\u0a89\u0aaa\u0ab0 \u0a95\u0ac7 \u0aa8\u0ac0\u0a9a\u0ac7 \u0ab8\u0acd\u0ab5\u0abe\u0a87\u0aaa: \u0a85\u0ab5\u0abe\u0a9c"],'
ROW_NEW = ROW_OLD + '\n    "Swipe up or down: volume (left third: brightness)":["\u090a\u092a\u0930 \u092f\u093e \u0928\u0940\u091a\u0947 \u0938\u094d\u0935\u093e\u0907\u092a: \u0906\u0935\u093e\u091c\u093c (\u092c\u093e\u090f\u0902 \u0924\u093f\u0939\u093e\u0908: \u091a\u092e\u0915)","\u0a89\u0aaa\u0ab0 \u0a95\u0ac7 \u0aa8\u0ac0\u0a9a\u0ac7 \u0ab8\u0acd\u0ab5\u0abe\u0a87\u0aaa: \u0a85\u0ab5\u0abe\u0a9c (\u0aa1\u0abe\u0aac\u0acb \u0aa4\u0acd\u0ab0\u0ac0\u0a9c\u0acb \u0aad\u0abe\u0a97: \u0aa4\u0ac7\u0a9c)"],'

SW_OLD = 'function (v) { prefs.padBright = v === 1; }'
SW_NEW = 'function (v) { prefs.padBright = v === 1; (window.__relang || []).forEach(function (f) { try { f(); } catch (e) {} }); }'

SECTION = '''## Round 14169 (w12) - the gesture pad says where brightness is

"Brightness swipe" is a switch in the Gesture pad card: with it on, a swipe up or down on the left third of the pad changes
the picture brightness and the rest of the pad still changes volume. Measured on the base with the switch ON, driving the pad
with real pointer events and a linked video playing:

- a swipe on the left third took the picture from 100% to 115%, flash `☀️ 115%`, line "Brightness 115%.";
- the pad's own line still read "Swipe up or down: volume";
- its aria-label still said "Swipe up or down to change the volume".

So a third of the pad did the opposite of what the visible line and the screen reader both said. The switch's own hint in the
card explained it; the pad, which is the thing the hand is on, did not.

The line now reads "Swipe up or down: volume (left third: brightness)" while the switch is on, and the label adds the card's own
brightness sentence (reused, not retyped, so the two cannot drift). The switch repaints both as it flips, because a sentence
that only corrects itself after a reload is wrong for as long as the person is looking at it. With the switch off, both keep
exactly the words they had.

What was measured and left alone, because it was already true: the pad's -10s/+10s labels follow the Double-tap skip setting,
its "swipe left or right: {n}s" line follows the horizontal swipe distance (set 60, the line said 60s and the pad jumped 60),
the hold hint and the label follow the rush-speed setting, and the volume and brightness feedback matched the stored value and
the command the player received.

Guards: `tests/round14169-the-pad-says-where-brightness-is.browser.cjs` drives the three states (off, on, and flipped in
place) and checks that the left third really changes brightness while the rest really changes volume; the node guard holds the
three languages, the reuse of the card's row, and the repaint on the switch.
'''

TEST_SRC = '/* Round 14169 (w12): the pad\'s line and its label choose their words by the brightness switch.\n *\n * The browser guard drives the pad. This one holds what only the source can show: both painters branch on prefs.padBright,\n * the new sentence exists in Hindi and Gujarati, the label reuses the brightness row the card already has (so the two can\n * never drift), and the switch itself repaints both at once - a sentence that only corrects itself after a reload is wrong\n * for as long as the person is looking at it. */\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'fs\');\nconst path = require(\'path\');\n\nconst root = path.resolve(__dirname, \'..\');\nconst html = fs.readFileSync(path.join(root, \'index.html\'), \'utf8\');\nconst named = (html.match(/app-1\\.[0-9a-f]+\\.js/) || [])[0];\nassert.ok(named, \'the page names an app-1 bundle\');\nconst app = fs.readFileSync(path.join(root, named), \'utf8\');\n\n// the visible line chooses its words by the switch\nassert.ok(app.includes(\'prefs.padBright ? T("Swipe up or down: volume (left third: brightness)") : T("Swipe up or down: volume")\'),\n  \'the pad line picks the brightness words when the switch is on\');\n// and the label appends the sentence the card already carries\nassert.ok(app.includes(\'(prefs.padBright ? T("Swipe up or down on the left third of the gesture pad to change picture brightness. The rest of the pad still changes volume.") + " " : "")\'),\n  \'the aria-label adds the left-third sentence when the switch is on\');\n\n// the words exist in all three languages\nconst row = app.match(/"Swipe up or down: volume \\(left third: brightness\\)":\\s*\\[([^\\]]*)\\]/);\nassert.ok(row, \'the new line has a translation row\');\nconst parts = (row[1].match(/"[^"]*"/g) || []).map((x) => x.slice(1, -1));\nassert.equal(parts.length, 2, \'the row carries Hindi and Gujarati: \' + row[1].slice(0, 80));\nparts.forEach((x, i) => assert.ok(x.replace(/\\s/g, \'\').length > 4, \'column \' + i + \' is not empty\'));\nconst shared = app.match(/"Swipe up or down on the left third of the gesture pad to change picture brightness\\. The rest of the pad still changes volume\\.":\\s*\\[/);\nassert.ok(shared, \'and the label sentence it reuses is the card\\\'s own row, already translated\');\n\n// the switch repaints both painters, so the words change where the person is looking\nassert.ok(app.includes(\'chipRow267("padBrightRow267"\'), \'the brightness switch is built where it was\');\nassert.ok(app.includes(\'prefs.padBright = v === 1; (window.__relang || []).forEach(\'), \'and flipping it repaints the language-dependent painters, so the words change where the person is looking\');\nconsole.log(\'PASS the pad line and the label both choose their words by the brightness switch, the new sentence is in Hindi and Gujarati, the label reuses the card\\\'s own row, and the switch repaints both\');\n'
BGUARD_SRC = '/* Round 14169 (w12): the gesture pad\'s line and its spoken label name the left third as brightness.\n *\n * "Brightness swipe" is a switch in the Gesture pad card: with it on, a swipe up or down on the left third of the pad changes\n * the picture brightness and the rest of the pad still changes volume. Measured on the base with the switch ON: a swipe on\n * the left third took the picture from 100% to 115% (flash "☀️ 115%", line "Brightness 115%.") while the pad\'s own line still\n * read "Swipe up or down: volume" and its aria-label still said "Swipe up or down to change the volume". A third of the pad\n * did the opposite of what the visible line and the screen reader both said.\n *\n * Three states, each read off the real pad: the switch off (volume only, as before), the switch on (brightness named for the\n * left third, in the line and in the label), and the switch flipped while the page is open (both repaint at once, because a\n * sentence that only corrects itself after a reload is still wrong while the person is looking at it). */\nconst assert = require(\'node:assert/strict\');\nconst path = require(\'node:path\');\nconst harness = require(\'./round538-harness.cjs\');\nconst fake = require(\'./fake-player-iframe.cjs\');\nprocess.chdir(path.join(__dirname, \'..\'));\n\n(async () => {\n  await harness(async ({ p }) => {\n    await fake.install(p);\n    await p.evaluate(() => localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\' })));\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    await p.waitForTimeout(400);\n\n    // the pad only drives a linked video, and the card only shows when the controls are open\n    await p.evaluate(() => {\n      const inp = document.querySelector(\'#url, #linkInput, input[type="url"]\');\n      inp.value = \'https://www.youtube.com/watch?v=dQw4w9WgXcQ\';\n      inp.dispatchEvent(new Event(\'input\', { bubbles: true }));\n    });\n    await p.locator(\'#loadBtn, #load, button:has-text("Load video")\').first().click();\n    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });\n    const reveal = () => p.evaluate(() => {\n      document.querySelectorAll(\'details\').forEach((d) => { d.open = true; });\n      const c = document.getElementById(\'controls\');\n      if (c) { c.hidden = false; c.removeAttribute(\'hidden\'); c.style.display = \'flex\'; }\n    });\n    await reveal();\n    await p.locator(\'#ctl-gestures\').scrollIntoViewIfNeeded();\n    await p.waitForTimeout(300);\n\n    const read = () => p.evaluate(() => {\n      const span = document.querySelector(\'#gesturePad .gp-vol\'), pad = document.getElementById(\'gesturePad\');\n      let prefs = {}; try { prefs = JSON.parse(localStorage.getItem(\'vp-prefs.v1\') || \'{}\'); } catch (e) {}\n      return {\n        line: (span.textContent || \'\').replace(/\\s+/g, \' \').trim(),\n        aria: pad.getAttribute(\'aria-label\') || \'\',\n        flash: (document.getElementById(\'gpFlash\') || {}).textContent || \'\',\n        volume: prefs.volume, bright: prefs.picBright, padBright: !!prefs.padBright\n      };\n    });\n    const pointer = (type, x, y) => p.evaluate(([type, x, y]) => {\n      document.getElementById(\'gesturePad\').dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: \'touch\', isPrimary: true }));\n    }, [type, x, y]);\n    const swipeUp = async (frac) => {\n      const b = await p.locator(\'#gesturePad\').boundingBox();\n      const x = b.x + b.width * frac, y = b.y + b.height / 2;\n      await pointer(\'pointerdown\', x, y);\n      await pointer(\'pointermove\', x, y - 60);\n      await pointer(\'pointerup\', x, y - 60);\n      await p.waitForTimeout(450);\n    };\n\n    // 1: the switch off - the pad says volume, and volume is what the left third changes\n    const off = await read();\n    assert.equal(off.padBright, false, \'the brightness swipe starts off\');\n    assert.match(off.line, /Swipe up or down: volume/, \'with the switch off the pad says volume: \' + JSON.stringify(off.line));\n    assert.equal(/bright/i.test(off.line), false, \'and says nothing about brightness: \' + JSON.stringify(off.line));\n    assert.match(off.aria, /Swipe up or down to change the volume/, \'the label says volume too: \' + JSON.stringify(off.aria.slice(0, 120)));\n    assert.equal(/bright/i.test(off.aria), false, \'and the label does not mention brightness either\');\n    await swipeUp(0.12);\n    const offSwipe = await read();\n    assert.notEqual(offSwipe.volume, off.volume, \'with the switch off a left-third swipe changes the volume: \' + JSON.stringify(offSwipe));\n    assert.equal(offSwipe.bright, off.bright, \'and leaves the picture brightness alone\');\n\n    // 2: the switch on, flipped in place - both the line and the label name the left third\n    await p.evaluate(() => {\n      const row = document.getElementById(\'padBrightRow267\');\n      const on = [].slice.call(row.querySelectorAll(\'button, .chip\')).filter((b) => /^On$/.test((b.textContent || \'\').trim()))[0];\n      if (!on) throw new Error(\'no On chip in the brightness row\');\n      on.click();\n    });\n    await p.waitForTimeout(400);\n    const on = await read();\n    assert.equal(on.padBright, true, \'the switch is on\');\n    assert.match(on.line, /left third: brightness/i, \'with the switch on the pad names the left third as brightness: \' + JSON.stringify(on.line));\n    assert.match(on.aria, /left third of the gesture pad to change picture brightness/i, \'and so does the label, without a reload: \' + JSON.stringify(on.aria.slice(0, 200)));\n    assert.match(on.aria, /The rest of the pad still changes volume/, \'the label keeps the rest of the pad honest too\');\n\n    // 3: with the switch on, the left third really is brightness and the rest really is volume\n    const before = await read();\n    await swipeUp(0.12);\n    const leftSwipe = await read();\n    assert.notEqual(leftSwipe.bright, before.bright, \'a left-third swipe changes the picture brightness: \' + JSON.stringify(leftSwipe));\n    assert.equal(leftSwipe.volume, before.volume, \'and does not touch the volume\');\n    await swipeUp(0.75);\n    const rightSwipe = await read();\n    assert.notEqual(rightSwipe.volume, leftSwipe.volume, \'a swipe on the rest of the pad still changes the volume: \' + JSON.stringify(rightSwipe));\n    assert.equal(rightSwipe.bright, leftSwipe.bright, \'and leaves brightness alone\');\n\n    // 4: and the switch off again takes the words back, in place\n    await p.evaluate(() => {\n      const row = document.getElementById(\'padBrightRow267\');\n      const offb = [].slice.call(row.querySelectorAll(\'button, .chip\')).filter((b) => /^Off$/.test((b.textContent || \'\').trim()))[0];\n      if (!offb) throw new Error(\'no Off chip in the brightness row\');\n      offb.click();\n    });\n    await p.waitForTimeout(400);\n    const backOff = await read();\n    assert.equal(backOff.padBright, false, \'the switch is off again\');\n    assert.equal(/bright/i.test(backOff.line), false, \'and the pad stops naming brightness: \' + JSON.stringify(backOff.line));\n    assert.equal(/bright/i.test(backOff.aria), false, \'and so does the label\');\n\n    console.log(\'PASS with the brightness swipe off the pad and its label say volume and the left third changes volume; with it on both name the left third as brightness, in place and without a reload, and the left third really changes brightness\');\n  });\n})();\n'

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('gpSides304', 'Swipe up or down: volume', 'padBrightRow267'):
    if _need not in s:
        raise SystemExit('prep: %s does not carry the code this round edits (%r)' % (os.path.basename(_bundle), _need))
if 'Swipe up or down: volume (left third: brightness)' in s:
    print('prep: the brightness words are already in this tree')
else:
    for _old, _label in ((ARIA_OLD, 'the pad label'), (LINE_OLD, 'the pad line'), (ROW_OLD, 'the line translation row'), (SW_OLD, 'the brightness switch')):
        if s.count(_old) != 1:
            raise SystemExit('prep: expected 1 copy of %s, found %d' % (_label, s.count(_old)))
    s = s.replace(ARIA_OLD, ARIA_NEW, 1)
    s = s.replace('    if (pad2) pad2.setAttribute("aria-label", gpSides304', ARIA_NOTE + '    if (pad2) pad2.setAttribute("aria-label", gpSides304', 1)
    s = s.replace(LINE_OLD, LINE_NEW, 1)
    s = s.replace(ROW_OLD, ROW_NEW, 1)
    s = s.replace(SW_OLD, SW_NEW, 1)
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: the pad line and its label name the left third as brightness when the switch is on')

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
          'scripts/prep-14169.py', 'scripts/land-14169.sh', 'scripts/patch-14169.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14169.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14169.py')
