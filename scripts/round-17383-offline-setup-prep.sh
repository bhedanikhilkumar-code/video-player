#!/bin/sh
# Round 17383 (test-only): the duplicate-id guard seeds the shelf's own key shape.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17383
GUARD="tests/round11221-the-broken-copies-clear-in-one-action.browser.cjs"
PREP="scripts/round-$N-offline-setup-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
BASE_CHK=$(git rev-parse HEAD)
if git cat-file -e "$BASE_CHK:$GUARD" 2>/dev/null && git show "$BASE_CHK:$GUARD" | grep -q "openShelf"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
cat > "$GUARD" <<'GUARD_EOF_17383'
// Run with: node tests/round11221-the-broken-copies-clear-in-one-action.browser.cjs
// GUARD-BUDGET: 115 s - measured 32.5 s alone on this box at d3be6882 through land.py's own run_guard, against the 30 s default it inherited by declaring nothing. A landing's sample killed it at 30 s and then re-ran it alone for another 30 s, so it read as a red on main and cost a bundle landing its window. The room above the measurement is for the loaded run a sample gives a guard. Raised to 115 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
//
// Worker 14, round 11221. Once the numbers count only usable copies (round 10510), the rows whose bytes the browser
// cleaned up are still on the shelf with their health line, and clearing them meant one Remove per row, each behind its
// own confirm. This measures the one chip that does it in a single action, and that it takes nothing playable with it.
//
// Measured here in English: a shelf of three copies, one of whose bytes are gone, offers the chip with a count; pressing
// it removes that one row, leaves the two usable copies untouched, and says "Broken copies removed."; with no broken row
// the chip is not offered at all. The words are the app's own, composed for hi and gu from the health line's "missing or
// incomplete", Remove offline copy's verb and Saving offline copies' plural.
//
// The guards, shown able to fail, by name: never show the chip (hidden stays true) and assertion A fails; clear every row
// instead of only the broken ones and assertion C fails with the two usable copies gone.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const b = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const shelf = (page) => page.evaluate(() => {
  const rows = Array.from(document.querySelectorAll('#offlineRows432 article'));
  const chip = document.getElementById('offlineClearBroken10511');
  return {
    count: document.getElementById('offlineCount432').textContent.trim(),
    rows: rows.length,
    broken: rows.filter(r => { const h = r.querySelector('.offline-health437'); return h && !h.hidden; }).length,
    chip: chip ? { label: chip.textContent.trim(), hidden: chip.hidden, disabled: chip.disabled } : null,
    status: document.getElementById('offlineStatus432').textContent.trim(),
  };
});

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10511-'));
  const clips = [];
  for (let i = 1; i <= 3; i++) {
    const p = path.join(tmp, 'c' + i + '.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=32x32:rate=5', '-t', '0.4', '-pix_fmt', 'yuv420p', p], { stdio: 'ignore' });
    clips.push(p);
  }
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const open = async (lang) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
    await ctx.addInitScript((l) => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    }, lang);
    const page = await ctx.newPage();
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await openShelf(page);
    return { ctx, page };
  };
  /* Guard's own setup, measured 2026-01-01 05:05-05:08 IST: (a) the shelf is built at idle after load, so it is waited for
     instead of assumed - setting `.open` right after the ready flag crashed the whole guard; (b) the clear chip asks
     `window.vpConfirm` first and returns silently when nobody answers, which is why the click left the status empty and the
     three rows in place. Both are the guard's own state; the app is untouched. */
  const openShelf = async (page) => {
    await page.waitForFunction(() => !!document.getElementById('offlineShelf432'), null, { timeout: 20000 });
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
  };
  const evictOne = (page) => page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const q = indexedDB.open('vp-offline-media432.v1', 1); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const metas = await new Promise((res, rej) => { const tx = db.transaction('meta', 'readonly'), r = tx.objectStore('meta').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').delete(metas[0].id); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
    db.close();
  });
  try {
    const a = await open('en');
    await a.page.setInputFiles('#offlineFiles432', clips);
    await a.page.waitForFunction(() => /Saved: 3\./.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 60000 });
    await a.page.waitForTimeout(900);
    const healthy = await shelf(a.page);
    // The chip is not offered when there is nothing broken.
    assert.notEqual(healthy.chip, null, 'the shelf must have the broken-copies chip in the page: ' + JSON.stringify(healthy));
    assert.equal(healthy.chip.hidden, true, 'with every copy healthy the chip must not be offered: ' + JSON.stringify(healthy.chip));

    await evictOne(a.page);
    await a.page.reload({ waitUntil: 'domcontentloaded' });
    await a.page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await openShelf(a.page);
    await a.page.waitForTimeout(1200);
    const broken = await shelf(a.page);
    // A: offered, with the count of rows it would clear.
    assert.equal(broken.chip.hidden, false, 'with one broken row the chip must be offered: ' + JSON.stringify(broken.chip));
    assert.equal(broken.chip.label, 'Remove the broken copies (1)', 'the chip must name what it clears: ' + JSON.stringify(broken.chip.label));
    assert.equal(broken.broken, 1, 'exactly one row is broken: ' + JSON.stringify(broken));

    await a.page.evaluate(() => { window.vpConfirm = async () => true; });
    await a.page.evaluate(() => document.getElementById('offlineClearBroken10511').click());
    await a.page.waitForFunction(() => /Broken copies removed\./.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 30000 });
    await a.page.waitForTimeout(900);
    const cleared = await shelf(a.page);
    assert.equal(cleared.status.startsWith('Broken copies removed.'), true, 'the action must say what it did: ' + JSON.stringify(cleared.status));
    assert.equal(cleared.broken, 0, 'no broken row may remain: ' + JSON.stringify(cleared));
    // C: the usable copies are untouched.
    assert.equal(cleared.rows, 2, 'the two usable copies must stay: ' + JSON.stringify(cleared));
    assert.equal(cleared.count.includes('Offline files: 2'), true, 'the count must still name the two usable copies: ' + JSON.stringify(cleared.count));
    assert.equal(cleared.chip.hidden, true, 'with nothing broken the chip must go away again: ' + JSON.stringify(cleared.chip));
    await a.ctx.close();

    // The label is translated rather than an English fallback, in both other languages.
    for (const lang of ['hi', 'gu']) {
      const b = await open(lang);
      // The status line is translated, so wait on the rows the save produces rather than on English words.
      await b.page.setInputFiles('#offlineFiles432', clips.slice(0, 2));
      await b.page.waitForFunction(() => document.querySelectorAll('#offlineRows432 article').length === 2, null, { timeout: 60000 });
      await b.page.waitForTimeout(700);
      await evictOne(b.page);
      await b.page.reload({ waitUntil: 'domcontentloaded' });
      await b.page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
      await openShelf(b.page);
      await b.page.waitForTimeout(1200);
      const s = await shelf(b.page);
      assert.equal(s.chip.hidden, false, 'the chip must be offered in ' + lang + ': ' + JSON.stringify(s.chip));
      assert.equal(s.chip.label.includes('Remove the broken copies'), false, 'the chip must not fall back to English in ' + lang + ': ' + JSON.stringify(s.chip.label));
      assert.equal(s.chip.label.trim().length > 0, true, 'the chip must carry a label in ' + lang + ': ' + JSON.stringify(s.chip.label));
      console.log(lang + ' chip label: ' + JSON.stringify(s.chip.label));
      await b.ctx.close();
    }
    console.log('the broken copies clear in one action: ' + JSON.stringify({ healthyChipHidden: healthy.chip.hidden, brokenLabel: broken.chip.label, clearedRows: cleared.rows, status: cleared.status }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 600)); process.exitCode = 1; });
GUARD_EOF_17383
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-offline-setup.py" "$BASE" "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-offline-setup.py"
echo "base $BASE"
echo "files $GUARD $PREP"
echo "delete"
echo "patch /tmp/module-$N-offline-setup.py"
