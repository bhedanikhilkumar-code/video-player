// Round 13732 (w11): the shelf names the limit it refused for.
//
// A file the offline shelf would not take was answered with "Choose audio or video files within the shelf limits" - true, and no
// help to someone at 180 MB adding a 90 MB file, who has to work out which of three limits they hit: 250 MB in total, 100 MB for
// one file, or 20 files. The refusal now names the limit and the arithmetic. This guard drives the real caps with real files.
// GUARD-BUDGET: 150 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-'));
    const big = (name, mb) => { const f = path.join(dir, name); const fd = fs.openSync(f, 'w'); fs.ftruncateSync(fd, mb * 1024 * 1024); fs.closeSync(fd); return f; };
    const f90a = big('a.webm', 90), f90b = big('b.webm', 90), f90c = big('c.webm', 90), f110 = big('d.webm', 110);

    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate(() => { localStorage.clear(); const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.lang = 'en'; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);

    const cardText = () => p.evaluate(() => {
      const card = document.getElementById('offlineShelf432');
      if (!card) return '';
      return Array.from(card.querySelectorAll('[role="status"], .hint, p, span'))
        .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim())
        .filter((t) => /Saved:|Not saved|shelf limits|250 MB|100 MB/.test(t))
        .join(' | ');
    });
    const line = () => p.evaluate(() => { const el = document.getElementById('offlineCount432'); return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : 'no line'; });
    const feed = async (file) => { await p.setInputFiles('#offlineFiles432', file); await p.waitForTimeout(2600); };

    await feed(f90a);
    await feed(f90b);
    assert.match(await line(), /2 · 180\.0 MB of 250 MB/, 'the shelf holds two 90 MB copies: ' + JSON.stringify(await line()));

    // The third file would make 270 MB. The refusal has to name the total and what is left, not just "the shelf limits".
    await feed(f90c);
    assert.match(await line(), /2 · 180\.0 MB of 250 MB/, 'the over-cap file was refused and the shelf kept both copies: ' + JSON.stringify(await line()));
    const refusal = await cardText();
    assert.match(refusal, /Not saved: 1/, 'the card counts the file it did not save: ' + JSON.stringify(refusal));
    assert.match(refusal, /250 MB/, 'the refusal names the total the shelf is measured against: ' + JSON.stringify(refusal));
    assert.match(refusal, /70\.0 MB/, 'the refusal names what is left of the 250 MB: ' + JSON.stringify(refusal));

    // The per-file cap, on a clean shelf: a 110 MB file names the 100 MB limit rather than the shelf's total.
    await p.evaluate(() => {
      const b = document.getElementById('offlineClearAll8129');
      if (b && b.offsetParent !== null) b.click();
    });
    await p.waitForTimeout(800);
    await p.evaluate(() => {
      const d = Array.from(document.querySelectorAll('[role="dialog"], dialog, .modal, .sheet')).find((el) => el.offsetParent !== null || el.open);
      if (!d) return;
      const b = Array.from(d.querySelectorAll('button')).find((x) => !/^cancel$/i.test((x.textContent || '').trim()));
      if (b) b.click();
    });
    await p.waitForTimeout(1500);
    await feed(f110);
    const perFile = await cardText();
    assert.match(perFile, /100 MB/, 'the per-file cap is named for a file over it: ' + JSON.stringify(perFile));

    console.log('PASS shelf-names-the-limit: 180 MB of 250 MB held, the third 90 MB file refused with ' + JSON.stringify(refusal.slice(0, 160)) + ', and a 110 MB file refused with ' + JSON.stringify(perFile.slice(0, 120)));
    fs.rmSync(dir, { recursive: true, force: true });
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
