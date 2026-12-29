#!/usr/bin/env python3
"""Round 14220 (w12): the note's bar runs, and a late Alt+Z says so.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. Two promises on one note, so it
carries a bundle edit, two guards and a lane-note section; the version and the ledger row are the landing's.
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

GUARD = 'tests/round14220-the-notes-bar-runs-and-a-late-undo-says-so.test.cjs'
BGUARD = 'tests/round14220-the-notes-bar-runs-and-a-late-undo-says-so.browser.cjs'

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

DRAIN_OLD = """    try { toastEl.style.setProperty('--tms', showMs + 'ms'); } catch (e) {}
    toastTimer = setTimeout(hideToast3449, showMs);
"""
DRAIN_NEW = """    try { toastEl.style.setProperty('--tms', showMs + 'ms'); } catch (e) {}
    /* Round 14220 (w12): the thin bar that says how long a note lives was only ever started on the queue's own repaint, so a
       note painted straight to the line - every Undo note among them - never showed it. Measured on the base: sampled every
       500 ms for 16 s after a queue removal, the note never carried vp-drain and its ::before stayed at scaleX(0) while
       --tms correctly said 10000ms. The bar starts here now, by the same call that sets the note's life (round 9385's rule). */
    toastEl.classList.remove("vp-drain"); void toastEl.offsetWidth; toastEl.classList.add("vp-drain");
    toastTimer = setTimeout(hideToast3449, showMs);
"""

KEY_OLD = """    if (!toastEl || !toastEl.classList.contains("show")) return;
    var btn = toastEl.querySelector(".vp-undo:not(.vp-offer)");
    if (!btn) return;
    e.preventDefault();
    btn.click();
  }, true);
"""
KEY_NEW = """    var liveNote14220 = !!(toastEl && toastEl.classList.contains("show"));
    var btn = liveNote14220 ? toastEl.querySelector(".vp-undo:not(.vp-offer)") : null;
    if (!btn) {
      /* Round 14220 (w12): this note names the key, and once the note had gone the key did nothing at all - the handler
         returned before it could say anything, so a person one second late got silence. An offer that has gone says so
         once, within a minute of it being made, and never on a press that never had an offer behind it. */
      if (lastUndo14220 && Date.now() - lastUndo14220.at < 60000) {
        lastUndo14220 = null;
        e.preventDefault();
        toast(T("Too late to undo - that offer has gone."));
      }
      return;
    }
    e.preventDefault();
    btn.click();
  }, true);
  Object.assign(TR_MSG, {
    "Too late to undo - that offer has gone.": ["\\u092c\\u0939\\u0941\\u0924 \\u0926\\u0947\\u0930 \\u0939\\u094b \\u0917\\u0908 - \\u0935\\u0939 \\u0935\\u093e\\u092a\\u0938 \\u0932\\u0947\\u0928\\u0947 \\u0915\\u093e \\u0935\\u093f\\u0915\\u0932\\u094d\\u092a \\u091c\\u093e \\u091a\\u0941\\u0915\\u093e \\u0939\\u0948.", "\\u0aac\\u0ab9\\u0ac1 \\u0aae\\u0acb\\u0aa1\\u0ac1\\u0a82 \\u0aa5\\u0a88 \\u0a97\\u0aaf\\u0ac1\\u0a82 - \\u0a8f \\u0aaa\\u0abe\\u0a9b\\u0ac1\\u0a82 \\u0ab2\\u0ac7\\u0ab5\\u0abe\\u0aa8\\u0acb \\u0ab5\\u0abf\\u0a95\\u0ab2\\u0acd\\u0aaa \\u0a97\\u0aaf\\u0acb."]
  });
"""

MEM_OLD = """  var toastKind9263 = "", toastHasUndo9263 = false, toastMsg9263 = "";
"""
MEM_NEW = """  var toastKind9263 = "", toastHasUndo9263 = false, toastMsg9263 = "";
  /* Round 14220 (w12): the last undo offer this page made, so a press of the key the note names can say the offer has gone
     rather than doing nothing. */
  var lastUndo14220 = null;
