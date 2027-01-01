#!/usr/bin/env python3
"""Round 14119 (w12): a due reminder rings once - in one tab, and not again after a reload.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. A change a person using the player
can see, so it carries a bundle edit, a browser guard that drives four real states, and a lane-note section; the version and
the ledger row are the landing's, not this prep's.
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

GUARD = 'tests/round14119-a-due-reminder-rings-once.test.cjs'
BGUARD = 'tests/round14119-a-due-reminder-rings-once.browser.cjs'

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

HELPER = '''    /* Round 14119 (w12): a due reminder rang once per tab and once per reload. `firedSess517` is a map in this tab's memory,
       so a reload forgets it - and the cleaner keeps reminders up to seven days old, so a reminder that came due rang on every
       load for a week - and two tabs never see each other's map, so both rang. Measured on the base bundle: 548 ms after ready
       on the first load, again 970 ms after a reload, and in both tabs 4 ms and 10 ms apart. The marker is written to the store
       the moment the card is shown, so the state is shared and survives a reload; it is a claim, not a note - the tab that
       writes it reads it back and only the last writer shows the card, so two tabs racing settle on one. A reminder whose time
       passed while the tab was closed is not in the map, so it still rings once on the next open: "already past" is not
       "already fired". */
    var FIRED517 = "vp-remind-fired517.v1", tab517 = Math.random().toString(36).slice(2) + Date.now().toString(36);
    function firedMap517() { try { var m = JSON.parse(localStorage.getItem(FIRED517) || "{}"); return (m && typeof m === "object" && !Array.isArray(m)) ? m : {}; } catch (e) { return {}; } }
    function claim517(key) {
      var m = firedMap517(), cut = Date.now() - 8 * 864e5;
      Object.keys(m).forEach(function (k) { if (!m[k] || typeof m[k].at !== "number" || m[k].at < cut) delete m[k]; });
      m[key] = { by: tab517, at: Date.now() };
      try { localStorage.setItem(FIRED517, JSON.stringify(m)); } catch (e) { return true; }
      var back = firedMap517();
      return !!(back[key] && back[key].by === tab517);
    }
'''

OLD = """    function check517() {
      if (showing517) return; // one card at a time; the Play/Snooze/Not now handlers re-run check517
      var now = Date.now(), rows = read517();
      var due = rows.filter(function (r) { return r.at <= now && !firedSess517[r.id + "@" + r.at]; })
        .sort(function (a, b) { return a.at - b.at; })[0];
      if (!due) return;
      firedSess517[due.id + "@" + due.at] = 1; // marked only when actually shown, so queued reminders are not swallowed
      showDue517(due);
    }
"""
NEW = """    function check517() {
      if (showing517) return; // one card at a time; the Play/Snooze/Not now handlers re-run check517
      var now = Date.now(), rows = read517(), fired517 = firedMap517();
      /* Round 14119 (w12): the store's map is read here as well as this tab's memory, so a reminder that already rang - here
         before a reload, or in the other tab - is not due again. */
      var due = rows.filter(function (r) { return r.at <= now && !firedSess517[r.id + "@" + r.at] && !fired517[r.id + "@" + r.at]; })
        .sort(function (a, b) { return a.at - b.at; })[0];
      if (!due) return;
      var key517 = due.id + "@" + due.at;
      /* Round 14119 (w12): the claim goes in before the card, and the tab that lost it says nothing. Marked only when actually
         shown, so queued reminders are not swallowed. */
      if (!claim517(key517)) return;
      firedSess517[key517] = 1;
      showDue517(due);
    }
