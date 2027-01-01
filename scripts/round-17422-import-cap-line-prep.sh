#!/bin/sh
# Round 17422 (import line): the card names the clear, not a library that never held the rows.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17422
GUARD="tests/round17422-the-import-names-the-clear-not-a-library-it-never-held.browser.cjs"
PREP="scripts/round-$N-import-cap-line-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
OLDB1=$(git ls-files 'app-1.*.js')
BASE_CHK=$(git rev-parse HEAD)
if git cat-file -e "$BASE_CHK:$OLDB1" 2>/dev/null && git show "$BASE_CHK:$OLDB1" | grep -q "Round 17422 (import line)"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - "$N" <<'PYKQ'
import hashlib, os, re, sys
N = sys.argv[1]
html = open('index.html', encoding='utf-8').read()
man = open('scripts/bundles.manifest', encoding='utf-8').read()

def bundle_name(n):
    m = re.search(r'app-%d\.([0-9a-f]{10})\.js' % n, html)
    if not m:
        raise SystemExit('prep: index.html names no app-%d bundle' % n)
    return 'app-%d.%s.js' % (n, m.group(1))

def rewrite(n, transform, marker):
    global html, man
    old = bundle_name(n)
    src = open(old, encoding='utf-8', newline='').read()
    if marker in src:
        print('prep: already - app-%d already carries the round' % n)
        return old, old
    src = transform(src)
    data = src.encode('utf-8')
    new = 'app-%d.%s.js' % (n, hashlib.sha1(data).hexdigest()[:10])
    if new != old:
        open(new, 'wb').write(data)
        os.remove(old)
        html = html.replace(old, new, 1)
        man = re.sub(r'^app-%d\.[0-9a-f]{10}\.js [0-9a-f]{10}$' % n, new + ' ' + new.split('.')[1], man, count=1, flags=re.M)
    return old, new

def app1(src):
    A = '        if (histDrop505) add7650(T("Not added because the recent files list is full at {n}: ").replace("{n}", window.__vpRecentMax12836) + histDrop505 + ".", true);'
    B = A + """
        /* Round 17422 (import line): a file whose rows were refused for a full list is not a file the library "already held" -
           measured on the base 2026-01-01 05:46 IST with a 50-row queue and a 3-row backup: the line said "Nothing new was added
           to your lists - this library already held every row in that file." and then, in the same breath, "Not added because the
           queue is full at 50: 3." The rows were refused, not held. When any list refused rows, the sentence says only that
           nothing was added and the cap clause carries the reason - the same rule round 17343 applied to the clear. */
        try {
          if ((capN || 0) + (laterDrop9484 || 0) + (plItemDrop8228 || 0) + (histDrop505 || 0) > 0) {
            var heldLine17422 = T("Nothing new was added to your lists - this library already held every row in that file.");
            if (libBackupMsg.textContent.indexOf(heldLine17422) >= 0) libBackupMsg.textContent = libBackupMsg.textContent.replace(heldLine17422, T("Nothing new was added to your lists."));
          }
        } catch (eHeld17422) {}"""
    if src.count(A) != 1:
        raise SystemExit('prep: REFUSED - the carried-rows branch matched ' + str(src.count(A)) + ' time(s)')
    src = src.replace(A, B, 1)
    return src

o1, n1 = rewrite(1, app1, 'Round 17422 (import line)')
open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(man)
for f in sorted(os.listdir('.')):
    if re.match(r'app-[0-9]\.[0-9a-f]{10}\.js$', f) and ('"' + f + '"') not in html:
        os.remove(f); print('prep: removed stray ' + f)