"""

REC_OLD = """    toastEl._undo = b;
    toastEl.appendChild(b);
"""
REC_NEW = """    lastUndo14220 = { msg: msg, at: Date.now() };
    toastEl._undo = b;
    toastEl.appendChild(b);
"""

SECTION = '''## Round 14220 (w12) - the note's bar runs, and a late Alt+Z answers

Two promises on the same note, both measured false on the base.

The thin bar along the note's bottom edge is meant to run for exactly as long as the note lives (round 173), so a glance says
how long an Undo still has. Sampled every 500 ms for 16 s after a queue removal: the note never carried `vp-drain` and its
`::before` stayed at `scaleX(0)` - the bar never appeared - while `--tms` correctly said `10000ms`. The class was only ever
added on the queue's own repaint path, never where a note is painted, so every note painted straight to the line (every Undo
note among them) had no bar at all. It now starts in the same block that sets the note's own `--tms`, which is the rule round
9385 wrote for the queue path.

The note also advertises `Undo (Alt+Z)`, and once the note had gone the key did nothing at all: the handler returned unless a
note was showing, so a person one second late got silence. An offer that has gone now answers once, within a minute of being
made - "Too late to undo - that offer has gone." in Hindi and Gujarati in the same row - and a press with no offer behind it
still does nothing, so the key does not become a running commentary.

What was measured and left alone: with the note up, Alt+Z still clicks the live Undo and the row comes back.

Guard: `tests/round14220-the-notes-bar-runs-and-a-late-undo-says-so.browser.cjs` drives the bar (present, running for the
note's own time, visibly drained two seconds in), the late press (says so, restores nothing) and the live press (still undoes,
no late sentence). The node guard holds the paint block, the three languages, and the once-only rule.
'''

TEST_SRC = '/* Round 14220 (w12): the note\'s bar starts where the note is painted, and a late Alt+Z answers.\n *\n * The browser guard drives both. This one holds the source: the drain class is added in the same block that sets the note\'s\n * own --tms (so the bar and the life are set by one call, which is the rule round 9385 wrote), the late-Undo sentence exists\n * in Hindi and Gujarati, and the key handler says it instead of returning silently when no undo is live. */\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'fs\');\nconst path = require(\'path\');\n\nconst root = path.resolve(__dirname, \'..\');\nconst html = fs.readFileSync(path.join(root, \'index.html\'), \'utf8\');\nconst named = (html.match(/app-1\\.[0-9a-f]+\\.js/) || [])[0];\nassert.ok(named, \'the page names an app-1 bundle\');\nconst app = fs.readFileSync(path.join(root, named), \'utf8\');\n\n// the bar is started by the same call that sets the note\'s life\nconst paint = app.slice(app.indexOf("toastEl.style.setProperty(\'--tms\'"), app.indexOf("toastEl.style.setProperty(\'--tms\'") + 700);\nassert.ok(/classList\\.add\\("vp-drain"\\)/.test(paint), \'the paint starts the bar where it sets --tms: \' + paint.slice(0, 160).replace(/\\n/g, \' \'));\nassert.ok(paint.indexOf(\'--tms\') < paint.indexOf(\'vp-drain\'), \'and sets the life before the bar runs\');\n\n// the late answer\nassert.ok(app.includes(\'T("Too late to undo - that offer has gone.")\'), \'the late answer is asked for through T()\');\nconst row = app.match(/"Too late to undo - that offer has gone\\.":\\s*\\[([^\\]]*)\\]/);\nassert.ok(row, \'the sentence has a translation row\');\nconst parts = (row[1].match(/"[^"]*"/g) || []).map((x) => x.slice(1, -1));\nassert.equal(parts.length, 2, \'the row carries Hindi and Gujarati: \' + row[1].slice(0, 60));\nparts.forEach((x, i) => assert.ok(x.replace(/\\s/g, \'\').length > 4, \'column \' + i + \' is not empty\'));\n\n// the key handler: a live undo still clicks, and with none it says so once\nconst key = app.slice(app.indexOf(\'if (!e.altKey || e.ctrlKey\'), app.indexOf(\'if (!e.altKey || e.ctrlKey\') + 1400);\nassert.ok(/lastUndo14220/.test(key), \'the handler remembers the last offer it made\');\nassert.ok(key.includes(\'Too late to undo\'), \'and says the offer has gone when there is no live undo\');\nassert.ok(key.indexOf(\'btn.click()\') > key.indexOf(\'Too late to undo\'), \'while a live undo still clicks its button\');\nassert.ok(/lastUndo14220 = null;/.test(key), \'and says it once, not on every press after\');\nconsole.log(\'PASS the bar starts where the note is painted, and a late Alt+Z says the offer has gone, in three languages\');\n'
BGUARD_SRC = '/* Round 14220 (w12): the note\'s own promises - its bar runs, and a late Alt+Z says so.\n *\n * Two promises on the same note, both measured false on the base:\n *   - the thin bar along the note\'s bottom edge is meant to run for exactly as long as the note lives (round 173). Sampled\n *     every 500 ms for 16 s after a queue removal, the note never carried vp-drain and its ::before stayed at scaleX(0) - the\n *     bar never appeared - because the class was only ever added on the queue\'s own repaint path, not where a note is painted.\n *   - the note advertises "Undo (Alt+Z)", and once the note had gone Alt+Z did nothing at all: the handler returned unless a\n *     note was showing, so a person one second late got silence instead of an answer.\n *\n * This guard drives both, and keeps the live case intact: with the note up, Alt+Z still undoes. */\nconst assert = require(\'node:assert/strict\');\nconst path = require(\'node:path\');\nconst harness = require(\'./round538-harness.cjs\');\nconst fake = require(\'./fake-player-iframe.cjs\');\nprocess.chdir(path.join(__dirname, \'..\'));\n\n(async () => {\n  await harness(async ({ p }) => {\n    await fake.install(p);\n    await p.evaluate(() => {\n      localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\' }));\n      localStorage.setItem(\'vp-library.v1\', JSON.stringify({ queue: [{ id: \'aaaaaaaaaaa\', title: \'Alpha\' }, { id: \'bbbbbbbbbbb\', title: \'Beta\' }], favs: [], later: [], hist: [] }));\n    });\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    await p.waitForTimeout(400);\n    const reveal = () => p.evaluate(() => {\n      document.querySelectorAll(\'details\').forEach((d) => { d.open = true; });\n      const c = document.getElementById(\'controls\');\n      if (c) { c.hidden = false; c.removeAttribute(\'hidden\'); c.style.display = \'flex\'; }\n    });\n    await reveal();\n    const note = () => p.evaluate(() => {\n      const t = document.getElementById(\'vpToast\');\n      const cs = getComputedStyle(t);\n      return { shown: t.classList.contains(\'show\'), drain: t.classList.contains(\'vp-drain\'),\n               tms: cs.getPropertyValue(\'--tms\').trim(),\n               dur: getComputedStyle(t, \'::before\').animationDuration,\n               tf: getComputedStyle(t, \'::before\').transform,\n               text: (t.textContent || \'\').replace(/\\s+/g, \' \').trim(), undo: !!t.querySelector(\'.vp-undo\') };\n    });\n    const queue = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem(\'vp-library.v1\') || \'{}\').queue.map((x) => x.id); } catch (e) { return []; } });\n    const remove = () => p.locator(\'#queueList\').locator(\'button\', { hasText: /^Remove$/ }).first().click();\n\n    // 1: the bar runs, and it runs for the note\'s own life\n    await remove();\n    await p.waitForTimeout(300);\n    const painted = await note();\n    assert.equal(painted.shown, true, \'the note is up\');\n    assert.equal(painted.undo, true, \'and it offers an Undo\');\n    assert.equal(painted.drain, true, \'the note carries the bar that says how long it lives: \' + JSON.stringify(painted));\n    const secs = (v) => { const m = /([0-9.]+)\\s*(ms|s)/.exec(v || \'\'); return m ? Number(m[1]) / (m[2] === \'ms\' ? 1000 : 1) : null; };\n    assert.equal(secs(painted.dur), secs(painted.tms), \'and the bar runs for exactly the note\\\'s own time (\' + painted.dur + \' vs \' + painted.tms + \')\');\n    await p.waitForTimeout(1800);\n    const mid = await note();\n    assert.equal(mid.shown, true, \'the note is still up two seconds in\');\n    const scale = (m) => { const v = /matrix\\(([-0-9.]+),/.exec(m || \'\'); return v ? Number(v[1]) : null; };\n    const s = scale(mid.tf);\n    assert.ok(s !== null && s > 0.4 && s < 0.98, \'and its bar has visibly drained, not stayed full or empty: \' + mid.tf);\n\n    // 2: the note goes, and a late Alt+Z answers instead of doing nothing\n    await p.waitForTimeout(9500);\n    const gone = await note();\n    assert.equal(gone.undo, false, \'the undo offer has gone by now: \' + JSON.stringify(gone));\n    assert.equal(/Removed from queue/.test(gone.text), false, \'and the removal note is not the one on the line: \' + JSON.stringify(gone.text));\n    const before = await queue();\n    await p.keyboard.press(\'Alt+z\');\n    let late = null;\n    for (let i = 0; i < 25; i++) {\n      late = await note();\n      if (/Too late to undo/i.test(late.text)) break;\n      await p.waitForTimeout(200);\n    }\n    assert.match(late.text, /Too late to undo/i, \'a late Alt+Z says the offer has gone rather than nothing: \' + JSON.stringify(late.text));\n    assert.deepEqual(await queue(), before, \'and nothing was restored by it\');\n\n    // 3: with the note up, Alt+Z still undoes\n    await p.evaluate(() => { const t = document.getElementById(\'vpToast\'); t.classList.remove(\'show\'); });\n    await p.waitForTimeout(300);\n    await remove();\n    await p.waitForTimeout(400);\n    const live = await note();\n    assert.equal(live.undo, true, \'a fresh note with an Undo is up\');\n    const removedIds = await queue();\n    await p.keyboard.press(\'Alt+z\');\n    await p.waitForTimeout(700);\n    const afterLive = await queue();\n    assert.equal(afterLive.length, removedIds.length + 1, \'Alt+Z on a live note still puts the row back: \' + JSON.stringify(afterLive) + \' was \' + JSON.stringify(removedIds));\n    const said = await note();\n    assert.equal(/Too late to undo/i.test(said.text), false, \'and it does not say the offer had gone: \' + JSON.stringify(said.text));\n\n    console.log(\'PASS the note\\\'s bar runs for its own life, a late Alt+Z says the offer has gone and restores nothing, and a live Alt+Z still undoes\');\n  });\n})();\n'

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('vp-drain', 'toastHasUndo9263', 'vp-undo:not(.vp-offer)'):
    if _need not in s:
        raise SystemExit('prep: %s does not carry the code this round edits (%r)' % (os.path.basename(_bundle), _need))
if 'lastUndo14220' in s:
    print('prep: the round is already in this tree')
else:
    for _old, _label in ((DRAIN_OLD, 'the note paint'), (KEY_OLD, 'the Alt+Z handler'), (MEM_OLD, 'the toast variables'), (REC_OLD, 'the undo attach')):
        if s.count(_old) != 1:
            raise SystemExit('prep: expected 1 copy of %s, found %d' % (_label, s.count(_old)))
    s = s.replace(DRAIN_OLD, DRAIN_NEW, 1)
    s = s.replace(KEY_OLD, KEY_NEW, 1)
    s = s.replace(MEM_OLD, MEM_NEW, 1)
    s = s.replace(REC_OLD, REC_NEW, 1)
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: the note bar starts where the note is painted, and a late Alt+Z says the offer has gone')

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
          'scripts/prep-14220.py', 'scripts/land-14220.sh', 'scripts/patch-14220.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14220.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14220.py')
