#!/usr/bin/env python3
"""Round 14405 (w12): both tabs show the winning rename.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. One bundle edit, one browser guard and a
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

BGUARD = 'tests/round14405-both-tabs-show-the-winning-rename.browser.cjs'

_keep = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split() if re.match(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
for _f in sorted(_g.glob(os.path.join(root, 'app-*.js'))):
    if os.path.basename(_f) in _keep:
        continue
    if sh('git', 'ls-files', '--error-unmatch', os.path.basename(_f)).returncode == 0:
        continue
    os.remove(_f)
    print('prep: removed an untracked bundle an earlier run left behind: %s' % os.path.basename(_f))
for _g_ in (BGUARD,):
    if os.path.exists(os.path.join(root, _g_)) and sh('git', 'ls-files', '--error-unmatch', _g_).returncode != 0:
        os.remove(os.path.join(root, _g_))
        print('prep: removed the untracked copy of %s so the patch can create it' % _g_)

SECTION = '## Round 14405 (w12) - both tabs show the winning rename\n\nTwo tabs opened the same history row and submitted different names together. Both completed the storage write and both received\nnative storage events, but the losing tab still showed its own name under "Renamed." until reload. The generic listener skipped\ncustom names once this tab had touched the map, and did not explicitly repaint the rows for a name change.\n\nVideo names now follow the current stored map even in a tab that edited it. The listener reads storage rather than an event that\nmay be queued behind a newer write, then repaints the library and any playing title that changed. The rename handler waits briefly\nbefore acknowledging its own write and checks the actual stored name. If another tab won, it says the name changed in another tab,\nwith Hindi and Gujarati translations. A refused save keeps its existing storage warning.\n\nThe browser guard opens both dialogs before either Save handler runs. It checks both writes and both native events, both rendered\nrows against the stored winner before reload, the winner and loser notices, and the rendered name after reload. Red on the base:\nNameB was in storage but tab A showed NameA and both said "Renamed." Green after: both showed NameB, and only tab B said\n"Renamed."\n'
BGUARD_SRC = '// Round 14405 (w12): two simultaneous edits to the same saved video name.\nconst assert = require(\'node:assert/strict\');\nconst harness = require(\'./round538-harness.cjs\');\nconst fake = require(\'./fake-player-iframe.cjs\');\nprocess.chdir(require(\'node:path\').join(__dirname, \'..\'));\nconst id = \'ccccccccccc\';\nconst ready = async p => {\n  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n  await p.evaluate(() => { for (const d of document.querySelectorAll(\'details\')) d.open = true; const c = document.querySelector(\'#controls\'); c.hidden = false; c.style.display = \'flex\'; });\n};\nconst read = p => p.evaluate(id => ({\n  stored: JSON.parse(localStorage.getItem(\'vp-prefs.v1\')).customNames480?.[id] ?? null,\n  painted: document.querySelector(\'#histList\').textContent.replace(/\\s+/g, \' \').trim().slice(0, 240),\n  notes: window.renameProbe?.notes || [],\n  writes: window.renameProbe?.writes || [],\n  events: window.renameProbe?.events || []\n}), id);\nconst type = async (p, name) => {\n  await p.locator(\'#histList button[aria-label^="Rename video"]\').first().evaluate(b => b.click());\n  await p.locator(\'#vpAskBg input:visible\').fill(name);\n};\nconst save = p => p.locator(\'#vpAskBg\').getByRole(\'button\', { name: \'Save\', exact: true }).evaluate(b => b.click());\n(async () => {\n  await harness(async ({ p, c, origin }) => {\n    await fake.install(p);\n    await p.evaluate(id => {\n      localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\', lowFxHinted: true }));\n      localStorage.setItem(\'vp-library.v1\', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id, title: \'Gamma\' }] }));\n    }, id);\n    await p.reload({ waitUntil: \'domcontentloaded\' }); await ready(p);\n    const b = await c.newPage(); await fake.install(b);\n    await b.goto(origin, { waitUntil: \'domcontentloaded\', timeout: 60000 }); await ready(b);\n    const tabs = [p, b], names = [\'NameA\', \'NameB\'];\n    for (const q of tabs) {\n      assert.match((await read(q)).painted, /Gamma/);\n      await q.evaluate(id => {\n        const key = \'vp-prefs.v1\';\n        const name = v => JSON.parse(v || \'{}\').customNames480?.[id];\n        const probe = window.renameProbe = { writes: [], events: [], notes: [] };\n        const write = Storage.prototype.setItem;\n        Storage.prototype.setItem = function (k, v) {\n          const ret = write.call(this, k, v);\n          if (this === localStorage && k === key && name(v)) probe.writes.push(name(v));\n          return ret;\n        };\n        window.addEventListener(\'storage\', e => {\n          if (e.isTrusted && e.key === key && name(e.newValue)) probe.events.push(name(e.newValue));\n        });\n        new MutationObserver(() => {\n          const note = document.querySelector(\'#vpToast.show\')?.textContent.trim();\n          if (note && probe.notes.at(-1) !== note) probe.notes.push(note);\n        }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });\n      }, id);\n    }\n    await type(p, names[0]); await type(b, names[1]);\n    // Both dialogs hold a different typed name before either real Save handler runs.\n    await Promise.all(tabs.map(save));\n    await Promise.all(tabs.map(q => q.waitForFunction(() => window.renameProbe.writes.length && window.renameProbe.events.length)));\n    await Promise.all(tabs.map(q => q.waitForFunction(() => window.renameProbe.notes.some(n =>\n      n === \'Renamed.\' || n === \'The name changed in another tab.\'), null, { timeout: 5000 })));\n    const state = await Promise.all(tabs.map(read));\n    assert.ok(names.includes(state[0].stored), \'one of the submitted names won\');\n    const winner = names.indexOf(state[0].stored), loser = 1 - winner;\n    const result = JSON.stringify(state);\n    console.log(result);\n    for (let i = 0; i < 2; i++) {\n      assert.ok(state[i].writes.includes(names[i]), \'both local writes reached Storage.setItem: \' + result);\n      assert.ok(state[i].events.includes(names[1-i]), \'both tabs received the native event: \' + result);\n      assert.equal(state[i].stored, names[winner], \'both tabs read the same winner: \' + result);\n    }\n    assert.ok(state[loser].painted.includes(names[winner]) && !state[loser].painted.includes(names[loser]),\n      \'the losing tab must paint the stored winner before reload: \' + result);\n    assert.ok(state[winner].painted.includes(names[winner]), \'the winner paints its name: \' + result);\n    assert.ok(state[winner].notes.includes(\'Renamed.\'), \'the winning write is confirmed: \' + result);\n    assert.ok(!state[loser].notes.includes(\'Renamed.\'), \'the losing tab never confirms its superseded write: \' + result);\n    assert.ok(state[loser].notes.includes(\'The name changed in another tab.\'), \'the losing tab explains the change: \' + result);\n    for (const q of tabs) {\n      await q.reload({ waitUntil: \'domcontentloaded\' }); await ready(q);\n      assert.ok((await read(q)).painted.includes(names[winner]), \'the stored winner still paints after reload\');\n    }\n    console.log(\'PASS the stored winner paints in both tabs, only the winner confirms, and the name survives reload\');\n  });\n})().catch(e => { console.error(e); process.exitCode = 1; });\n'

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
if 'pendingRename14405' in s:
    raise SystemExit('prep: the fix is already in this tree')

def replace(old, new):
    global s
    if s.count(old) != 1:
        raise SystemExit(f'expected one copy of {old[:100]!r}, saw {s.count(old)}')
    s = s.replace(old, new, 1)

replace('''      if (e.key !== "vp-prefs.v1" || !e.newValue) return;
      try {
        var stored = JSON.parse(e.newValue);
        if (!stored || typeof stored !== "object" || Array.isArray(stored)) return;
        var langWas = prefs.lang, themeWas = prefs.theme, accentWas = prefs.accent + "|" + prefs.accentCustom, adopted = false;
        Object.keys(stored).forEach(function (k) {
          if (touched426[k] ||''', '''      if (e.key !== "vp-prefs.v1") return;
      try {
        /* Round 14405 (w12): video names follow the stored winner even if this tab touched the map.
           A queued storage event can describe the older write, so read the current map, not its payload. */
        var names14405 = readNames14405();
        if (names14405 && JSON.stringify(names14405) !== JSON.stringify(prefs.customNames480)) {
          var playingName14405 = customName480(curId);
          prefs.customNames480 = names14405;
          base.customNames480 = JSON.stringify(names14405);
          renderLib();
          if (playingName14405 !== customName480(curId)) paintPlayingName14405(curId);
        }
        if (!e.newValue) return;
        var stored = JSON.parse(e.newValue);
        if (!stored || typeof stored !== "object" || Array.isArray(stored)) return;
        var langWas = prefs.lang, themeWas = prefs.theme, accentWas = prefs.accent + "|" + prefs.accentCustom, adopted = false;
        Object.keys(stored).forEach(function (k) {
          if (k === "customNames480" || touched426[k] ||''')
replace('''  async function renameVideo480(id) {''', '''  function readNames14405() {
    try {
      var stored14405 = JSON.parse(localStorage.getItem("vp-prefs.v1") || "{}");
      if (!stored14405 || typeof stored14405 !== "object" || Array.isArray(stored14405)) return null;
      var names14405 = stored14405.customNames480;
      return names14405 && typeof names14405 === "object" && !Array.isArray(names14405) ? names14405 : {};
    } catch (e) { return null; }
  }
  function paintPlayingName14405(id) {
    if (!id || typeof curId === "undefined" || curId !== id) return;
    var shown480 = customName480(id) || titleFor(id) || (T("Video ") + id);
    var it480 = $("infoTitle"); if (it480) it480.textContent = shown480;
    var bg480 = $("backgroundVideo"); if (bg480) bg480.textContent = shown480;
    // Round 9862 (lane 13): the media-session card is the other place the app shows the video's name.
    if (typeof window.__vpMsPaint273 === "function") window.__vpMsPaint273();
  }
  var pendingRename14405 = Object.create(null);
  async function renameVideo480(id) {''')
replace('''    if (nv480) prefs.customNames480[id] = nv480; else delete prefs.customNames480[id];
    var okName48012424 = savePrefs(); renderLib();
    if (typeof curId !== "undefined" && curId === id) {
      var shown480 = customName480(id) || titleFor(id) || (T("Video ") + id);
      var it480 = $("infoTitle"); if (it480) it480.textContent = shown480;
      var bg480 = $("backgroundVideo"); if (bg480) bg480.textContent = shown480;
      // Round 9862 (lane 13): the media-session card is the other place the app shows the video's name.
      if (typeof window.__vpMsPaint273 === "function") window.__vpMsPaint273();
    }
    // Round 12424 (w17): a refused write put the old name back, so neither sentence is true.
    if (okName48012424 !== false) toast(nv480 ? T("Renamed.") + (raw7376.length > 120 ? " · " + T("the name was cut to 120 characters") : "") : T("Custom name removed."));''', '''    // Read the latest map before changing one entry, so an already saved name for a different video stays put.
    var latest14405 = readNames14405();
    if (latest14405) prefs.customNames480 = latest14405;
    if (nv480) prefs.customNames480[id] = nv480; else delete prefs.customNames480[id];
    clearTimeout(pendingRename14405[id]);
    delete pendingRename14405[id];
    var okName48012424 = savePrefs(); renderLib(); paintPlayingName14405(id);
    // Round 12424 (w17): a refused write put the old name back, so neither sentence is true.
    if (okName48012424 === false) return;
    // Round 14405 (w12): let near-simultaneous saves settle, then confirm only the name still in storage.
    pendingRename14405[id] = setTimeout(function () {
      delete pendingRename14405[id];
      var kept14405 = readNames14405();
      if (!kept14405) return;
      if ((typeof kept14405[id] === "string" ? kept14405[id] : "") !== nv480) {
        toast(T("The name changed in another tab."), undefined, { now: true });
        return;
      }
      toast(nv480 ? T("Renamed.") + (raw7376.length > 120 ? " · " + T("the name was cut to 120 characters") : "") : T("Custom name removed."), undefined, { now: true });
    }, 250);''')
replace('''    "Rename from the info card": ["जानकारी कार्ड से नाम बदलें", "માહિતી કાર્ડથી નામ બદલો"],''', '''    "The name changed in another tab.": ["नाम दूसरे टैब में बदल गया।", "નામ બીજા ટૅબમાં બદલાયું."],
    "Rename from the info card": ["जानकारी कार्ड से नाम बदलें", "માહિતી કાર્ડથી નામ બદલો"],''')
io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
if r.returncode != 0:
    raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
print('prep: relinked the bundle that shows the stored rename in both tabs')

for _path, _body in ((BGUARD, BGUARD_SRC),):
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
# Round w4's rule: the index total sentence is the landing's to settle, not the prep's. The prep moves its own row and
# nothing else, so a landing cannot be refused for a whole-file write that dropped a line.
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

_bundles = [x for x in sh('git', 'status', '--porcelain').stdout.splitlines() if re.search(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
files = ['index.html']
files += [l[3:].strip() for l in _bundles if l.startswith('??')]
files += ['scripts/bundles.manifest', 'docs/lane-notes/timers.md', 'docs/lane-notes.md', BGUARD,
          'scripts/prep-14405.py', 'scripts/land-14405.sh', 'scripts/patch-14405.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14405.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14405.py')