print('prep: app-1 ' + o1 + ' -> ' + n1)
print('prep: a file whose rows a full list refused no longer claims the library already held them')
PYKQ
cat > "$GUARD" <<'GUARD_EOF_17422'
/* Round 17422 (downloader): the import says only what it knows - a file whose rows were cleared after it was taken did not
 * "already sit in this library".
 *
 * Round 14417 made a clear a decision: a backup taken before it does not bring those rows back. The card then explains
 * itself with "{n} rows were cleared after this backup was taken, so they were not added back." - and in front of that
 * explanation it still printed "Nothing new was added to your lists - this library already held every row in that file."
 * Measured on the tip 2026-01-01 04:01 IST: a 2-row queue was cleared, a 20-row backup whose rows were NEVER in the library
 * was imported, and the card said the library already held every row of a file whose rows it had never held. The two
 * sentences also contradict each other: rows that were "already held" are not rows that were "cleared and not added back".
 *
 * The first clause says nothing now in that case; the reason that is true - the clear - is the one that is printed.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const G = { id: 'ccccccccccc', title: 'Gamma', url: 'https://www.youtube.com/watch?v=ccccccccccc' };
const D = { id: 'ddddddddddd', title: 'Delta', url: 'https://www.youtube.com/watch?v=ddddddddddd' };
const IMPORTED = 20;

const ready = async (q) => {
  await q.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await q.waitForTimeout(400);
  await q.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const c = document.getElementById('controls');
    if (c) { c.hidden = false; c.removeAttribute('hidden'); c.style.display = 'flex'; }
  });
  await q.waitForTimeout(3000);
  await q.evaluate(() => { try { sessionStorage.removeItem('vp-undo-keep.v1'); } catch (e) {} const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await q.waitForTimeout(200);
};
const line = (q) => q.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
const queue = (q) => q.evaluate(() => {
  try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => (x && x.id) || null); } catch (e) { return 'x'; }
});

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate((o) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [o.g, o.d], favs: [], later: [], hist: [] }));
      localStorage.removeItem('vp-playlists.v1');
    }, { g: G, d: D });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    assert.deepEqual(await queue(p), [G.id, D.id], 'the queue starts with its two rows');

    // the person clears the queue: a decision, and the store keeps the mark of it
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (b) b.click(); });
    await p.waitForTimeout(900);
    assert.deepEqual(await queue(p), [], 'the clear emptied the queue');
    const marked = await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return s && s.cleared7472 && typeof s.cleared7472 === 'object' ? Object.keys(s.cleared7472) : [];
    });
    assert.ok(marked.length > 0, 'and the store carries the mark of the clear: ' + JSON.stringify(marked));

    // a backup taken before the clear, carrying twenty rows this library has never held
    const rows = [];
    for (let i = 0; i < IMPORTED; i++) rows.push({ id: 'zz' + String(i).padStart(9, '0'), title: 'Imported ' + i, ts: Date.now() - i * 1000 });
    const buf = Buffer.from(JSON.stringify({ queue: rows, favourites: [], later: [], hist: [] }), 'utf8');
    await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: buf });
    await p.waitForTimeout(2500);

    const said = await line(p);
    const after = await queue(p);
    assert.deepEqual(after, [], 'the import adds nothing: the rows were cleared after the file was taken: ' + JSON.stringify(after.slice(0, 3)));
    assert.match(said, /Nothing new was added/i, 'the card says nothing new was added: ' + JSON.stringify(said));
    assert.match(said, new RegExp(IMPORTED + ' rows were cleared after this backup was taken', 'i'), 'and names the true reason: ' + JSON.stringify(said));
    assert.ok(!/already held every row/i.test(said),
      'and does not claim the library already held rows it never held: ' + JSON.stringify(said));

    console.log('PASS the import of a backup taken before a clear says nothing was added and names the clear, without claiming the library already held the file');
  });
})();
GUARD_EOF_17422
cat > "$GUARD" <<'GUARD_EOF_17422'
/* Round 17343 (downloader): the import says only what it knows - a file whose rows were cleared after it was taken did not
 * "already sit in this library".
 *
 * Round 14417 made a clear a decision: a backup taken before it does not bring those rows back. The card then explains
 * itself with "{n} rows were cleared after this backup was taken, so they were not added back." - and in front of that
 * explanation it still printed "Nothing new was added to your lists - this library already held every row in that file."
 * Measured on the tip 2026-01-01 04:01 IST: a 2-row queue was cleared, a 20-row backup whose rows were NEVER in the library
 * was imported, and the card said the library already held every row of a file whose rows it had never held. The two
 * sentences also contradict each other: rows that were "already held" are not rows that were "cleared and not added back".
 *
 * The first clause says nothing now in that case; the reason that is true - the clear - is the one that is printed.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const G = { id: 'ccccccccccc', title: 'Gamma', url: 'https://www.youtube.com/watch?v=ccccccccccc' };
const D = { id: 'ddddddddddd', title: 'Delta', url: 'https://www.youtube.com/watch?v=ddddddddddd' };
const IMPORTED = 20;

const ready = async (q) => {
  await q.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await q.waitForTimeout(400);
  await q.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const c = document.getElementById('controls');
    if (c) { c.hidden = false; c.removeAttribute('hidden'); c.style.display = 'flex'; }
  });
  await q.waitForTimeout(3000);
  await q.evaluate(() => { try { sessionStorage.removeItem('vp-undo-keep.v1'); } catch (e) {} const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await q.waitForTimeout(200);
};
const line = (q) => q.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
const queue = (q) => q.evaluate(() => {
  try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => (x && x.id) || null); } catch (e) { return 'x'; }
});

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate((o) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [o.g, o.d], favs: [], later: [], hist: [] }));
      localStorage.removeItem('vp-playlists.v1');
    }, { g: G, d: D });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    assert.deepEqual(await queue(p), [G.id, D.id], 'the queue starts with its two rows');

    // the person clears the queue: a decision, and the store keeps the mark of it
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (b) b.click(); });
    await p.waitForTimeout(900);
    assert.deepEqual(await queue(p), [], 'the clear emptied the queue');
    const marked = await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return s && s.cleared7472 && typeof s.cleared7472 === 'object' ? Object.keys(s.cleared7472) : [];
    });
    assert.ok(marked.length > 0, 'and the store carries the mark of the clear: ' + JSON.stringify(marked));

    // a backup taken before the clear, carrying twenty rows this library has never held
    const rows = [];
    for (let i = 0; i < IMPORTED; i++) rows.push({ id: 'zz' + String(i).padStart(9, '0'), title: 'Imported ' + i, ts: Date.now() - i * 1000 });
    const buf = Buffer.from(JSON.stringify({ queue: rows, favourites: [], later: [], hist: [] }), 'utf8');
    await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: buf });
    await p.waitForTimeout(2500);

    const said = await line(p);
    const after = await queue(p);
    assert.deepEqual(after, [], 'the import adds nothing: the rows were cleared after the file was taken: ' + JSON.stringify(after.slice(0, 3)));
    assert.match(said, /Nothing new was added/i, 'the card says nothing new was added: ' + JSON.stringify(said));
    assert.match(said, new RegExp(IMPORTED + ' rows were cleared after this backup was taken', 'i'), 'and names the true reason: ' + JSON.stringify(said));
    assert.ok(!/already held every row/i.test(said),
      'and does not claim the library already held rows it never held: ' + JSON.stringify(said));

    /* The same sentence, the same lie, one reason over: a file whose rows were refused because a list is full. Measured on the
       tip 2026-01-01 05:46 IST with a 50-row queue (its cap) and a 3-row backup: the card said "this library already held every
       row in that file" and then, in the same line, "Not added because the queue is full at 50: 3." - the rows were not held,
       they were refused, and the two clauses cannot both be true. */
    await p.evaluate(() => {
      const rows = [];
      for (let i = 0; i < 50; i++) rows.push({ id: 'q' + String(i).padStart(10, '0'), title: 'Q' + i, url: 'https://www.youtube.com/watch?v=q' + String(i).padStart(10, '0') });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));
      localStorage.removeItem('vp-playlists.v1');
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    const full = [];
    for (let i = 0; i < 3; i++) full.push({ id: 'z' + String(i).padStart(10, '0'), title: 'Z' + i, url: 'https://www.youtube.com/watch?v=z' + String(i).padStart(10, '0') });
    await p.setInputFiles('#libImportFile', { name: 'full.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ queue: full, favourites: [], later: [], hist: [] }), 'utf8') });
    await p.waitForTimeout(2500);
    const capSaid = await line(p);
    const capQueue = await queue(p);
    assert.equal(capQueue.length, 50, 'the queue stays at its cap: ' + capQueue.length);
    assert.match(capSaid, /Not added because the queue is full at 50: 3/i, 'the card names the cap that refused them: ' + JSON.stringify(capSaid));
    assert.ok(!/already held every row/i.test(capSaid),
      'and does not claim the library already held rows it refused: ' + JSON.stringify(capSaid));

    console.log('PASS the import of a backup taken before a clear says nothing was added and names the clear, without claiming the library already held the file');
  });
})();
GUARD_EOF_17422
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB1=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-import-cap-line.py" "$BASE" "$NEWB1" "$OLDB1" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_41 = "package.json %s"\nDECLARATIONS_ONLY_41 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-import-cap-line.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-import-cap-line.py"
echo "base $BASE"
echo "files $NEWB1 index.html scripts/bundles.manifest package.json $GUARD $PREP"
echo "delete $OLDB1"
echo "patch /tmp/module-$N-import-cap-line.py"
