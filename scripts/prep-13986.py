#!/usr/bin/env python3
"""Round 13986 (w12): a rename is one playlist, and a row another tab deleted does not come back.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. A change a person using the
player can see, so it carries a bundle edit, a guard, and a lane-note section; the version and the ledger row are the
landing's, not this prep's.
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

GUARD = 'tests/round13986-a-rename-is-one-playlist-and-a-deleted-row-stays-deleted.test.cjs'
_keep = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split() if re.match(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
for _f in sorted(_g.glob(os.path.join(root, 'app-*.js'))):
    if os.path.basename(_f) in _keep:
        continue
    if sh('git', 'ls-files', '--error-unmatch', os.path.basename(_f)).returncode == 0:
        continue
    os.remove(_f)
    print('prep: removed an untracked bundle an earlier run left behind: %s' % os.path.basename(_f))
if os.path.exists(os.path.join(root, GUARD)) and sh('git', 'ls-files', '--error-unmatch', GUARD).returncode != 0:
    os.remove(os.path.join(root, GUARD))
    print('prep: removed the untracked copy of the round\'s own guard so the patch can create it')

HELPER = '''  /* Round 13986 (w12): a rename is one playlist, not a delete plus an add. This merge keys a playlist by its name, so a
     rename read as two separate events - the old name gone, the new name arrived - and it answered both the wrong way.
     Measured on the bundle this round was built against, with the merge driven directly (measure-rename-merge.cjs): the tab
     still holding the old name kept its copy and the store's new name was added beside it, so one playlist became "Mix" and
     "Mix2"; and the tab that renamed while the other tab had added a video wrote the new name with only the videos it knew,
     so the other tab's video was gone. Both are one playlist that changed its name. A base playlist whose name is missing
     from one side, and a name that side has and the base does not, sharing at least one video, are the same playlist: the
     new name wins and the videos merge by the rule below, which already carries what the other tab added. The pairing needs
     a shared video, so a playlist made beside another is still a new playlist and never read as a rename. */
  function plRename13986(baseArr, storedArr, curArr) {
    var base = Array.isArray(baseArr) ? baseArr : [], stored = Array.isArray(storedArr) ? storedArr : [], cur = Array.isArray(curArr) ? curArr : [];
    function byNm(arr) { var m = {}; arr.forEach(function (p) { if (p && typeof p.name === "string" && !(p.name in m)) m[p.name] = p; }); return m; }
    var baseN = byNm(base), storedN = byNm(stored), curN = byNm(cur), alias = {}, taken = {};
    function pair(sideN) {
      var fresh = Object.keys(sideN).filter(function (n) { return !(n in baseN); });
      var gone = Object.keys(baseN).filter(function (n) { return !(n in sideN); });
      fresh.forEach(function (n) {
        var mine = {};
        (Array.isArray(sideN[n].items) ? sideN[n].items : []).forEach(function (x) { if (x && typeof x.id === "string") mine[x.id] = 1; });
        var best = null, bestShared = 0;
        gone.forEach(function (o) {
          if (o in taken) return;
          var shared = 0;
          (Array.isArray(baseN[o].items) ? baseN[o].items : []).forEach(function (x) { if (x && typeof x.id === "string" && mine[x.id]) shared++; });
          if (shared > bestShared) { bestShared = shared; best = o; }
        });
        if (best && bestShared > 0) { alias[best] = n; taken[best] = 1; }
      });
    }
    pair(curN); pair(storedN);
    if (!Object.keys(alias).length) return { base: base, stored: stored, cur: cur };
    function renamed(arr) {
      return arr.map(function (p) {
        if (!p || typeof p.name !== "string" || !(p.name in alias)) return p;
        var c = JSON.parse(JSON.stringify(p));
        c.name = alias[p.name];
        return c;
      });
    }
    return { base: renamed(base), stored: renamed(stored), cur: renamed(cur) };
  }
'''

CALL_OLD = '''    var cur = Array.isArray(curArr) ? curArr : [];
    var byName = {}, curPos = {}, storedPos = {}, baseJson = {}, removed = {};
'''
CALL_NEW = '''    var cur = Array.isArray(curArr) ? curArr : [];
    /* Round 13986 (w12): the three copies are read through the rename pairing first, so a playlist that changed its name
       is one playlist on all three sides and the merge below compares like with like. */
    var ren13986 = plRename13986(base, stored, cur);
    base = ren13986.base; stored = ren13986.stored; cur = ren13986.cur;
    var byName = {}, curPos = {}, storedPos = {}, baseJson = {}, removed = {};
'''

DROP_OLD = '''      var b7473 = baseByName7473[n];
      if (b7473 && Array.isArray(b7473.items)) {
        b7473.items.forEach(function (x) { if (x && x.id && !have7473[x.id]) dropped7473[x.id] = 1; });
      }
'''
DROP_NEW = DROP_OLD + '''      /* Round 13986 (w12): the baseline diff above runs one way only - a row this tab removed is not put back. The other
         way was open: a row the store no longer has, still sitting in this tab's stale copy, was written back by this
         tab's next save, so a video deleted in the other tab returned with no word and no way to tell it was a ghost.
         A row in the baseline's copy of this playlist that the store has dropped was deleted somewhere else, and it is in
         the baseline, so this tab did not add it: it goes here too. A row the store still has, and a row this tab added,
         are both kept. */
      if (b7473 && Array.isArray(b7473.items)) {
        var storedIds13986 = {}, baseIds13986 = {};
        (Array.isArray(s.items) ? s.items : []).forEach(function (x) { if (x && typeof x.id === "string") storedIds13986[x.id] = 1; });
        b7473.items.forEach(function (x) { if (x && typeof x.id === "string") baseIds13986[x.id] = 1; });
        pick.items = pick.items.filter(function (x) { return !(x && typeof x.id === "string" && (x.id in baseIds13986) && !(x.id in storedIds13986)); });
      }
'''

SECTION = '''## Round 13986 (w12) - a rename is one playlist, and a row another tab deleted stays deleted

The playlists store is one array written whole, and round 7473 gave it a three-way merge against the copy the tab last saw.
That merge keys a playlist by its name, so a rename arrived as two separate events - the old name gone, the new name come -
and it read the baseline diff in one direction only. Three cases, measured on the merge itself before building
(`measure-rename-merge.cjs`, the merge sliced out of the page's own bundle and driven directly):

- the other tab renamed a playlist this tab still holds under its old name -> `Mix:a | Mix2:a`. One playlist came back as
  two, and the old name was resurrected on the next save.
- this tab renamed while the other tab added a video to that playlist -> `Mix2:a`. The rename wrote only the videos this tab
  knew; the other tab's video was gone.
- the other tab deleted a row, this tab was stale and added one -> `Mix:axy`. The deleted row came back as a ghost.

The merge now pairs a rename first: a base playlist whose name is missing from one side, and a name that side has and the
base does not, sharing at least one video, are one playlist. The new name wins and the videos merge by the rule the round
already had, which carries what the other tab added. A playlist made beside another shares no video with the old name, so it
is still a new playlist and never read as a rename. And the baseline diff now runs both ways: a row the baseline had that the
store has dropped was deleted elsewhere, and it is not written back.

Both paths use the same merge - the save (`savePlaylistsInner`) and the storage listener - so the fix covers the tab that
saves and the tab that follows.

Guard: `tests/round13986-a-rename-is-one-playlist-and-a-deleted-row-stays-deleted.test.cjs` drives the merge in six states,
three of which fail on the base bundle by name: the rename seen from either side, and the deleted row coming back. The other
three hold the behaviour round 7473 established, so the fix cannot buy one case with another.
'''

TEST_SRC = "/* Round 13986 (w12): a rename is one playlist, and a row another tab deleted does not come back.\n\n   The playlists store is one array written whole, and round 7473 gave it a three-way merge against the copy this tab last\n   saw. That merge keys a playlist by its name, so a rename looked like a delete plus an add, and it read the baseline diff\n   in one direction only. Both holes are measured here by driving the merge itself, not by reading it. */\nconst assert = require('node:assert/strict');\nconst fs = require('fs');\nconst path = require('path');\nconst vm = require('vm');\n\nconst root = path.resolve(__dirname, '..');\nconst html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');\nconst named = (html.match(/app-1\\.[0-9a-f]+\\.js/) || [])[0];\nassert.ok(named, 'the page names an app-1 bundle');\nconst app = fs.readFileSync(path.join(root, named), 'utf8');\n\nconst from = app.indexOf('var plBase7473 = null;');\nconst to = app.indexOf('plBase7473 = plSnap7473();', from);\nassert.ok(from >= 0 && to > from, 'the bundle still carries the playlists merge (round 7473)');\nconst block = app.slice(from, to);\n\nconst ctx = { JSON, Object, String, Array, Math, console };\nctx.playlists = [];\nctx.PL_VID_CAP = 50;\nctx.validItem = function (x) { return !!(x && typeof x.id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(x.id)); };\nvm.createContext(ctx);\nvm.runInContext(block + '\\nthis.merge = plMerge7473;', ctx);\nconst merge = ctx.merge;\nassert.equal(typeof merge, 'function', 'the merge is a function this guard can drive');\n\nconst A = { id: 'aaaaaaaaaaa', title: 'A' };\nconst B = { id: 'bbbbbbbbbbb', title: 'B' };\nconst X = { id: 'xxxxxxxxxxx', title: 'X' };\nconst Y = { id: 'yyyyyyyyyyy', title: 'Y' };\nconst item = (p) => p.items.map((x) => x.id[0]).join('');\nconst one = (arr, name) => {\n  const m = arr.filter((p) => p.name === name);\n  assert.equal(m.length, 1, 'one playlist named ' + name + ', found ' + m.length + ' among ' + arr.map((p) => p.name).join(' | '));\n  return m[0];\n};\n\n// 1. the other tab renamed a playlist this tab still holds under its old name: one playlist, under the new name.\n{\n  const out = merge([{ name: 'Mix2', items: [A] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }]);\n  assert.equal(out.length, 1, 'a rename in the other tab leaves one playlist, not the old name and the new one: ' + out.map((p) => p.name).join(' | '));\n  assert.equal(item(one(out, 'Mix2')), 'a', 'and the videos are the ones both tabs had');\n}\n\n// 2. this tab renamed while the other tab added a video to that playlist: the video is not dropped.\n{\n  const out = merge([{ name: 'Mix', items: [A, B] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix2', items: [A] }]);\n  assert.equal(out.length, 1, 'the rename is one playlist: ' + out.map((p) => p.name).join(' | '));\n  assert.equal(item(one(out, 'Mix2')), 'ab', 'and the video the other tab added is kept under the new name');\n}\n\n// 3. a row the other tab deleted does not come back through this tab's stale copy.\n{\n  const out = merge([{ name: 'Mix', items: [A, Y] }], [{ name: 'Mix', items: [A, X] }], [{ name: 'Mix', items: [A, X, Y] }]);\n  assert.equal(item(one(out, 'Mix')), 'ay', 'the row deleted in the other tab stays deleted, and the row this tab added is kept');\n}\n\n// 4. the merge round 7473 established still holds: an untouched stale tab adopts what the other tab added.\n{\n  const out = merge([{ name: 'Mix', items: [A, B] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }]);\n  assert.equal(item(one(out, 'Mix')), 'ab', 'an untouched tab adopts the video the other tab added');\n}\n\n// 5. a playlist made beside another is not a rename: nothing is shared, so both names survive.\n{\n  const out = merge([{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }, { name: 'New', items: [B] }]);\n  assert.deepEqual(out.map((p) => p.name), ['Mix', 'New'], 'a new playlist that shares no video is a new playlist, not a rename');\n}\n\n// 6. a rename keeps its place in the list rather than jumping to the end.\n{\n  const out = merge([{ name: 'Zoo', items: [Y] }, { name: 'Mix2', items: [A] }], [{ name: 'Zoo', items: [Y] }, { name: 'Mix', items: [A] }], [{ name: 'Mix2', items: [A] }, { name: 'Zoo', items: [Y] }]);\n  assert.deepEqual(out.map((p) => p.name), ['Mix2', 'Zoo'], 'a rename keeps the order this tab has it in: ' + out.map((p) => p.name).join(' | '));\n}\n\nconsole.log('PASS a rename is one playlist in both directions, a row another tab deleted stays deleted, an untouched tab still adopts, and a new playlist is not read as a rename');\n"

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
# The file this prep is about to edit has to be the one the page loads. A lane that edits a bundle index.html does not name
# changes nothing a person sees and its guard stays red for a reason that has nothing to do with the app (the w13 round that
# put three fixes in the wrong module is the case this stops at the prep). If the sentence or the function is not in this
# file, this refuses rather than editing a file the page never runs.
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('plMerge7473', 'function savePlaylistsInner', 'window.addEventListener("storage"'):
    if _need not in s:
        raise SystemExit('prep: %s does not carry "%s" - the function this round edits is not in this file' % (os.path.basename(_bundle), _need))
if 'plRename13986' in s:
    print('prep: the rename pairing is already in this tree')
else:
    for old, new, label in ((CALL_OLD, CALL_NEW, 'the merge reads the three copies through the rename pairing'),
                            (DROP_OLD, DROP_NEW, 'the baseline diff runs both ways')):
        if s.count(old) != 1:
            raise SystemExit('prep: expected 1 copy of the anchor for "%s", found %d' % (label, s.count(old)))
        s = s.replace(old, new, 1)
    head = '  function plMerge7473(storedArr, baseArr, curArr) {'
    if s.count(head) != 1:
        raise SystemExit('prep: expected 1 copy of plMerge7473, found %d' % s.count(head))
    s = s.replace(head, HELPER + head, 1)
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: a rename is one playlist, and a row the other tab deleted is not written back')

_full = os.path.join(root, GUARD)
if not (os.path.exists(_full) and io.open(_full, encoding='utf-8').read() == TEST_SRC):
    os.makedirs(os.path.dirname(_full), exist_ok=True)
    io.open(_full, 'w', encoding='utf-8', newline='\n').write(TEST_SRC)
    print('prep: wrote %s' % GUARD)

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
files += ['scripts/bundles.manifest', 'docs/lane-notes/playlists.md', 'docs/lane-notes.md', GUARD,
          'scripts/prep-13986.py', 'scripts/land-13986.sh', 'scripts/patch-13986.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13986.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-13986.py')
