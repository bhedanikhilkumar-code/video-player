#!/usr/bin/env python3
"""Round 14148 (w12): a held sleep timer says it is held, not that it is about to pause.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. A change a person using the player
can see, so it carries a bundle edit, two guards and a lane-note section; the version and the ledger row are the landing's.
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

GUARD = 'tests/round14148-a-held-timer-says-it-is-held.test.cjs'
BGUARD = 'tests/round14148-a-held-timer-says-it-is-held.browser.cjs'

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

OLD = """    sleepLabel.innerHTML = sleepEnd
      ? T("Pauses in ") + '<span class="sp-num">' + fmt(left) + '</span>' + (sleepStopTxt ? ' <span class="sp-sub">(' + sleepStopTxt + ')</span>' : '')
      : T("Off");
"""

NEW = """    /* Round 14148 (w12): with "Count down only while playing" on and nothing playing, the countdown holds - and the line
       went on saying "Pauses in 4:58" over a number that was not moving, so the screen promised a pause the timer was not
       counting toward. Measured on the base with a video actually playing: armed at 4:59, paused, and eleven seconds later
       it still read "Pauses in 4:58", the stored end pushed forward on every tick. A held timer now says it is held. The
       number keeps its span and the line keeps its width, so the pill's one run still fits (round 3380), and the clock
       time stays dropped, because the end moves the moment playback resumes. */
    sleepLabel.innerHTML = sleepEnd
      ? T(sleepHeldN ? "Held at " : "Pauses in ") + '<span class="sp-num">' + fmt(left) + '</span>' + (sleepStopTxt ? ' <span class="sp-sub">(' + sleepStopTxt + ')</span>' : '')
      : T("Off");
