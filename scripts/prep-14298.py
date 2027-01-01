#!/usr/bin/env python3
"""Round 14298 (w12): a row another tab saved right after this tab emptied a list stays saved.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. One bundle edit, two guards and a
lane-note section; the version and the ledger row are the landing's.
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

GUARD = 'tests/round14298-a-save-after-an-empty-list-survives.test.cjs'
BGUARD = 'tests/round14298-a-save-after-an-empty-list-survives.browser.cjs'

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

OLD = """        var gone = libClearedIds7472[k] || [];
        var kept = o[k].filter(function (x) { return !(x && x.id && gone.indexOf(x.id) !== -1); });"""
NEW = """        /* Round 14298 (w12): a row another tab saved right after this one emptied the list is not the clear's row back.
           The arriving copy carries the clear it was written after - every save keeps cleared7472 - so a copy whose mark is
           this clear or newer was written by a tab that knew the list was empty, and a cleared row it holds again was put
           back on purpose. A copy from a tab that never saw the clear still loses those rows, and the store is still told
           what the clear said below. Measured on the base: remove the last favourite here, save the same video from history
           in the other tab, and the save vanished in both tabs under a note that said it was saved. */
        var seenBy14298 = (o.cleared7472 && typeof o.cleared7472 === "object") ? o.cleared7472[k] : null;
        if (typeof seenBy14298 === "number" && seenBy14298 >= libClearedAt7472[k]) return;
        var gone = libClearedIds7472[k] || [];
        var kept = o[k].filter(function (x) { return !(x && x.id && gone.indexOf(x.id) !== -1); });"""

SECTION = '## Round 14298 (w12) - a row another tab saved right after a list was emptied stays saved\n\nTwo real tabs on one library, measured on the base: remove the last favourite in tab A, so the list is empty, then press Save\non the same video in tab B\'s history. B writes the row and says "Added to favourites: Gamma"; tab A\'s storage listener takes\nthe arriving row for one its clear removed and writes the store back without it. The row is gone in both tabs under a note\nthat promised it was saved - the note is honest about the press and wrong about the result.\n\nThe cause is that a list a single removal emptied is a clear to the library (round 14221), and the ten-second reassert that\nkeeps a clear stuck could not tell the clear\'s row coming back from a deliberate re-add. It can: the clear is written into the\nstore as `cleared7472`, and every later save carries that mark forward, so a copy whose mark is this clear or newer was\nwritten by a tab that knew the list was empty. The listener now drops a cleared row only out of a copy that never saw the\nclear. A copy that carries the mark and holds the row again is a re-add and is kept, and the store is still told what the\nclear said.\n\nMeasured after: the row B saved is in the store, painted in both tabs, still there four seconds later (inside the old window),\nand still there after tab A reloads.\n\nGuard: `tests/round14298-a-save-after-an-empty-list-survives.browser.cjs` drives the two tabs, the removal that empties the\nlist, the save in the other tab, the four-second wait and the reload; red on the base with "the row tab B just saved is in the\nlibrary, not wiped by tab A". The node guard holds the order of the check (before the drop) and that a copy from a tab that\nnever saw the clear is still filtered.\n'

TEST_SRC = '/* Round 14298 (w12): a row another tab saved right after this tab emptied a list stays saved.\n *\n * Measured on the base with two real tabs: remove the last favourite in tab A (the list is now empty, which the library\n * reads as a clear), then save the same video from history in tab B. Tab B writes the row and says "Added to favourites:\n * Gamma"; tab A\'s storage listener treats the arriving row as the one its clear removed and writes the store back without\n * it. The row is gone in both tabs under a note that promised it was saved.\n *\n * This guard holds the source of the fix: before the listener drops a cleared id out of the arriving copy, it asks whether\n * that copy was written by a tab that already knew about the clear (the clear is written into the store as cleared7472,\n * and a tab that saves afterwards carries the mark). A copy that carries the mark and holds the row again is a deliberate\n * re-add and is left alone; a copy from a tab that never saw the clear is still filtered, and the store is still told what\n * the clear said. */\nconst assert = require(\'node:assert/strict\');\n// Round 9351: the assembled page is the thing under test, so it comes from the helper every source reader uses.\nconst app = require(\'./page-source.cjs\')();\n\nconst at = app.indexOf(\'var reassert7472 = false;\');\nassert.ok(at > 0, \'the storage listener still carries the reassert block this round edits\');\nconst block = app.slice(at, at + 1400);\nassert.ok(/seenBy14298/.test(block), \'the listener asks whether the arriving copy already knew about this clear\');\nassert.ok(block.indexOf(\'seenBy14298\') < block.indexOf(\'var gone = libClearedIds7472[k]\'),\n  \'and it asks before it drops a row the clear removed\');\nassert.ok(/if \\(typeof seenBy14298 === "number" && seenBy14298 >= libClearedAt7472\\[k\\]\\) return;/.test(block),\n  \'a copy written after the clear is not filtered, because a cleared row it holds again was put back on purpose\');\nassert.ok(/var kept = o\\[k\\]\\.filter\\(function \\(x\\) \\{ return !\\(x && x\\.id && gone\\.indexOf\\(x\\.id\\) !== -1\\); \\}\\);/.test(block),\n  \'a copy from a tab that never saw the clear is still filtered\');\nassert.ok(/localStorage\\.setItem\\(LIB_KEY, JSON\\.stringify\\(stRe7472\\)\\);/.test(app),\n  \'and the store is still told what the clear said\');\nconsole.log(\'PASS the listener drops a cleared row only out of a copy that never saw the clear, so a deliberate re-add in another tab is left alone\');\n'
BGUARD_SRC = '/* Round 14298 (w12): a row another tab saved right after this tab emptied a list stays saved.\n *\n * Measured on the base with two real tabs on one library: remove the last favourite in tab A, then press "Save" on the same\n * video in tab B\'s history. B writes the row and says "Added to favourites: Gamma"; A\'s storage listener takes the arriving\n * row for one its clear removed and writes the store back without it, so the row vanishes in both tabs while B\'s note says\n * it was saved. A list that a single removal emptied is a clear to the library, and the ten-second reassert that keeps a\n * clear stuck was undoing a deliberate re-add as well.\n *\n * Now the listener asks whether the copy it is holding was written by a tab that knew about the clear (the clear is written\n * into the store as cleared7472, and every later save carries the mark): a copy that carries it and holds the row again is a\n * re-add and is kept, while a copy from a tab that never saw the clear is still filtered. The guard drives the real two-tab\n * case and then watches for the rest of the reassert window, so a delayed wipe would still be caught. */\nconst assert = require(\'node:assert/strict\');\nconst path = require(\'node:path\');\nconst harness = require(\'./round538-harness.cjs\');\nconst fake = require(\'./fake-player-iframe.cjs\');\nprocess.chdir(path.join(__dirname, \'..\'));\n\nconst G = { id: \'ccccccccccc\', title: \'Gamma\', url: \'https://www.youtube.com/watch?v=ccccccccccc\' };\n\nconst ready = async (q) => {\n  await q.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n  await q.waitForTimeout(400);\n  await q.evaluate(() => {\n    document.querySelectorAll(\'details\').forEach((d) => { d.open = true; });\n    const c = document.getElementById(\'controls\');\n    if (c) { c.hidden = false; c.removeAttribute(\'hidden\'); c.style.display = \'flex\'; }\n  });\n  // the boot\'s own "still undoable after the reload" offer has its turn first, so it cannot be mistaken for this round\'s note\n  await q.waitForTimeout(3200);\n  await q.evaluate(() => { try { sessionStorage.removeItem(\'vp-undo-keep.v1\'); } catch (e) {} const t = document.getElementById(\'vpToast\'); if (t) t.classList.remove(\'show\'); });\n  await q.waitForTimeout(300);\n};\nconst store = (q) => q.evaluate(() => {\n  try { const s = JSON.parse(localStorage.getItem(\'vp-library.v1\') || \'{}\'); return { favs: (s.favs || []).map((x) => x.id), hist: (s.hist || []).map((x) => x.id) }; } catch (e) { return {}; }\n});\nconst note = (q) => q.evaluate(() => {\n  const t = document.getElementById(\'vpToast\');\n  return { shown: t.classList.contains(\'show\'), text: (t.textContent || \'\').replace(/\\s+/g, \' \').trim().slice(0, 80) };\n});\n\n(async () => {\n  await harness(async ({ p, c, origin }) => {\n    await fake.install(p);\n    await p.evaluate((g) => {\n      localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\' }));\n      localStorage.setItem(\'vp-library.v1\', JSON.stringify({ queue: [], favs: [g], later: [], hist: [g] }));\n    }, G);\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await ready(p);\n\n    // the second tab, on the same library\n    const B = await c.newPage();\n    B.setDefaultTimeout(8000);\n    await fake.install(B);\n    await B.goto(origin + \'/\', { waitUntil: \'domcontentloaded\', timeout: 60000 });\n    await ready(B);\n\n    assert.deepEqual((await store(p)).favs, [G.id], \'the favourite is there in both tabs to begin with\');\n\n    // tab A removes the last favourite, so the list is empty - a clear as far as the library is concerned\n    await p.locator(\'#favList\').locator(\'button\', { hasText: /^Remove$/ }).first().click();\n    await p.waitForTimeout(700);\n    assert.deepEqual((await store(p)).favs, [], \'the removal emptied the list\');\n\n    // tab B saves the same video from its history\n    await B.locator(\'#histList button[aria-label^="☆ Save"]\').first().click();\n    await B.waitForTimeout(1500);\n    const saidInB = await note(B);\n    assert.match(saidInB.text, /Added to favourites/i, \'tab B says the row was saved: \' + JSON.stringify(saidInB));\n\n    const inB = await store(B), inA = await store(p);\n    assert.deepEqual(inB.favs, [G.id],\n      \'the row tab B just saved is in the library, not wiped by tab A: \' + JSON.stringify({ inB, inA }));\n    assert.deepEqual(inA.favs, [G.id],\n      \'tab A does not wipe the row tab B just saved (its reassert ran against a copy that already knew about the clear): \' + JSON.stringify(inA));\n\n    // and it stays saved for the rest of the ten-second window, so a delayed wipe is caught too\n    await p.waitForTimeout(4000);\n    assert.deepEqual((await store(p)).favs, [G.id], \'the row is still saved four seconds later\');\n    assert.deepEqual((await store(B)).favs, [G.id], \'in both tabs\');\n\n    // tab A shows it, not just the store\n    const painted = await p.evaluate(() => {\n      const rows = [...document.querySelectorAll(\'#favList [data-id]\')].map((n) => n.getAttribute(\'data-id\'));\n      const text = (document.getElementById(\'favList\') || {}).textContent || \'\';\n      return { rows, says: /Gamma/.test(text) };\n    });\n    assert.ok(painted.rows.includes(G.id) || painted.says, \'tab A paints the row tab B saved: \' + JSON.stringify(painted));\n\n    // the row survives a reload of the tab that emptied the list\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await ready(p);\n    assert.deepEqual((await store(p)).favs, [G.id], \'and it is still there after a reload\');\n\n    console.log(\'PASS a row another tab saved right after this tab emptied the list stays saved, is painted, and survives a reload\');\n  });\n})();\n'

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('libClearedAt7472', 'libClearedIds7472', 'stRe7472'):
    if _need not in s:
        raise SystemExit('prep: %s does not carry the code this round edits (%r)' % (os.path.basename(_bundle), _need))
if 'seenBy14298' in s:
    print('prep: the round is already in this tree')
else:
    if s.count(OLD) != 1:
        raise SystemExit('prep: expected 1 copy of the reassert filter, found %d' % s.count(OLD))
    s = s.replace(OLD, NEW, 1)
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: the listener now keeps a cleared row that another tab put back on purpose')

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
          'scripts/prep-14298.py', 'scripts/land-14298.sh', 'scripts/patch-14298.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14298.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14298.py')
