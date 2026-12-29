#!/usr/bin/env python3
"""Round 14013 (w12): a playlist deleted in one tab stays deleted in the other.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. A change a person using the player
can see, so it carries a bundle edit, a node guard that drives the merge, a browser guard with two real tabs, and a lane-note
section; the version and the ledger row are the landing's, not this prep's.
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

GUARD = 'tests/round14013-a-playlist-deleted-in-one-tab-stays-deleted.test.cjs'
BGUARD = 'tests/round14013-a-playlist-deleted-in-one-tab-leaves-the-other.browser.cjs'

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

OLD = """    var names = Object.keys(curPos).concat(Object.keys(storedPos).filter(function (n) { return !(n in curPos) && !removed[n]; }));
"""
NEW = OLD + """    /* Round 14013 (w12): a playlist deleted in the other tab came back. The rule above - removals come from this tab's
       baseline diff, never from a playlist being absent - was written so a stale copy would not be read as a delete, and it
       left the other direction open: the store is missing a playlist the baseline has, this tab never touched it, and the
       merge put it back and saved it. Measured with two real tabs before this round: the tab still showing the playlist
       wrote it into the store a beat after the other tab deleted it, so the delete was lost in both tabs. A playlist the
       baseline holds and the store does not was deleted somewhere else, and that decision is the later one: it goes here
       too, whether or not this tab renamed or edited it. A playlist this tab made is not in the baseline, so the rule never
       touches it, and a playlist the store still has is not affected. */
    var deletedElsewhere14013 = {};
    Object.keys(curPos).forEach(function (n) {
      if ((n in basePos7473) && !(n in storedPos)) deletedElsewhere14013[n] = 1;
    });
    if (Object.keys(deletedElsewhere14013).length) {
      names = names.filter(function (n) { return !deletedElsewhere14013[n]; });
    }