"""

ROW_OLD = '   "Pauses in ": ["\u0930\u0941\u0915\u0928\u0947 \u0915\u093e \u0938\u092e\u092f ", "\u0ab0\u0acb\u0a95\u0abe\u0ab5\u0abe\u0aa8\u0acb \u0ab8\u0aae\u0aaf "],\n'
ROW_NEW = ROW_OLD + '   "Held at ": ["\u0930\u0941\u0915\u093e \u0939\u0941\u0906: ", "\u0aa5\u0acb\u0aad\u0ac7\u0ab2\u0ac1\u0a82: "],\n'

SECTION = '''## Round 14148 (w12) - a held sleep timer says it is held

"Count down only while playing" is the switch someone turns on so a phone call does not eat their timer. With it on and
nothing playing, the countdown holds, which is the point. What the screen said while it held did not match: measured on the
base with a video actually playing, the card read "Pauses in 4:59" when armed, and after a pause it still read
"Pauses in 4:58" eleven seconds later, with `vp-sleep-end.v1` pushed forward on every tick. A number that is not moving,
under the words "Pauses in", promises a pause the timer is not counting toward, and a glance cannot tell "waiting for
playback" from "stuck".

The held line now reads "Held at 4:58", in Hindi and Gujarati in the same row of the translation table. The number keeps its
own span and the line keeps its width, because the pill mirrors this label as flat text and round 3380 is the guard that says
whether the pill still fits. The clock time stays dropped while held (round 13650), because the end moves the moment
playback resumes.

Three states, and the round changes exactly one of them:

- held (the switch on, nothing playing): "Held at 4:58", not moving;
- running (something playing): "Pauses in 4:58 (11:45 PM)", counting;
- the default timer, which counts down through a pause on purpose: still "Pauses in", still counting, untouched.

Guard: `tests/round14148-a-held-timer-says-it-is-held.browser.cjs` drives all three with the app's own player, and
`tests/round14148-a-held-timer-says-it-is-held.test.cjs` holds the words in all three languages and the dropped clock.
'''

TEST_SRC = '/* Round 14148 (w12): the held line, in the source and in all three languages.\n *\n * The browser guard drives the four states a person sees. This one holds what only the source can show: the held state\n * chooses its own words, the translation row for those words exists in Hindi and Gujarati (a sentence fixed only in English\n * leaves the other two readers with the same false promise), and the held state still drops the clock time - the sentence\n * "Held at 4:58 (11:45 PM)" would put back the stop time the round before this one took away. */\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'fs\');\nconst path = require(\'path\');\n\nconst root = path.resolve(__dirname, \'..\');\nconst html = fs.readFileSync(path.join(root, \'index.html\'), \'utf8\');\nconst named = (html.match(/app-1\\.[0-9a-f]+\\.js/) || [])[0];\nassert.ok(named, \'the page names an app-1 bundle\');\nconst app = fs.readFileSync(path.join(root, named), \'utf8\');\n\n// the words a held timer uses, and the running ones it must not lose\nassert.ok(app.includes(\'T(sleepHeldN ? "Held at " : "Pauses in ")\'), \'the label chooses its words by whether the timer is held\');\nassert.ok(app.includes(\'"Held at ": [\'), \'and the held words have a translation row\');\nconst row = app.match(/"Held at ": \\[([^\\]]*)\\]/);\nassert.ok(row, \'the row is a two-language pair\');\nconst parts = row[1].split(\'", "\');\nassert.equal(parts.length, 2, \'the row carries Hindi and Gujarati, not English twice: \' + row[1].slice(0, 80));\nparts.forEach((x, i) => assert.ok(x.replace(/[",\\s]/g, \'\').length > 2, \'column \' + i + \' is not empty\'));\n\n// the held state still drops the stop clock, which is what makes the short sentence true\nconst render = app.slice(app.indexOf(\'function sleepRender()\'), app.indexOf(\'function sleepRender()\') + 3000);\nassert.ok(/if \\(sleepHeldN\\) sleepStopTxt = "";/.test(render), \'a held timer shows no stop clock\');\nassert.ok(render.indexOf(\'if (sleepHeldN) sleepStopTxt = "";\') < render.indexOf(\'sleepLabel.innerHTML\'), \'and drops it before the line is written\');\n\n// the running state keeps its words, and so does the off state\nassert.ok(app.includes(\'"Pauses in ": [\'), \'the running words still exist\');\nassert.ok(/T\\("Off"\\)/.test(render), \'and a timer that is off still says Off\');\nconsole.log(\'PASS the held timer chooses "Held at ", the row exists in Hindi and Gujarati, the stop clock stays dropped, and the running and off states keep their words\');\n'
BGUARD_SRC = '/* Round 14148 (w12): a held sleep timer says it is held.\n *\n * "Count down only while playing" is the switch a person turns on so a phone call does not eat their timer. With it on and\n * nothing playing, the countdown holds - and until this round the line kept saying "Pauses in 4:58" over a number that was\n * not moving. Measured on the base with a video actually playing: armed at 4:59, paused, and eleven seconds later it still\n * read "Pauses in 4:58" with the stored end pushed forward on every tick. The screen promised a pause the timer was not\n * counting toward, and a glance could not tell "waiting for playback" from "stuck".\n *\n * A held timer now reads "Held at 4:58" - the same number, the same spans, the same width as the running line, so the pill\n * keeps the one run it has to fit (round 3380). The running line keeps its own words, and so does the default timer, which\n * counts down through a pause by design. */\nconst assert = require(\'node:assert/strict\');\nconst path = require(\'node:path\');\nconst harness = require(\'./round538-harness.cjs\');\nconst fake = require(\'./fake-player-iframe.cjs\');\nprocess.chdir(path.join(__dirname, \'..\'));\nconst sleep = (ms) => new Promise((r) => setTimeout(r, ms));\n\n(async () => {\n  await harness(async ({ p }) => {\n    await fake.install(p);\n    await p.evaluate(() => {\n      localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\' }));\n      localStorage.setItem(\'vp-sleep-playonly.v1\', \'1\');\n    });\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    await p.waitForTimeout(400);\n\n    const play = async () => {\n      await p.evaluate(() => {\n        const inp = document.querySelector(\'#url, #linkInput, input[type="url"]\');\n        inp.value = \'https://www.youtube.com/watch?v=dQw4w9WgXcQ\';\n        inp.dispatchEvent(new Event(\'input\', { bubbles: true }));\n      });\n      await p.locator(\'#loadBtn, #load, button:has-text("Load video")\').first().click();\n      await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });\n    };\n    const arm = async (mins) => {\n      await p.locator(\'#ctl-sleep\').evaluate((e) => { e.open = true; });\n      await p.locator(\'#sleepMinutes\').fill(String(mins));\n      await p.locator(\'#sleepStart\').click();\n      await p.waitForTimeout(700);\n    };\n    const line = () => p.evaluate(() => {\n      const lab = document.getElementById(\'sleepLabel\'), pill = document.getElementById(\'sleepPill\');\n      return {\n        label: (lab.textContent || \'\').trim(),\n        pill: (pill.textContent || \'\').trim(),\n        shown: pill.classList.contains(\'show\'),\n        playing: !!(window.__vpIsPlaying && window.__vpIsPlaying())\n      };\n    });\n\n    await play();\n    await arm(5);\n    const running = await line();\n    assert.match(running.label, /^Pauses in /, \'a running timer still says what it is counting toward: \' + JSON.stringify(running));\n    assert.equal(running.shown, true, \'and the pill is up\');\n\n    await p.locator(\'#playBtn\').click();\n    await p.waitForTimeout(1200);\n    const held = await line();\n    assert.equal(held.playing, false, \'the video is paused, so a play-only timer is held\');\n    assert.match(held.label, /^Held at \\d+:\\d\\d$/, \'a held timer says it is held, and gives the number it is holding: \' + JSON.stringify(held));\n    assert.equal(held.label.indexOf(\'(\'), -1, \'and no clock time, because the end moves when playback resumes: \' + JSON.stringify(held));\n    assert.match(held.pill, /^Held at \\d+:\\d\\d/, \'the pill, which mirrors the card, says the same: \' + JSON.stringify(held));\n\n    await sleep(4000);\n    const stillHeld = await line();\n    assert.equal(stillHeld.label, held.label, \'the number does not move while the timer is held: \' + JSON.stringify(stillHeld) + \' was \' + JSON.stringify(held));\n\n    await p.locator(\'#playBtn\').click();\n    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });\n    await p.waitForTimeout(1500);\n    const resumed = await line();\n    assert.match(resumed.label, /^Pauses in /, \'playback resumes and the line counts down again: \' + JSON.stringify(resumed));\n    assert.notEqual(resumed.label, running.label, \'and the countdown moved on from where it was armed\');\n\n    // the default timer, which counts down through a pause on purpose, keeps its own words\n    await p.evaluate(() => localStorage.setItem(\'vp-sleep-playonly.v1\', \'0\'));\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    await p.waitForTimeout(400);\n    await play();\n    await arm(5);\n    await p.locator(\'#playBtn\').click();\n    await p.waitForTimeout(1200);\n    const offHeld = await line();\n    assert.match(offHeld.label, /^Pauses in /, \'a default timer counts down through a pause and still says so: \' + JSON.stringify(offHeld));\n    await sleep(3500);\n    const offLater = await line();\n    assert.notEqual(offLater.label, offHeld.label, \'and it is counting, so its number moves: \' + JSON.stringify(offLater) + \' was \' + JSON.stringify(offHeld));\n\n    console.log(\'PASS a held sleep timer says "Held at <time>" and does not move, a running one says "Pauses in" and counts, and the default timer still counts through a pause\');\n  });\n})();\n'

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('function sleepRender()', 'sleepHeldN', ROW_OLD):
    if _need not in s:
        raise SystemExit('prep: %s does not carry the code this round edits (%r)' % (os.path.basename(_bundle), _need[:40]))
if '"Held at ": [' in s:
    print('prep: the held words are already in this tree')
else:
    if s.count(OLD) != 1:
        raise SystemExit('prep: expected 1 copy of the sleep label write, found %d' % s.count(OLD))
    s = s.replace(OLD, NEW, 1)
    if s.count(ROW_OLD) != 1:
        raise SystemExit('prep: expected 1 copy of the "Pauses in " translation row, found %d' % s.count(ROW_OLD))
    s = s.replace(ROW_OLD, ROW_NEW, 1)
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: a held sleep timer says it is held, in English, Hindi and Gujarati')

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
          'scripts/prep-14148.py', 'scripts/land-14148.sh', 'scripts/patch-14148.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14148.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14148.py')
