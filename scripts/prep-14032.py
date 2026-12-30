#!/usr/bin/env python3
"""Round 14032 (w12): a rename prompt on a row deleted in another tab says so instead of closing silently.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. A change a person using the player
can see, so it carries a bundle edit, a node guard on the sentence in all three columns, a browser guard driving the real
prompt across two tabs, and a lane-note section; the version and the ledger row are the landing's, not this prep's.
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

GUARD = 'tests/round14032-the-rename-prompt-says-the-row-was-removed.test.cjs'
BGUARD = 'tests/round14032-a-rename-on-a-row-deleted-elsewhere-says-so.browser.cjs'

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

SENT = 'That video was removed in another tab. Your name was not saved.'
HI = '\u0935\u0939 \u0935\u0940\u0921\u093f\u092f\u094b \u0926\u0942\u0938\u0930\u0947 \u091f\u0948\u092c \u092e\u0947\u0902 \u0939\u091f\u093e \u0926\u093f\u092f\u093e \u0917\u092f\u093e\u0964 \u0906\u092a\u0915\u093e \u0928\u093e\u092e \u0938\u0947\u0935 \u0928\u0939\u0940\u0902 \u0939\u0941\u0906\u0964'
GU = '\u0a8f \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0aac\u0ac0\u0a9c\u0abe \u0a9f\u0acd\u0aaf\u0abe\u0aac\u0aae\u0abe\u0a82 \u0aa6\u0ac2\u0ab0 \u0a95\u0ab0\u0ab5\u0abe\u0aae\u0abe\u0a82 \u0a86\u0ab5\u0acd\u0aaf\u0acb. \u0aa4\u0aae\u0abe\u0ab0\u0ac1\u0a82 \u0aa8\u0abe\u0aae \u0ab8\u0ac7\u0ab5 \u0aa5\u0aaf\u0ac1\u0a82 \u0aa8\u0aa5\u0ac0.'

HELPER = '''  /* Round 14032 (w12): the row a prompt is about can be deleted in another tab while the prompt is open, and the prompt then
     closed with no word - the person typed a name, pressed OK, and nothing happened and nothing was said. Measured with two
     real tabs before this round (measure-typed-text.cjs): the prompt stayed open with the typed text while the other tab
     deleted the row, and pressing OK closed it silently. This reads the store rather than this tab's copy, because the store
     is where the other tab's delete landed: the row is in the queue, favourites, Watch later, history, or a playlist. */
  function vpRowGone14032(id) {
    if (!id) return false;
    try {
      var st = JSON.parse(localStorage.getItem("vp-library.v1") || "{}") || {};
      var lists = ["queue", "favs", "later", "hist"];
      for (var i = 0; i < lists.length; i++) {
        var a = st[lists[i]];
        if (Array.isArray(a) && a.some(function (x) { return x && x.id === id; })) return false;
      }
    } catch (e) {}
    try {
      var pls = JSON.parse(localStorage.getItem("vp-playlists.v1") || "[]") || [];
      if (Array.isArray(pls) && pls.some(function (p) { return p && Array.isArray(p.items) && p.items.some(function (x) { return x && x.id === id; }); })) return false;
    } catch (e) {}
    return true;
  }
'''

OLD1 = """  async function renameVideo480(id) {
    if (!id) return;
    var cur480 = customName480(id) || titleFor(id) || "";
    var nv480 = await vpAsk(T("Name for this video (empty clears your name)"), cur480);
    if (nv480 === null || typeof nv480 === "undefined") return;
"""
NEW1 = """  async function renameVideo480(id) {
    if (!id) return;
    var cur480 = customName480(id) || titleFor(id) || "";
    /* Round 14032 (w12): where the row was when the prompt opened, so a delete in the other tab can be told apart from a
       row this prompt never had. */
    var hadRow14032 = !vpRowGone14032(id);
    var nv480 = await vpAsk(T("Name for this video (empty clears your name)"), cur480);
    if (nv480 === null || typeof nv480 === "undefined") return;
    /* Round 14032 (w12): the row left every list while the prompt was open, so there is nothing to name. Say it, and save
       nothing - a name written now would be a name for a row the person no longer has. It takes the line at once, by the rule
       round 9062 set: a note that answers something the person just picked is not queued behind the Low-end offer, which holds
       the line for six to twelve seconds - measured in this round's own browser guard, where the sentence sat behind it. */
    if (hadRow14032 && vpRowGone14032(id)) { toast(T("%s"), undefined, { now: true }); return; }
""" % SENT

OLD2 = """  Object.assign(TR_MSG, {
    "Rename from the info card": """
NEW2 = """  Object.assign(TR_MSG, {
    /* Round 14032 (w12): the sentence a person reads when the row they were naming was deleted in another tab. */
    "%s": ["%s", "%s"],
    "Rename from the info card": """ % (SENT, HI, GU)

SECTION = '''## Round 14032 (w12) - a rename on a row deleted in another tab says so

Round 14013 stopped a deleted playlist coming back. This is the prompt that was open on a row while it happened. Measured with
two real tabs before building (`measure-typed-text.cjs`, the app's own prompt, not a stub):

- the prompt opened on a queue row and the person half-typed a name;
- the other tab deleted that row: the prompt stayed open, the text stayed, focus stayed - that part is honest;
- the person pressed OK: the prompt closed, nothing was saved, and nothing was said.

So the typed text is not lost, the write path is clean, and the person is left with a name that vanished. The app's own words
for this family are "This link was removed from the queue. The player still holds it." and "This collection changed or was
removed elsewhere. Your draft was kept." The new sentence follows that shape: "That video was removed in another tab. Your
name was not saved." - English in the page, Hindi and Gujarati in the same row of the translation table, because a sentence
fixed only in English leaves the other two readers with the silence.

The sentence first sat behind the Low-end offer, and that is the second thing this round found. `toast()` does not jump the
line: a note of another kind waits its turn, and the Low-end offer holds the toast line for six to twelve seconds - the browser
guard measured the sentence queued behind it while the person who pressed Save saw nothing. It now takes the line at once with
`{ now: true }`, which is the rule round 9062 already set for a note that answers something the person just picked, and the
guard waits for the sentence rather than sampling one instant, so a queued note would still be caught.

The check reads the store rather than this tab's copy, because the store is where the other tab's delete landed: the row is in
the queue, favourites, Watch later, history, or a playlist. A row that was never in any of them when the prompt opened is not
this case and is not affected.

A note on how this round got here, so the ledger reads straight: its first landing opened PR #6198, the merge was refused
because main had moved, land.py re-applied the round on the new main and committed a complete tree under a relinked bundle
name, and then refused that commit because the name was not the one the pre-move plan listed. #6198 is closed unmerged -
mergeability never settled after three resumes - and 14032 is re-landed fresh on current main. The retry-path check that
produced the false refusal is w4's, in land.py, not this round's.

Guards: `tests/round14032-the-rename-prompt-says-the-row-was-removed.test.cjs` asserts the sentence in all three columns and
that the prompt reads the row before it opens, and `tests/round14032-a-rename-on-a-row-deleted-elsewhere-says-so.browser.cjs`
drives the real prompt across two real tabs - red on the base with "the prompt closed without saying the row was gone".
'''

TEST_SRC = '/* Round 14032 (w12): the rename prompt reads the row before it opens, and says so when the row is gone.\n\n   The browser guard drives the real prompt across two tabs; this one holds the two things that can only be read from the page\'s\n   own source: the sentence exists in all three columns of the translation table, and the prompt checks the row on both sides\n   of the await. A sentence fixed only in English leaves the other two readers with the silence the round is about. */\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'fs\');\nconst path = require(\'path\');\n\nconst root = path.resolve(__dirname, \'..\');\nconst html = fs.readFileSync(path.join(root, \'index.html\'), \'utf8\');\nconst named = (html.match(/app-1\\.[0-9a-f]+\\.js/) || [])[0];\nassert.ok(named, \'the page names an app-1 bundle\');\nconst app = fs.readFileSync(path.join(root, named), \'utf8\');\n\nconst SENT = \'That video was removed in another tab. Your name was not saved.\';\nconst row = app.match(new RegExp(\'"\' + SENT.replace(/[.*+?^${}()|[\\]\\\\]/g, \'\\\\$&\') + \'": \\\\["([^"]+)", "([^"]+)"\\\\]\'));\nassert.ok(row, \'the translation table carries a row keyed by the sentence a person reads\');\nassert.ok(row[1].includes(\'\\u0926\\u0942\\u0938\\u0930\\u0947 \\u091f\\u0948\\u092c\'), \'the Hindi column says the other tab: \' + row[1]);\nassert.ok(row[2].includes(\'\\u0aac\\u0ac0\\u0a9c\\u0abe \\u0a9f\\u0acd\\u0aaf\\u0abe\\u0aac\'), \'the Gujarati column says the other tab: \' + row[2]);\n\nconst i = app.indexOf(\'async function renameVideo480(id) {\');\nassert.ok(i >= 0, \'the bundle still has the rename prompt\');\nconst body = app.slice(i, app.indexOf(\'\\n  }\\n\', i) + 4);\nassert.ok(body.includes(\'hadRow14032 = !vpRowGone14032(id)\'), \'the prompt records whether the row was there when it opened\');\nassert.ok(body.includes(\'if (hadRow14032 && vpRowGone14032(id)) { toast(T("\' + SENT + \'"), undefined, { now: true }); return; }\'),\n  \'and says so at once, and returns before anything is written, when the row left while it was open\');\nconst check = body.indexOf(\'hadRow14032 && vpRowGone14032(id)\');\nconst ask = body.indexOf(\'await vpAsk(\');\nconst write = body.indexOf(\'prefs.customNames480[id]\');\nassert.ok(ask > 0 && check > ask && write > check, \'the check runs after the prompt resolves and before the name is written\');\nconsole.log(\'PASS the sentence has an English, Hindi and Gujarati column, the prompt reads the row before it opens, and the check runs after the prompt and before the write\');\n'
BGUARD_SRC = '/* Round 14032 (w12): a rename on a row deleted in another tab says so, and saves nothing.\n\n   Two real tabs and the app\'s own prompt. Measured on the base bundle before the round: the prompt stayed open with the typed\n   text while the other tab deleted the row, and pressing OK closed it silently - the person\'s name simply vanished. */\nconst assert = require(\'node:assert/strict\');\nconst http = require(\'node:http\'), fs = require(\'node:fs\'), path = require(\'node:path\');\nconst { chromium } = require(\'playwright\');\nconst root = path.resolve(__dirname, \'..\');\nconst SENT = \'That video was removed in another tab. Your name was not saved.\';\n\n(async () => {\n  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, \'http://local\').pathname.replace(/^\\//, \'\') || \'index.html\'); r.setHeader(\'Content-Type\', f.endsWith(\'.html\') ? \'text/html\' : \'application/octet-stream\'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });\n  const origin = await new Promise((res, rej) => { srv.once(\'error\', rej); srv.listen(0, \'127.0.0.1\', () => res(\'http://127.0.0.1:\' + srv.address().port)); });\n  const br = await chromium.launch({ executablePath: \'/usr/bin/google-chrome\', headless: true, args: [\'--no-sandbox\', \'--disable-gpu\'] });\n  const errors = [];\n  try {\n    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: \'block\' });\n    await ctx.route(\'**/*\', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());\n    await ctx.addInitScript(() => {\n      if (location.hostname !== \'127.0.0.1\') return;\n      localStorage.setItem(\'vp-tour.v1\', \'1\');\n      localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\' }));\n      localStorage.setItem(\'vp-library.v1\', JSON.stringify({ queue: [{ id: \'aaaaaaaaaaa\', title: \'Alpha\' }, { id: \'bbbbbbbbbbb\', title: \'Beta\' }] }));\n    });\n    const A = await ctx.newPage(), B = await ctx.newPage();\n    for (const [n, p] of [[\'A\', A], [\'B\', B]]) {\n      p.on(\'pageerror\', (e) => errors.push(n + \': \' + String(e).slice(0, 160)));\n      p.setDefaultTimeout(20000);\n      await p.goto(origin + \'/\', { waitUntil: \'domcontentloaded\' });\n      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    }\n    await A.waitForTimeout(900); await B.waitForTimeout(900);\n\n    // the second tab opens the rename prompt on Alpha and half-types a name\n    await B.locator(\'#queueList .lib-item[data-vid="aaaaaaaaaaa"] button[aria-label^="Rename video"]\').first().click();\n    await B.waitForTimeout(400);\n    await B.locator(\'#vpAskBg .vp-ask-in\').fill(\'half-typed\');\n\n    // the first tab deletes that row while the prompt is open\n    await A.evaluate(() => { const k = \'vp-library.v1\'; const st = JSON.parse(localStorage.getItem(k) || \'{}\'); st.queue = st.queue.filter((x) => x.id !== \'aaaaaaaaaaa\'); localStorage.setItem(k, JSON.stringify(st)); });\n    await B.waitForTimeout(900);\n    assert.equal(await B.locator(\'#vpAskBg .vp-ask-in\').inputValue(), \'half-typed\', \'the typed name is still in the prompt after the delete\');\n\n    // the person presses OK\n    await B.locator(\'#vpAskBg .vp-ask-row .chip\').last().click();\n    await B.waitForTimeout(900);\n\n    await B.waitForFunction((s) => { const t = document.getElementById(\'vpToast\'); return !!t && (t.textContent || \'\').indexOf(s) >= 0; }, SENT, { timeout: 20000 }).catch(() => {});\n    const said = await B.evaluate(() => { const t = document.getElementById(\'vpToast\'); return (t && t.textContent || \'\').trim(); });\n    assert.ok(said.indexOf(SENT) >= 0, \'the prompt says the row was removed in another tab: the prompt closed without saying the row was gone (toast was \' + JSON.stringify(said) + \')\');\n\n    const saved = await B.evaluate(() => { try { const p = JSON.parse(localStorage.getItem(\'vp-prefs.v1\') || \'{}\'); return (p.customNames480 || {})[\'aaaaaaaaaaa\'] || null; } catch (e) { return \'unreadable\'; } });\n    assert.equal(saved, null, \'no name was saved for a row that is gone: \' + JSON.stringify(saved));\n    const queue = await B.evaluate(() => { try { return JSON.parse(localStorage.getItem(\'vp-library.v1\') || \'{}\').queue.map((x) => x.id); } catch (e) { return null; } });\n    assert.deepEqual(queue, [\'bbbbbbbbbbb\'], \'and the deleted row was not put back by the prompt: \' + JSON.stringify(queue));\n    assert.deepEqual(errors, [], \'neither tab threw\');\n    console.log(\'PASS a rename on a row deleted in another tab says so, saves no name, and does not put the row back\');\n  } finally { await br.close().catch(() => {}); srv.close(); }\n})();\n'

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('async function renameVideo480', 'Object.assign(TR_MSG, {'):
    if _need not in s:
        raise SystemExit('prep: %s does not carry "%s" - the code this round edits is not in this file' % (os.path.basename(_bundle), _need))
if 'vpRowGone14032' in s:
    print('prep: the sentence is already in this tree')
else:
    for old, new, label in ((OLD1, NEW1, 'the rename prompt reads the row and says when it is gone'),
                            (OLD2, NEW2, 'the sentence has a Hindi and a Gujarati column')):
        if s.count(old) != 1:
            raise SystemExit('prep: expected 1 copy of the anchor for "%s", found %d' % (label, s.count(old)))
        s = s.replace(old, new, 1)
    head = '  async function renameVideo480(id) {'
    if s.count(head) != 1:
        raise SystemExit('prep: expected 1 copy of renameVideo480, found %d' % s.count(head))
    s = s.replace(head, HELPER + head, 1)
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: a rename on a row deleted in another tab says so and saves nothing')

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
          'scripts/prep-14032.py', 'scripts/land-14032.sh', 'scripts/patch-14032.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14032.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14032.py')
