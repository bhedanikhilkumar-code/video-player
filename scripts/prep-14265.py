#!/usr/bin/env python3
"""Round 14265 (w12): a second undo note no longer eats the first.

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

GUARD = 'tests/round14265-a-second-undo-note-keeps-the-first.test.cjs'
BGUARD = 'tests/round14265-a-second-undo-note-keeps-the-first.browser.cjs'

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

STASH_OLD = """  function toastUndo(msg, undoFn, doneMsg) {
    vpUndoKeep13900(msg, doneMsg);
"""
STASH_NEW = """  function toastUndo(msg, undoFn, doneMsg) {
    vpUndoKeep13900(msg, doneMsg);
    /* Round 14265 (w12): a second undo note used to take the first one's Undo with it - the paint clears the note's children,
       so the chip (and the offer behind it) was gone before anything could put it back. Measured on the base: remove a
       favourite, then a Watch later row 250 ms later, one chip on the line, and only the later row came back; the favourite was
       gone for good under a note that had promised its undo. A displaced offer is put on the note queue as a keep note with the
       same function, before the paint runs, so it returns after the newer note's time and both removals stay undoable. The
       queue's cap still bounds the stack, and a note it drops is counted and reported by round 9808. */
    var carried14265 = (toastEl && toastEl.classList.contains("show")) ? toastEl.querySelector(".vp-undo:not(.vp-offer)") : null;
    var offer14265 = carried14265 && carried14265._undoOffer14265;
    if (offer14265 && offer14265.undoFn && !offer14265.spent) {
      offer14265.spent = true;
      toastQueue9263.push({ msg: offer14265.msg, ms: 10000, keep: true, kind: "", after: function () { attachUndo9075(offer14265.msg, offer14265.undoFn, offer14265.doneMsg); } });
      while (toastQueue9263.length > TOAST_CAP9263) toastDropOldest9263();
    }
"""

OFFER_OLD = """    toastEl._undo = b;
    toastEl.appendChild(b);
"""
OFFER_NEW = """    b._undoOffer14265 = { msg: msg, undoFn: undoFn, doneMsg: doneMsg, spent: false };
    toastEl._undo = b;
    toastEl.appendChild(b);
"""

SECTION = '''## Round 14265 (w12) - a second undo note no longer eats the first

Measured on the base: remove a favourite, then a Watch later row 250 ms later. The second note replaces the first, exactly one
Undo chip exists, and it restores only the Watch later row - the favourite is gone for good, under a note that had promised
"Removed from favourites - Undo (Alt+Z)". The note queue already holds a note that carries a live Undo until the line is free,
so the machinery for a second chance was there; what was missing was putting the displaced offer back on it.

A chip now carries its own offer (its message, its undo function and its done message), and a displaced offer goes back on the
queue as a keep note with the same function. After the newer note's time the earlier note returns with its own Undo, so both
removals stay undoable, in the order they were made. The queue's cap of three still bounds the stack, and a note the cap drops
is already counted and reported by round 9808.

Two things this does not change: exactly one Undo is on the line at a time, and the newest action always owns it first. An
offer that has been spent (its Undo pressed, or the note it belonged to replaced twice) is not queued again.

Guard: `tests/round14265-a-second-undo-note-keeps-the-first.browser.cjs` removes a favourite and a Watch later row a quarter of
a second apart, undoes the newer one, waits for the earlier note to come back with its own Undo, undoes that, and checks both
rows are home. The node guard holds the offer on the chip, the queue push with the same function, and the cap.
'''


TEST_SRC = "/* Round 14265 (w12): a displaced undo offer goes behind the newer one, not into the bin.\n *\n * The browser guard drives it. This one holds the source: the chip carries its own offer (message, undo function, done\n * message), a displaced offer is pushed onto the note queue as a keep note with the same function, and the queue's cap is\n * still enforced so the stack cannot grow without bound. */\nconst assert = require('node:assert/strict');\n// Round 9351: the assembled page is the thing under test - index.html alone is a page with no script in it once the app\n// lives in its own file - so it comes from the helper every source reader uses.\nconst app = require('./page-source.cjs')();\n\n// the chip remembers its own offer\nassert.ok(app.includes('b._undoOffer14265 = { msg: msg, undoFn: undoFn, doneMsg: doneMsg, spent: false };'),\n  'the Undo chip carries its own offer');\n// a displaced offer is queued, with the same function, as a keep note, before the paint clears the chip\nconst tu = app.slice(app.indexOf('function toastUndo(msg, undoFn, doneMsg)'), app.indexOf('function toastUndo(msg, undoFn, doneMsg)') + 2500);\nassert.ok(/carried14265/.test(tu), 'the undo toast looks for the offer already on the line');\nassert.ok(/toastQueue9263\\.push\\(\\{ msg: offer14265\\.msg, ms: 10000, keep: true/.test(tu), 'and puts it back on the note queue as a keep note');\nassert.ok(/attachUndo9075\\(offer14265\\.msg, offer14265\\.undoFn, offer14265\\.doneMsg\\)/.test(tu), 'whose turn re-attaches the same undo');\nassert.ok(/while \\(toastQueue9263\\.length > TOAST_CAP9263\\) toastDropOldest9263\\(\\)/.test(tu), 'and the queue cap still bounds the stack');\nassert.ok(tu.indexOf('carried14265') < tu.indexOf('toast(msg, 10000'), 'the stash happens before the paint that clears the chip');\nconsole.log('PASS a displaced undo offer is stashed before the paint clears it, queued with its own function as a keep note, and the cap still bounds the stack');\n"
BGUARD_SRC = '/* Round 14265 (w12): a second undo note no longer eats the first.\n *\n * Measured on the base: remove a favourite, then a Watch later row 250 ms later. The second note replaces the first, exactly\n * one Undo chip exists, and it restores only the Watch later row - the favourite is gone for good, under a note that had\n * promised "Removed from favourites - Undo (Alt+Z)".\n *\n * The earlier offer now comes back: when a note with an Undo is displaced by another, its offer is put behind the newer one\n * in the note queue (the queue already holds a keep note until the line is free), so after the second note\'s time the first\n * note returns with its own Undo, and both removals stay undoable. The queue\'s own cap still applies, and a note dropped by it\n * is already counted and reported by round 9808. */\nconst assert = require(\'node:assert/strict\');\nconst path = require(\'node:path\');\nconst harness = require(\'./round538-harness.cjs\');\nconst fake = require(\'./fake-player-iframe.cjs\');\nprocess.chdir(path.join(__dirname, \'..\'));\n\n(async () => {\n  await harness(async ({ p }) => {\n    await fake.install(p);\n    await p.evaluate(() => {\n      localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\' }));\n      localStorage.setItem(\'vp-library.v1\', JSON.stringify({ queue: [], favs: [{ id: \'ccccccccccc\', title: \'Gamma\' }], later: [{ id: \'ddddddddddd\', title: \'Delta\' }], hist: [] }));\n    });\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    await p.waitForTimeout(400);\n    await p.evaluate(() => {\n      document.querySelectorAll(\'details\').forEach((d) => { d.open = true; });\n      const c = document.getElementById(\'controls\');\n      if (c) { c.hidden = false; c.removeAttribute(\'hidden\'); c.style.display = \'flex\'; }\n    });\n    const store = () => p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem(\'vp-library.v1\') || \'{}\'); return { favs: (s.favs || []).map((x) => x.id), later: (s.later || []).map((x) => x.id) }; } catch (e) { return {}; } });\n    const note = () => p.evaluate(() => {\n      const t = document.getElementById(\'vpToast\');\n      const u = t.querySelector(\'.vp-undo\');\n      return { shown: t.classList.contains(\'show\'), text: (t.textContent || \'\').replace(/\\s+/g, \' \').trim(),\n               undo: !!u, undoLabel: u ? (u.getAttribute(\'aria-label\') || \'\') : \'\' };\n    });\n    const undoButtons = () => p.locator(\'#vpToast .vp-undo\').count();\n\n    // let the boot\'s own "still undoable after the reload" offer have its turn, then clear it so it cannot be mistaken for\n    // the note this round is about\n    await p.waitForTimeout(3200);\n    await p.evaluate(() => { try { sessionStorage.removeItem(\'vp-undo-keep.v1\'); } catch (e) {} const t = document.getElementById(\'vpToast\'); if (t) t.classList.remove(\'show\'); });\n    await p.waitForTimeout(300);\n    const seeded = await store();\n    assert.deepEqual(seeded, { favs: [\'ccccccccccc\'], later: [\'ddddddddddd\'] }, \'both rows are there to begin with\');\n\n    // two removals, a quarter of a second apart\n    await p.locator(\'#favList\').locator(\'button\', { hasText: /^Remove$/ }).first().click();\n    await p.waitForTimeout(250);\n    await p.locator(\'#laterList\').locator(\'button\', { hasText: /^Remove$/ }).first().click();\n    await p.waitForTimeout(500);\n    const now = await note();\n    const afterBoth = await store();\n    assert.deepEqual(afterBoth, { favs: [], later: [] }, \'both rows are removed\');\n    assert.equal(await undoButtons(), 1, \'exactly one Undo is on the line at a time: \' + JSON.stringify(now));\n    assert.match(now.text, /Watch later/, \'and it is the newer removal that owns it: \' + JSON.stringify(now.text));\n\n    // the newer note\'s undo works\n    await p.locator(\'#vpToast .vp-undo\').first().click();\n    await p.waitForTimeout(600);\n    const afterFirstUndo = await store();\n    assert.deepEqual(afterFirstUndo.later, [\'ddddddddddd\'], \'the newer removal is undone: \' + JSON.stringify(afterFirstUndo));\n\n    // and the earlier offer comes back on its own, with its own undo\n    let back = null;\n    for (let i = 0; i < 40; i++) {\n      back = await note();\n      if (back.undo && /^Removed from favourites/.test(back.text) && !/reload/i.test(back.text)) break;\n      await p.waitForTimeout(250);\n    }\n    assert.ok(back && back.undo && /^Removed from favourites/.test(back.text), \'the earlier offer comes back with its own undo instead of being lost: \' + JSON.stringify(back));\n    const backStore = await store();\n    assert.deepEqual(backStore.favs, [], \'and the favourite is still removed at that point: \' + JSON.stringify(backStore));\n    await p.locator(\'#vpToast .vp-undo\').first().click();\n    await p.waitForTimeout(600);\n    const finalStore = await store();\n    assert.deepEqual(finalStore, { favs: [\'ccccccccccc\'], later: [\'ddddddddddd\'] }, \'both removals are undone in the end: \' + JSON.stringify(finalStore));\n\n    console.log(\'PASS two removals in a row each keep their own undo: the newer one owns the line, the earlier offer comes back afterwards, and both rows return\');\n  });\n})();\n'

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('toastQueue9263', 'TOAST_CAP9263', 'vp-undo:not(.vp-offer)'):
    if _need not in s:
        raise SystemExit('prep: %s does not carry the code this round edits (%r)' % (os.path.basename(_bundle), _need))
if '_undoOffer14265' in s:
    print('prep: the round is already in this tree')
else:
    for _old, _label in ((STASH_OLD, 'the undo toast'), (OFFER_OLD, 'the undo attach')):
        if s.count(_old) != 1:
            raise SystemExit('prep: expected 1 copy of %s, found %d' % (_label, s.count(_old)))
    s = s.replace(STASH_OLD, STASH_NEW, 1)
    s = s.replace(OFFER_OLD, OFFER_NEW, 1)
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: a displaced undo offer goes on the queue before the paint clears it')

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
          'scripts/prep-14265.py', 'scripts/land-14265.sh', 'scripts/patch-14265.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14265.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14265.py')