"""

SECTION = '''## Round 14013 (w12) - a playlist deleted in one tab stays deleted in the other

Round 13986 fixed what a stale tab writes; this is what it does with a delete it never saw. The playlists merge keeps a
playlist when the store does not have it, because round 7473's rule reads removals off this tab's own baseline diff and never
off a playlist being absent - the rule exists so a stale copy is not mistaken for a delete. The other direction was open.

Measured with two real tabs before building (`measure-open-item.cjs`): playlist Mix on screen in both, the second tab with its
More menu open. The first tab deleted it - one write, `[]`. A beat later the second tab still showed Mix, and its own read of
`vp-playlists.v1` was `["Mix"]` again: it had written the deleted playlist back, so the delete was lost in both tabs and would
have come back on the next reload. That is worse than a stale screen: the person deleted something and the app undid it.

The merge now drops a playlist the baseline holds, the store does not, and this tab is writing - deleted somewhere else, and
that decision is the later one. It drops it whether or not this tab renamed or edited it, so a rename cannot outrun a delete.
Two things the rule deliberately does not touch: a playlist this tab made is not in the baseline, so it is never dropped; and
a playlist the store still has is merged exactly as before, including the videos the other tab added (13986) and the renames
(13986).

Guards: `tests/round14013-a-playlist-deleted-in-one-tab-stays-deleted.test.cjs` drives the merge in six states - the delete
alone, the delete against a rename, one of two deleted, a playlist made here, the carried-in video, and both tabs' videos in
one playlist - and is red on the base bundle by name on the first two. `tests/round14013-a-playlist-deleted-in-one-tab-leaves-the-other.browser.cjs`
does it with two real tabs: the row leaves the other tab's screen, the store stays empty, and it is still empty a moment later.
'''

TEST_SRC = '/* Round 14013 (w12): a playlist deleted in one tab stays deleted in the other.\n\n   The playlists merge (round 7473) keys removals off the baseline diff of the tab that is saving: "removals come from this\n   tab\'s baseline diff, never from a playlist being absent". That sentence was written so a stale copy would not be read as a\n   delete, and it left the other direction open - a playlist the other tab really did delete is absent from the store, and\n   this tab, which never touched it, puts it back and saves. Measured with two real tabs before this round: the tab still\n   showing the playlist wrote it back into the store a beat after the other tab deleted it, so the delete was lost in both.\n\n   This drives the merge itself, which is where the rule lives. The last two cases are the ones that must keep working: a\n   playlist this tab made is not in the baseline and is never dropped, and a playlist both tabs still have merges as before. */\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'fs\');\nconst path = require(\'path\');\nconst vm = require(\'vm\');\n\nconst root = path.resolve(__dirname, \'..\');\nconst html = fs.readFileSync(path.join(root, \'index.html\'), \'utf8\');\nconst named = (html.match(/app-1\\.[0-9a-f]+\\.js/) || [])[0];\nassert.ok(named, \'the page names an app-1 bundle\');\nconst app = fs.readFileSync(path.join(root, named), \'utf8\');\n\nconst from = app.indexOf(\'var plBase7473 = null;\');\nconst to = app.indexOf(\'plBase7473 = plSnap7473();\', from);\nassert.ok(from >= 0 && to > from, \'the bundle still carries the playlists merge (round 7473)\');\nconst ctx = { JSON, Object, String, Array, Math, console };\nctx.playlists = [];\nctx.PL_VID_CAP = 50;\nctx.validItem = function (x) { return !!(x && typeof x.id === \'string\' && /^[a-zA-Z0-9_-]{11}$/.test(x.id)); };\nvm.createContext(ctx);\nvm.runInContext(app.slice(from, to) + \'\\nthis.merge = plMerge7473;\', ctx);\nconst merge = ctx.merge;\nassert.equal(typeof merge, \'function\', \'the merge is a function this guard can drive\');\n\nconst A = { id: \'aaaaaaaaaaa\', title: \'A\' };\nconst B = { id: \'bbbbbbbbbbb\', title: \'B\' };\nconst names = (arr) => arr.map((p) => p.name);\nconst items = (arr, n) => arr.filter((p) => p.name === n)[0].items.map((x) => x.id[0]).join(\'\');\n\n// 1. the other tab deleted the playlist; this tab never touched it.\n{\n  const out = merge([], [{ name: \'Mix\', items: [A] }], [{ name: \'Mix\', items: [A] }]);\n  assert.deepEqual(names(out), [], \'a playlist deleted in the other tab is not put back: \' + names(out).join(\' | \'));\n}\n\n// 2. this tab renamed it and the other tab deleted it: the delete is the later decision, and the rename does not come back.\n{\n  const out = merge([], [{ name: \'Mix\', items: [A] }], [{ name: \'Mix2\', items: [A] }]);\n  assert.deepEqual(names(out), [], \'a deleted playlist stays deleted even when this tab renamed it: \' + names(out).join(\' | \'));\n}\n\n// 3. one of two playlists deleted in the other tab: that one goes, the one both tabs have stays.\n{\n  const out = merge([{ name: \'Mix\', items: [A] }], [{ name: \'Mix\', items: [A] }, { name: \'Zoo\', items: [B] }],\n    [{ name: \'Mix\', items: [A] }, { name: \'Zoo\', items: [B] }]);\n  assert.deepEqual(names(out), [\'Mix\'], \'only the deleted playlist goes: \' + names(out).join(\' | \'));\n}\n\n// 4. a playlist this tab made is not in the baseline, so the store not having it is not a delete - and the one deleted\n//    elsewhere still goes, in the same write.\n{\n  const out = merge([], [{ name: \'Mix\', items: [A] }], [{ name: \'Mix\', items: [A] }, { name: \'New\', items: [B] }]);\n  assert.deepEqual(names(out), [\'New\'], \'the playlist made here survives while the one deleted elsewhere goes: \' + names(out).join(\' | \'));\n}\n\n// 5. the merge round 7473 and round 13986 established still holds: the other tab\'s video is carried in.\n{\n  const out = merge([{ name: \'Mix\', items: [A, B] }], [{ name: \'Mix\', items: [A] }], [{ name: \'Mix\', items: [A] }]);\n  assert.equal(items(out, \'Mix\'), \'ab\', \'an untouched tab still adopts the video the other tab added\');\n}\n\n// 6. a playlist both tabs have and both tabs added a video to: this tab keeps its own order and gains the other tab\'s video.\n{\n  const C = { id: \'ccccccccccc\', title: \'C\' };\n  const out = merge([{ name: \'Mix\', items: [A, C] }], [{ name: \'Mix\', items: [A] }], [{ name: \'Mix\', items: [A, B] }]);\n  assert.equal(items(out, \'Mix\'), \'abc\', \'both tabs\\\' videos are in the playlist, this tab\\\'s order first: \' + items(out, \'Mix\'));\n}\n\nconsole.log(\'PASS a playlist deleted in the other tab stays deleted, even when this tab renamed it, and a playlist made here, a shared edit and 13986\\\'s carried-in video are all kept\');\n'
BGUARD_SRC = "/* Round 14013 (w12): a playlist deleted in one tab leaves the other tab's screen, and the other tab does not put it back.\n\n   Two real tabs in one browser context, the app's own storage event doing the work. Measured on the base bundle before the\n   round: the tab still showing the playlist wrote it back into vp-playlists.v1 a beat after the other tab deleted it, so the\n   delete was lost and the row never left the screen. */\nconst assert = require('node:assert/strict');\nconst http = require('node:http'), fs = require('node:fs'), path = require('node:path');\nconst { chromium } = require('playwright');\nconst root = path.resolve(__dirname, '..');\n\n(async () => {\n  const srv = http.createServer((q, r) => {\n    try {\n      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\\//, '') || 'index.html');\n      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');\n      r.end(fs.readFileSync(f));\n    } catch (e) { r.writeHead(404); r.end(); }\n  });\n  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });\n  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });\n  const errors = [];\n  try {\n    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });\n    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());\n    await ctx.addInitScript(() => {\n      if (location.hostname !== '127.0.0.1') return;\n      localStorage.setItem('vp-tour.v1', '1');\n      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));\n      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }] }]));\n    });\n    const A = await ctx.newPage(), B = await ctx.newPage();\n    for (const [name, p] of [['A', A], ['B', B]]) {\n      p.on('pageerror', (e) => errors.push(name + ': ' + String(e).slice(0, 160)));\n      p.setDefaultTimeout(20000);\n      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });\n      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    }\n    await A.waitForTimeout(900); await B.waitForTimeout(900);\n\n    const shown = () => B.evaluate(() => Array.from(document.querySelectorAll('#plList .pl-name')).map((e) => e.textContent.trim()));\n    const stored = () => B.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((p) => p.name); } catch (e) { return null; } });\n\n    assert.deepEqual(await shown(), ['Mix'], 'the second tab starts with the playlist on screen');\n    assert.deepEqual(await stored(), ['Mix'], 'and in the store');\n\n    // the other tab deletes it, the way the app does: one write, no second tab involved.\n    await A.evaluate(() => localStorage.setItem('vp-playlists.v1', '[]'));\n    await B.waitForTimeout(1500);\n\n    assert.deepEqual(await shown(), [], 'the deleted playlist leaves the other tab\\'s screen: ' + JSON.stringify(await shown()));\n    assert.deepEqual(await stored(), [], 'and the other tab does not put it back in the store: ' + JSON.stringify(await stored()));\n\n    // and it stays gone: a second look a moment later, in case the repair runs late.\n    await B.waitForTimeout(1500);\n    assert.deepEqual(await stored(), [], 'the store is still empty a moment later: ' + JSON.stringify(await stored()));\n    assert.deepEqual(await shown(), [], 'and the row is still off the screen');\n    assert.deepEqual(errors, [], 'neither tab threw');\n    console.log('PASS a playlist deleted in one tab leaves the other tab\\'s screen, is not written back, stays gone, and neither tab throws');\n  } finally { await br.close().catch(() => {}); srv.close(); }\n})();\n"

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
# The file this prep edits has to be the one the page loads, and it has to carry the merge it edits.
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('plMerge7473', 'function savePlaylistsInner', 'window.addEventListener("storage"'):
    if _need not in s:
        raise SystemExit('prep: %s does not carry "%s" - the function this round edits is not in this file' % (os.path.basename(_bundle), _need))
if 'deletedElsewhere14013' in s:
    print('prep: the delete rule is already in this tree')
else:
    if s.count(OLD) != 1:
        raise SystemExit('prep: expected 1 copy of the merge\'s names line, found %d' % s.count(OLD))
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: a playlist deleted in the other tab is not put back')

for _path, _body in ((GUARD, TEST_SRC), (BGUARD, BGUARD_SRC)):
    _full = os.path.join(root, _path)
    if not (os.path.exists(_full) and io.open(_full, encoding='utf-8').read() == _body):
        os.makedirs(os.path.dirname(_full), exist_ok=True)
        io.open(_full, 'w', encoding='utf-8', newline='\n').write(_body)
        print('prep: wrote %s' % _path)

note = os.path.join(root, 'docs/lane-notes/playlists.md')
body = io.open(note, encoding='utf-8').read()
head_line = SECTION.strip().splitlines()[0]
if head_line in body:
    print('prep: playlists.md already carries this section')
else:
    io.open(note, 'w', encoding='utf-8', newline='\n').write(body.rstrip('\n') + '\n\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/playlists.md')

sections = len(re.findall(r'^## ', io.open(note, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[playlists\.md\]\(lane-notes/playlists\.md\) \| (\d+) \|', body, re.M)
if row and int(row.group(1)) != sections:
    body = body[:row.start(1)] + str(sections) + body[row.end(1):]
    print('prep: the playlists.md row now states %d sections (was %s)' % (sections, row.group(1)))
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if tot and int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

_bundles = [x for x in sh('git', 'status', '--porcelain').stdout.splitlines() if re.search(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
files = ['index.html']
files += [l[3:].strip() for l in _bundles if l.startswith('??')]
files += ['scripts/bundles.manifest', 'docs/lane-notes/playlists.md', 'docs/lane-notes.md', GUARD, BGUARD,
          'scripts/prep-14013.py', 'scripts/land-14013.sh', 'scripts/patch-14013.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14013.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14013.py')