"""

SECTION = '''## Round 14119 (w12) - a due reminder rings once, in one tab, and not again after a reload

The reminder card keeps up to five reminders in `vp-remind517.v1` and rings when one comes due. Measured on the base bundle
with the app's own store, reading the due alert off the tab title (round 519 leads it with an alarm marker; the setup card is
always on the page and is not a signal):

- one reminder seeded five seconds out fired 548 ms after the page was ready, the store still held it, and a plain reload rang
  it AGAIN 970 ms after ready;
- with two tabs open it rang in both, 4 ms and 10 ms apart.

The cause is `firedSess517`: a map in the tab's memory, lost on reload and never shared, while the cleaner keeps a reminder for
seven days - so a reminder that came due rang on every load for a week, and twice for anyone with two tabs open.

The marker is now written to `vp-remind-fired517.v1` the moment the card is shown. It is a claim rather than a note: the tab
writes it, reads it back, and only the last writer shows the card, so two tabs racing settle on one. Entries older than eight
days are dropped on each write, one day past the cleaner's own window.

What deliberately did not change: a reminder whose time passed while the tab was closed. Nothing is in the map for it, so it
rings once on the next open - "already past" is not "already fired". The guard pins that state beside the two the round fixes,
because a fix for the repeat could easily be written as "do not ring anything that was already due" and take the honest case
with it.

Guard: `tests/round14119-a-due-reminder-rings-once.browser.cjs` drives four states in four contexts - rings once, does not ring
after a reload, rings in exactly one of two tabs, and a reminder missed while the tab was closed still rings once and not twice.
'''

TEST_SRC = '/* Round 14119 (w12): the due check reads the store\'s fired map, and the claim is written before the card.\n\n   The browser guard drives the four states a person sees. This one holds the two things only the source can show: the due\n   filter reads the persisted map as well as this tab\'s memory, and the claim is written and read back before showDue517 -\n   which is what makes two racing tabs settle on one ring instead of two. */\nconst assert = require(\'node:assert/strict\');\nconst fs = require(\'fs\');\nconst path = require(\'path\');\n\nconst root = path.resolve(__dirname, \'..\');\nconst html = fs.readFileSync(path.join(root, \'index.html\'), \'utf8\');\nconst named = (html.match(/app-1\\.[0-9a-f]+\\.js/) || [])[0];\nassert.ok(named, \'the page names an app-1 bundle\');\nconst app = fs.readFileSync(path.join(root, named), \'utf8\');\n\nassert.ok(app.includes(\'var FIRED517 = "vp-remind-fired517.v1"\'), \'the fired marker has its own store\');\nassert.ok(app.includes(\'function firedMap517()\'), \'and a reader that survives a reload\');\nassert.ok(app.includes(\'function claim517(key)\'), \'and a claim\');\n\nconst i = app.indexOf(\'function check517() {\');\nassert.ok(i >= 0, \'the bundle still has the due check\');\nconst body = app.slice(i, app.indexOf(\'\\n    }\\n\', i) + 6);\nassert.ok(body.includes(\'fired517 = firedMap517()\'), \'the due check reads the store, not only this tab\\\'s memory\');\nassert.ok(/!fired517\\[r\\.id \\+ "@" \\+ r\\.at\\]/.test(body), \'a reminder already in the store is not due again\');\nassert.ok(body.includes(\'if (!claim517(key517)) return;\'), \'the card is gated on the claim\');\nconst claim = body.indexOf(\'claim517(key517)\');\nconst show = body.indexOf(\'showDue517(due)\');\nassert.ok(claim > 0 && show > claim, \'the claim is written before the card is shown\');\n\n// the claim itself: write, read back, and only the last writer keeps it\nconst c = app.indexOf(\'function claim517(key) {\');\nconst claimBody = app.slice(c, app.indexOf(\'\\n    }\\n\', c) + 6);\nassert.ok(claimBody.includes(\'by: tab517\'), \'the claim records which tab wrote it\');\nassert.ok(claimBody.includes(\'localStorage.setItem(FIRED517\'), \'and is written to the store\');\nassert.ok(claimBody.includes(\'back[key].by === tab517\'), \'and read back, so the tab that lost the race does not ring\');\nconsole.log(\'PASS the due check reads the store\\\'s fired map, the claim is written and read back before the card, and a reminder already fired is not due again\');\n'
BGUARD_SRC = '// GUARD-BUDGET: 150 s - measured 70.7 s through scripts/guard-budget.py on 2026-12-25 on an idle box; two later runs of the\n// same file on the same tree took about 85 s and one hit a 115 s cap while another browser run was on the same CPU. It\n// declares 150 rather than the 75 the tool writes, because a landing runs it beside five other sampled guards and its waits\n// are windows a loaded box stretches; a guard cut at its own measurement is a guard that fails for the box.\n/* Round 14119 (w12): a due reminder rings once - in one tab, and not again after a reload.\n\n   Measured on the base bundle before the round, with the app\'s own reminder store and the due alert read off the tab title\n   (round 519 leads it with an alarm marker; the setup card is always on the page, so it is not a signal):\n     - seeded five seconds out, it fired 548 ms after the page was ready, and fired AGAIN after a plain reload (970 ms);\n     - with two tabs open it fired in both, 4 ms and 10 ms apart.\n   The reason is `firedSess517`, a per-tab map that is lost on reload and never shared. What must not change: a reminder whose\n   time passed while the tab was closed still rings once on the next open - the marker is written when the card is shown, so\n   "already past" is not "already fired".\n\n   Four states, each its own context so the store starts clean. */\nconst assert = require(\'node:assert/strict\');\nconst http = require(\'node:http\'), fs = require(\'node:fs\'), path = require(\'node:path\');\nconst { chromium } = require(\'playwright\');\nconst root = path.resolve(__dirname, \'..\');\n\n(async () => {\n  const srv = http.createServer((q, r) => {\n    try {\n      const f = path.join(root, new URL(q.url, \'http://local\').pathname.replace(/^\\//, \'\') || \'index.html\');\n      r.setHeader(\'Content-Type\', f.endsWith(\'.html\') ? \'text/html\' : \'application/octet-stream\');\n      r.end(fs.readFileSync(f));\n    } catch (e) { r.writeHead(404); r.end(); }\n  });\n  const origin = await new Promise((res, rej) => { srv.once(\'error\', rej); srv.listen(0, \'127.0.0.1\', () => res(\'http://127.0.0.1:\' + srv.address().port)); });\n  const br = await chromium.launch({ executablePath: \'/usr/bin/google-chrome\', headless: true, args: [\'--no-sandbox\', \'--disable-gpu\'] });\n  const errors = [];\n  const fired = async (p, ms) => {\n    const started = Date.now();\n    while (Date.now() - started < ms) {\n      const t = await p.evaluate(() => document.title || \'\');\n      if (t.indexOf(\'\\u23f0\') === 0) return { fired: true, afterMs: Date.now() - started };\n      await p.waitForTimeout(200);\n    }\n    return { fired: false };\n  };\n  const open = async (ctx, origin) => {\n    const p = await ctx.newPage();\n    p.on(\'pageerror\', (e) => errors.push(String(e).slice(0, 160)));\n    p.setDefaultTimeout(20000);\n    await p.goto(origin + \'/\', { waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n    return p;\n  };\n  const mk = async (at) => {\n    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: \'block\' });\n    await ctx.route(\'**/*\', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());\n    await ctx.addInitScript((a) => {\n      if (location.hostname !== \'127.0.0.1\') return;\n      localStorage.setItem(\'vp-tour.v1\', \'1\');\n      localStorage.setItem(\'vp-prefs.v1\', JSON.stringify({ lang: \'en\' }));\n      localStorage.setItem(\'vp-library.v1\', JSON.stringify({ queue: [{ id: \'aaaaaaaaaaa\', title: \'Alpha\' }] }));\n      if (a) localStorage.setItem(\'vp-remind517.v1\', JSON.stringify([{ id: \'aaaaaaaaaaa\', title: \'Alpha\', at: a }]));\n    }, at);\n    return ctx;\n  };\n  try {\n    // 1 and 2: one reminder fires once, and a reload does not ring it again\n    {\n      const ctx = await mk(Date.now() + 5000);\n      const p = await open(ctx, origin);\n      const first = await fired(p, 20000);\n      assert.equal(first.fired, true, \'a reminder that comes due while the page is open rings: \' + JSON.stringify(first));\n      await p.reload({ waitUntil: \'domcontentloaded\' });\n      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n      const again = await fired(p, 12000);\n      assert.equal(again.fired, false, \'a reload does not ring the same reminder again: \' + JSON.stringify(again));\n      await ctx.close();\n    }\n    // 3: two tabs, one reminder - exactly one of them rings\n    {\n      const ctx = await mk(Date.now() + 5000);\n      const p1 = await open(ctx, origin), p2 = await open(ctx, origin);\n      const [r1, r2] = await Promise.all([fired(p1, 15000), fired(p2, 15000)]);\n      const count = (r1.fired ? 1 : 0) + (r2.fired ? 1 : 0);\n      assert.equal(count, 1, \'one reminder rings in exactly one of two open tabs: tab1 \' + JSON.stringify(r1) + \' tab2 \' + JSON.stringify(r2));\n      await ctx.close();\n    }\n    // 4: the behaviour that must survive - a reminder whose time passed while the tab was closed rings once on the next open\n    {\n      const ctx = await mk(Date.now() - 60000);\n      const p = await open(ctx, origin);\n      const missed = await fired(p, 20000);\n      assert.equal(missed.fired, true, \'a reminder that came due while the tab was closed still rings once: \' + JSON.stringify(missed));\n      await p.reload({ waitUntil: \'domcontentloaded\' });\n      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n      const afterReload = await fired(p, 12000);\n      assert.equal(afterReload.fired, false, \'and it is not rung a second time on the next load: \' + JSON.stringify(afterReload));\n      await ctx.close();\n    }\n    assert.deepEqual(errors, [], \'no page threw\');\n    console.log(\'PASS a due reminder rings once, not again after a reload, in exactly one of two tabs, and a reminder missed while the tab was closed still rings once\');\n  } finally { await br.close().catch(() => {}); srv.close(); }\n})();\n'

idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
_bundle = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_bundle) != 1:
    raise SystemExit('prep: expected exactly one app-1 bundle in this tree, found %d' % len(_bundle))
_bundle = _bundle[0]
if os.path.basename(_bundle) not in have:
    raise SystemExit('prep: %s is not a bundle index.html names - refusing to edit a file the page does not load' % os.path.basename(_bundle))
s = io.open(_bundle, encoding='utf-8').read()
for _need in ('function check517', 'firedSess517', 'vp-remind517.v1'):
    if _need not in s:
        raise SystemExit('prep: %s does not carry "%s" - the code this round edits is not in this file' % (os.path.basename(_bundle), _need))
if 'vp-remind-fired517.v1' in s:
    print('prep: the fired marker is already in this tree')
else:
    if s.count(OLD) != 1:
        raise SystemExit('prep: expected 1 copy of check517, found %d' % s.count(OLD))
    s = s.replace(OLD, NEW, 1)
    head = '    function check517() {'
    if s.count(head) != 1:
        raise SystemExit('prep: expected 1 copy of the check517 header, found %d' % s.count(head))
    s = s.replace(head, HELPER + head, 1)
    io.open(_bundle, 'w', encoding='utf-8', newline='\n').write(s)
    r = sh('node', 'scripts/vp-relink.cjs', os.path.basename(_bundle))
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    print('prep: a due reminder is claimed once, in the store, before the card')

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
          'scripts/prep-14119.py', 'scripts/land-14119.sh', 'scripts/patch-14119.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-14119.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-14119.py')
